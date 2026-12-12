import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";

type Call = "analyzeCreator" | "listPosts" | "testIdea";
const setFailing = (page: Page, call: Call | null) =>
  page.evaluate((c) => {
    (window as unknown as { failing: Call | null }).failing = c;
  }, call);

/** Opens channel setup with a creatorApi whose calls can be made to fail. */
async function openSetup(page: Page) {
  await page.route("**/src/creator/api.ts*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()) +
        `
for (const name of ["analyzeCreator", "listPosts", "testIdea"]) {
  const real = creatorApi[name];
  creatorApi[name] = (...args) =>
    window.failing === name
      ? Promise.reject(new Error("Simulated outage"))
      : real(...args);
}`,
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Try the demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Where do you post?" }),
  ).toBeVisible();
}
async function addChannel(page: Page, value: string) {
  await page.getByLabel("Profile link or handle").fill(value);
  await page.getByRole("button", { name: "Add channel" }).click();
}
async function fillIdea(page: Page, title: string, text: string) {
  await page.getByLabel("The idea, in 2 or 3 sentences").fill(text);
  await page.getByLabel("Title").fill(title);
}
async function runIdea(page: Page) {
  await page.getByRole("button", { name: "Test this idea" }).click();
  await expect(page.locator(".cr-verdict")).toBeVisible({ timeout: 10000 });
}
const score = (page: Page) =>
  page.locator(".cr-verdict .cr-score strong").innerText();
const analyse = (page: Page) =>
  page.getByRole("button", { name: /Analyse my channels|re-analyse/ }).click();
const overviewTitle = (page: Page, name: string) =>
  expect(page.getByRole("heading", { level: 1, name })).toBeVisible({
    timeout: 15000,
  });
const profileName = (page: Page) =>
  page.locator(".profile-menu-trigger > span").nth(1);

test("channel links must point to a profile", async ({ page }) => {
  await openSetup(page);
  for (const [value, message] of [
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "isn’t a profile"],
    ["https://youtu.be/dQw4w9WgXcQ", "isn’t a profile"],
    ["https://www.youtube.com/shorts/abc123", "isn’t a profile"],
    ["https://www.instagram.com/p/Cxyz123/", "isn’t a profile"],
    ["https://www.tiktok.com/@ana/video/7301", "isn’t a profile"],
    ["https://x.com/ana/status/123", "isn’t a profile"],
    ["https://vm.tiktok.com/ZMabc/", "isn’t a profile"],
    ["https://x.com", "isn’t a profile"],
    ["https://www.linkedin.com/in/ana-popescu", "can’t read that site"],
    ["https://netflix.com/ana", "can’t read that site"],
    ["netflix.com", "can’t read that site"],
    ["two words", "Paste a profile link"],
  ]) {
    await addChannel(page, value);
    await expect(page.getByRole("alert"), value).toContainText(message);
  }
  await expect(page.locator(".cr-channel-list > li")).toHaveCount(1); // empty row
  for (const [value, url] of [
    ["https://www.tiktok.com/@ana.popescu?lang=ro", "tiktok.com/@ana.popescu"],
    ["youtube.com/@ana/videos", "youtube.com/@ana"],
    ["https://www.youtube.com/channel/UCabc123", "youtube.com/channel/UCabc"],
    ["https://twitter.com/ana_p", "x.com/ana_p"],
    ["https://m.facebook.com/ana.page/", "facebook.com/ana.page"],
    ["twitch.tv/ana", "twitch.tv/ana"],
    ["@ana.ro", "twitch.tv/ana.ro"],
  ]) {
    await addChannel(page, value);
    await expect(
      page.locator(".cr-channel-list > li").last(),
      value,
    ).toContainText(url);
  }
});

test("a creator without posts gets an empty state, not a skeleton", async ({
  page,
}) => {
  await openSetup(page);
  await addChannel(page, "https://x.com/selly");
  await analyse(page);
  await overviewTitle(page, "Selly");
  await page.goto("/#artist/posts");
  await expect(
    page.getByRole("heading", { name: "No posts yet." }),
  ).toBeVisible();
  await expect(page.getByText(/no posts on X \(@selly\)/)).toBeVisible();
  await expect(page.locator(".skeleton")).toHaveCount(0);
  await page.getByRole("button", { name: "Add a channel" }).click();
  await expect(page).toHaveURL(/artist\/channels/);
});

test("changing channels during a refresh never shows the old creator", async ({
  page,
}) => {
  await openSetup(page);
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await analyse(page);
  await overviewTitle(page, "Selly");
  await page.getByRole("button", { name: "Refresh" }).click();
  await page.locator(".profile-menu-trigger").click();
  await page.getByRole("button", { name: "Your channels" }).click();
  for (const platform of ["YouTube", "Instagram", "TikTok"])
    await page
      .getByRole("button", { name: `Remove @selly on ${platform}` })
      .click();
  await addChannel(page, "https://www.tiktok.com/@ana.popescu");
  await analyse(page);
  await overviewTitle(page, "Ana Popescu");
  await expect(profileName(page)).toHaveText("Ana Popescu");
  // Outlast the abandoned refresh before checking again.
  await page.waitForTimeout(3500);
  await overviewTitle(page, "Ana Popescu");
});

test("the profile name survives a reload", async ({ page }) => {
  await openSetup(page);
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await analyse(page);
  await overviewTitle(page, "Selly");
  await expect(profileName(page)).toHaveText("Selly");
  await page.reload();
  await expect(profileName(page)).toHaveText("Selly");
});

