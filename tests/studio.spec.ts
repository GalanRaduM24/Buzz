import { test, expect } from "@playwright/test";
import type { Page, Route } from "@playwright/test";

// These optional read-only panels are unrelated to inference contract tests.
// Individual tests install more specific overrides after this baseline.
test.beforeEach(async ({ page }) => {
  await page.route("**/api/live/talents", (route) =>
    json(route, 200, { talents: [] }),
  );
  await page.route("**/api/live/studio/analyses", (route) =>
    json(route, 200, { analyses: [] }),
  );
  await page.route("**/api/live/experiments", (route) => json(route, 200, []));
  await page.route("**/api/live/wallet", (route) =>
    json(route, 200, {
      role: "creator",
      budgetPoints: 0,
      reservedPoints: 0,
      awardedPoints: 0,
      availablePoints: 0,
    }),
  );
});

// The studio LLM is stubbed at the HTTP boundary with a payload in the exact
// server contract (server/studio/schema.mjs), so these tests check the
// mapping and the "no sample data for real creators" rule without API keys.
const meta = {
  provider: "claude",
  model: "claude-sonnet-5-5",
  generatedAt: "2026-12-12T10:00:00.000Z",
  seconds: 74,
};
const seg = (name: string, share: number | null, growth: number | null) => ({
  name,
  kind: "estimate",
  share,
  growth,
  detail: `${name} detail.`,
  platforms: ["youtube"],
});
const report = {
  status: "ok",
  meta,
  overview: {
    name: "Real Creator",
    role: "Romanian musician",
    asOf: "12 Dec 2026",
    channels: [
      {
        platform: "youtube",
        handle: "realcreator",
        followers: 1_234_000,
        source: "vidIQ",
      },
    ],
    mainAudience: [
      seg("Students", 40, 5),
      seg("Commuters", 25, null),
      seg("Parents", 10, -2),
    ],
    emergingAudience: [seg("Diaspora", null, 30), seg("Gamers", null, 12)],
    discussions: [
      {
        title: "New album announced",
        summary: "Fans reacted well to the announcement.",
        sentiment: "positive",
        sources: ["Example News"],
        link: {
          label: "Read on Example News",
          url: "https://example.com/album",
        },
      },
    ],
    views: [
      { month: "Oct", platform: "youtube", views: 5_000_000 },
      { month: "Nov", platform: "youtube", views: 6_000_000 },
    ],
    viewsNote: "YouTube monthly views (vidIQ).",
    reactions: [
      { month: "Oct", positive: 60, mixed: 25, negative: 15, event: "Tour" },
      { month: "Nov", positive: 70, mixed: 20, negative: 10, event: null },
    ],
    reactionsNote: "Tone of comments and coverage, AI estimate.",
    conclusion: "Growing steadily on YouTube.",
    tips: [
      {
        title: "Release a teaser",
        detail: "Before the album.",
        priority: "high",
      },
    ],
    sources: [{ label: "vidIQ", url: "https://vidiq.com/" }],
  },
  posts: [
    {
      platform: "youtube",
      title: "Official video: Real Song",
      url: "https://www.youtube.com/watch?v=abcdefghijk",
      publishedAt: "2026-12-01",
      durationSec: 210,
      views: 900_000,
      likes: 40_000,
      comments: 3_000,
      sentiment: { positive: 80, neutral: 15, negative: 5 },
      summary: "Well received.",
      keyMoments: [{ time: "0:45", note: "Chorus" }],
      themes: [
        {
          label: "Love the chorus",
          share: 40,
          sentiment: "positive",
          example: "The chorus is catchy",
        },
      ],
      flag: null,
      status: "rising",
      headline: "Post a follow-up fast",
      advice: "Fans ask for a live version.",
    },
  ],
};

const json = (route: Route, status: number, data: unknown) =>
  route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(
      status < 400 ? { mode: "live", data } : { mode: "live", error: data },
    ),
  });

type LiveTestChannel = {
  id: string;
  platform: string;
  handle: string;
  url: string;
  followers: number;
};

const realCreatorChannels: LiveTestChannel[] = [
  {
    id: "public-channel",
    platform: "youtube",
    handle: "realcreator",
    url: "https://www.youtube.com/@realcreator",
    followers: 0,
  },
];

