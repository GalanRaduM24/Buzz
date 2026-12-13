import { test, expect } from "@playwright/test";

test("scale tiers, boundaries, format separation, unavailable values and roster evidence use real logic", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const g = await import("/src/creator/growthIntelligence.ts");
    const d = await import("/src/creator/globalRecords.ts");
    const ids = ["zodier", "antonia", "inna", "razi"];
    const tiers = ids.map((id) =>
      g.classifyChannelSize(d.rosterArtist(id)?.youtube?.subscribers),
    );
    const boundaries = [
      null,
      -1,
      NaN,
      0,
      9999,
      10000,
      99999,
      100000,
      499999,
      500000,
      1999999,
      2000000,
    ].map(g.classifyChannelSize);
    const antonia = d.snapshot("antonia");
    const razi = d.snapshot("razi");
    const formats = g.formatEvidence(
      d.demoPosts(antonia),
      900000,
      d.rosterArtist("antonia"),
      true,
    );
    const unavailable = g.formatEvidence(
      [],
      null,
      d.rosterArtist("razi"),
      true,
    );
    const roster = d.rosterArtists().map((a) => a.id);
    const connections = g.catalogueConnectionsFor("antonia");
    const proposals = g.newPartnershipSuggestions("antonia");
    return {
      tiers,
      boundaries,
      formats,
      unavailable,
      razi: razi.accounts,
      connections,
      proposals,
      withinRoster: proposals.every((p) => roster.includes(p.partner.id)),
      knownSeparate: proposals.every(
        (p) => !connections.some((c) => c.ids.includes(p.partner.id)),
      ),
      guidance: [g.scaleGuidance("Emerging"), g.scaleGuidance("Major")],
      briefings: ids.map(
        (id) => d.briefingForArtist(id)?.sections["growth-strategy"].objective,
      ),
    };
  });
  expect(result.tiers).toEqual(["Emerging", "Major", "Superstar", "Unknown"]);
  expect(result.boundaries).toEqual([
    "Unknown",
    "Unknown",
    "Unknown",
    "Emerging",
    "Emerging",
    "Developing",
    "Developing",
    "Established",
    "Established",
    "Major",
    "Major",
    "Superstar",
  ]);
  expect(result.formats.map((f) => [f.format, f.medianViews])).toEqual([
    ["shorts", 20000],
    ["longform", 517000],
  ]);
  expect(
    result.unavailable.every(
      (f) =>
        f.medianViews === null &&
        f.likeRatePct === null &&
        f.commentRatePct === null,
    ),
  ).toBe(true);
  expect(result.razi).toEqual([]);
  expect(result.guidance[0]).not.toEqual(result.guidance[1]);
  expect(result.briefings[0]).not.toEqual(result.briefings[1]);
  expect(result.withinRoster).toBe(true);
  expect(result.knownSeparate).toBe(true);
  expect(result.proposals.length).toBeGreaterThan(0);
  expect(
    result.connections.some(
      (c) =>
        c.ids.includes("florianrus") &&
        c.evidence.title.includes("Dududum") &&
        c.evidence.url.startsWith("https://"),
    ),
  ).toBe(true);
  expect(
    result.proposals.every(
      (p) =>
        !Object.keys(p).some((k) => /overlap|compatibility|confirmed/i.test(k)),
    ),
  ).toBe(true);
});

test("saved Pulse is artist-scoped and preserves unavailable GDELT tone", async ({
  page,
}) => {
  await page.goto("/");
  const data = await page.evaluate(async () => {
    const d = await import("/src/creator/globalRecords.ts");
    return {
      antonia: d.savedPulseFor("antonia"),
      zodier: d.savedPulseFor("zodier"),
      unknown: d.savedPulseFor(null),
    };
  });
  expect(data.zodier).toBeNull();
  expect(data.unknown).toBeNull();
  expect(data.antonia.report.talent.id).toBe("gr:antonia");
  expect(
    data.antonia.report.sources.find((s) => s.id === "gdelt_tone"),
  ).toMatchObject({ status: "error", detail: "Unavailable: HTTP 429" });
  expect(data.antonia.report.metrics.tone14d).toBeNull();
  expect(data.antonia.report.metrics.tonePrev14d).toBeNull();
  const evidence = new Set(data.antonia.report.mentions.map((m) => m.id));
  expect(
    data.antonia.report.interpretation.signals.every((s) =>
      s.evidenceIds.every((id) => evidence.has(id)),
    ),
  ).toBe(true);
});

