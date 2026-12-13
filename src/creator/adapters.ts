import { recentPulse } from "./strategy";
import type { StudioExtras } from "./strategy";
import { talentIdFromChannels } from "../pulse/talent";
// Creator data adapters. DEMO wraps the original mocks (unchanged); LIVE
// calls the backend. The UI picks one through creatorAdapter() and never
// mixes them: a LIVE failure is an error, not a fixture.
import type {
  AudienceSegment,
  Channel,
  CreatorOverview,
  Observation,
  Provenance,
  Post,
  PulseReport,
  SandboxAnalysis,
  SandboxResult,
} from "./types";
import { conceptSteps, creatorApi, overviewSteps, sandboxSteps } from "./api";
import { mockConcept, mockPosts, mockSandbox, withKeyMetrics } from "./mock";
import { isSellyChannels } from "./personas/selly";
import { ApiError, pollJob, request } from "../live/http";
import type {
  ClaimKind,
  InsightCategory,
  LiveAsset,
  LiveClaim,
  LiveContentOutput,
  LiveCreatorOutput,
  LiveHitlabOutput,
  LiveJob,
} from "../live/contract";
import { uploadAsset } from "../live/upload";
import { youTubeId } from "../components/media";
import { useMode } from "../live/mode";
import { studioAdapter, studioStatus, unconfigured } from "./studio";
import { parseTime } from "../components/states";
import { images, momentumData, stories } from "../data/fixtures";

export interface Progress {
  step: number;
  total: number;
  label: string;
  /** Only live jobs report real progress; demo steps are labelled as such. */
  simulated: boolean;
}
export type OnProgress = (p: Progress) => void;

export interface SandboxInput {
  file?: File;
  link?: string;
  name: string;
  objective: string;
  context: string;
  durationSec?: number;
  channels: Channel[];
  /** A video that is not filmed yet: thumbnail + description (`context`). */
  concept?: { thumbnail: string; fileKey: string };
}

export interface CreatorAdapter {
  overview: (
    channels: Channel[],
    onProgress: OnProgress,
    signal?: AbortSignal,
  ) => Promise<{
    overview: CreatorOverview;
    partial: boolean;
    warnings: string[];
  }>;
  posts: (channels: Channel[], signal?: AbortSignal) => Promise<Post[]>;
  analyzeMedia: (
    input: SandboxInput,
    onProgress: OnProgress,
    signal?: AbortSignal,
  ) => Promise<SandboxAnalysis>;
  pulse: (
    query: string,
    channels: Channel[],
    onProgress: OnProgress,
    signal?: AbortSignal,
  ) => Promise<PulseReport>;
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const id = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(id);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });

async function staged(
  steps: string[],
  on: OnProgress,
  signal?: AbortSignal,
  ms = 600,
) {
  for (let i = 0; i < steps.length; i++) {
    on({ step: i, total: steps.length, label: steps[i], simulated: true });
    await wait(ms, signal);
  }
}

// ---------------------------------------------------------------- DEMO ----

function withDemoProvenance(
  o: CreatorOverview,
  channels: Channel[],
): CreatorOverview {
  const last = o.views.at(-1);
  const prev = o.views.at(-2);
  const sum = (p?: (typeof o.views)[number]) =>
    p ? channels.reduce((s, c) => s + (Number(p[c.platform]) || 0), 0) : 0;
  const now = sum(last);
  const before = sum(prev);
  const engaged = o.mainAudience.reduce((s, a) => s + a.share, 0);
  return {
    ...o,
    provenance: {
      identity: "demo",
      audience: "demo",
      discussions: "demo",
      views: "demo",
      advice: "demo",
    },
    metrics: [
      { label: "Followers", value: o.totalFollowers, provenance: "demo" },
      {
        label: `Views · ${last?.month ?? "last month"}`,
        value: now || null,
        change: before ? Math.round(((now - before) / before) * 100) : null,
        provenance: now ? "demo" : "missing",
      },
      {
        label: "Top 3 segments",
        value: engaged,
        format: "percent",
        provenance: "demo",
      },
      { label: "Engagement rate", value: null, provenance: "missing" },
    ],
  };
}

