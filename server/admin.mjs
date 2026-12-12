import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { z } from "zod";
import { createUser, openDatabase, rotateUserToken } from "./database.mjs";
import { seedPilot } from "./pilot.mjs";

process.umask(0o077);
const [action, ...args] = process.argv.slice(2);
try {
  if (action === "pilot") {
    console.log("Private pilot access file:", await seedPilot());
  } else {
    const db = openDatabase();
    try {
      if (action === "user") {
        const [role, displayName, budget = "0"] = args;
        const input = z.object({
          role: z.enum(["creator", "tester"]), displayName: z.string().trim().min(1).max(200),
          budgetPoints: z.number().int().min(0).max(10_000_000),
        }).parse({ role, displayName, budgetPoints: Number(budget) });
        const user = createUser(db, input);
        await save(user);
      } else if (action === "rotate" && args[0]) {
        const user = rotateUserToken(db, args[0]);
        if (!user) throw new Error("Unknown user ID.");
        await save(user);
      } else {
        throw new Error('Use "user creator|tester <display name> [budget]", "rotate <user id>", or "pilot".');
      }
    } finally {
      db.close();
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

async function save(user) {
  const path = resolve(process.env.LIVE_ACCESS_DIR || "var/live/access", `${user.id}-${Date.now()}.json`);
  await mkdir(dirname(path), { recursive: true, mode: 0o700 });
  await writeFile(path, JSON.stringify(user, null, 2) + "\n", { mode: 0o600, flag: "wx" });
  console.log("Private live account credential file:", path);
}
