// Studio adapter: real data for any creator from the LLM picked on the
// server (AI_PROVIDER=gemini|claude). One call fills Overview and Posts;
// HitLab and Pulse run one call each on demand. Nothing here falls back to
// sample data: without a configured LLM a real creator gets an error.
import { create } from "zustand";
import type {
  AudienceSegment,
  Channel,
  CreatorOverview,
  MonitorStatus,
  Post,
  PulseReport,
  SandboxAnalysis,
  ViewsPoint,
} from "./types";
import type { CreatorAdapter, OnProgress, SandboxInput } from "./adapters";
import { ApiError, request, accountScope } from "../live/http";
import { youTubeId } from "../components/media";

// ---- server contract (server/studio/schema.mjs) -----------------------------

type Plat = Channel["platform"];
type Sent = "positive" | "mixed" | "negative";
interface Meta {
  provider: "gemini" | "claude";
  model: string;
  generatedAt: string;
  seconds: number;
  fallback?: { from: "gemini" | "claude"; reason: string };
}
interface Seg {
  name: string;
  kind: "observed" | "estimate" | "hypothesis";
  share: number | null;
  growth: number | null;
  detail: string;
  platforms: Plat[];
}
interface CreatorReport {
  status: "ok" | "insufficient_data";
  meta: Meta;
  overview: {
    name: string;
    role: string;
    asOf: string;
    channels: {
      platform: Plat;
      handle: string;
      followers: number | null;
      source: string | null;
    }[];
    mainAudience: Seg[];
    emergingAudience: Seg[];
    discussions: {
      title: string;
      summary: string;
      sentiment: Sent;
      sources: string[];
      link: { label: string; url: string } | null;
    }[];
    views: { month: string; platform: Plat; views: number | null }[];
    viewsNote: string;
    reactions: {
      month: string;
      positive: number;
      mixed: number;
      negative: number;
      event: string | null;
    }[];
    reactionsNote: string;
    conclusion: string;
    tips: CreatorOverview["tips"];
    sources: { label: string; url: string }[];
  };
  posts: {
    platform: Plat;
    title: string;
    url: string | null;
    publishedAt: string;
    durationSec: number | null;
    views: number | null;
    likes: number | null;
    comments: number | null;
    sentiment: Post["sentiment"] | null;
    summary: string;
    keyMoments: Post["keyMoments"];
    themes: (Omit<Post["themes"][number], "share"> & {
      share: number | null;
    })[];
    flag: string | null;
    status: "rising" | "ok" | "watch" | "alert";
    headline: string;
    advice: string;
  }[];
}
interface HitlabReport {
  meta: Meta;
  score: number;
  summary: string;
  hook: {
    verdict: string;
    detail: string;
    confidence: "low" | "medium" | "high";
  };
  observations: {
    kind: SandboxAnalysis["observations"][number]["kind"];
    title: string;
    detail: string;
    confidence: "low" | "medium" | "high";
    startSec: number | null;
    uncertainty: string;
  }[];
  audience: Omit<SandboxAnalysis["audience"], "existing"> & {
    existing: { segment: string; fit: number | null; note: string }[];
  };
  competitive: { title: string; note: string; url: string | null }[];
  recommendations: {
    priority: "high" | "medium" | "low";
    action: string;
    rationale: string;
  }[];
  humanTestingQuestions: string[];
  limitations: string[];
}
interface PulseOut {
  meta: Meta;
  story: { headline: string; dek: string };
  conclusion: string;
  reaction: PulseReport["reaction"];
  observations: string[];
  narratives: {
    title: string;
    summary: string;
    share: number | null;
    evidence: {
      source: string;
      url: string | null;
      excerpt: string;
      at: string | null;
    }[];
  }[];
  momentum: { label: string; value: number; previous: number | null }[];
  signals: PulseReport["signals"];
  opportunities: string[];
  risks: string[];
  recommendations: string[];
}
export interface StudioStatus {
  provider: "gemini" | "claude";
  configured: boolean;
  model: string;
  multimodal?: { provider: "gemini"; configured: boolean; model: string };
}

// ---- status -----------------------------------------------------------------