function scaleTime(
  raw: string,
  index: number,
  count: number,
  duration: number,
) {
  const t = parseTime(raw);
  if (t !== null && t <= duration) return t;
  if (t !== null) return Math.min(duration - 1, (t / 60) * duration);
  const fractions = [0, 0.12, 0.35, 0.68, 0.94];
  return Math.round((fractions[index] ?? index / count) * duration);
}

function fromLegacy(
  raw: SandboxResult,
  input: SandboxInput,
  duration: number,
): SandboxAnalysis {
  // Fixture copy cites timestamps from a ~60 s clip; rescale them to this media.
  const fix = (s: string) =>
    s.replace(/\b(\d+):(\d{2})\b/g, (m) => {
      const t = scaleTime(m, 0, 1, duration);
      return `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}`;
    });
  const r: SandboxResult = {
    ...raw,
    verdict: fix(raw.verdict),
    moments: raw.moments.map((m) => ({ ...m, note: fix(m.note) })),
    suggestions: raw.suggestions.map(fix),
    targetAudience: raw.targetAudience.map((t) => ({ ...t, why: fix(t.why) })),
  };
  const kindFor = (tone: string): Observation["kind"] =>
    tone === "negative"
      ? "retention-risk"
      : tone === "mixed"
        ? "mismatch"
        : "strong-moment";
  const observations: Observation[] = r.moments.map((m, i) => {
    const start = scaleTime(m.time, i, r.moments.length, duration);
    return {
      id: `o${i}`,
      start,
      end: Math.min(duration, start + Math.max(1, duration * 0.05)),
      kind: i === 0 ? "hook" : kindFor(m.tone),
      title: m.time.match(/\d/) ? m.note.split(/[;:—–]/)[0] : m.time,
      detail: m.note,
      confidence: m.tone === "mixed" ? "low" : "medium",
    };
  });
  const best = observations.filter((o) => o.kind === "strong-moment")[0];
  if (best) best.kind = "hotspot";
  const opening = r.moments[0];
  const curve = Array.from({ length: 21 }, (_, i) => {
    const t = (i / 20) * duration;
    let v =
      100 -
      38 * (i / 20) -
      (opening?.tone === "negative"
        ? 14 * Math.min(1, t / (duration * 0.08))
        : 0);
    for (const o of observations)
      if (Math.abs(o.start - t) < duration * 0.06)
        v += o.kind === "retention-risk" || o.kind === "mismatch" ? -6 : 5;
    return {
      t: Math.round(t * 10) / 10,
      value: Math.max(5, Math.min(100, Math.round(v))),
    };
  });
  const atOf = (s: string) => {
    const m = s.match(/\b(\d+:\d{2})\b/);
    return m ? scaleTime(m[1], 0, 1, duration) : undefined;
  };
  return {
    id: r.id,
    createdAt: r.createdAt,
    source: {
      kind: input.file ? "upload" : "link",
      name: input.name || r.title,
      url: input.link,
      durationSec: duration,
    },
    objective: input.objective,
    context: input.context || undefined,
    provenance: "demo",
    summary: r.verdict,
    hook: {
      verdict:
        opening?.tone === "negative"
          ? "The opening is likely to lose viewers"
          : "The opening is likely to hold attention",
      detail: opening?.note ?? "No opening observation.",
      start: 0,
      end: Math.min(3, duration),
      confidence: "medium",
    },
    observations,
    audience: {
      existing: r.reactions.map((x) => ({
        segment: x.segment,
        fit: Math.round((x.score + 100) / 2),
        note: x.quote,
      })),
      expansion: r.gains.map((g) => ({
        segment: g.segment,
        rationale: `${g.why} (${g.size})`,
      })),
      mismatch: r.risks.map((g) => ({
        segment: g.segment,
        rationale: `${g.why} (${g.size})`,
      })),
    },
    competitive: [
      {
        title: "Comparable formats in your niche",
        note: "Demo placeholder. Live mode lists comparable public videos found by the research service.",
      },
    ],
    recommendations: r.suggestions.map((s, i) => ({
      priority: i < 2 ? "high" : i < 4 ? "medium" : "low",
      action: s,
      rationale:
        i === 0
          ? "Addresses the largest predicted drop-off."
          : "Supports the stated objective.",
      at: atOf(s),
    })),
    predictedAttention: curve,
    legacy: r,
  };
}

