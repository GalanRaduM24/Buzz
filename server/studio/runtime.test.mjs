import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { Studio } from "./index.mjs";
import { GeminiStudio } from "./gemini.mjs";
import { ClaudeStudio } from "./claude.mjs";
import { LiveError } from "../errors.mjs";
import { settings, providerError, boundedCall } from "./runtime.mjs";
const env = {
  AI_PROVIDER: "claude",
  ANTHROPIC_API_KEY: "test-private-key",
  GEMINI_API_KEY: "test-private-key",
};
const channels = [
  {
    platform: "youtube",
    handle: "creator",
    url: "https://youtube.com/@creator",
  },
];
test("reasoning, image routing and concurrent refresh share one call", async () => {
  const s = new Studio(env);
  let calls = 0;
  let release;
  const done = new Promise((r) => (release = r));
  s.claude.run = async () => {
    calls++;
    await done;
    return { data: { status: "ok" }, model: "claude-test" };
  };
  const a = s.creator({ channels }),
    b = s.creator({ channels }, true);
  release();
  const [x, y] = await Promise.all([a, b]);
  assert.equal(calls, 1);
  assert.deepEqual(x, y);
  assert.equal(x.meta.provider, "claude");
  s.gemini.run = async (task, schema, options) => {
    assert.match(task, /attached thumbnail/);
    assert.equal(options.image.data, "YWJj");
    assert.equal(options.research, false);
    return { data: { summary: "Image evaluated" }, model: "gemini-test" };
  };
  const image = await s.hitlab({
    image: "data:image/png;base64,YWJj",
    title: "Title",
    context: "An idea",
    channels,
  });
  assert.equal(image.meta.provider, "gemini");
  assert.equal(calls, 1);
});
test("Gemini receives actual image bytes and validates structured results", async () => {
  const g = new GeminiStudio(env);
  let request;
  g.client.models.generateContent = async (r) => {
    request = r;
    return { text: '{"score":72}', modelVersion: "gemini-test" };
  };
  const r = await g.run(
    "Image analysis",
    z.object({ score: z.number().min(0).max(100) }),
    { image: { mimeType: "image/png", data: "YWJj" } },
  );
  assert.equal(r.data.score, 72);
  assert.deepEqual(request.contents[0].parts[0], {
    inlineData: { mimeType: "image/png", data: "YWJj" },
  });
  assert.equal(request.config.tools, undefined);
  g.client.models.generateContent = async () => ({ text: '{"score":999}' });
  await assert.rejects(
    () =>
      g.run("test", z.object({ score: z.number().max(100) }), {
        research: false,
      }),
    (e) => e.code === "LLM_INVALID_OUTPUT",
  );
});
test("Claude sends explicit credentials, bounded tool budget and validated tool output", async () => {
  const c = new ClaudeStudio(env);
  let sent;
  c.client.messages.stream = (r, options) => {
    sent = r;
    assert.ok(options.signal);
    return {
      finalMessage: async () => ({
        model: "claude-test",
        stop_reason: "tool_use",
        content: [
          {
            type: "tool_use",
            name: "submit_report",
            id: "r",
            input: { summary: "Real structured result" },
          },
        ],
      }),
    };
  };
  const r = await c.run(
    "Analyze provided comments",
    z.object({ summary: z.string() }),
    { research: false },
  );
  assert.equal(r.data.summary, "Real structured result");
  assert.equal(sent.tools.length, 1);
  assert.equal(sent.max_tokens, 32000);
  assert.equal(sent.betas, undefined);
});
test("rate limits do not trigger duplicate paid calls and enforce cooldown", async () => {
  const s = new Studio(env);
  let calls = 0;
  s.claude.run = s.gemini.run = async () => {
    calls++;
    throw new LiveError(429, "LLM_RATE_LIMITED", "Cooldown", {
      retryAfterSeconds: 30,
    });
  };
  await assert.rejects(
    () => s.pulse({ query: "a", channels }),
    (e) => e.status === 429,
  );
  await assert.rejects(
    () => s.pulse({ query: "a", channels }),
    (e) => e.status === 429,
  );
  // One Claude attempt and one Gemini fallback; both then cool down.
  assert.equal(calls, 2);
  let attempts = 0;
  await assert.rejects(() =>
    boundedCall(async () => {
      attempts++;
      throw { status: 429 };
    }, AbortSignal.timeout(1000)),
  );
  assert.equal(attempts, 1);
  const safe = providerError(
    { status: 401, message: "secret-value" },
    "claude",
  );
  assert.ok(!safe.message.includes("secret-value"));
  assert.throws(() => settings({ AI_PROVIDER: "invalid" }));
});

