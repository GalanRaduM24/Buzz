import { createHash, randomUUID } from "node:crypto";
import { link, mkdir, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const defaultDirectory = fileURLToPath(new URL("./.access/", import.meta.url));
const roles = new Set(["brand", "creator", "agency", "other"]);
const maxBodyBytes = 4096;

function reply(response, status, body, headers = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers,
  });
  response.end(JSON.stringify(body));
}

async function saveRequest(email, role) {
  const directory = resolve(process.env.BUZZ_ACCESS_DIR || defaultDirectory);
  const id = createHash("sha256").update(email.toLowerCase()).digest("hex");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = resolve(directory, "." + randomUUID() + ".tmp");
  await writeFile(
    temporary,
    JSON.stringify({
      email,
      role,
      receivedAt: new Date().toISOString(),
    }) + "\n",
    { mode: 0o600, flag: "wx" },
  );

  try {
    await link(temporary, resolve(directory, id + ".json"));
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
  } finally {
    await unlink(temporary);
  }
}

export async function handleAccess(request, response, next) {
  if (new URL(request.url, "http://localhost").pathname !== "/api/access") {
    next();
    return;
  }
  if (request.method !== "POST") {
    reply(response, 405, { error: "Method not allowed" }, { Allow: "POST" });
    return;
  }
  if (request.headers["sec-fetch-site"] === "cross-site") {
    reply(response, 403, { error: "Cross-site submission" });
    return;
  }
  if (
    request.headers["content-type"]?.split(";")[0].trim() !== "application/json"
  ) {
    reply(response, 415, { error: "Expected JSON" });
    return;
  }

  let size = 0;
  const chunks = [];
  let details;
  try {
    for await (const chunk of request.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > maxBodyBytes) {
        reply(response, 413, { error: "Request too large" });
        request.resume();
        return;
      }
      chunks.push(chunk);
    }
    details = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    reply(response, 400, { error: "Invalid request" });
    return;
  }

  const email = typeof details?.email === "string" ? details.email.trim() : "";
  const role = details?.role;
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email) ||
    !roles.has(role)
  ) {
    reply(response, 400, { error: "Invalid email or role" });
    return;
  }

  try {
    await saveRequest(email, role);
    reply(response, 201, { received: true });
  } catch {
    reply(response, 500, { error: "Could not save your request" });
  }
}
