import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir } from "node:fs/promises";

async function openDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Summary", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".ns-talent-trigger")).toContainText(/Antonia/i);
}
async function screenshot(page: Page, name: string) {
  if (!process.env.CAPTURE_SCREENSHOTS) return;
  await mkdir("docs/screenshots/release", { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  if (name === "antonia-studio" || name === "antonia-comparison") {
    const focus = name === "antonia-studio" ? ".bz-result" : ".st-compare";
    await page.locator(focus).scrollIntoViewIfNeeded();
    // Let the product's deliberate 60 ms result-scroll settle before capture.
    await page.waitForTimeout(100);
    await page
      .locator(focus)
      .evaluate((el) =>
        window.scrollTo({
          top: el.getBoundingClientRect().top + scrollY - 78,
          behavior: "instant",
        }),
      );
  }
  if (name === "antonia-comparison")
    await page
      .locator(".st-compare")
      .screenshot({ path: `docs/screenshots/release/${name}.png` });
  else
    await page.screenshot({
      path: `docs/screenshots/release/${name}.png`,
      fullPage: false,
    });
}
async function talent(page: Page, name: string) {
  await page.getByRole("button", { name: "Switch talent" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp(`\\b${name}\\b`, "i") })
    .click();
  await expect(page.locator(".ns-talent-trigger")).toContainText(
    new RegExp(name, "i"),
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Summary", exact: true }),
  ).toBeVisible();
}

test("Golden Demo: all Overview sections, roster scales, Pulse, Content and saved Studio comparison", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [],
    apiRequests: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (
      msg.type() === "error" &&
      !new URL(msg.location().url || "http://test.invalid").pathname.startsWith(
        "/demo-media/",
      )
    )
      errors.push(msg.text());
  });
  // Deterministic UI smoke: third-party embeds are not required to inspect local evidence.
  await page.route(/https:\/\/(?!127\.0\.0\.1|localhost)/, (route) =>
    route.fulfill({ status: 200, body: "" }),
  );
  await page.route("**/demo-media/*.mp4", (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  await page.route("**/api/**", (route) => {
    apiRequests.push(route.request().url());
    return route.fulfill({
      status: 503,
      json: {
        mode: "live",
        error: { code: "TEST_NO_BACKEND", message: "No backend in DEMO test" },
      },
    });
  });
  await openDemo(page);
  await screenshot(page, "antonia-summary");
  for (const [section, title] of [
    ["performance", "Performance"],
    ["audience", "Audience"],
    ["content-series", "Content & Series"],
    ["benchmarking", "Benchmarking"],
    ["growth-strategy", "Growth & Strategy"],
  ]) {
    await page.goto(`/#artist/overview/${section}`);
    await expect(
      page.getByRole("heading", { level: 1, name: title, exact: true }),
    ).toBeVisible();
    await expect(page.locator(".skeleton")).toHaveCount(0);
  }
  await expect(page.getByText("Major", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/Dududum/).first()).toBeVisible();
  await screenshot(page, "antonia-growth");
  await page.getByRole("button", { name: "Switch talent" }).click();
  await expect(
    page.getByRole("dialog").locator(".ns-talent-list > button"),
  ).toHaveCount(38);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /\bZodier\b/i })
    .click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Summary", exact: true }),
  ).toBeVisible();
  await page.goto("/#artist/overview/growth-strategy");
  await expect(
    page.getByText("Emerging", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.locator(".gi-root")).not.toContainText(
    "Turn attention into release discovery.",
  );
  await talent(page, "INNA");
  await page.goto("/#artist/overview/growth-strategy");
  await expect(
    page.getByText("Superstar", { exact: true }).first(),
  ).toBeVisible();
  await talent(page, "Razi");
  await page.goto("/#artist/overview/growth-strategy");
  await expect(
    page.getByText("Unknown", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByText(/Subscriber count unavailable/).first(),
  ).toBeVisible();
  await talent(page, "Antonia");
  await page.goto("/#artist/overview/internet-pulse");
  await expect(page.locator(".ip-root")).toBeVisible();
  await expect(page.getByText(/Saved scan/i).first()).toBeVisible();
  await expect(page.getByText(/HTTP 429/).first()).toBeVisible();
  await screenshot(page, "antonia-pulse");
  await talent(page, "Zodier");
  await page.goto("/#artist/overview/internet-pulse");
  await expect(page.locator(".ip-root")).toHaveCount(0);
  await talent(page, "Antonia");
  await page.goto("/#artist/content");
  await expect(page.locator(".hl-feed > li").first()).toBeVisible();
  const first = page.locator(".hl-feed > li a").first();
  const title = await first.locator("strong").first().innerText();
  await first.click();
  await expect(
    page.getByRole("heading", { level: 1, name: title, exact: true }),
  ).toBeVisible();
  await page.goto("/#artist/buzz");
  await expect(page.locator(".bz-recent button")).toHaveCount(2);
  await expect(
    page.getByRole("img", { name: "Score 55 out of 100" }),
  ).toBeVisible();
  await expect(
    page.getByText(/Demonstration media is not installed/).first(),
  ).toBeVisible();
  await screenshot(page, "antonia-studio");
  await page
    .getByRole("combobox", { name: "Variant A", exact: true })
    .selectOption({ index: 1 });
  await page
    .getByRole("combobox", { name: "Variant B", exact: true })
    .selectOption({ index: 2 });
  await page.getByRole("button", { name: "Compare A and B" }).click();
  await expect(
    page.getByRole("heading", { name: "Too close to call on AI assessment" }),
  ).toBeVisible();
  await expect(page.locator(".st-compare-score")).toHaveText([
    "55/100 AI assessment",
    "55/100 AI assessment",
  ]);
  await expect(
    page.getByText(/not an audience A\/B test/).first(),
  ).toBeVisible();
  await screenshot(page, "antonia-comparison");
  // Missing local clips deliberately return 404. Any other console or runtime error fails.
  expect(errors).toEqual([]);
  expect(apiRequests).toEqual([]);
});

