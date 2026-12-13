import { defineConfig } from "@playwright/test";
const port = Number(process.env.PORT || 5187);
export default defineConfig({
  testDir: "./tests",
  testMatch: process.env.BUZZ_PREVIEW
    ? ["release.spec.ts"]
    : [
        "release.spec.ts",
        "intelligence.spec.ts",
        "content.spec.ts",
        "studio.spec.ts",
      ],
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: {
    browserName: "chromium",
    baseURL: `http://127.0.0.1:${port}`,
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    actionTimeout: 10_000,
    reducedMotion: "reduce",
  },
  webServer: {
    command: `npm run ${process.env.BUZZ_PREVIEW ? "preview" : "dev"} -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !process.env.CI,
    env: { HITLAB_API_TARGET: "http://127.0.0.1:9" },
  },
  reporter: [["list"], ["html", { open: "never" }]],
});
