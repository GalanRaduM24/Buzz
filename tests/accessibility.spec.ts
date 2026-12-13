import { test, expect } from "@playwright/test";

// Demo journeys isolate provider availability; live API contracts are covered in studio.spec.ts.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/live/health", (route) =>
    route.fulfill({
      json: {
        mode: "live",
        data: {
          status: "ok",
          gemini: "unconfigured",
          models: [],
          studio: {
            provider: "gemini",
            configured: false,
            model: "unconfigured",
          },
        },
      },
    }),
  );
});
import AxeBuilder from "@axe-core/playwright";
test("authentication and fully rendered research screens meet automated WCAG AA checks", async ({
  page,
}) => {
  test.setTimeout(90000);
  const failures: unknown[] = [];
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(".auth-form-content")).toBeVisible();
  const check = async (name: string) => {
    await expect(page.locator(".skeleton")).toHaveCount(0);
    await page.waitForTimeout(500);
    // Third-party embeds (YouTube) are outside our control.
    const result = await new AxeBuilder({ page })
      .exclude("iframe")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    if (result.violations.length)
      failures.push({
        name,
        violations: result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => ({
            target: n.target,
            summary: n.failureSummary,
          })),
        })),
      });
  };
  await check("welcome");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await check("artist/channels");
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.getByText("Executive summary")).toBeVisible({
    timeout: 10000,
  });
  await check("artist/overview");
  for (const [path, selector] of [
    ["artist/posts", ".hl-feed"],
    ["artist/posts/p-accent", ".hl-action-card"],
    ["artist/buzz", ".bz-card"],
    ["artist/profile", ".profile-workspace"],
  ]) {
    await page.goto("/#" + path);
    await expect(page.locator(selector)).toBeVisible();
    await expect(page.locator(".skeleton")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check(path);
  }
  console.log(JSON.stringify(failures));
  expect(failures).toEqual([]);
});

test("Buzz Video and Concept results meet WCAG AA", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.getByText("Executive summary")).toBeVisible({
    timeout: 10000,
  });
  await page
    .getByRole("navigation", { name: "Primary navigation" })
    .getByRole("link", { name: "Studio" })
    .click();
  await expect(page.locator(".bz-card")).toBeVisible();
  const violations = async () =>
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => n.target),
    }));
  const failures: unknown[] = [];
  await page.waitForTimeout(500);
  failures.push(...(await violations()));
  await page.getByRole("button", { name: "Test it" }).click();
  await expect(page.locator(".bz-result")).toBeVisible({ timeout: 10000 });
  await page.getByText("Show details").click();
  await page.waitForTimeout(1200);
  failures.push(...(await violations()));
  failures.push(...(await violations()));
  await page.getByLabel("Video or image", { exact: true }).setInputFiles({
    name: "t.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await page
    .getByLabel("Title", { exact: true })
    .fill("Why nobody finishes the cold shower challenge");
  await page
    .getByLabel("Describe your idea")
    .fill(
      "Seven friends try thirty days of cold showers and we rank who quits first and why.",
    );
  await page.getByRole("button", { name: "Test it" }).click();
  await expect(page.locator(".bz-recent button")).toHaveCount(2, {
    timeout: 10000,
  });
  await page.getByText("Show details").click();
  await page.waitForTimeout(1200);
  failures.push(...(await violations()));
  console.log(JSON.stringify(failures));
  expect(failures).toEqual([]);
});
