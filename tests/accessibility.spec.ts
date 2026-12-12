import { test, expect } from "@playwright/test";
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
  await page.goto("/#artist/experiments");
  await expect(page.locator(".featured-experiment")).toBeVisible();
  await check("artist");
  for (const [path, selector] of [
    ["artist/posts", ".hl-feed"],
    ["artist/posts/p-accent", ".hl-action-card"],
    ["artist/hitlab", ".hl-composer"],
    ["artist/pulse", ".hl-pulse-query"],
    ["artist/bounties", ".hl-creator-bounties"],
    ["artist/bounties/new", ".hl-builder"],
    ["artist/new", ".builder-grid"],
    ["artist/results/after-hours", ".retention-workspace"],
    ["artist/quality", ".hl-queue"],
    ["artist/audience", ".audience-top"],
    ["artist/profile", ".profile-workspace"],
    ["artist/simulation", ".lab-experiment-header"],
  ]) {
    await page.goto("/#" + path);
    await expect(page.locator(selector)).toBeVisible();
    await expect(page.locator(".skeleton")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await check(path);
  }
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Fan demo" }).click();
  await expect(page.locator(".hl-bounty-grid")).toBeVisible();
  await check("fan");
  for (const [path, selector] of [
    ["fan/bounty/b-after-hours", ".hl-detail-grid"],
    ["fan/watch/after-hours", ".sandbox-layout"],
    ["fan/rewards", ".hl-balance"],
    ["fan/activity", ".hl-page"],
    ["fan/profile", ".profile-workspace"],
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