test("video uses its explicit Gemini model, not the reasoning or image model", async () => {
  const { Gemini } = await import("../gemini.mjs");
  const g = new Gemini({
    ...env,
    GEMINI_MODEL: "gemini-image",
    GEMINI_VIDEO_MODEL: "gemini-video",
  });
  let selected;
  g.withVideo = async (_asset, _url, run) =>
    run({ inlineData: { mimeType: "video/mp4", data: "YWJj" } });
  g.structured = async (model) => {
    selected = model;
    return { model, data: { insights: [] } };
  };
  const result = await g.hitlab({
    youtubeUrl: "https://www.youtube.com/watch?v=abcdefghijk",
    marketResearch: false,
  });
  assert.equal(selected, "gemini-video");
  assert.deepEqual(result.models, ["gemini-video"]);
});

test("video quota failures are not retried and block repeated requests during cooldown", async () => {
  const { Gemini } = await import("../gemini.mjs");
  const g = new Gemini(env);
  let calls = 0;
  g.client.models.generateContent = async () => {
    calls++;
    throw { status: 429 };
  };
  await assert.rejects(
    () => g.generate(g.model, [{ text: "test" }]),
    (e) => e.code === "GEMINI_RATE_LIMITED",
  );
  await assert.rejects(
    () => g.generate(g.model, [{ text: "test" }]),
    (e) => e.code === "GEMINI_RATE_LIMITED",
  );
  assert.equal(calls, 1);
});

test("creator reports allow unknown sample metrics and reject impossible percentages", async () => {
  const { creatorReport } = await import("./schema.mjs");
  const data = {
    status: "ok",
    overview: {
      name: "Creator",
      role: "Creator",
      asOf: "2026-12-13",
      channels: [],
      mainAudience: [],
      emergingAudience: [],
      discussions: [],
      views: [],
      viewsNote: "Unavailable",
      reactions: [],
      reactionsNote: "Unavailable",
      conclusion: "No invented metrics.",
      tips: [],
      sources: [],
    },
    posts: [
      {
        platform: "youtube",
        title: "Published work",
        url: "https://youtube.com/watch?v=abcdefghijk",
        publishedAt: "2026-12-12",
        durationSec: null,
        views: 10,
        likes: null,
        comments: null,
        sentiment: null,
        summary: "No sample.",
        keyMoments: [],
        themes: [
          {
            label: "No share",
            share: null,
            sentiment: "mixed",
            example: "Qualitative source only",
          },
        ],
        flag: null,
        status: "ok",
        headline: "Review evidence",
        advice: "No numerical inference.",
      },
    ],
  };
  assert.ok(creatorReport.safeParse(data).success);
  data.posts[0].sentiment = { positive: 200, neutral: 0, negative: 0 };
  assert.equal(creatorReport.safeParse(data).success, false);
});

test("primary and secondary success carry accurate provenance; permanent errors do not fall back", async () => {
  const s = new Studio(env); let primary = 0, secondary = 0;
  s.claude.run = async () => { primary++; return { data: { summary: "primary" }, model: "primary-model" }; };
  s.gemini.run = async () => { secondary++; return { data: { summary: "secondary" }, model: "secondary-model" }; };
  const first = await s.generate("task", z.object({ summary: z.string() }));
  assert.equal(first.meta.provider, "claude"); assert.equal(secondary, 0);
  s.claude.run = async () => { primary++; throw new LiveError(503, "LLM_NETWORK", "Unavailable"); };
  const fallback = await s.generate("task", z.object({ summary: z.string() }));
  assert.equal(fallback.summary, "secondary"); assert.equal(fallback.meta.provider, "gemini");
  assert.equal(fallback.meta.model, "secondary-model"); assert.equal(fallback.meta.fallback.from, "claude");
  assert.equal(primary, 2); assert.equal(secondary, 1);
  s.claude.run = async () => { throw new LiveError(422, "LLM_INVALID_REQUEST", "Bad input"); };
  await assert.rejects(() => s.generate("task", z.object({})), e => e.code === "LLM_INVALID_REQUEST");
  assert.equal(secondary, 1);
});
test("both failed providers produce an explicit failure, never invented success", async () => {
  const s = new Studio(env); let calls = 0;
  s.claude.run = s.gemini.run = async () => { calls++; throw new LiveError(502, "LLM_INVALID_OUTPUT", "Invalid structured output"); };
  await assert.rejects(() => s.generate("task", z.object({})), e => e.code === "LLM_ALL_PROVIDERS_FAILED" && e.details.attempts.length === 2);
  assert.equal(calls, 2);
});
test("image failure cannot fall back to a text provider that did not see the media", async () => {
  const s = new Studio(env); let text = 0;
  s.gemini.run = async () => { throw new LiveError(503, "LLM_NETWORK", "Unavailable"); };
  s.claude.run = async () => { text++; return { data: {}, model: "text" }; };
  await assert.rejects(() => s.hitlab({ image: "data:image/png;base64,YWJj", title: "Image", context: "Test", channels }), e => e.code === "LLM_NETWORK");
  assert.equal(text, 0);
});
test("overload retries once, within the deadline, then fails", async () => {
  let calls = 0;
  await assert.rejects(() => boundedCall(async () => { calls++; throw { status: 503 }; }, AbortSignal.timeout(2000)));
  assert.equal(calls, 2);
});


