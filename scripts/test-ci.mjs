import { spawnSync } from "node:child_process";
// Never load .env. Explicitly remove all provider credentials, even on developer machines.
const env = {
  ...process.env,
  GEMINI_API_KEY: "",
  GOOGLE_API_KEY: "",
  ANTHROPIC_API_KEY: "",
  YOUTUBE_API_KEY: "",
  STUDIO_CAPTURE_DIR: "",
};
const result = spawnSync(
  process.execPath,
  [
    "--import",
    "./scripts/ci-no-network.mjs",
    "--test",
    "tests/live.test.mjs",
    "server/data/data.test.mjs",
    "server/studio/runtime.test.mjs",
    "tests/security.test.mjs",
  ],
  { env, stdio: "inherit" },
);
process.exit(result.status ?? 1);