function publicSnapshot(
  channels: LiveTestChannel[] = realCreatorChannels,
  insights: typeof report | null = null,
) {
  return {
    talent: {
      id: "public-creator",
      name: "Real Creator",
      origin: "connected",
      profile: {
        labelPage: null,
        spotifyUrl: null,
        aliases: ["Real Creator Alias"],
        kind: "artist",
        description: "A Romanian recording artist.",
        keywords: ["Romanian pop", "Global Records"],
        excludeTerms: ["Real Creator namesake"],
        locale: { language: "ro", country: "RO" },
        wikipedia: { lang: "ro", title: "Real Creator" },
      },
    },
    period: null,
    accounts: channels.map((channel, index) => ({
      ...channel,
      collected_at: meta.generatedAt,
      metrics: {
        title: channel.handle,
        subscribers: index === 0 ? 1_234_000 : null,
        views: index === 0 ? 5_000_000 : null,
        videos: index === 0 ? 1 : null,
        source: "YouTube Data API v3",
        sourceKind: "live",
        collectedAt: meta.generatedAt,
      },
    })),
    posts: channels.length
      ? [
          {
            id: "abcdefghijk",
            title: "Official video: Real Song",
            publishedAt: report.posts[0].publishedAt,
            url: report.posts[0].url,
            thumbnail: null,
            views: report.posts[0].views,
            likes: report.posts[0].likes,
            comments: report.posts[0].comments,
            durationSec: report.posts[0].durationSec,
            platform: "youtube",
            format: "video",
            formatNote: "Shorts classification unavailable",
            source: "YouTube Data API v3",
            sourceKind: "live",
            collectedAt: meta.generatedAt,
          },
        ]
      : [],
    sync: {
      status: "complete",
      lastSuccessAt: meta.generatedAt,
      lastAttemptAt: meta.generatedAt,
      complete: true,
      cursors: {},
      errors: [],
      unavailable: 0,
    },
    insights,
    roster: { status: "imported", imported: 37 },
    history: [],
  };
}

async function signInLive(page: Page, channels: LiveTestChannel[]) {
  await page.route("**/api/live/session", (r) =>
    json(r, 200, {
      id: "live-test-creator",
      displayName: "Live Creator",
      role: "creator",
      seeded: false,
    }),
  );
  await page.goto("/");
  await page.evaluate(
    ({ sessionId, channels }) => {
      sessionStorage.setItem(
        `hitlab-creator-channels-${sessionId}`,
        JSON.stringify(channels),
      );
    },
    { sessionId: "live-test-creator", channels },
  );
  const liveRadio = page.getByRole("radio", { name: "LIVE", exact: true });
  if ((await liveRadio.getAttribute("aria-checked")) !== "true")
    await liveRadio.click();
  await page.getByLabel("Access token").fill("test-live-token");
  await page
    .getByRole("button", { name: "Sign in to LIVE", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Summary", level: 1, exact: true }),
  ).toBeVisible();
}

test("a real creator is filled entirely by the configured LLM", async ({
  page,
}) => {
  let calls = 0;
  let insights: typeof report | null = null;
  await page.route("**/api/live/health", (r) =>
    json(r, 200, {
      status: "ok",
      gemini: "unconfigured",
      models: [],
      studio: {
        provider: "claude",
        configured: true,
        model: "claude-sonnet-5-5",
      },
    }),
  );
  await page.route("**/api/live/data/creator", (r) =>
    json(r, 200, publicSnapshot(realCreatorChannels, insights)),
  );
  await page.route("**/api/live/studio/creator**", (r) => {
    calls++;
    insights = report;
    return json(r, 200, report);
  });
  await signInLive(page, realCreatorChannels);
  await expect(
    page
      .locator(".ns-talent-trigger strong")
      .filter({ hasText: "Real Creator" }),
  ).toBeVisible({ timeout: 10000 });
  expect(calls).toBe(0);
  await page
    .getByRole("button", { name: "Generate AI insights", exact: true })
    .click();
  await expect(
    page.getByText("Growing steadily on YouTube.", { exact: true }),
  ).toBeVisible();
  await page.getByText("Definitions & sources", { exact: true }).click();
  await expect(page.getByText(/Real Creator, Romanian musician/)).toBeVisible();
  await expect(page.getByText(/1.23M subscribers on YouTube/)).toBeVisible();
  await page.route("**/api/live/pulse/scan", (r) =>
    r.fulfill({
      status: 503,
      json: {
        mode: "live",
        error: {
          code: "PULSE_SOURCE_UNAVAILABLE",
          message: "Public source collection unavailable",
        },
      },
    }),
  );
  await page.goto("/#artist/overview/internet-pulse");
  await expect(
    page.getByText(/Public source collection unavailable/),
  ).toBeVisible();
  await expect(page.getByText("New album announced")).toHaveCount(0);
  await page.goto("/#artist/overview/audience");
  await page
    .getByRole("button", { name: "Reaction tone", exact: true })
    .click();
  await expect(
    page.getByText("No measured comment sample is connected.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Reactions per month", exact: true }),
  ).toHaveCount(0);
  // Nothing from the sample personas.
  await expect(page.getByText("Selly")).toHaveCount(0);
  await expect(page.getByText("Demo data")).toHaveCount(0);

  await page
    .getByRole("navigation", { name: "Primary navigation" })
    .getByRole("link", { name: "Content" })
    .click();
  await expect(page.getByText("Official video: Real Song")).toBeVisible();
  await expect(page.getByText("simulated activity")).toHaveCount(0);
  // Overview and Posts came from the same single LLM call.
  expect(calls).toBe(1);
});