function demoPulse(query: string): PulseReport {
  const lead = stories[0];
  return {
    id: `pulse-${Date.now()}`,
    query,
    createdAt: Date.now(),
    provenance: "demo",
    story: { headline: lead.title, dek: lead.description, image: images.vinyl },
    conclusion:
      "Nostalgia-led formats are gaining share across short video. Creators who pair an old reference with a personal point of view get the conversation; straight re-uploads do not.",
    reaction: {
      summary: "Mostly warm, with fatigue around over-used sounds.",
      positive: 62,
      neutral: 24,
      negative: 14,
    },
    observations: [
      "Mentions grew about 2.7× week over week, peaking on the weekend.",
      "Unpolished live moments outperform polished recaps in the same accounts.",
      "Personal POV captions drive the longest comment threads.",
    ],
    narratives: stories.slice(0, 4).map((s, i) => ({
      id: s.id,
      title: s.title,
      summary: s.description,
      share: [38, 26, 21, 15][i],
      momentum: s.momentum,
      evidence: [
        {
          source: `${s.platform} · ${s.sources} sampled posts`,
          excerpt: s.description,
          at: `${s.age} h ago`,
        },
      ],
    })),
    momentum: momentumData.map((d) => ({
      label: d.day,
      value: d.mentions,
      previous: d.previous,
    })),
    signals: [
      { label: "Nostalgia sounds", direction: "up", strength: "high" },
      { label: "Crowd-shot recaps", direction: "up", strength: "medium" },
      { label: "Studio vlogs", direction: "flat", strength: "low" },
      { label: "Polished recap edits", direction: "down", strength: "medium" },
    ],
    opportunities: [
      "Pair a throwback reference with your own story rather than a straight remake.",
      "Post the raw crowd angle before the edited recap.",
    ],
    risks: [
      "Sound fatigue: the most-used nostalgia tracks are already showing negative replies.",
    ],
    recommendations: ["Test one nostalgia-led hook in Buzz before publishing."],
  };
}

export const demoCreatorAdapter: CreatorAdapter = {
  async overview(channels, on, signal) {
    let last = 0;
    const overview = await creatorApi.analyzeCreator(channels, (s) => {
      last = s;
      on({
        step: s,
        total: overviewSteps.length,
        label: overviewSteps[s],
        simulated: true,
      });
    });
    void last;
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    return {
      overview: withDemoProvenance(overview, channels),
      partial: false,
      warnings: [],
    };
  },
  async posts(channels, signal) {
    await wait(300, signal);
    return mockPosts(channels);
  },
  async analyzeMedia(input, on, signal) {
    await staged(input.concept ? conceptSteps : sandboxSteps, on, signal, 700);
    const link = input.link || `upload:${input.name}`;
    const r = input.concept
      ? mockConcept({
          title: input.name,
          description: input.context,
          ...input.concept,
        })
      : withKeyMetrics({
          ...mockSandbox(
            link,
            input.name,
            input.objective,
            isSellyChannels(input.channels),
          ),
          mode: "video",
        });
    const duration = input.durationSec ?? (input.link ? 1500 : 60);
    return fromLegacy(r, input, duration);
  },
  async pulse(query, _channels, on, signal) {
    await staged(
      [
        "Finding the story",
        "Reading reactions",
        "Clustering narratives",
        "Measuring momentum",
      ],
      on,
      signal,
      550,
    );
    return demoPulse(query);
  },
};

