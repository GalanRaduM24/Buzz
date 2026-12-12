import { expect, test } from "@playwright/test";

test("pitch navigation, sample playback, and app handoff", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/pitch");

  const controls = page.getByRole("contentinfo", {
    name: "Presentation controls",
  });
  await expect(
    page.getByRole("heading", { name: "DON’T GUESS. TEST IT.", level: 1 }),
  ).toBeVisible();
  await expect(
    controls.getByRole("button", { name: /Current scene Opening/ }),
  ).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(
    controls.getByRole("button", { name: /Current scene The noise/ }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Open scene menu", exact: true })
    .click();
  const menu = page.getByRole("dialog", { name: "Scene index" });
  await expect(menu).toBeVisible();
  await menu.getByRole("button", { name: /Test the future/ }).click();
  await expect(menu).toBeHidden();
  await expect(
    controls.getByRole("button", { name: /Current scene Test the future/ }),
  ).toBeVisible();

  await page.getByRole("button", { name: /00:04 Visual change/ }).click();
  const video = page.getByLabel("HitLab sample performance video");
  await expect
    .poll(() =>
      video.evaluate((element: HTMLVideoElement) => element.currentTime),
    )
    .toBeCloseTo(4, 1);
  await page.getByRole("button", { name: "Play sample clip" }).click();
  await expect(
    page.getByRole("button", { name: "Pause sample clip" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pause sample clip" }).click();
  await expect(video).toHaveJSProperty("paused", true);

  await page.keyboard.press("End");
  await expect(
    controls.getByRole("button", { name: /Current scene Launch HitLab/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Restart presentation" }).click();
  await expect(
    controls.getByRole("button", { name: /Current scene Opening/ }),
  ).toBeVisible();
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Launch HitLab" })
    .click();
  await expect(
    page.getByRole("heading", {
      name: "Good things start with a first listen.",
    }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("mobile reduced-motion and unavailable WebGL keep the full story usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      type: string,
      ...args: unknown[]
    ) {
      if (type.startsWith("webgl")) return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto("/pitch/");
  await expect(page.locator(".pitch")).toHaveAttribute(
    "data-renderer",
    "fallback",
  );
  await expect(
    page.getByRole("region", { name: "Loading presentation" }),
  ).toHaveCount(0);
  await expect(page.locator(".p-record-fallback")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.keyboard.press("End");
  await expect(
    page
      .getByRole("contentinfo")
      .getByRole("button", { name: /Current scene Launch HitLab/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Explore the product" }).click();
  await expect(
    page.getByRole("heading", { name: "UNDERSTAND YOUR AUDIENCE." }),
  ).toBeInViewport();
  await expect(
    page.getByRole("img", { name: /Creator Intelligence Overview/ }),
  ).toBeInViewport();
});
