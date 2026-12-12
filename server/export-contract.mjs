import { writeFileSync } from "node:fs";
import { openApi } from "./contracts.mjs";

writeFileSync(new URL("../docs/openapi.live.json", import.meta.url), JSON.stringify(openApi(), null, 2) + "\n");