test("without a configured LLM a real creator gets an error, never sample data", async ({
  page,
}) => {
  let creatorCalls = 0;
  await page.route("**/api/live/health", (r) =>
    json(r, 200, {
      status: "ok",
      gemini: "unconfigured",
      models: [],
      studio: {
        provider: "gemini",
        configured: false,
        model: "gemini-3.6-flash",
      },
    }),
  );
  await page.route("**/api/live/data/creator", (r) =>
    json(r, 200, publicSnapshot()),
  );
  await page.route("**/api/live/studio/creator**", (r) => {
    creatorCalls++;
    return json(r, 503, {
      code: "GEMINI_NOT_CONFIGURED",
      message:
        "No LLM is configured on the server. Set GEMINI_API_KEY in .env and restart `npm run live`.",
    });
  });
  await signInLive(page, realCreatorChannels);
  await page
    .getByRole("button", { name: "Generate AI insights", exact: true })
    .click();
  await expect(page.getByText(/Set GEMINI_API_KEY in \.env/)).toBeVisible({
    timeout: 10000,
  });
  expect(creatorCalls).toBe(1);
  await expect(
    page.getByText("AI briefing unavailable.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Growing steadily on YouTube.", { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText("Selly")).toHaveCount(0);
  await expect(page.getByText("Demo data")).toHaveCount(0);
});

test("Buzz sends a clip or an idea to the configured LLM", async ({ page }) => {
  const sent: { link?: string; context?: string; image?: string }[] = [];
  let creatorCalls = 0;
  await page.route("**/api/live/health", (r) =>
    json(r, 200, {
      status: "ok",
      gemini: "unconfigured",
      models: [],
      studio: {
        provider: "claude",
        configured: true,
        model: "claude-sonnet-5-5",
      },
    }),
  );
  await page.route("**/api/live/data/creator", (r) =>
    json(r, 200, publicSnapshot()),
  );
  await page.route("**/api/live/studio/analyses", (r) =>
    json(r, 200, { analyses: [] }),
  );
  await page.route("**/api/live/studio/creator**", (r) => {
    creatorCalls++;
    return json(r, 200, report);
  });
  await page.route("**/api/live/studio/hitlab", (r) => {
    sent.push(r.request().postDataJSON());
    return json(r, 200, {
      meta,
      score: 81,
      summary: "The idea is clear. Publish it.",
      hook: { verdict: "Strong hook", detail: "Clear.", confidence: "medium" },
      observations: [],
      audience: { existing: [], expansion: [], mismatch: [] },
      competitive: [],
      recommendations: [
        { priority: "high", action: "Open on the stake.", rationale: "Clear." },
      ],
      humanTestingQuestions: [],
      limitations: ["The thumbnail was not seen."],
    });
  });
  await signInLive(page, realCreatorChannels);
  await expect(
    page
      .locator(".ns-talent-trigger strong")
      .filter({ hasText: "Real Creator" }),
  ).toBeVisible({ timeout: 10000 });
  await page.goto("/#artist/buzz");
  await page.getByLabel("Video or image", { exact: true }).setInputFiles({
    name: "thumb.png",
    mimeType: "image/png",
    buffer: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
      "base64",
    ),
  });
  await page
    .getByLabel("Title", { exact: true })
    .fill("A week without a phone");
  await page
    .getByLabel("Describe your idea")
    .fill("I give up my phone for a week and film everything that goes wrong.");
  await page.getByRole("button", { name: "Test it" }).click();
  await expect(page.locator(".bz-word")).toHaveText("Film it");
  await expect(page.getByText("Open on the stake.")).toBeVisible();
  await expect(page.locator(".bz-metrics")).toHaveCount(0);
  expect(sent[0].link).toBeUndefined();
  expect(sent[0].image).toMatch(/^data:image\/png;base64,/);
  expect(sent[0].context).toContain("give up my phone");
  await page
    .getByRole("button", { name: "Write an idea", exact: true })
    .click();
  await page
    .getByLabel("Title", { exact: true })
    .fill("A week of handmade music");
  await page
    .getByLabel("Describe your idea")
    .fill(
      "I write and record a song every day with only the objects in my kitchen.",
    );
  await page.getByRole("button", { name: "Test it", exact: true }).click();
  await expect(page.locator(".bz-recent button")).toHaveCount(2);
  expect(sent[1].link).toBeUndefined();
  expect(sent[1].context).toContain("objects in my kitchen");
  expect(sent).toHaveLength(2);
  expect(creatorCalls).toBe(0);
});

test("Live sign-in preserves public data, explicit research and mode boundaries", async ({
  page,
}) => {
  let researchCalls = 0;
  let liveInsights = false;
  const channels = [
    {
      id: "public-channel",
      platform: "youtube",
      handle: "realcreator",
      url: "https://www.youtube.com/@realcreator",
      followers: 0,
    },
    {
      id: "other-public-channel",
      platform: "youtube",
      handle: "othercreator",
      url: "https://www.youtube.com/@othercreator",
      followers: 0,
    },
  ];
  await page.route("**/api/live/talents", (r) =>
    json(r, 200, {
      talents: [
        { id: "public-creator", name: "Real Creator", channels: [channels[0]] },
        {
          id: "public-creator-2",
          name: "Other Creator",
          channels: [channels[1]],
        },
      ],
      roster: { status: "imported", imported: 37 },
    }),
  );
  await page.route("**/api/live/data/creator", (r) => {
    const other = r
      .request()
      .postDataJSON()
      .channels.some(
        (channel: { handle: string }) => channel.handle === "othercreator",
      );
    const channel = other ? channels[1] : channels[0];
    return json(r, 200, {
      talent: {
        id: other ? "public-creator-2" : "public-creator",
        name: other ? "Other Creator" : "Real Creator",
        origin: "connected",
        profile: other
          ? {
              aliases: ["Other Creator Alias"],
              kind: "artist",
              description: "A distinct public artist.",
              keywords: ["indie rock"],
              locale: { language: "en", country: "GB" },
            }
          : {
              aliases: ["Real Creator Alias"],
              kind: "artist",
              description: "A Romanian recording artist.",
              keywords: ["Romanian pop", "Global Records"],
              excludeTerms: ["Real Creator namesake"],
              locale: { language: "ro", country: "RO" },
              wikipedia: { lang: "ro", title: "Real Creator" },
            },
      },
      period: r.request().postDataJSON().days,
      accounts: [
        {
          ...channel,
          collected_at: meta.generatedAt,
          metrics: {
            subscribers: other ? 98000 : 1234000,
            views: other ? 410000 : 5000000,
            videos: 1,
            source: "YouTube Data API v3",
            sourceKind: "live",
            collectedAt: meta.generatedAt,
          },
        },
      ],
      posts: [
        {
          ...report.posts[0],
          id: other ? "lmnopqrstuv" : "abcdefghijk",
          title: other
            ? "Official video: Other Song"
            : "Official video: Real Song",
          publishedAt: new Date().toISOString(),
          format: "video",
          formatNote: "Shorts classification unavailable",
          source: "YouTube Data API v3",
          collectedAt: meta.generatedAt,
          url: other
            ? "https://www.youtube.com/watch?v=lmnopqrstuv"
            : "https://www.youtube.com/watch?v=abcdefghijk",
        },
      ],
      sync: {
        status: "complete",
        complete: true,
        lastSuccessAt: meta.generatedAt,
        lastAttemptAt: meta.generatedAt,
        cursors: {},
        errors: [],
        unavailable: 0,
      },
      history: [],
      roster: { status: "imported", imported: 37 },
      insights: other ? null : liveInsights ? report : null,
    });
  });
  await page.route("**/api/live/health", (r) =>
    json(r, 200, {
      status: "ok",
      gemini: "configured",
      models: ["gemini-3.6-flash"],
      studio: {
        provider: "claude",
        configured: true,
        model: "claude-sonnet-5-5",
        multimodal: {
          provider: "gemini",
          configured: true,
          model: "gemini-3.6-flash",
        },
      },
    }),
  );
  await page.route("**/api/live/studio/creator**", (r) => {
    researchCalls++;
    if (researchCalls > 0) liveInsights = true;
    return json(r, 200, report);
  });
  await signInLive(page, [channels[0]]);
  await expect(page.locator(".ns-talent-trigger strong")).toHaveText(
    "Real Creator",
  );
  await expect(page.getByText("Demo data", { exact: true })).toHaveCount(0);
  expect(researchCalls).toBe(0);
  await expect(
    page.getByText("Lifetime YouTube views", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Generate AI insights", exact: true })
    .click();
  await expect(
    page.getByText("Growing steadily on YouTube.", { exact: true }),
  ).toBeVisible();
  expect(researchCalls).toBe(1);
  let pulseRequest: unknown;
  await page.route("**/api/live/pulse/scan", (r) => {
    pulseRequest = r.request().postDataJSON();
    return json(r, 200, {
      talent: { id: "public-creator", name: "Real Creator" },
      market: { language: "ro", country: "RO" },
      generatedAt: meta.generatedAt,
      sources: [
        {
          id: "google_news",
          label: "Google News",
          status: "ok",
          detail: "1 matching headline",
          url: null,
        },
        {
          id: "wikipedia_pageviews",
          label: "Wikipedia pageviews",
          status: "empty",
          detail: "No confirmed article",
          url: null,
        },
        {
          id: "gdelt_tone",
          label: "GDELT tone",
          status: "empty",
          detail: "No tone data",
          url: null,
        },
      ],
      mentions: [
        {
          id: "mention-1",
          origin: "google_news",
          title: "Album announcement",
          url: "https://example.com/album",
          publisher: "Publisher",
          publishedAt: meta.generatedAt,
          locale: "ro",
          match: { context: ["Romanian pop"] },
          ai: { relevant: true, stance: "neutral", topic: "music" },
        },
      ],
      series: {
        attention: null,
        coverage: { filtered: true, capped: false, points: [] },
        tone: null,
      },
      metrics: {
        attention7d: null,
        attentionPrev7d: null,
        coverage7d: 1,
        coveragePrev7d: 0,
        tone14d: null,
        tonePrev14d: null,
      },
      interpretation: {
        provider: "claude",
        model: "claude-sonnet-5-5",
        generatedAt: meta.generatedAt,
        summary: "Source-backed conversation",
        signals: [],
        limitations: [],
      },
      warnings: [],
    });
  });
  await page
    .getByRole("navigation", { name: "Analytical sections" })
    .getByRole("link", { name: "Internet Pulse", exact: true })
    .click();
  await expect(
    page.locator(".ip-brief").getByText("Source-backed conversation", {
      exact: true,
    }),
  ).toBeVisible();
  expect(pulseRequest).toMatchObject({
    talent: {
      id: "public-creator",
      name: "Real Creator",
      aliases: ["Real Creator Alias"],
      kind: "artist",
      description: "A Romanian recording artist.",
      keywords: ["Romanian pop", "Global Records"],
      excludeTerms: ["Real Creator namesake"],
      locale: { language: "ro", country: "RO" },
      wikipedia: { lang: "ro", title: "Real Creator" },
      channels: [
        {
          platform: "youtube",
          handle: "realcreator",
          url: "https://www.youtube.com/@realcreator",
        },
      ],
    },
    market: { language: "ro", country: "RO" },
  });
  const primaryNav = page.getByRole("navigation", {
    name: "Primary navigation",
  });
  await primaryNav.getByRole("link", { name: "Content" }).click();
  await expect(page.getByText("Official video: Real Song")).toBeVisible();
  await page.getByRole("button", { name: "Switch talent" }).click();
  await page.getByRole("button", { name: /Other Creator/ }).click();
  await expect(page.locator(".ns-talent-trigger strong")).toHaveText(
    "Other Creator",
  );
  await expect(
    page.getByRole("heading", { name: "Summary", exact: true }),
  ).toBeVisible();
  await primaryNav.getByRole("link", { name: "Content" }).click();
  await expect(page.getByText("Official video: Other Song")).toBeVisible();
  await expect(page.getByText("Official video: Real Song")).toHaveCount(0);
});

test("Live preserves unknown sentiment and does not duplicate another channel's followers", async ({
  page,
}) => {
  const partial = structuredClone(report);
  partial.posts[0].sentiment =
    null as unknown as (typeof partial.posts)[0]["sentiment"];
  partial.posts[0].themes[0].share = null as unknown as number;
  const channels: LiveTestChannel[] = [
    {
      id: "public-channel",
      platform: "youtube",
      handle: "realcreator",
      url: "https://www.youtube.com/@realcreator",
      followers: 0,
    },
    {
      id: "another-public-channel",
      platform: "youtube",
      handle: "anotheraccount",
      url: "https://www.youtube.com/@anotheraccount",
      followers: 0,
    },
  ];
  let creatorCalls = 0;
  await page.route("**/api/live/health", (r) =>
    json(r, 200, {
      status: "ok",
      gemini: "configured",
      models: ["gemini-3.1-flash-lite"],
      studio: {
        provider: "claude",
        configured: true,
        model: "claude-sonnet-5-5",
      },
    }),
  );
  await page.route("**/api/live/data/creator", (r) =>
    json(r, 200, publicSnapshot(channels, partial)),
  );
  await page.route("**/api/live/studio/creator**", (r) => {
    creatorCalls++;
    return json(r, 200, partial);
  });
  await signInLive(page, channels);
  await expect(
    page.getByText("Executive summary", { exact: true }),
  ).toBeVisible();
  expect(creatorCalls).toBe(0);
  await expect(
    page.locator(".ns-kpis>div").first().locator("dd").first(),
  ).toHaveText("1.2M");
  await page.goto("/#artist/overview/performance");
  await expect(
    page.locator(
      '.ns-platforms a[href="https://www.youtube.com/@anotheraccount"] strong',
    ),
  ).toHaveText("Unavailable");
  await page.goto("/#artist/content");
  await expect(page.locator(".ns-post-sentiment").first()).toHaveText(
    "Unavailable",
  );
  await page.locator(".ns-post-table a").first().click();
  await expect(
    page.getByText(
      "Numerical sentiment unavailable: no supporting comment sample was supplied.",
      { exact: true },
    ),
  ).toBeVisible();
});

test("Live entry does not research before authentication and explicit Demo stays Demo", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/live/health", (r) =>
    json(r, 200, {
      status: "ok",
      gemini: "configured",
      models: [],
      studio: {
        provider: "claude",
        configured: true,
        model: "claude-sonnet-5-5",
      },
    }),
  );
  await page.route("**/api/live/studio/creator**", (r) => {
    calls++;
    return json(r, 200, report);
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Summary", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".ns-talent-trigger")).toContainText(/Antonia/i);
  await page.getByRole("radio", { name: "LIVE", exact: true }).click();
  await expect(page.getByLabel("Access token")).toBeVisible();
  await expect(
    page.getByText("LIVE / AUTHENTICATED CREATOR ACCESS", { exact: true }),
  ).toBeVisible();
  expect(calls).toBe(0);
  await page.getByRole("button", { name: "Explore Artist demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Summary", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => sessionStorage.getItem("hitlab-data-mode")),
  ).toBe("demo");
  await expect(
    page.getByRole("heading", { name: "Summary", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Summary", exact: true }),
  ).toBeVisible();
  expect(calls).toBe(0);
});