// ---------------------------------------------------------------- LIVE ----

type Out<R> = NonNullable<LiveJob<R>["output"]>;

function jobProgress(on: OnProgress, labels: Record<string, string>) {
  return (job: LiveJob<unknown>) =>
    on({
      step: 0,
      total: 0,
      label: labels[job.status] ?? "Analysing",
      simulated: false,
    });
}
const jobLabels = {
  queued: "Queued",
  running: "Gemini is analysing",
  succeeded: "Done",
  failed: "Failed",
};

const firstSentence = (t: string) => {
  const m = t.match(/^(.{20,140}?[.!?])(\s|$)/);
  return m ? m[1] : t.length > 120 ? `${t.slice(0, 117)}…` : t;
};
const kindProv = (k?: ClaimKind): Provenance =>
  k === "observed" ? "observed" : k ? "estimate" : "missing";

function sourcesFor(out: Out<unknown>, ids: string[]) {
  return out.sources.filter((s) => ids.includes(s.id));
}

async function runCreator(
  channels: Channel[],
  focus: string | undefined,
  on: OnProgress,
  signal?: AbortSignal,
) {
  on({ step: 0, total: 0, label: "Requesting research", simulated: false });
  const subject =
    channels.map((c) => `@${c.handle} (${c.platform})`).join(", ") || "Creator";
  const first = await request<LiveJob<LiveCreatorOutput>>("/creators/analyze", {
    body: {
      subject,
      channels: channels
        .map((c) => c.url)
        .filter((u) => u.startsWith("https://")),
      ...(focus ? { researchFocus: focus } : {}),
    },
    signal,
  });
  return pollJob(first, { signal, onUpdate: jobProgress(on, jobLabels) });
}

function overviewFromLive(
  out: Out<LiveCreatorOutput>,
  channels: Channel[],
): CreatorOverview {
  const r = out.result;
  const seg = (c: LiveClaim): AudienceSegment => ({
    name: firstSentence(c.statement),
    detail: c.statement,
    share: Number.NaN,
    growth: Number.NaN,
    platforms: [],
    kind: c.kind,
  });
  const name = channels[0] ? `@${channels[0].handle}` : "Creator";
  return {
    name,
    description: r.identity?.statement ?? r.executiveSummary,
    tags: [],
    totalFollowers: channels.reduce((s, c) => s + c.followers, 0),
    mainAudience: r.principalAudiences.map(seg),
    emergingAudience: r.growthAudiences.map(seg),
    discussions: [...r.narratives, ...r.reaction].slice(0, 5).map((c) => ({
      title: firstSentence(c.statement),
      summary: `${c.statement}${c.evidence.detail ? ` — ${c.evidence.detail}` : ""}`,
      sources: sourcesFor(out, c.evidence.sourceIds).map((x) => x.title),
    })),
    views: [],
    viewsNote: "Monthly view history isn't supplied by the live service yet.",
    conclusion: r.executiveSummary,
    tips: r.recommendations.map((x) => ({
      title: x.action,
      detail: `${x.rationale} Uncertainty: ${x.uncertainty}`,
      priority: x.priority,
    })),
    asOf: new Date(out.generatedAt).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    sources: out.sources.map((x) => ({ label: x.title, url: x.url })),
    generatedAt: new Date(out.generatedAt).getTime(),
    provenance: {
      identity: r.identity ? kindProv(r.identity.kind) : "missing",
      audience: r.principalAudiences.length ? "estimate" : "missing",
      discussions: r.narratives.length
        ? kindProv(r.narratives[0].kind)
        : "missing",
      views: "missing",
      advice: "estimate",
    },
    metrics: [
      ...r.historicalPerformance.slice(0, 4).map((m) => ({
        label: `${m.metric} · ${m.period}`,
        value: null,
        display: m.value,
        provenance: "observed" as const,
      })),
      ...(r.historicalPerformance.length
        ? []
        : [
            {
              label: "Performance history",
              value: null,
              provenance: "missing" as const,
            },
          ]),
    ],
  };
}