test("failed requests explain themselves and can be retried", async ({
  page,
}) => {
  await openSetup(page);
  await setFailing(page, "analyzeCreator");
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await analyse(page);
  await expect(page.getByRole("alert")).toContainText(
    "We couldn’t read your audience.",
  );
  await setFailing(page, null);
  await page.getByRole("button", { name: "Try again" }).click();
  await overviewTitle(page, "Selly");

  // A failed refresh keeps the overview that is already there.
  await setFailing(page, "analyzeCreator");
  await page.getByRole("button", { name: "Refresh" }).click();
  await expect(page.getByRole("alert")).toContainText("Refresh failed.");
  await expect(page.locator(".cr-voices")).toBeVisible();

  await setFailing(page, "listPosts");
  await page.goto("/#artist/channels");
  await analyse(page);
  await setFailing(page, "listPosts");
  await expect(page.getByRole("alert")).toContainText(
    "We couldn’t load your comments.",
    { timeout: 15000 },
  );
  await page.goto("/#artist/posts");
  await expect(page.getByRole("alert")).toContainText(
    "We couldn’t load your posts.",
  );
  await page.goto("/#artist/posts/p-accent");
  await expect(page.getByRole("alert")).toContainText(
    "We couldn’t load this post.",
  );
  await setFailing(page, null);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".cr-advice-card")).toBeVisible();

  await page.goto("/#artist/hitlab");
  await setFailing(page, "testIdea");
  await fillIdea(page, "My title", "A short clip about my day.");
  await page.getByRole("button", { name: "Test this idea" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "We couldn’t test this idea.",
  );
  await expect(page.getByLabel("Title")).toHaveValue("My title");
  await setFailing(page, null);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".cr-verdict")).toBeVisible({ timeout: 10000 });
});

test("an alert opens an editable draft that is marked as a sample", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await openSetup(page);
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await analyse(page);
  await page.goto("/#artist/posts/p-accent");
  await page.getByRole("button", { name: "Draft a pinned reply" }).click();
  const dialog = page.getByRole("dialog", { name: "Pinned reply" });
  await expect(dialog).toContainText("Sample text · not posted anywhere");
  const draft = dialog.getByLabel("Your draft");
  await expect(draft).toHaveValue(/Safety of minors at the festival/);
  await draft.fill("My own reply");
  await dialog.getByRole("button", { name: "Copy draft" }).click();
  await expect(page.getByText("Nothing was posted.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "My own reply",
  );
});

test("the answer depends on the idea and quotes the creator’s own comments", async ({
  page,
}) => {
  await openSetup(page);
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await analyse(page);
  await overviewTitle(page, "Selly");
  await page.goto("/#artist/hitlab");
  await fillIdea(page, "My bank app", "A sponsored video about a bank app.");
  await runIdea(page);
  await expect(page.locator(".cr-verdict h2")).toHaveText("My bank app");
  const objections = page.locator(".cr-voice.annoys");
  await expect(objections).toContainText("Viewers tired of ads");
  await expect(objections).toContainText("iar reclama...");
  const sponsored = Number(await score(page));

  // Editing replaces the same version instead of adding one.
  await page.getByRole("button", { name: "Edit idea" }).click();
  await fillIdea(page, "Voi alegeți", "Viewers vote for the polygraph guests.");
  await page.getByRole("button", { name: "Test again" }).click();
  await expect(objections).toContainText("Nothing in your comments speaks", {
    timeout: 10000,
  });
  expect(Number(await score(page))).toBeGreaterThan(sponsored + 20);
  await expect(
    page.getByRole("button", { name: /^Version [ABC]/ }),
  ).toHaveCount(1);
});

test("comparing recommends the version with the best score", async ({
  page,
}) => {
  await openSetup(page);
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await analyse(page);
  await overviewTitle(page, "Selly");
  await page.goto("/#artist/compare");
  await expect(page.getByText("Nothing to compare yet.")).toBeVisible();
  await page.getByRole("button", { name: "Test an idea" }).click();
  const scores: number[] = [];
  for (const version of ["A", "B", "C"]) {
    if (version !== "A")
      await page
        .getByRole("button", { name: `Add version ${version}` })
        .click();
    await page.getByRole("button", { name: "Use an example" }).click();
    await runIdea(page);
    scores.push(Number(await score(page)));
  }
  expect(new Set(scores).size).toBe(3);
  await page.getByRole("button", { name: "Compare versions" }).click();
  const best = "ABC"[scores.indexOf(Math.max(...scores))];
  const pick = page.locator(".cr-pick");
  await expect(pick).toContainText(`Go with version ${best}`);
  await expect(pick).toContainText("One thing to improve");
  await expect(page.locator(".cr-compare > section")).toHaveCount(3);

  // A new idea keeps the tested versions until it is tested itself.
  await page.getByRole("button", { name: "Start a new idea" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".cr-verdict")).toBeVisible();
  await page.goto("/#artist/overview");
  await page
    .getByRole("button", { name: /^Test this/ })
    .first()
    .click();
  await expect(page.getByLabel("Title")).not.toHaveValue("");
  await runIdea(page);
  await expect(
    page.getByRole("button", { name: /^Version [ABC]/ }),
  ).toHaveCount(1);
});

test("a post that viewers want more of starts a follow-up idea", async ({
  page,
}) => {
  await openSetup(page);
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await analyse(page);
  await overviewTitle(page, "Selly");
  await page.getByRole("link", { name: /BIE vs. ALIN: TESTUL/ }).click();
  await page.getByRole("button", { name: "Test a follow-up" }).click();
  await expect(page.getByLabel("The idea, in 2 or 3 sentences")).toHaveValue(
    /urmatorul la poligraf sa fie Smiley/,
  );
});
