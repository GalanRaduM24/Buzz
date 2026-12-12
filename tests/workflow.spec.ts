import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

async function openDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Where do you post?" }),
  ).toBeVisible();
}
async function connectDemoChannels(page: Page) {
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.locator(".cr-voices")).toBeVisible({ timeout: 10000 });
}
const expectNoSideScroll = (page: Page, route: string) =>
  expect
    .poll(
      () =>
        page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
      { message: route },
    )
    .toBeLessThanOrEqual(1);

test("creators connect, read their audience, test an idea and compare", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openDemo(page);
  await expect(
    page.getByRole("button", { name: /Analyse my channels/ }),
  ).toBeDisabled();
  await page
    .getByLabel("Profile link or handle")
    .fill("https://www.tiktok.com/@ana.popescu");
  await page.getByRole("button", { name: "Add channel" }).click();
  await expect(page.getByText("@ana.popescu", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.locator(".cr-voices")).toBeVisible({ timeout: 10000 });
  for (const kind of ["love", "annoys", "asks"])
    await expect(page.locator(`.cr-voice.${kind} q`).first()).toBeVisible();
  await expect(page.locator(".cr-segments > li")).toHaveCount(5);
  // A comment leads to the post it comes from.
  await page
    .getByRole("link", { name: /Ordering coffee/ })
    .first()
    .click();
  await expect(page.getByText("Action needed")).toBeVisible();
  await page.getByRole("button", { name: "All posts" }).click();
  await expect(page.locator(".cr-post")).toHaveCount(5);
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await nav.getByRole("link", { name: "Test" }).click();
  for (const version of ["A", "B"]) {
    if (version === "B")
      await page.getByRole("button", { name: "Add version B" }).click();
    await page.getByRole("button", { name: "Use an example" }).click();
    await page.getByRole("button", { name: "Test this idea" }).click();
    await expect(
      page.getByRole("heading", { name: "Who may object" }),
    ).toBeVisible({
      timeout: 10000,
    });
  }
  await nav.getByRole("link", { name: "Compare" }).click();
  await expect(page.locator(".cr-pick")).toContainText("Go with version");
  expect(errors).toEqual([]);
});

test("removed pages open the audience page", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openDemo(page);
  await connectDemoChannels(page);
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await expect(nav.getByRole("link")).toHaveText([
    "Audience",
    "Test",
    "Compare",
  ]);
  for (const route of [
    "artist",
    "artist/experiments",
    "artist/new",
    "artist/results/after-hours",
    "artist/audience",
    "artist/quality",
    "artist/simulation",
    "artist/profile",
    "fan/discover",
    "fan/rewards",
    "onboarding",
  ]) {
    await page.goto("/#artist/posts");
    await expect(page.locator(".cr-post").first()).toBeVisible();
    await page.goto("/#" + route);
    await expect(page, route).toHaveURL(/#artist\/overview$/);
    await expect(page.locator(".cr-voices"), route).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("registration leads to channel setup and keeps the typed name", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await page.getByLabel("Your name", { exact: true }).fill("My own name");
  await page.getByLabel("Email address").fill("creator@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("local-demo-password");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/artist\/channels/);
  await connectDemoChannels(page);
  const name = page.locator(".profile-menu-trigger > span").nth(1);
  await expect(name).toHaveText("My own name");
  await page.reload();
  await expect(name).toHaveText("My own name");
});

test("the profile menu opens channels, the demo note and sign out", async ({
  page,
}) => {
  await openDemo(page);
  await connectDemoChannels(page);
  const menu = page.locator(".profile-menu-trigger");
  await menu.click();
  await page.getByRole("button", { name: "About this demo" }).click();
  await expect(page.getByRole("dialog")).toContainText("simulated");
  await page.getByRole("button", { name: "Got it" }).click();
  await menu.click();
  await page.getByRole("button", { name: "Your channels" }).click();
  await expect(
    page.getByRole("heading", { name: "Where do you post?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await menu.click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Sign out" })
    .click();
  await expect(page).toHaveURL(/auth\/signin/);
  await page.goto("/#artist/overview");
  await expect(page.locator(".auth-form-content")).toBeVisible();
});

test("a wrong password shows the demo credentials", async ({ page }) => {
  await page.goto("/#auth/signin");
  await page.getByLabel("Email address").fill("invalid@example.test");
  await page.getByLabel("Password", { exact: true }).fill("badpassword");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Demo credentials");
});

for (const width of [320, 375, 390, 768, 1024, 1280, 1440])
  test(`every page fits ${width}px viewports`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await openDemo(page);
    await expectNoSideScroll(page, "empty channels");
    await connectDemoChannels(page);
    for (const [route, selector] of [
      ["artist/channels", ".cr-channel-list"],
      ["artist/overview", ".cr-voices"],
      ["artist/posts", ".cr-post"],
      ["artist/posts/p-accent", ".cr-advice-card"],
      ["artist/hitlab", ".cr-idea-form"],
      ["artist/compare", ".empty"],
    ]) {
      await page.goto("/#" + route);
      await expect(page.locator(selector).first()).toBeVisible();
      await expectNoSideScroll(page, route);
      if (route === "artist/posts")
        // The text column must stay readable, not only inside the page.
        expect(
          (await page.locator(".cr-post-main").first().boundingBox())!.width,
        ).toBeGreaterThan(200);
    }
    await page.goto("/#artist/hitlab");
    for (const version of ["A", "B", "C"]) {
      if (version !== "A")
        await page
          .getByRole("button", { name: `Add version ${version}` })
          .click();
      await page.getByRole("button", { name: "Use an example" }).click();
      await page.getByRole("button", { name: "Test this idea" }).click();
      await expect(page.locator(".cr-verdict")).toBeVisible({ timeout: 10000 });
      await expectNoSideScroll(page, `result ${version}`);
    }
    await page.getByRole("button", { name: "Compare versions" }).click();
    await expect(page.locator(".cr-compare")).toBeVisible();
    await expectNoSideScroll(page, "compare");
  });