function warningsOf(out: Out<{ limitations?: string[]; status?: string }>) {
  return [
    ...(out.result.status === "insufficient_data"
      ? ["Gemini reported insufficient data for a full analysis."]
      : []),
    ...(out.groundingError
      ? [`Market research unavailable: ${out.groundingError.message}`]
      : []),
    ...(out.result.limitations ?? []),
  ];
}

const insightKind: Record<InsightCategory, Observation["kind"]> = {
  opening_hook: "hook",
  predicted_retention_risk: "retention-risk",
  strong_moment: "strong-moment",
  hotspot: "hotspot",
  audience_fit: "mismatch",
  narrative: "strong-moment",
  pacing: "retention-risk",
  visual: "strong-moment",
  audio: "strong-moment",
};
const insightTitle: Record<InsightCategory, string> = {
  opening_hook: "Opening hook",
  predicted_retention_risk: "Predicted drop-off risk",
  strong_moment: "Strong moment",
  hotspot: "Hotspot",
  audience_fit: "Audience fit",
  narrative: "Narrative",
  pacing: "Pacing",
  visual: "Visual",
  audio: "Audio",
};
const confidenceOf = (u: string): Observation["confidence"] =>
  /\bhigh\b/i.test(u) ? "low" : /\blow\b/i.test(u) ? "high" : "medium";

/** Saved Studio analyses of one talent, reopened from the server (no AI). */
export async function savedStudioAnalyses(
  channels: Channel[],
  signal?: AbortSignal,
): Promise<SandboxAnalysis[]> {
  const r = await request<{
    analyses: {
      jobId: string;
      savedAt: string;
      title: string | null;
      assetId: string | null;
      youtubeUrl: string | null;
      durationSeconds: number | null;
      output: Out<LiveHitlabOutput>;
    }[];
  }>("/studio/analyses", {
    body: {
      talentChannels: channels.map(({ platform, handle, url }) => ({
        platform,
        handle,
        url,
      })),
    },
    signal,
  });
  return r.analyses.map((x) => {
    const a = sandboxFromLive(
      x.output,
      x.jobId,
      {
        name: x.title ?? "Saved analysis",
        objective: "",
        context: "",
        link: x.youtubeUrl ?? undefined,
        channels,
      } as SandboxInput,
      x.assetId
        ? ({
            id: x.assetId,
            durationSeconds: x.durationSeconds,
          } as unknown as LiveAsset)
        : undefined,
    );
    return {
      ...a,
      source: { ...a.source, kind: x.assetId ? "upload" : "link" },
      savedAt: x.savedAt,
    };
  });
}

