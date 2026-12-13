import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chromium } from "@playwright/test";
const port = 5197;
const base = `http://127.0.0.1:${port}`;
const server = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "--host",
    "127.0.0.1",
    "--port",
    String(port),
    "--strictPort",
  ],
  {
    stdio: "ignore",
    env: { ...process.env, HITLAB_API_TARGET: "http://127.0.0.1:9" },
  },
);
let browser;
try {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null)
      throw new Error("Playback validation server could not start.");
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    if (i === 99) throw new Error("Playback validation server timed out.");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  browser = await chromium.launch();
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const apiRequests = [],
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/**", (route) => {
    apiRequests.push(route.request().url());
    return route.fulfill({
      status: 503,
      body: "No backend in playback validation",
    });
  });
  await page.goto(base);
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await page.goto(`${base}/#artist/studio`);
  await page.locator(".bz-recent button").first().waitFor();
  for (const [index, filename] of [
    "stage-teaser-a.mp4",
    "stage-teaser-b-titlecard.mp4",
  ].entries()) {
    await page.locator(".bz-recent button").nth(index).click();
    const clip = page
      .locator(`.st-demo-media video[src$="${filename}"]`)
      .first();
    await clip.waitFor();
    await page.waitForFunction((name) => {
      const video = document.querySelector(
        `.st-demo-media video[src$="${name}"]`,
      );
      return video?.readyState >= 1 && video.currentSrc.endsWith(name);
    }, filename);
    const actual = await clip.evaluate(async (video) => {
      video.muted = true;
      await video.play();
      return {
        src: video.currentSrc,
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
      };
    });
    assert.ok(actual.src.endsWith(filename));
    assert.ok(actual.duration > 11 && actual.duration < 12);
    assert.equal(actual.width, 1280);
    assert.equal(actual.height, 720);
    await page.waitForFunction(
      () => document.querySelector(".st-demo-media video")?.currentTime > 0.1,
    );
    await clip.evaluate((video) => {
      video.pause();
      video.currentTime = 8;
    });
    await page.waitForFunction(
      () =>
        Math.abs(
          document.querySelector(".st-demo-media video")?.currentTime - 8,
        ) < 0.2,
    );
    console.log(
      `${filename}: metadata, muted playback and seek passed (${actual.duration.toFixed(3)}s, ${actual.width}x${actual.height}).`,
    );
  }
  assert.deepEqual(apiRequests, []);
  assert.deepEqual(errors, []);
  console.log("Authorized local playback: 2/2 clips passed; 0 API requests.");
} finally {
  await browser?.close();
  server.kill("SIGTERM");
}
