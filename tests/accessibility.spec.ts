import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("authentication and every creator page meet automated WCAG AA checks", async ({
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
    const result = await new AxeBuilder({ page })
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
  await page.goto("/#auth/signup");
  await expect(page.getByLabel("Your name")).toBeVisible();
  await check("auth/signup");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await check("artist/channels");
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.locator(".cr-voices")).toBeVisible({ timeout: 10000 });
  await check("artist/overview");
  for (const [path, selector] of [
    ["artist/posts", ".cr-post-list"],
    ["artist/posts/p-accent", ".cr-advice-card"],
    ["artist/compare", ".empty"],
    ["artist/hitlab", ".cr-idea-form"],
  ]) {
    await page.goto("/#" + path);
    await expect(page.locator(selector)).toBeVisible();
    await expect(page.locator(".skeleton")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check(path);
  }
  for (const version of ["A", "B"]) {
    if (version === "B")
      await page.getByRole("button", { name: "Add version B" }).click();
    await page.getByRole("button", { name: "Use an example" }).click();
    await check(`form ${version}`);
    await page.getByRole("button", { name: "Test this idea" }).click();
    await expect(page.locator(".cr-verdict")).toBeVisible({ timeout: 10000 });
    await check(`result ${version}`);
  }
  await page.getByRole("button", { name: "Compare versions" }).click();
  await expect(page.locator(".cr-compare")).toBeVisible();
  await check("artist/compare, filled");
  console.log(JSON.stringify(failures));
  expect(failures).toEqual([]);
});