function sandboxFromLive(
  out: Out<LiveHitlabOutput>,
  jobId: string,
  input: SandboxInput,
  asset?: LiveAsset,
): SandboxAnalysis {
  const r = out.result;
  const extra = out as unknown as StudioExtras;
  const observations: Observation[] = r.insights.map((x, i) => ({
    id: `i${i}`,
    start: x.startSeconds ?? 0,
    end: x.endSeconds ?? undefined,
    untimed: x.startSeconds === null,
    kind: insightKind[x.category],
    title: insightTitle[x.category],
    detail:
      `${x.observation} ${x.recommendedImprovement ? `Try: ${x.recommendedImprovement}` : ""}`.trim(),
    confidence: confidenceOf(x.uncertainty),
    uncertainty: x.uncertainty,
  }));
  const hook = r.insights.find((x) => x.category === "opening_hook");
  const market = out.marketResearch;
  return {
    id: jobId,
    jobId,
    createdAt: new Date(out.generatedAt).getTime(),
    source: {
      kind: input.file ? "upload" : "link",
      name: input.name,
      url: input.link,
      durationSec: asset?.durationSeconds ?? input.durationSec,
      assetId: asset?.id,
    },
    objective: input.objective,
    context: input.context || undefined,
    provenance: "gemini",
    model: out.models.join(", "),
    strategy: extra.strategy,
    strategyError: extra.strategyError,
    score: extra.strategy?.verdict.aiScore,
    partial: r.status === "insufficient_data" || Boolean(out.groundingError),
    warnings: warningsOf(out),
    summary: r.summary,
    hook: {
      verdict: firstSentence(r.openingHook),
      detail: r.openingHook,
      start: hook?.startSeconds ?? 0,
      end: hook?.endSeconds ?? Math.min(3, asset?.durationSeconds ?? 3),
      confidence: hook ? confidenceOf(hook.uncertainty) : "medium",
    },
    observations,
    audience: {
      existing: r.existingAudienceFit
        ? [
            {
              segment: "Overall fit",
              fit: Number.NaN,
              note: r.existingAudienceFit,
            },
          ]
        : [],
      expansion: r.potentialNewAudiences.map((x) => ({
        segment: firstSentence(x),
        rationale: x,
      })),
      mismatch: r.audienceMismatch.map((x) => ({
        segment: firstSentence(x),
        rationale: x,
      })),
    },
    competitive: market
      ? [...market.similarFormatsAndCreators, ...market.opportunities].map(
          (c) => ({
            title: firstSentence(c.statement),
            note: c.statement,
            url: sourcesFor(out, c.evidence.sourceIds)[0]?.url,
          }),
        )
      : [],
    recommendations: r.creativeRecommendations.map((x) => ({
      action: x,
      rationale: "",
    })),
    humanTestingQuestions: r.humanTestingQuestions,
  };
}

function pulseFromLive(
  out: Out<LiveCreatorOutput>,
  query: string,
): PulseReport {
  const r = out.result;
  const ev = (c: LiveClaim) =>
    sourcesFor(out, c.evidence.sourceIds).map((s) => ({
      source: s.title,
      url: s.url,
      excerpt: c.evidence.detail,
      at: new Date(s.retrievedAt).toLocaleDateString("en-GB"),
    }));
  const story = r.story[0];
  return {
    id: `pulse-${out.generatedAt}`,
    query,
    createdAt: new Date(out.generatedAt).getTime(),
    provenance: "gemini",
    partial: r.status === "insufficient_data",
    warnings: warningsOf(out),
    story: {
      headline: story ? firstSentence(story.statement) : query,
      dek: story?.statement ?? r.executiveSummary,
    },
    conclusion: r.executiveSummary,
    reaction: null,
    observations: [...r.story.slice(1), ...r.reaction]
      .map((c) => c.statement)
      .slice(0, 5),
    narratives: r.narratives.map((c, i) => ({
      id: `n${i}`,
      title: firstSentence(c.statement),
      summary: c.statement,
      evidence: ev(c).length
        ? ev(c)
        : [{ source: "Evidence", excerpt: c.evidence.detail }],
    })),
    momentum: [],
    signals: [...r.momentum, ...r.signals].slice(0, 8).map((c) => ({
      label: firstSentence(c.statement),
      direction: /declin|drop|fall|down|less/i.test(c.statement)
        ? "down"
        : /grow|rise|up|more|increas/i.test(c.statement)
          ? "up"
          : "flat",
      strength:
        c.kind === "observed"
          ? "high"
          : c.kind === "estimate"
            ? "medium"
            : "low",
    })),
    opportunities: r.marketOpportunities.map((c) => c.statement),
    risks: r.limitations,
    recommendations: r.recommendations.map(
      (x) => `${x.action} — ${x.rationale}`,
    ),
  };
}

export interface PostInput {
  title: string;
  url?: string;
  description?: string;
  comments: string[];
}

