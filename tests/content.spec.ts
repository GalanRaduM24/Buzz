import { expect, test } from "@playwright/test";
import type { Route } from "@playwright/test";

const generatedAt = new Date().toISOString();
const channel = {
  id: "channel-metric",
  platform: "youtube",
  handle: "metricartist",
  url: "https://www.youtube.com/@metricartist",
  followers: 0,
};
const json = (route: Route, data: unknown) =>
  route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ mode: "live", data }),
  });

test("LIVE Content shows persisted metrics, filters, comparisons and grounded guidance", async ({
  page,
}) => {
  const now = Date.now();
  const video = (
    id: string,
    title: string,
    daysAgo: number,
    views: number,
    likes: number | null,
    comments: number,
  ) => ({
    id,
    title,
    publishedAt: new Date(now - daysAgo * 86_400_000).toISOString(),
    url: `https://www.youtube.com/watch?v=${id}`,
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    views,
    likes,
    comments,
    durationSec: 180,
    platform: "youtube",
    format: "video",
    formatNote: "Video format",
    source: "YouTube Data API v3",
    sourceKind: "live",
    collectedAt: generatedAt,
  });
  const posts = [
    video("aaaaaaaaaaa", "Video A · oldest", 25, 100, null, 1),
    video("bbbbbbbbbbb", "Video B · breakout", 20, 300, 50, 8),
    video("ccccccccccc", "Video C · discussion", 14, 200, 20, 40),
    video("ddddddddddd", "Video D · recent", 2, 50, 5, 0),
  ];
  const report = {
    status: "ok",
    meta: {
      provider: "gemini",
      model: "test-model",
      generatedAt,
      seconds: 1,
    },
    overview: {
      name: "Metric Artist",
      role: "musician",
      asOf: generatedAt,
      channels: [
        {
          platform: "youtube",
          handle: "metricartist",
          followers: 1200,
          source: "YouTube Data API v3",
        },
      ],
      mainAudience: [],
      emergingAudience: [],
      discussions: [],
      views: [],
      viewsNote: "No monthly snapshots.",
      reactions: [],
      reactionsNote: "No measured comment sample.",
      conclusion: "The collected posts show different view counts.",
      tips: [
        {
          title: "Test a follow-up to the breakout video",
          detail: "The breakout video exceeded this talent's earlier median.",
          priority: "medium",
        },
      ],
      sources: [],
    },
    posts: [],
  };
  let insightCalls = 0;
  const collectionHandles: string[] = [];

  await page.route("**/api/live/health", (route) =>
    json(route, {
      status: "ok",
      gemini: "configured",
      models: ["test-model"],
      studio: {
        provider: "gemini",
        configured: true,
        model: "test-model",
      },
    }),
  );
  await page.route("**/api/live/session", (route) =>
    json(route, {
      id: "live-content-test",
      displayName: "Metric Artist",
      role: "creator",
      seeded: false,
    }),
  );
  await page.route("**/api/live/talents", (route) =>
    json(route, {
      talents: [
        {
          id: "metric-artist-id",
          name: "Metric Artist",
          channels: [channel],
        },
      ],
    }),
  );
  await page.route("**/api/live/data/creator", (route) => {
    const body = route.request().postDataJSON() as {
      channels: { handle: string }[];
      days?: number | null;
    };
    const days = body.days ?? null;
    const periodPosts =
      days !== null
        ? posts.filter(
            (post) => Date.parse(post.publishedAt) >= now - days * 86_400_000,
          )
        : posts;
    collectionHandles.push(...body.channels.map((item) => item.handle));
    return json(route, {
      talent: {
        id: "metric-artist-id",
        name: "Metric Artist",
        origin: "connected",
      },
      period: body.days ?? null,
      accounts: [
        {
          ...channel,
          collected_at: generatedAt,
          metrics: {
            title: "Metric Artist",
            subscribers: 1200,
            views: 650,
            videos: periodPosts.length,
            source: "YouTube Data API v3",
            sourceKind: "live",
            collectedAt: generatedAt,
          },
        },
      ],
      posts: periodPosts,
      sync: {
        status: "complete",
        complete: true,
        lastSuccessAt: generatedAt,
        lastAttemptAt: generatedAt,
        cursors: {},
        errors: [],
        unavailable: 0,
      },
      history: [],
      roster: { status: "imported", imported: 37 },
      insights: insightCalls ? report : null,
    });
  });
  await page.route("**/api/live/studio/creator**", (route) => {
    insightCalls++;
    return json(route, report);
  });

  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await page
    .getByLabel("Profile link or handle")
    .fill("https://www.youtube.com/@metricartist");
  await page.getByRole("button", { name: "Add channel" }).click();
  await page.getByRole("button", { name: /Analyse my channels/ }).click();
  await expect(page.getByRole("heading", { name: "Summary" })).toBeVisible();
  await page.getByRole("radio", { name: "LIVE", exact: true }).click();
  await page.getByLabel("Access token").fill("content-test-token");
  await page
    .getByRole("button", { name: "Sign in to LIVE", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Summary", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Primary navigation" })
    .getByRole("link", { name: "Content" })
    .click();
  const rows = page.locator(".ns-post-table > li");
  await expect(rows).toHaveCount(4);
  expect(collectionHandles.length).toBeGreaterThan(0);
  expect(collectionHandles.every((handle) => handle === "metricartist")).toBe(
    true,
  );
  await expect(rows.first().locator("time")).toHaveAttribute(
    "datetime",
    /^\d{4}-\d{2}-\d{2}T/,
  );
  await expect(page.locator(".ns-post-table")).toContainText(
    "Unavailable likes",
  );
  await expect(page.locator(".ns-post-table")).toContainText("40 comments");
  await expect(rows.filter({ hasText: "Video C · discussion" })).toContainText(
    /At median.*n=2/,
  );

  await page.getByLabel("Search posts and themes").fill("Video B");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Video B · breakout");
  await page.getByLabel("Search posts and themes").fill("");

  const sort = page.getByLabel("Sort content");
  await sort.selectOption("views");
  await expect(rows.first()).toContainText("Video B · breakout");
  await sort.selectOption("likes");
  await expect(rows.first()).toContainText("Video B · breakout");
  await sort.selectOption("comments");
  await expect(rows.first()).toContainText("Video C · discussion");
  await page
    .locator(".ns-post-table > li")
    .filter({ hasText: "Video B · breakout" })
    .getByRole("link")
    .click();
  const detail = page.getByRole("complementary", { name: "Content detail" });
  await expect(detail).toContainText("Top-performing");
  await expect(detail).toContainText("3.0× median");
  await page.getByRole("link", { name: "Close content detail" }).click();

  await page
    .locator(".ns-post-table > li")
    .filter({ hasText: "Video D · recent" })
    .getByRole("link")
    .click();
  await expect(detail).toContainText("Underperforming");
  await expect(detail).toContainText("0.3× median");
  await expect(detail).toContainText("50 views · 5 likes · 0 comments");
  await page.getByRole("link", { name: "Close content detail" }).click();

  await page.getByLabel("Global date range").selectOption("7d");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Video D · recent");
  const generateInsights = page.getByRole("button", {
    name: "Generate AI insights",
    exact: true,
  });
  if (await generateInsights.count()) await generateInsights.click();
  await expect(
    page.getByRole("heading", { name: "Recommendations", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Test a follow-up to the breakout video", { exact: true }),
  ).toBeVisible();
  expect(insightCalls).toBe(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rows.first().locator(".ns-post-engagement")).toBeVisible();
  const horizontalOverflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(horizontalOverflow).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});
