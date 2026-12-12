import { test, expect } from "@playwright/test";
import type { Page, Route } from "@playwright/test";

// Focused checks for the refined product: creator intelligence, LIVE
// adapter honesty, Sandbox media sync, bounty lifecycle, wallet, empty
// states, mobile layout and the preserved original demo.

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function creatorDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await page.getByRole("button", { name: /Use demo channels/ }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.getByText("Executive summary")).toBeVisible({
    timeout: 10000,
  });
}

async function fanDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Fan demo" }).click();
  await expect(page.locator(".hl-bounty-grid")).toBeVisible();
}

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });

test("creator reaches every workspace from the horizontal navigation", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await creatorDemo(page);
  await expect(page.getByText("Demo data").first()).toBeVisible();
  await expect(page.locator(".hl-main-audience > li")).toHaveCount(3);
  await expect(page.locator(".hl-discussions > li")).toHaveCount(5);
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  for (const [tab, marker] of [
    ["Posts", ".hl-feed"],
    ["Buzz", ".hl-composer"],
    ["Pulse", ".hl-pulse-query"],
    ["Bounties", ".hl-creator-bounties"],
    ["Overview", ".hl-metrics"],
  ]) {
    await nav.getByRole("link", { name: tab }).click();
    await expect(page.locator(marker)).toBeVisible();
    await expect(nav.getByRole("link", { name: tab })).toHaveAttribute(
      "aria-current",
      "page",
    );
  }
  // Posts: status filter narrows the feed, detail shows a real action.
  await nav.getByRole("link", { name: "Posts" }).click();
  await page.getByRole("button", { name: /^Critical/ }).click();
  await expect(page.locator(".hl-feed > li")).toHaveCount(1);
  await page.locator(".hl-post").first().click();
  await page
    .getByRole("button", { name: /Draft (a pinned reply|an apology)/ })
    .click();
  await expect(page.getByRole("dialog")).toContainText("template");
  // Results never borrow another experiment's statistics.
  await page.goto("/#artist/results/summer");
  await expect(page.getByText("no analytics have been supplied")).toBeVisible();
  expect(errors).toEqual([]);
});

test("LIVE mode shows provider errors without demo fallback, then real results", async ({
  page,
}) => {
  let fail = true;
  let polls = 0;
  const ok = (route: Route, data: unknown, status = 200) =>
    json(route, status, { mode: "live", data });
  const now = new Date().toISOString();
  const job = (status: string, extra: object = {}) => ({
    id: "job-1",
    kind: "creator",
    status,
    createdAt: now,
    updatedAt: now,
    output: null,
    error: null,
    ...extra,
  });
  const claim = (statement: string) => ({
    statement,
    kind: "observed",
    evidence: { sourceIds: ["s1"], commentIds: [], detail: "Cited source" },
  });
  await page.route("**/api/live/**", (route) => {
    const path = new URL(route.request().url()).pathname.replace(
      "/api/live",
      "",
    );
    if (path === "/health")
      return ok(route, {
        status: "ok",
        gemini: "configured",
        models: ["gemini-test"],
      });
    if (path === "/session")
      return ok(route, {
        id: "u1",
        displayName: "Live Creator",
        role: "creator",
        seeded: false,
      });
    if (path === "/creators/analyze")
      return fail
        ? json(route, 503, {
            mode: "live",
            error: {
              code: "GEMINI_ACCESS",
              message: "Gemini account access is unavailable.",
            },
          })
        : ok(route, job("queued"), 202);
    if (path === "/jobs/job-1") {
      polls++;
      return ok(
        route,
        polls < 2
          ? job("running")
          : job("succeeded", {
              output: {
                provenance: "live",
                models: ["gemini-test"],
                generatedAt: now,
                grounding: "google_search",
                sources: [
                  {
                    id: "s1",
                    url: "https://example.com/a",
                    title: "Example source",
                    retrievedAt: now,
                    origin: "google_search",
                  },
                ],
                result: {
                  status: "analyzed",
                  identity: claim("A creator known for live sessions."),
                  executiveSummary: "Live conclusion from Gemini.",
                  story: [],
                  reaction: [],
                  narratives: [claim("Fans want longer sets.")],
                  momentum: [],
                  signals: [],
                  principalAudiences: [claim("Indie listeners in Romania.")],
                  growthAudiences: [],
                  historicalPerformance: [],
                  competitiveResearch: [],
                  marketOpportunities: [],
                  recommendations: [],
                  limitations: [],
                },
              },
            }),
      );
    }
    if (path === "/assets")
      return ok(
        route,
        {
          id: "a1",
          name: "clip.mp4",
          mimeType: "video/mp4",
          durationSeconds: 11,
          sizeBytes: 1000,
          seeded: false,
        },
        201,
      );
    if (path === "/hitlab/analyze")
      return ok(
        route,
        {
          ...job("failed"),
          id: "job-2",
          kind: "hitlab",
          error: {
            code: "GEMINI_FAILED",
            message: "Gemini could not complete this request.",
          },
        },
        202,
      );
    return json(route, 404, {
      mode: "live",
      error: { code: "NOT_FOUND", message: "Not found" },
    });
  });
  await page.goto("/");
  await page.getByRole("radio", { name: "LIVE" }).click();
  await page.getByLabel("Access token").fill("test-token");
  await page.getByRole("button", { name: "Sign in to LIVE" }).click();
  await page
    .getByLabel("Profile link or handle")
    .fill("https://www.youtube.com/@livecreator");
  await page.getByRole("button", { name: "Add channel" }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.getByText("Analysis provider error")).toBeVisible();
  await expect(
    page.getByText(/Gemini account access is unavailable/),
  ).toBeVisible();
  // No fabricated success: nothing from the demo persona appears in LIVE.
  await expect(page.getByText("Executive summary")).toHaveCount(0);
  await expect(page.getByText("Selly")).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Retry analysis" }).click();
  await expect(page.getByText("Live conclusion from Gemini.")).toBeVisible({
    timeout: 10000,
  });
  await expect(page.locator(".hl-identity .hl-prov")).toHaveText("Observed");
  await expect(page.getByText("Indie listeners in Romania.")).toBeVisible();

  // Sandbox: a failed live analysis keeps the creator's inputs.
  await page.goto("/#artist/hitlab");
  await page.getByRole("button", { name: "Use sample clip" }).click();
  await page
    .getByLabel("What do you want to learn?")
    .fill("Does the hook work?");
  await page.getByRole("button", { name: "Analyse" }).click();
  await expect(
    page.getByText(/Gemini could not complete this request/),
  ).toBeVisible();
  await expect(page.getByLabel("What do you want to learn?")).toHaveValue(
    "Does the hook work?",
  );
  await expect(
    page.getByRole("button", { name: "Retry analysis" }),
  ).toBeVisible();
});

