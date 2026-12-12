import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleAccess } from "./access.mjs";

const dist = resolve(fileURLToPath(new URL("./dist/", import.meta.url)));
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".png": "image/png",
  ".txt": "text/plain; charset=utf-8",
};

function notFound(response) {
  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("Page not found");
}

async function serve(request, response) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end();
    return;
  }

  try {
    const path = decodeURIComponent(
      new URL(request.url, "http://localhost").pathname,
    );
    const file = resolve(dist, path === "/" ? "index.html" : "." + path);
    if (!file.startsWith(dist + sep)) {
      notFound(response);
      return;
    }
    const metadata = await stat(file);
    if (!metadata.isFile()) {
      notFound(response);
      return;
    }
    response.writeHead(200, {
      "Content-Type": types[extname(file)] || "application/octet-stream",
      "Content-Length": metadata.size,
      "Cache-Control": path.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    if (request.method === "HEAD") response.end();
    else
      createReadStream(file)
        .on("error", () => response.destroy())
        .pipe(response);
  } catch {
    notFound(response);
  }
}

await stat(resolve(dist, "index.html")).catch(() => {
  console.error("Build Buzz with npm run build before starting the preview.");
  process.exit(1);
});

const host = process.env.BUZZ_HOST || "127.0.0.1";
const port = Number(process.env.BUZZ_PORT || 4175);
createServer((request, response) => {
  handleAccess(request, response, () => serve(request, response)).catch(() => {
    if (response.headersSent) response.destroy();
    else notFound(response);
  });
}).listen(port, host, () =>
  console.log("Buzz preview at http://" + host + ":" + port + "/"),
);