interface StudioState {
  status: StudioStatus | null;
  checked: boolean;
}
export const useStudio = create<StudioState>(() => ({
  status: null,
  checked: false,
}));

let pending: Promise<StudioStatus | null> | null = null;
let checkedAt = 0;
export function updateStudioStatus(status: StudioStatus | null) {
  useStudio.setState({ status, checked: true });
  checkedAt = Date.now();
}
/** Asks the server which LLM is configured. null = server not running. */
export function studioStatus(): Promise<StudioStatus | null> {
  if (Date.now() - checkedAt < 30000 && useStudio.getState().status)
    return Promise.resolve(useStudio.getState().status);
  pending ??= request<{ studio?: StudioStatus }>("/health")
    .then((h) => h.studio ?? null)
    .catch(() => null)
    .then((status) => {
      updateStudioStatus(status);
      return status;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}
export const studioReady = () =>
  Boolean(useStudio.getState().status?.configured);

export function unconfigured(status: StudioStatus | null): ApiError {
  return new ApiError(
    "provider",
    status
      ? `No LLM is configured on the server. Set ${status.provider === "claude" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY"} in .env and restart \`npm run live\`.`
      : "Real creators are analysed by the HitLab server. Fill in .env and start it with `npm run live`.",
    { retryable: true },
  );
}

// ---- mapping ----------------------------------------------------------------

const prov = (m: Meta): "claude" | "gemini" =>
  m.provider === "claude" ? "claude" : "gemini";
const label = (m: Meta) =>
  `${m.provider === "claude" ? "Claude" : "Gemini"} · ${m.model}${m.fallback ? " (fallback)" : ""}`;

function segment(s: Seg): AudienceSegment {
  return {
    name: s.name,
    kind: s.kind,
    share: s.share ?? Number.NaN,
    growth: s.growth ?? Number.NaN,
    detail: s.detail,
    platforms: s.platforms,
  };
}

export function overviewFrom(
  r: CreatorReport,
  channels: Channel[],
): CreatorOverview {
  const o = r.overview;
  const views: ViewsPoint[] = [];
  for (const v of o.views) {
    if (v.views === null) continue;
    let row = views.find((p) => p.month === v.month);
    if (!row) views.push((row = { month: v.month }));
    row[v.platform] = v.views;
  }
  const followers = channels.map(
    (c) =>
      o.channels.find(
        (x) =>
          x.platform === c.platform &&
          x.handle.replace(/^@/, "").toLowerCase() === c.handle.toLowerCase(),
      )?.followers ?? null,
  );
  const known = followers.filter((f): f is number => f !== null);
  const total = known.reduce((s, f) => s + f, 0);
  const last = views.at(-1);
  const prev = views.at(-2);
  const sum = (p?: ViewsPoint) =>
    p
      ? Object.entries(p).reduce(
          (s, [k, v]) => (k === "month" ? s : s + (Number(v) || 0)),
          0,
        )
      : 0;
  const top = o.mainAudience.map((s) => s.share);
  return {
    name: o.name,
    role: o.role,
    description: `${o.name}, ${o.role}`,
    tags: [],
    totalFollowers: total,
    mainAudience: o.mainAudience.slice(0, 3).map(segment),
    emergingAudience: o.emergingAudience.slice(0, 2).map(segment),
    discussions: o.discussions.slice(0, 5).map((d) => ({
      title: d.title,
      summary: d.summary,
      sentiment: d.sentiment,
      sources: d.sources,
      link: d.link ?? undefined,
    })),
    views,
    viewsNote: o.viewsNote,
    reactions: o.reactions.map((x) => ({ ...x, event: x.event ?? undefined })),
    reactionsNote: o.reactionsNote,
    conclusion: o.conclusion,
    tips: o.tips,
    asOf: o.asOf,
    followersByChannel: Object.fromEntries(
      channels.flatMap((c, i) => {
        const f = followers[i];
        return f === null
          ? []
          : [[`${c.platform}:${c.handle.toLowerCase()}`, f]];
      }),
    ),
    sources: o.sources,
    generatedAt: Date.parse(r.meta.generatedAt) || Date.now(),
    provenance: {
      identity: "observed",
      audience: "estimate",
      discussions: "observed",
      views: views.length ? "observed" : "missing",
      advice: "estimate",
    },
    metrics: [
      {
        label: "Followers",
        value: known.length ? total : null,
        provenance: known.length ? "observed" : "missing",
      },
      {
        label: `Views · ${last?.month ?? "last month"}`,
        value: last ? sum(last) : null,
        change:
          last && prev && sum(prev)
            ? Math.round(((sum(last) - sum(prev)) / sum(prev)) * 100)
            : null,
        provenance: last ? "observed" : "missing",
      },
      {
        label: "Top 3 segments",
        value:
          top.every((x) => x !== null) && top.length
            ? top.reduce<number>((s, x) => s + (x ?? 0), 0)
            : null,
        format: "percent",
        provenance:
          top.every((x) => x !== null) && top.length ? "estimate" : "missing",
      },
      { label: "Engagement rate", value: null, provenance: "missing" },
    ],
  };
}

const monitor: Record<CreatorReport["posts"][number]["status"], MonitorStatus> =
  {
    rising: "opportunity",
    ok: "healthy",
    watch: "warning",
    alert: "critical",
  };

function hashId(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}

function postsFrom(r: CreatorReport): Post[] {
  const at = Date.parse(r.meta.generatedAt) || Date.now();
  return r.posts.map((p) => {
    const yt = p.url ? youTubeId(p.url) : null;
    return {
      id: `p-${hashId(p.url || p.title + p.publishedAt)}`,
      platform: p.platform,
      title: p.title,
      publishedAt: Date.parse(p.publishedAt) || 0,
      durationSec: p.durationSec ?? 0,
      views: p.views ?? 0,
      likes: p.likes ?? 0,
      comments: p.comments ?? 0,
      metricsUnavailable:
        p.views === null || p.likes === null || p.comments === null,
      sentiment: p.sentiment ?? { positive: 0, neutral: 0, negative: 0 },
      sentimentUnavailable: p.sentiment === null,
      viewsTimeline: [],
      summary: p.summary,
      keyMoments: p.keyMoments,
      themes: p.themes.map((t) => ({ ...t, share: t.share ?? Number.NaN })),
      recentComments: [],
      flag: p.flag ?? undefined,
      url: p.url ?? undefined,
      thumbnail: yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : undefined,
      analyzedAt: at,
      monitor: {
        status: monitor[p.status],
        headline: p.headline,
        action: p.advice,
      },
    };
  });
}

// ---- adapter ----------------------------------------------------------------

const body = (channels: Channel[]) => ({
  channels: channels.map((c) => ({
    platform: c.platform,
    handle: c.handle,
    url: c.url,
  })),
});

// Overview and Posts share one LLM call per channel set.
const reports = new Map<
  string,
  { promise: Promise<CreatorReport>; at: number; done: boolean }
>();
function creatorReport(
  channels: Channel[],
  signal?: AbortSignal,
  refresh = false,
) {
  // Per signed-in account and channel set: never reused across accounts.
  const key =
    `${accountScope()}:` +
    channels
      .map((c) => `${c.platform}:${c.handle.toLowerCase()}`)
      .sort()
      .join("|");
  let entry = reports.get(key);
  if (entry?.done && (refresh || Date.now() - entry.at > 30 * 60_000)) {
    reports.delete(key);
    entry = undefined;
  }
  if (!entry) {
    const next = {
      promise: null as unknown as Promise<CreatorReport>,
      at: Date.now(),
      done: false,
    };
    next.promise = request<CreatorReport>(
      `/studio/creator${refresh ? "?refresh=1" : ""}`,
      { body: body(channels) },
    )
      .then((r) => {
        next.done = true;
        next.at = Date.now();
        return r;
      })
      .catch((error) => {
        if (reports.get(key) === next) reports.delete(key);
        throw error;
      });
    reports.set(key, next);
    entry = next;
  }
  if (!signal) return entry.promise;
  // One shared request populates Overview and Content. Cancelling one consumer must not cancel the other.
  return new Promise<CreatorReport>((resolve, reject) => {
    const cancel = () => reject(new DOMException("Aborted", "AbortError"));
    if (signal.aborted) {
      cancel();
      return;
    }
    signal.addEventListener("abort", cancel, { once: true });
    entry!.promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", cancel));
  });
}

function progress(on: OnProgress, what: string) {
  const provider =
    useStudio.getState().status?.provider === "claude" ? "Claude" : "Gemini";
  on({
    step: 0,
    total: 0,
    label: `${provider} is researching ${what}`,
    simulated: false,
  });
}

let refreshNext = false;
/** The next overview() call skips the server and browser caches. */
export const refreshStudio = () => {
  refreshNext = true;
};

export const studioAdapter: CreatorAdapter = {
  async overview(channels, on, signal) {
    progress(on, "the creator");
    const refresh = refreshNext;
    refreshNext = false;
    const r = await creatorReport(channels, signal, refresh);
    const warnings = [
      ...(r.status === "insufficient_data"
        ? [
            "The LLM could not find enough public information about this creator.",
          ]
        : []),
    ];
    return {
      overview: overviewFrom(r, channels),
      partial: r.status !== "ok",
      warnings,
    };
  },
  async posts(channels, signal) {
    return postsFrom(await creatorReport(channels, signal));
  },
  async analyzeMedia(input: SandboxInput, on, signal) {
    if (!input.link && !input.concept)
      throw new ApiError(
        "validation",
        "The LLM reads public pages, not uploaded files. Paste the unlisted YouTube or TikTok link instead.",
        { retryable: false },
      );
    progress(on, input.concept ? "the idea" : "the clip");
    const r = await request<HitlabReport>("/studio/hitlab", {
      body: {
        link: input.link,
        title: input.name,
        objective: input.objective,
        context: input.context,
        ...(input.concept?.thumbnail ? { image: input.concept.thumbnail } : {}),
        ...body(input.channels),
      },
      signal,
    });
    const duration = input.durationSec;
    return {
      id: `studio-${hashId((input.link ?? input.name) + r.meta.generatedAt)}`,
      createdAt: Date.now(),
      source: {
        kind: input.link ? "link" : "upload",
        name: input.name,
        url: input.link,
        durationSec: duration,
      },
      objective: input.objective,
      context: input.context,
      provenance: prov(r.meta),
      model: label(r.meta),
      score: Math.round(Math.max(0, Math.min(100, r.score))),
      partial: r.limitations.length > 0,
      warnings: r.limitations,
      summary: r.summary,
      hook: { ...r.hook, start: 0, end: 3 },
      observations: r.observations.map((o, i) => ({
        id: `o${i}`,
        start: o.startSec ?? 0,
        kind: o.kind,
        title: o.title,
        detail: o.detail,
        confidence: o.confidence,
        uncertainty: o.uncertainty,
        untimed: o.startSec === null,
      })),
      audience: {
        ...r.audience,
        existing: r.audience.existing.map((s) => ({
          ...s,
          fit: s.fit ?? Number.NaN,
        })),
      },
      competitive: r.competitive.map((c) => ({
        ...c,
        url: c.url ?? undefined,
      })),
      recommendations: r.recommendations,
      humanTestingQuestions: r.humanTestingQuestions,
    };
  },
  async pulse(query, channels, on, signal) {
    progress(on, "the conversation");
    const r = await request<PulseOut>("/studio/pulse", {
      body: { query, ...body(channels) },
      signal,
    });
    return {
      id: `pulse-${hashId(query + r.meta.generatedAt)}`,
      query,
      createdAt: Date.now(),
      provenance: prov(r.meta),
      story: r.story,
      conclusion: r.conclusion,
      reaction: r.reaction,
      observations: r.observations,
      narratives: r.narratives.map((n, i) => ({
        id: `n${i}`,
        title: n.title,
        summary: n.summary,
        share: n.share ?? undefined,
        evidence: n.evidence.map((e) => ({
          ...e,
          url: e.url ?? undefined,
          at: e.at ?? undefined,
        })),
      })),
      momentum: r.momentum.map((m) => ({
        ...m,
        previous: m.previous ?? undefined,
      })),
      signals: r.signals,
      opportunities: r.opportunities,
      risks: r.risks,
      recommendations: r.recommendations,
    };
  },
};