test("Sandbox previews uploaded media and observations seek the player", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await creatorDemo(page);
  await page.goto("/#artist/hitlab");
  await page.getByRole("button", { name: "Remove" }).click();
  await page
    .locator('input[type="file"]')
    .setInputFiles("public/media/performance.mp4");
  await page.waitForFunction(() => {
    const v = document.querySelector(".hl-preview video") as HTMLVideoElement;
    return v && v.readyState >= 1 && v.duration > 0;
  });
  await page
    .getByRole("button", { name: "Will the opening hold my audience?" })
    .click();
  await page.getByRole("button", { name: "Analyse" }).click();
  await expect(
    page.getByText("Demo progress, not a real analysis"),
  ).toBeVisible();
  await expect(page.locator(".hl-obs li")).not.toHaveCount(0, {
    timeout: 10000,
  });
  await expect(
    page.getByText("Predicted attention (hypothesis)"),
  ).toBeVisible();
  await expect(page.getByText("No measured retention yet")).toBeVisible();
  const target = page.locator(".hl-obs button").nth(2);
  const stamp = (await target.locator("code").innerText()).split(":");
  const seconds = Number(stamp[0]) * 60 + Number(stamp[1]);
  await target.click();
  await expect
    .poll(() =>
      page
        .locator(".hl-ws-player video")
        .evaluate((v) => (v as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThanOrEqual(seconds - 0.5);
  await page
    .getByRole("button", { name: /Create audience experiment/ })
    .click();
  await expect(page.getByRole("heading", { name: "New bounty" })).toBeVisible();
  await expect(page.locator(".hl-budget strong")).toHaveText("1,600 pts");
  await page.getByLabel("Participants", { exact: true }).fill("25");
  await expect(page.locator(".hl-budget strong")).toHaveText("1,000 pts");
  expect(errors).toEqual([]);
});

test("fan claims a bounty and submits neutral feedback without early points", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await fanDemo(page);
  await expect(page.locator(".points-pill")).toContainText("240");
  // Unavailable states are explained.
  await expect(
    page.getByText("All slots have been claimed.").first(),
  ).toBeVisible();
  await page.getByRole("button", { name: /After Hours/ }).click();
  await page.getByRole("button", { name: "Claim this bounty" }).click();
  await expect(
    page.getByRole("button", { name: "Claim and start" }),
  ).toBeDisabled();
  await page.getByRole("checkbox", { name: /I confirm I meet/ }).check();
  await page.getByRole("button", { name: "Claim and start" }).click();
  await expect(page.locator(".hl-task video")).toBeVisible();
  await page.getByRole("button", { name: /questions/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("alert")).toContainText("Choose an answer");
  await page.getByRole("radio", { name: "No", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Bored" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: "1", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page
    .getByRole("textbox")
    .fill("Not for me: the intro drags and the cut at six seconds is abrupt.");
  await page.getByRole("button", { name: "Submit review" }).click();
  await expect(
    page.getByRole("heading", { name: "Your review is in." }),
  ).toBeVisible();
  await expect(page.locator(".hl-points.pending")).toContainText("40 pts");
  await expect(page.locator(".points-pill")).toContainText("240");
  expect(errors).toEqual([]);
});

test("creator review decision updates the fan's status and wallet", async ({
  page,
}) => {
  await fanDemo(page);
  await page.getByRole("button", { name: /Three frames/ }).click();
  await page.getByRole("button", { name: "Claim this bounty" }).click();
  await expect(
    page.getByRole("button", { name: "Claim and start" }),
  ).toBeDisabled();
  await page.getByRole("checkbox", { name: /I confirm I meet/ }).check();
  await page.getByRole("button", { name: "Claim and start" }).click();
  await page.getByRole("button", { name: /questions/ }).click();
  await page.getByRole("radio", { name: "Yes", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Calm" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: "3", exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page
    .getByRole("textbox")
    .fill("The second frame with the crowd is the one I remember most.");
  await page.getByRole("button", { name: "Submit review" }).click();
  await expect(
    page.getByRole("heading", { name: "Your review is in." }),
  ).toBeVisible();

  // Same demo backend, creator side.
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: /Switch to Creator demo/ }).click();
  await page.getByRole("button", { name: /Use demo channels/ }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await page.goto("/#artist/quality");
  await page.getByRole("button", { name: /You \(demo fan\)/ }).click();
  await expect(page.locator(".hl-inspector")).toContainText("crowd");
  await page.getByRole("button", { name: "Accept", exact: true }).click();
  await page.getByRole("button", { name: "Save decision" }).click();
  await expect(page.locator(".hl-inspector .hl-astatus")).toHaveText(
    "Approved",
  );

  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("button", { name: /Switch to Fan demo/ }).click();
  await expect(page.locator(".points-pill")).toContainText("270");
  await page.goto("/#fan/activity");
  await page
    .getByRole("group", { name: "Filter activity" })
    .getByRole("button", { name: /^Approved/ })
    .click();
  await expect(page.locator(".hl-rows").first()).toContainText("Three frames");
  await page.goto("/#fan/rewards");
  await expect(page.locator(".hl-ledger").first()).toContainText(
    "Validated review · Three frames",
  );
  // Redeem, then the insufficient state appears for the next reward.
  await page.getByRole("button", { name: "Redeem" }).first().click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page.locator(".hl-ticket code")).toContainText("DEMO-");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator(".points-pill")).toContainText("70");
  await expect(page.getByText(/more pts/).first()).toBeVisible();
});

test("fresh accounts get empty states instead of crashes", async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto("/");
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await page.getByLabel("Your name", { exact: true }).fill("New Creator");
  await page.getByLabel("Email address").fill("new@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("local-demo-password");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue demo onboarding" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Indie", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", { name: "Create my first experiment" })
    .click();
  // Lookalike hosts are rejected.
  await page
    .getByLabel("Profile link or handle")
    .fill("https://netflix.com/someone");
  await page.getByRole("button", { name: "Add channel" }).click();
  await expect(page.getByRole("alert")).toContainText("supported platform");
  await page
    .getByLabel("Profile link or handle")
    .fill("https://www.youtube.com/@newcreator");
  await page.getByRole("button", { name: "Add channel" }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  // A real creator is never shown sample data: without the studio server
  // the overview explains how to configure it.
  await expect(page.getByText(/npm run live/)).toBeVisible({
    timeout: 10000,
  });
  await expect(page.getByText("Executive summary")).toHaveCount(0);
  await page.goto("/#artist/audience");
  await expect(
    page.getByRole("heading", { name: "No experiments yet." }),
  ).toBeVisible();
  await page.goto("/#artist/hitlab");
  await expect(page.getByText("Drop a video here")).toBeVisible();
  await page.goto("/#artist/results/summer");
  await expect(
    page.getByText("This experiment isn’t in your workspace."),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

for (const width of [390, 375])
  test(`no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await creatorDemo(page);
    for (const route of [
      "artist/overview",
      "artist/posts",
      "artist/posts/p-accent",
      "artist/hitlab",
      "artist/pulse",
      "artist/bounties",
      "artist/bounties/new",
      "artist/quality",
    ]) {
      await page.goto("/#" + route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect.poll(overflow, { message: route }).toBeLessThanOrEqual(1);
    }
    await fanDemo(page);
    for (const route of [
      "fan/discover",
      "fan/bounty/b-after-hours",
      "fan/activity",
      "fan/rewards",
      "fan/profile",
    ]) {
      await page.goto("/#" + route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect.poll(overflow, { message: route }).toBeLessThanOrEqual(1);
    }
    await expect(
      page.getByRole("navigation", { name: "Mobile navigation" }),
    ).toBeVisible();
  });