test("DEMO rejects paid APIs before transport and clears LIVE state on entry", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const http = await import("/src/live/http.ts");
    const mode = await import("/src/live/mode.ts");
    const research = await import("/src/research/state.ts");
    const store = await import("/src/creator/store.ts");
    mode.useMode.getState().setMode("demo");
    let calls = 0;
    const original = window.fetch;
    window.fetch = async () => {
      calls++;
      throw new Error("Transport must not run");
    };
    const paths = [
      "/studio/creator",
      "/studio/hitlab",
      "/studio/pulse",
      "/hitlab/analyze",
      "/content/analyze",
      "/pulse/scan",
    ];
    const blocked = [];
    try {
      for (const path of paths) {
        try {
          await http.request(path, { body: {} });
        } catch (e) {
          blocked.push(e.kind);
        }
      }
    } finally {
      window.fetch = original;
    }
    store.useCreator.setState({
      key: "live:private",
      overview: { name: "Private LIVE data" },
      analyses: [{ id: "private-live" }],
    });
    research.useResearch.getState().startDemo("artist");
    store.useCreator
      .getState()
      .hydrate(research.useResearch.getState().session.id);
    return {
      calls,
      blocked,
      overview: store.useCreator.getState().overview,
      analyses: store.useCreator.getState().analyses,
    };
  });
  expect(result.calls).toBe(0);
  expect(result.blocked).toEqual(Array(6).fill("validation"));
  expect(result.overview).toBeNull();
  expect(result.analyses).toEqual([]);
});

test("Studio reuses Pulse context only from the current authenticated browser account", async ({
  page,
}) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const http = await import("/src/live/http.ts");
    const mode = await import("/src/live/mode.ts");
    const strategy = await import("/src/creator/strategy.ts");
    const talent = await import("/src/pulse/talent.ts");
    const data = await import("/src/creator/globalRecords.ts");
    const adapters = await import("/src/creator/adapters.ts");
    const channels = data.channelsFor("antonia");
    const id = talent.talentIdFromChannels(channels);
    http.setToken("previous-account");
    strategy.recentPulse.set(`${http.accountScope()}:${id}`, [
      { title: "Private previous-account signal" },
    ]);
    http.setToken("current-account");
    mode.useMode.getState().setMode("live");
    const sent = [];
    const original = window.fetch;
    window.fetch = async (url, init) => {
      if (String(url).endsWith("/hitlab/analyze"))
        sent.push(JSON.parse(init.body));
      return Response.json(
        {
          mode: "live",
          error: {
            code: "TEST_PROVIDER_DISABLED",
            message: "Mocked transport stop",
          },
        },
        { status: 503 },
      );
    };
    const input = {
      name: "Clip",
      link: "https://www.youtube.com/watch?v=abcdefghijk",
      context: "",
      objective: "",
      channels,
    };
    try {
      try {
        await adapters.creatorAdapter().analyzeMedia(input, () => {});
      } catch {}
      strategy.recentPulse.set(`${http.accountScope()}:${id}`, [
        { title: "Current account signal" },
      ]);
      try {
        await adapters.creatorAdapter().analyzeMedia(input, () => {});
      } catch {}
      return sent.map((body) => body.pulseSignals ?? null);
    } finally {
      window.fetch = original;
      http.setToken(null);
      mode.useMode.getState().setMode("demo");
    }
  });
  expect(result).toEqual([null, [{ title: "Current account signal" }]]);
});
