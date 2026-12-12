import { test, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
async function demo(page: Page, role: "Artist" | "Fan") {
  await page.goto("/");
  await page.getByRole("button", { name: `Explore ${role} demo` }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  if (role === "Artist") {
    await connectDemoChannels(page);
    // Legacy research tests start from the panel experiments workspace.
    await page.goto("/#artist/experiments");
    await expect(page.locator(".experiment-list")).toBeVisible();
  }
}
async function connectDemoChannels(page: Page) {
  await expect(
    page.getByRole("heading", { name: "Where do you post?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Use demo channels" }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.getByText("What people are saying")).toBeVisible({
    timeout: 10000,
  });
}

test("artists connect channels, then use Overview, Posts and HitLab", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await expect(
    page.getByRole("button", { name: /Analyse my channels/ }),
  ).toBeDisabled();
  await page
    .getByLabel("Profile link or handle")
    .fill("https://www.tiktok.com/@ana.popescu");
  await page.getByRole("button", { name: "Add channel" }).click();
  await expect(page.getByText("@ana.popescu", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.getByText("What people are saying")).toBeVisible({
    timeout: 10000,
  });
  await expect(page.locator(".cr-segments").first().locator("li")).toHaveCount(
    3,
  );
  await expect(page.locator(".cr-discussions > li")).toHaveCount(5);
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await nav.getByRole("link", { name: "Posts" }).click();
  await page.getByText("Ordering coffee in every region of Romania").click();
  await expect(page.getByText("Action needed").first()).toBeVisible();
  await nav.getByRole("link", { name: "HitLab" }).click();
  await page.getByLabel("Unlisted clip link").fill("https://youtu.be/demo123");
  await page.getByRole("button", { name: "Run market research" }).click();
  await expect(page.getByText("Who it’s for")).toBeVisible({ timeout: 10000 });
  await page.getByRole("button", { name: /Send to 4 followers/ }).click();
  await expect(page.locator(".cr-stars").first()).toBeVisible({
    timeout: 10000,
  });
  expect(errors).toEqual([]);
});

test("approved brand, creator tabs and no obsolete routes", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await demo(page, "Artist");
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await expect(nav.getByRole("link")).toHaveCount(4);
  for (const tab of ["Overview", "Posts", "HitLab", "Internet Pulse"])
    await expect(nav).toContainText(tab);
  await expect(
    page.getByText(/Clip Factory|Carousel Factory|Distribution|Studio tools/),
  ).toHaveCount(0);
  for (const route of [
    "artist/overview",
    "artist/posts",
    "artist/hitlab",
    "artist/experiments",
    "artist/pulse",
    "artist/audience",
    "artist/quality",
    "artist/simulation",
    "artist/profile",
  ]) {
    await page.goto("/#" + route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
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
  await page
    .getByRole("button", { name: "Create my first experiment" })
    .click();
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

test("experiment builder configures audiences and explicitly launches a demo", async ({
  page,
}) => {
  await demo(page, "Artist");
  await page
    .getByRole("button", { name: "New experiment", exact: true })
    .click();
  await page
    .getByLabel("Experiment title", { exact: true })
    .fill("A real question / demo");
  await page
    .getByLabel("Research objective")
    .fill("Understand which intro inspires listening intent.");
  await page.getByLabel("Variant 1 name").fill("Vocal first");
  await page.getByLabel("Target responses").fill("150");
  await page.getByRole("button", { name: "Review experiment" }).click();
  await expect(
    page.getByRole("heading", { name: "One last look." }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Launch demo experiment" }),
  ).toBeDisabled();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Launch demo experiment" }).click();
  await expect(
    page.getByRole("heading", { name: "Good research takes real responses." }),
  ).toBeVisible();
  await expect(
    page.getByText("No observations have been supplied"),
  ).toBeVisible();
});

test("retention curve seeks real video and reveals supporting evidence", async ({
  page,
}) => {
  await demo(page, "Artist");
  await page
    .getByRole("button", { name: "Open research", exact: true })
    .click();
  await page.waitForFunction(() => {
    const v = document.querySelector("video");
    return v && v.readyState >= 1;
  });
  await page
    .getByRole("button", { name: "Play research video", exact: true })
    .first()
    .click();
  await expect
    .poll(() =>
      page
        .locator("video")
        .evaluate((v) => (v as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(0.1);
  await page
    .getByRole("button", { name: "Pause research video", exact: true })
    .click();
  await page.locator(".retention-event-list button").nth(1).click();
  await expect
    .poll(() =>
      page
        .locator("video")
        .evaluate((v) => (v as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(7.9);
  await expect(page.locator(".advisor-expansion")).toContainText(
    "4 / 40 viewers leave",
  );
  await expect(page.locator(".advisor-expansion")).toContainText(
    "not proof of cause",
  );
  await page.getByLabel("Audience segment").selectOption("indie");
  await expect(page.locator(".retention-chart-footer")).toContainText("n=24");
  await page.locator(".variant-switch button").nth(1).click();
  await expect(page.locator(".retention-chart-footer")).toContainText("n=22");
  await page.getByRole("button", { name: "Ask demo advisor" }).click();
  await expect(page.locator(".advisor-answer")).toContainText("no AI request");
});

test("quality console filters and records reasoned human decisions", async ({
  page,
}) => {
  await demo(page, "Artist");
  await page.getByRole("link", { name: "Quality review", exact: true }).click();
  await page
    .getByRole("button", { name: "Accept response", exact: true })
    .click();
  await page.getByRole("button", { name: "Save review decision" }).click();
  await expect(
    page.locator(".quality-inspector>.row .validation-status"),
  ).toHaveText("Validated");
  await page.getByRole("button", { name: /Decision history/ }).click();
  await expect(page.locator(".decision-history")).toContainText(
    "accepted after human review",
  );
  await page.getByLabel("Quality status filter").selectOption("Invalid");
  await expect(page.locator(".quality-records>button")).toHaveCount(1);
  await page.locator(".quality-records>button").click();
  await expect(page.locator(".quality-inspector")).toContainText("missing");
});

test("invitations select supplied testers and provide a copyable private link", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await demo(page, "Artist");
  await page.getByRole("link", { name: "Audience & invitations" }).click();
  await page.locator(".tester-row input").first().check();
  await page.getByRole("button", { name: "Save invitation draft" }).click();
  await expect(page.locator(".recruitment-selection")).toContainText(
    "No email was sent",
  );
  await page
    .getByRole("button", { name: "Share invitation", exact: true })
    .click();
  await page.getByRole("button", { name: "Copy link", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Copied", exact: true }),
  ).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
    "#invite/demo-after-hours",
  );
});

test("fan journey: playback, neutral feedback, pending validation, milestone and voucher", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await demo(page, "Fan");
  await expect(page.locator(".points-pill")).toContainText("240");
  await page
    .getByRole("button", { name: "Start private test", exact: true })
    .first()
    .click();
  await page.waitForFunction(() => {
    const v = document.querySelector("video");
    return v && v.readyState >= 1;
  });
  await page
    .getByRole("button", { name: "Play assigned media", exact: true })
    .first()
    .click();
  await expect
    .poll(() =>
      page
        .locator("video")
        .evaluate((v) => (v as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(0.1);
  await page.getByRole("button", { name: "Give my feedback" }).click();
  await page.getByRole("button", { name: "C No, not for me" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "E Neutral" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "2", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Your feedback", { exact: true })
    .fill(
      "The introduction felt too long for me, though the vocal was interesting.",
    );
  await page.getByRole("button", { name: "Submit feedback" }).click();
  await expect(page.locator(".receipt-status")).toHaveText("Pending");
  await expect(page.locator(".points-pill")).toContainText("240");
  await page.getByLabel("Receipt demo status").selectOption("Validated");
  await expect(page.locator(".points-pill")).toContainText("340");
  await page.getByRole("button", { name: "View my rewards" }).click();
  await page.getByRole("button", { name: "View demo voucher" }).click();
  await expect(page.locator(".voucher-code")).toHaveText(
    "DEMO — NOT REDEEMABLE",
  );
  await page.getByRole("button", { name: "Save demo voucher" }).click();
  await expect(page.locator(".points-pill")).toContainText("340");
  // Another pending response must preserve the previously confirmed balance.
  await page.goto("/#fan/feedback/after-hours");
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Continue", exact: true }).click();
  }
  await page.getByRole("button", { name: "Submit feedback" }).click();
  await expect(page.locator(".receipt-status")).toHaveText("Pending");
  await expect(page.locator(".points-pill")).toContainText("340");
  expect(errors).toEqual([]);
});

test("fan consent can be withdrawn and guards participation", async ({
  page,
}) => {
  await demo(page, "Fan");
  await page
    .getByRole("navigation", { name: "Primary navigation" })
    .getByRole("link", { name: "Profile" })
    .click();
  await page
    .getByRole("switch", { name: /Research & playback consent/ })
    .uncheck();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await page.goto("/#fan/watch/after-hours");
  await expect(
    page.getByRole("heading", { name: "Your choice comes first." }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Your choice comes first." }),
  ).toBeVisible();
});

test("command palette, role guard, and reduced motion work", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await demo(page, "Fan");
  await page.goto("/#artist/quality");
  await expect(page).toHaveURL(/fan\/discover/);
  await page.keyboard.press("Meta+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Search your workspace").fill("Rewards");
  await page.getByRole("button", { name: "Rewards", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Good opinions deserve good things." }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
  ).toBe(true);
});

for (const width of [320, 375, 390, 768, 1024, 1280, 1440])
  test(`both roles fit ${width}px viewports`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await demo(page, "Artist");
    for (const route of [
      "artist/experiments",
      "artist/new",
      "artist/results/after-hours",
      "artist/quality",
      "artist/audience",
      "artist/pulse",
      "artist/profile",
    ]) {
      await page.goto("/#" + route);
      await expect(
        page.locator(
          (
            {
              "artist/experiments": ".experiment-list",
              "artist/new": ".builder-grid",
              "artist/results/after-hours": ".retention-workspace",
              "artist/quality": ".quality-workspace",
              "artist/audience": ".audience-top",
              "artist/pulse": ".lead-story",
              "artist/profile": ".profile-workspace",
              "fan/discover": ".opportunities-grid",
              "fan/watch/after-hours": ".sandbox-layout",
              "fan/rewards": ".points-balance",
              "fan/activity": ".activity-policy",
              "fan/profile": ".profile-workspace",
            } as Record<string, string>
          )[route],
        ),
      ).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect
        .poll(
          () =>
            page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth,
            ),
          { message: route },
        )
        .toBeLessThanOrEqual(1);
    }
    await page.goto("/");
    await page.getByRole("button", { name: "Explore Fan demo" }).click();
    for (const route of [
      "fan/discover",
      "fan/watch/after-hours",
      "fan/rewards",
      "fan/activity",
      "fan/profile",
    ]) {
      await page.goto("/#" + route);
      await expect(
        page.locator(
          (
            {
              "artist/experiments": ".experiment-list",
              "artist/new": ".builder-grid",
              "artist/results/after-hours": ".retention-workspace",
              "artist/quality": ".quality-workspace",
              "artist/audience": ".audience-top",
              "artist/pulse": ".lead-story",
              "artist/profile": ".profile-workspace",
              "fan/discover": ".opportunities-grid",
              "fan/watch/after-hours": ".sandbox-layout",
              "fan/rewards": ".points-balance",
              "fan/activity": ".activity-policy",
              "fan/profile": ".profile-workspace",
            } as Record<string, string>
          )[route],
        ),
      ).toBeVisible();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect
        .poll(
          () =>
            page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth,
            ),
          { message: route },
        )
        .toBeLessThanOrEqual(1);
    }
  });

test("adaptive trace playback can pause, resume, inspect and reset", async ({
  page,
}) => {
  await demo(page, "Artist");
  await page
    .getByRole("link", { name: "Adaptive simulation", exact: true })
    .click();
  await page.getByLabel("Observation budget").selectOption("300");
  await page.getByLabel("Playback speed").selectOption("4");
  await page
    .getByRole("button", { name: "Run simulation", exact: true })
    .click();
  await expect
    .poll(() => page.locator(".observation-row").count())
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  const count = await page.locator(".observation-row").count();
  await page.waitForTimeout(450);
  expect(await page.locator(".observation-row").count()).toBe(count);
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(
    page.getByText("Playback complete", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset experiment" }).click();
  await expect(page.locator(".observation-row")).toHaveCount(0);
});

test("artists preview local media without uploading it", async ({ page }) => {
  await demo(page, "Artist");
  await page
    .getByRole("button", { name: "New experiment", exact: true })
    .click();
  await page
    .locator('input[type="file"]')
    .setInputFiles("public/media/performance.mp4");
  await expect(page.getByLabel("Variant 4 name")).toHaveValue("performance");
  await page.locator(".builder-variant-preview").last().click();
  await expect(page.getByRole("dialog")).toContainText(
    "No upload or processing has occurred",
  );
  await page.waitForFunction(() => {
    const v = document.querySelector(
      ".uploaded-video-preview",
    ) as HTMLVideoElement;
    return v && v.readyState >= 1 && v.duration > 0;
  });
});

test("existing image sequences support preview navigation and feedback", async ({
  page,
}) => {
  await demo(page, "Fan");
  await page.goto("/#fan/watch/visual-story");
  await expect(
    page.getByRole("button", { name: "Next artwork" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next artwork" }).click();
  await expect(page.locator(".research-image-sequence")).toContainText("2 / 3");
  await page.getByRole("button", { name: "Give my feedback" }).click();
  await expect(
    page.getByRole("heading", { name: "Would you listen to the full song?" }),
  ).toBeVisible();
});

test("Fan registration collects explicit research consent", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Fan or tester/ }).click();
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await page.getByLabel("Your name", { exact: true }).fill("Jamie");
  await page.getByLabel("Email address").fill("fan@example.test");
  await page.getByLabel("Password", { exact: true }).fill("demo-participant");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue demo onboarding" }).click();
  await page.getByLabel("Display name", { exact: true }).fill("Jamie");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const consent = page.getByRole("checkbox", {
    name: /I consent to audience research/,
  });
  await expect(consent).not.toBeChecked();
  await consent.check();
  await page.getByRole("button", { name: "Find my first listen" }).click();
  await expect(page.locator(".opportunities-grid")).toBeVisible();
});
