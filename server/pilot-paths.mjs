import { join, resolve } from "node:path";

export function pilotPaths() {
  const directory = resolve(process.env.LIVE_PILOT_DIR || "var/live-pilot");
  return { directory, dbPath: join(directory, "pilot.sqlite"), mediaDirectory: join(directory, "media"),
    credentials: join(directory, "participant-access.json") };
}