test("core DEMO screens satisfy automated WCAG AA checks and keyboard navigation", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.route(/https:\/\/(?!127\.0\.0\.1|localhost)/, (route) =>
    route.fulfill({ status: 200, body: "" }),
  );
  await page.route("**/demo-media/*.mp4", (route) =>
    route.fulfill({ status: 404, body: "" }),
  );
  await page.goto("/");
  const check = async () => {
    await page.evaluate(() => document.fonts.ready);
    if (await page.locator(".auth-form-content").count())
      await expect(page.locator(".auth-form-content")).toHaveCSS(
        "opacity",
        "1",
      );
    await expect(page.locator(".skeleton")).toHaveCount(0);
    if (await page.locator("#main > div").count())
      await expect(page.locator("#main > div").last()).toHaveCSS(
        "opacity",
        "1",
      );
    const result = await new AxeBuilder({ page })
      .exclude("iframe")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      result.violations.map((v) => ({
        id: v.id,
        nodes: v.nodes.map((n) => ({
          target: n.target,
          summary: n.failureSummary,
        })),
      })),
    ).toEqual([]);
  };
  await check();
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Summary", exact: true }),
  ).toBeVisible();
  await check();
  const switcher = page.getByRole("button", { name: "Switch talent" });
  await switcher.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  for (const [path, title] of [
    ["overview/growth-strategy", "Growth & Strategy"],
    ["overview/internet-pulse", "Internet Pulse"],
    ["content", "Content"],
    ["studio", "Test it before the world sees it."],
  ]) {
    await page.goto(`/#artist/${path}`);
    await expect(
      page.getByRole("heading", { level: 1, name: title, exact: true }),
    ).toBeVisible();
    await check();
  }
});

test("mobile DEMO keeps navigation and talent switching usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDemo(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  await talent(page, "Zodier");
  await page.goto("/#artist/overview/growth-strategy");
  await expect(
    page.getByText("Emerging", { exact: true }).first(),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
});