export async function analyzeLivePost(
  input: PostInput,
  on: OnProgress,
  signal?: AbortSignal,
): Promise<Post> {
  const first = await request<LiveJob<LiveContentOutput>>("/content/analyze", {
    body: {
      title: input.title,
      ...(input.url ? { url: input.url } : {}),
      ...(input.description ? { description: input.description } : {}),
      comments: input.comments.map((text, i) => ({ id: `c${i + 1}`, text })),
    },
    signal,
  });
  const out = await pollJob(first, {
    signal,
    onUpdate: jobProgress(on, jobLabels),
  });
  const r = out.result;
  const theme = (
    c: LiveClaim,
    sentiment: "positive" | "negative" | "mixed",
  ) => ({
    label: firstSentence(c.statement),
    share: Number.NaN,
    sentiment,
    example: c.evidence.detail,
  });
  const lead =
    r.alerts[0] ?? r.reputationalRisks[0] ?? r.followUpOpportunities[0];
  const rec = r.recommendations[0];
  const yt = input.url ? youTubeId(input.url) : null;
  return {
    id: `live-${first.id}`,
    platform: yt ? "youtube" : "x",
    title: input.title,
    url: input.url,
    publishedAt: 0,
    durationSec: 0,
    views: 0,
    likes: 0,
    comments: input.comments.length,
    metricsUnavailable: true,
    sentiment: { positive: 0, neutral: 100, negative: 0 },
    viewsTimeline: [],
    summary: r.summary,
    keyMoments: [],
    themes: [
      ...r.recurringOpinions.map((c) => theme(c, "mixed")),
      ...r.positiveThemes.map((c) => theme(c, "positive")),
      ...r.negativeThemes.map((c) => theme(c, "negative")),
    ],
    recentComments: input.comments.slice(0, 6).map((text, i) => ({
      id: `c${i + 1}`,
      author: "commenter",
      text,
      likes: 0,
    })),
    flag: r.alerts[0]?.statement,
    analyzedAt: new Date(out.generatedAt).getTime(),
    monitor: {
      status: r.status === "insufficient_data" ? "collecting" : r.status,
      headline:
        rec?.action ??
        (lead ? firstSentence(lead.statement) : "No action suggested"),
      action: rec ? rec.rationale : "",
    },
    recommendations: r.recommendations.map((x) => ({
      action: x.action,
      priority: x.priority,
      rationale: x.rationale,
    })),
    evidence: [...r.hotspots, ...r.alerts].map((c) => ({
      quote: c.statement,
      source: c.evidence.detail,
    })),
  };
}

export const liveCreatorAdapter: CreatorAdapter = {
  async overview(channels, on, signal) {
    const out = await runCreator(channels, undefined, on, signal);
    return {
      overview: overviewFromLive(out, channels),
      partial: out.result.status === "insufficient_data",
      warnings: warningsOf(out),
    };
  },
  async posts() {
    // The live service analyses posts on request; there is no ingestion feed.
    return [];
  },
  async analyzeMedia(input, on, signal) {
    if (input.concept)
      throw new ApiError(
        "validation",
        "LIVE analyses videos. To test an idea, configure an LLM for the Buzz server in .env.",
        { retryable: false },
      );
    let asset: LiveAsset | undefined;
    if (input.file) {
      on({ step: 0, total: 0, label: "Uploading media", simulated: false });
      asset = await uploadAsset(input.file, signal);
    } else if (!input.link || !youTubeId(input.link)) {
      throw new ApiError(
        "validation",
        "LIVE analyses uploaded MP4/WebM files or YouTube links.",
        { retryable: false },
      );
    }
    on({ step: 0, total: 0, label: "Queuing analysis", simulated: false });
    const first = await request<LiveJob<LiveHitlabOutput>>("/hitlab/analyze", {
      body: {
        ...(asset ? { assetId: asset.id } : { youtubeUrl: input.link }),
        talentChannels: input.channels.map(({ platform, handle, url }) => ({
          platform,
          handle,
          url,
        })),
        audienceContext: [input.objective, input.context]
          .filter(Boolean)
          .join("\n\n")
          .slice(0, 3000),
        // Optional market research is a separate paid workflow; footage analysis needs one call.
        marketResearch: false,
        // Gemini watches the asset; Claude turns its observations into a
        // talent-aware verdict in the same job (persisted with it).
        strategy: true,
        title: input.name.slice(0, 200),
        pulseSignals: recentPulse.get(talentIdFromChannels(input.channels)),
      },
      signal,
    });
    const out = await pollJob(first, {
      signal,
      onUpdate: jobProgress(on, jobLabels),
    });
    return sandboxFromLive(out, first.id, input, asset);
  },
  async pulse(query, channels, on, signal) {
    const out = await runCreator(channels, query, on, signal);
    return pulseFromLive(out, query);
  },
};

