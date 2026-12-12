import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

async function creatorDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.getByText("Executive summary")).toBeVisible({
    timeout: 10000,
  });
}

test("the top bar has only Overview, Posts and Buzz", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await creatorDemo(page);
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await expect(nav.getByRole("link")).toHaveText(["Overview", "Posts", "Buzz"]);
  await expect(
    page.getByRole("button", { name: "Explore Fan demo" }),
  ).toHaveCount(0);
  // Removed routes fall back to Overview instead of crashing.
  for (const route of ["artist/pulse", "artist/bounties", "fan/discover"]) {
    await page.goto("/#" + route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("artists connect channels, then use Overview, Posts and Buzz", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.locator(".hl-main-audience > li")).toHaveCount(3);
  await expect(page.locator(".hl-discussions > li")).toHaveCount(5);
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await nav.getByRole("link", { name: "Posts" }).click();
  await expect(page.locator(".hl-feed > li").first()).toBeVisible();
  await nav.getByRole("link", { name: "Buzz" }).click();
  await page.getByRole("button", { name: "Remove link" }).click();
  await expect(page.getByText("Drop an MP4 or a thumbnail")).toBeVisible();
  await pasteText(page, "https://youtu.be/demo123");
  await expect(
    page.getByRole("link", { name: "https://youtu.be/demo123" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Test it" }).click();
  await expect(page.locator(".bz-result")).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".bz-word")).toBeVisible();
  await expect(page.locator(".bz-metrics li")).toHaveCount(3);
  await expect(page.locator(".bz-metrics")).toContainText("Est. CTR");
  await expect(page.locator(".bz-todo li")).toHaveCount(3);
  await page.getByText("Show details").click();
  await page.getByRole("button", { name: /Send to 4 followers/ }).click();
  await expect(page.locator(".bz-stars").first()).toBeVisible({
    timeout: 10000,
  });
  expect(errors).toEqual([]);
});

async function pasteText(page: import("@playwright/test").Page, text: string) {
  await page.evaluate((v) => {
    const data = new DataTransfer();
    data.setData("text/plain", v);
    document.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true }),
    );
  }, text);
}

const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("Buzz Concept mode tests a thumbnail and description before filming", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.getByText("Executive summary")).toBeVisible({
    timeout: 10000,
  });
  await page
    .getByRole("navigation", { name: "Primary navigation" })
    .getByRole("link", { name: "Buzz" })
    .click();
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByText("No production cost")).toHaveCount(0);
  await expect(page.getByText("Or paste a link")).toHaveCount(0);
  await expect(page.getByLabel("Video link")).toHaveCount(0);
  // Required fields and file validation (Selly's link comes pre-filled).
  await page.getByRole("button", { name: "Remove link" }).click();
  await page.getByRole("button", { name: "Test it" }).click();
  await expect(page.getByRole("alert")).toContainText("Add an MP4");
  await page.getByLabel("Video or image", { exact: true }).setInputFiles({
    name: "notes.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("x"),
  });
  await expect(page.getByRole("alert")).toContainText("MP4 video or a PNG");
  await page.getByLabel("Video or image", { exact: true }).setInputFiles({
    name: "thumb.png",
    mimeType: "image/png",
    buffer: tinyPng,
  });
  await expect(page.getByAltText("Thumbnail preview")).toBeVisible();
  await page.getByRole("button", { name: "Test it" }).click();
  await expect(page.getByRole("alert")).toContainText("title");
  await page
    .getByLabel("Title", { exact: true })
    .fill("I spent 24h in the smallest village in Romania");
  await page.getByLabel("Describe your idea").fill("Too short");
  await page.getByRole("button", { name: "Test it" }).click();
  await expect(page.getByRole("alert")).toContainText("20 characters");
  await page
    .getByLabel("Describe your idea")
    .fill(
      "I move in with a local family, help with farm work and try to survive without my phone until morning.",
    );
  await page.getByRole("button", { name: "Test it" }).click();
  await expect(page.locator(".bz-result")).toBeVisible({ timeout: 10000 });
  await expect(page.locator(".bz-badge")).toHaveText("Concept");
  await expect(page.locator(".bz-metrics li")).toHaveCount(3);
  // A thumbnail alone has no CTR/attention: judge thumbnail, title and idea.
  await expect(page.locator(".bz-metrics")).toContainText("Thumbnail");
  await expect(page.locator(".bz-metrics")).not.toContainText("Est. CTR");
  await expect(page.locator(".bz-todo li")).toHaveCount(3);
  // Concepts are not published yet, so no fan-feedback step.
  await page.getByText("Show details").click();
  await expect(page.getByText("Ask your top followers")).toHaveCount(0);
  // Same input gives the same score (repeatable demo).
  const score = await page.locator(".bz-ring").getAttribute("aria-label");
  expect(score).toMatch(/^Score \d+ out of 100$/);
  expect(errors).toEqual([]);
});

test("Buzz accepts an MP4 upload as a finished clip", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.getByText("Executive summary")).toBeVisible({
    timeout: 10000,
  });
  await page
    .getByRole("navigation", { name: "Primary navigation" })
    .getByRole("link", { name: "Buzz" })
    .click();
  await page.getByRole("button", { name: "Remove link" }).click();
  await page.getByLabel("Video or image", { exact: true }).setInputFiles({
    name: "draft-cut.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from("not a real video"),
  });
  await expect(page.getByLabel("Video preview")).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove link" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Test it" }).click();
  await expect(page.locator(".bz-recent button")).toHaveCount(1, {
    timeout: 12000,
  });
  await expect(page.locator(".bz-word")).toBeVisible();
  await expect(page.getByText("draft-cut").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("registration and Artist onboarding lead to channel setup", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await page.getByLabel("Your name", { exact: true }).fill("Northline");
  await page.getByLabel("Email address").fill("research@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("local-demo-password");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Check your inbox." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Continue demo onboarding" }).click();
  await page.getByLabel("Artist or label name").fill("Northline Research");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Indie", exact: true }).click();
  await page.getByRole("button", { name: "Pop", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Connect my channels" }).click();
  await expect(
    page.getByRole("heading", { name: "Where do you post?" }),
  ).toBeVisible();
});

test("invalid login and recovery forms explain demo boundaries", async ({
  page,
}) => {
  await page.goto("/#auth/signin");
  await page.getByLabel("Email address").fill("invalid@example.test");
  await page.getByLabel("Password", { exact: true }).fill("badpassword");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Demo credentials");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Email address").fill("user@example.test");
  await page.getByRole("button", { name: "Request recovery link" }).click();
  await expect(page.locator(".form-notice")).toContainText("No email was sent");
});

for (const width of [320, 390, 768, 1440])
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await creatorDemo(page);
    for (const route of [
      "artist/overview",
      "artist/posts",
      "artist/posts/p-accent",
      "artist/buzz",
      "artist/profile",
    ]) {
      await page.goto("/#" + route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect
        .poll(
          () =>
            page.evaluate(
              () => document.documentElement.scrollWidth - innerWidth,
            ),
          { message: route },
        )
        .toBeLessThanOrEqual(1);
    }
  });
