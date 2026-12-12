import { createLiveServer } from "./http.mjs";
import { pilotPaths } from "./pilot-paths.mjs";

process.umask(0o077);
const pilot = process.argv.includes("--pilot");
const options = pilot ? pilotPaths() : {};
const app = createLiveServer(options);
const port = Number(process.env.LIVE_PORT || 8000);
const host = process.env.LIVE_HOST || "127.0.0.1";
app.server.listen(port, host, () => {
  const address = app.server.address();
  console.log(`HitLab live API listening at http://${address.address}:${address.port}/api/live${pilot ? " (pilot dataset)" : ""}`);
});
for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => void app.close());