test("shared public talent creator caches remain isolated by authenticated account context", async () => {
  const s = new Studio(env); let calls = 0;
  s.claude.run = async () => { calls++; return { data: { status: "ok", posts: [], marker: calls }, model: "test" }; };
  const collected = { talent: { id: "shared-public-talent", name: "Artist" }, accounts: [], posts: [], history: [] };
  const a = await s.creator({ channels, collected, owner: "a" });
  const cachedA = await s.creator({ channels, collected, owner: "a" });
  const b = await s.creator({ channels, collected, owner: "b" });
  assert.equal(calls, 2); assert.deepEqual(a, cachedA);
  assert.notEqual(a.overview.marker, b.overview.marker);
});

// Reproduces the LIVE failure: every audience segment without `platforms`.
const segment = (name) => ({
  name,
  platforms: ["youtube"],
  kind: "observed",
  share: null,
  growth: null,
  detail: "Evidence.",
});
const flatReport = () => ({
  status: "ok",
  name: "Creator",
  role: "Romanian singer",
  asOf: "13 Dec 2026",
  channels: [
    { platform: "youtube", handle: "creator", followers: null, source: null },
  ],
  mainAudience: [segment("a"), segment("b"), segment("c")],
  emergingAudience: [segment("d"), segment("e")],
  discussions: [],
  views: [],
  viewsNote: "Not found.",
  reactions: [],
  reactionsNote: "Coverage tone.",
  conclusion: "Grounded.",
  tips: [],
  sources: [],
  posts: [],
});
const withoutPlatforms = () => {
  const r = flatReport();
  for (const seg of [...r.mainAudience, ...r.emergingAudience])
    delete seg.platforms;
  return r;
};
const answer = (input) => ({
  finalMessage: async () => ({
    model: "claude-test",
    stop_reason: "tool_use",
    content: [{ type: "tool_use", name: "submit_report", id: "r", input }],
  }),
});
test("Claude corrects omitted fields once before any failover", async () => {
  const s = new Studio(env);
  const sent = [];
  s.claude.client.messages.stream = (r) => {
    sent.push(structuredClone(r));
    return answer(sent.length === 1 ? withoutPlatforms() : flatReport());
  };
  s.gemini.run = async () => assert.fail("Gemini must not be called");
  const r = await s.creator({ channels });
  assert.equal(sent.length, 2);
  const feedback = sent[1].messages.at(-1).content[0];
  assert.equal(feedback.is_error, true);
  assert.match(feedback.content, /mainAudience\.0\.platforms/);
  assert.match(feedback.content, /emergingAudience\.1\.platforms/);
  assert.equal(r.meta.provider, "claude");
  assert.deepEqual(r.overview.mainAudience[0].platforms, ["youtube"]);
  const { creatorReport } = await import("./schema.mjs");
  const { meta, ...report } = r;
  assert.ok(meta && creatorReport.safeParse(report).success);
});
test("missing fields are never filled in; Gemini cooldown honours retryDelay", async () => {
  const s = new Studio(env);
  let claudeCalls = 0;
  s.claude.client.messages.stream = () => {
    claudeCalls++;
    return answer(withoutPlatforms());
  };
  let geminiCalls = 0;
  s.gemini.run = async () => {
    geminiCalls++;
    throw providerError(
      { status: 429, message: '{"error":{"details":[{"retryDelay":"37s"}]}}' },
      "gemini",
    );
  };
  await assert.rejects(
    () => s.creator({ channels }),
    (e) =>
      e.code === "LLM_ALL_PROVIDERS_FAILED" &&
      e.details.attempts[0].code === "LLM_INVALID_OUTPUT" &&
      e.details.retryAfterSeconds === 37,
  );
  assert.equal(claudeCalls, 2);
  assert.equal(geminiCalls, 1);
  // Gemini is cooling down for its own retryDelay: not called again.
  await assert.rejects(() => s.creator({ channels }, true));
  assert.equal(geminiCalls, 1);
});
test("cached Overview reports are scoped per account and talent", async () => {
  const s = new Studio(env);
  let calls = 0;
  s.claude.run = async () => {
    calls++;
    return { data: { status: "ok" }, model: "claude-test" };
  };
  const collected = { talent: { id: "shared-roster-talent" } };
  await s.creator({ channels, collected, owner: "account-a" });
  await s.creator({ channels, collected, owner: "account-a" });
  await s.creator({ channels, collected, owner: "account-b" });
  await s.creator({
    channels,
    collected: { talent: { id: "other-talent" } },
    owner: "account-a",
  });
  assert.equal(calls, 3);
});