// Outside LIVE, every creator is analysed by the studio LLM configured on
// the server (AI_PROVIDER). Sample data is used only for the Selly demo
// channels while no LLM is configured; a real creator never gets fixtures.
async function pick(channels: Channel[]): Promise<CreatorAdapter> {
  if (
    useMode.getState().mode === "demo" &&
    channels.length &&
    isSellyChannels(channels)
  )
    return demoCreatorAdapter;
  const status = await studioStatus();
  if (status?.configured) return studioAdapter;
  if (channels.length && isSellyChannels(channels)) return demoCreatorAdapter;
  throw unconfigured(status);
}

const studioOrDemoAdapter: CreatorAdapter = {
  overview: async (channels, on, signal) =>
    (await pick(channels)).overview(channels, on, signal),
  posts: async (channels, signal) =>
    (await pick(channels)).posts(channels, signal),
  analyzeMedia: async (input, on, signal) =>
    (await pick(input.channels)).analyzeMedia(input, on, signal),
  pulse: async (query, channels, on, signal) =>
    (await pick(channels)).pulse(query, channels, on, signal),
};

// LIVE research always uses the selected server reasoning provider. Media goes to Gemini.
const liveOrClaudeAdapter: CreatorAdapter = {
  overview: async (channels, on, signal) => {
    const status = await studioStatus();
    if (!status?.configured) throw unconfigured(status);
    return studioAdapter.overview(channels, on, signal);
  },
  posts: async (channels, signal) => {
    const status = await studioStatus();
    if (!status?.configured) throw unconfigured(status);
    return studioAdapter.posts(channels, signal);
  },
  analyzeMedia: async (input, on, signal) =>
    input.concept
      ? studioAdapter.analyzeMedia(input, on, signal)
      : liveCreatorAdapter.analyzeMedia(input, on, signal),
  pulse: async (query, channels, on, signal) => {
    const status = await studioStatus();
    if (!status?.configured) throw unconfigured(status);
    return studioAdapter.pulse(query, channels, on, signal);
  },
};

export function enableSamplePreview() {
  // Explicit opt-in; restricted to the existing Selly fixture in DEMO mode.
  sessionStorage.setItem("buzz-sample-preview", "selly");
}
export const creatorAdapter = (): CreatorAdapter => {
  if (useMode.getState().mode === "live") return liveOrClaudeAdapter;
  if (sessionStorage.getItem("buzz-sample-preview") === "selly")
    return {
      overview: (channels, on, signal) =>
        (isSellyChannels(channels)
          ? demoCreatorAdapter
          : studioOrDemoAdapter
        ).overview(channels, on, signal),
      posts: (channels, signal) =>
        (isSellyChannels(channels)
          ? demoCreatorAdapter
          : studioOrDemoAdapter
        ).posts(channels, signal),
      analyzeMedia: (input, on, signal) =>
        (isSellyChannels(input.channels)
          ? demoCreatorAdapter
          : studioOrDemoAdapter
        ).analyzeMedia(input, on, signal),
      pulse: (query, channels, on, signal) =>
        (isSellyChannels(channels)
          ? demoCreatorAdapter
          : studioOrDemoAdapter
        ).pulse(query, channels, on, signal),
    };
  return studioOrDemoAdapter;
};
