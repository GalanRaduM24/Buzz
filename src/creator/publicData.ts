import { request, accountScope } from "../live/http";
import type { Channel, CreatorOverview, Post } from "./types";
import { readFilters, rangeDays } from "./workspace";
import { overviewFrom } from "./studio";

export interface CollectedAccount {
  id: string;
  platform: Channel["platform"];
  handle: string;
  url: string;
  collected_at: string | null;
  metrics: {
    title: string;
    subscribers: number | null;
    views: number | null;
    videos: number | null;
    source: string;
    sourceKind?: string;
    collectedAt: string | null;
  } | null;
}
export interface CollectedPost {
  id: string;
  title: string;
  publishedAt: string | null;
  url: string;
  thumbnail: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  commentsApprox?: number | null;
  durationSec: number | null;
  platform: "youtube";
  format: string;
  formatNote: string;
  source: string;
  sourceKind?: string;
  collectedAt: string | null;
}
export interface PublicSnapshot {
  period: number | null;
  talent: {
    id: string;
    name: string;
    origin: string;
    profile?: {
      labelPage: string | null;
      spotifyUrl: string | null;
      aliases?: string[];
      kind?: string;
      description?: string;
      keywords?: string[];
      excludeTerms?: string[];
      locale?: { language: string; country: string };
      wikipedia?: { lang: string; title: string };
    };
  };
  accounts: CollectedAccount[];
  posts: CollectedPost[];
  sync: {
    status: string;
    lastSuccessAt: string | null;
    lastAttemptAt: string;
    complete: boolean;
    cursors: Record<string, string | null>;
    errors: string[];
    unavailable: number;
  } | null;
  insights: Parameters<typeof overviewFrom>[0] | null;
  roster: { status: string; imported: number };
  history: {
    account_id: string;
    resource_id: string;
    source: string;
    collected_at: string;
    metrics: { subscribers: number | null; views: number | null };
  }[];
}
const pending = new Map<string, Promise<PublicSnapshot>>();
export function collect(
  channels: Channel[],
  options: { refresh?: boolean; cursors?: Record<string, string | null> } = {},
) {
  const body = {
    channels: channels.map(({ platform, handle, url }) => ({
      platform,
      handle,
      url,
    })),
    days: rangeDays(readFilters().range),
    ...options,
  };
  const key = `${accountScope()}:` + JSON.stringify(body);
  let work = pending.get(key);
  if (!work) {
    work = request<PublicSnapshot>("/data/creator", { body }).finally(() =>
      pending.delete(key),
    );
    pending.set(key, work);
  }
  return work;
}
export function collectedOverview(
  data: PublicSnapshot,
  channels: Channel[],
): CreatorOverview {
  const known = data.accounts.filter((a) => a.metrics?.subscribers != null);
  const total = known.reduce(
    (sum, a) => sum + (a.metrics?.subscribers ?? 0),
    0,
  );
  const sources = data.accounts
    .filter((a) => a.metrics)
    .map((a) => ({
      label: `${a.metrics!.source} · ${a.metrics!.collectedAt ?? "collection date unavailable"}`,
      url: a.url,
    }));
  const base: CreatorOverview = data.insights
    ? overviewFrom(data.insights, channels)
    : {
        name: data.talent.name,
        description:
          "Public YouTube data. AI intelligence has not been generated for this talent.",
        tags: [],
        totalFollowers: total,
        mainAudience: [],
        emergingAudience: [],
        discussions: [],
        views: [],
        conclusion:
          "AI briefing unavailable. Generate insights to reason over the collected content and public channel data.",
        tips: [],
        generatedAt: Date.now(),
      };
  const dates = data.accounts
    .flatMap((a) => (a.metrics?.collectedAt ? [a.metrics.collectedAt] : []))
    .sort();
  return {
    ...base,
    name: data.talent.name,
    role:
      data.talent.origin === "global-records"
        ? "Global Records artist"
        : "Creator",
    totalFollowers: known.length ? total : Number.NaN,
    followersByChannel: Object.fromEntries(
      known.map((a) => [
        `${a.platform}:${a.handle.toLowerCase()}`,
        a.metrics!.subscribers!,
      ]),
    ),
    // AI numbers must never become observed social metrics.
    views: [],
    viewsNote:
      "Monthly earned views require comparable dated snapshots or authorized Analytics data. Lifetime public views are shown separately.",
    reactions: [],
    reactionsNote: "No measured comment sample is connected.",
    asOf: dates.at(-1),
    sources: [
      ...sources,
      ...(data.talent.profile?.labelPage
        ? [
            {
              label: "Global Records artist profile",
              url: data.talent.profile.labelPage,
            },
          ]
        : []),
      ...(base.sources ?? []),
    ],
    provenance: {
      identity: known.length ? "observed" : "missing",
      views: "missing",
      audience: data.insights ? "estimate" : "missing",
      discussions: data.insights ? "estimate" : "missing",
      advice: data.insights ? "estimate" : "missing",
    },
    metrics: [
      {
        label: "Followers",
        value: known.length ? total : null,
        provenance: known.length ? "observed" : "missing",
      },
    ],
  };
}
export function collectedPosts(data: PublicSnapshot): Post[] {
  return data.posts.map((p) => ({
    id: `youtube-${p.id}`,
    platform: p.platform,
    title: p.title,
    publishedAt: p.publishedAt ? Date.parse(p.publishedAt) : 0,
    durationSec: p.durationSec ?? 0,
    views: p.views ?? Number.NaN,
    likes: p.likes ?? Number.NaN,
    comments: p.comments ?? Number.NaN,
    commentsApprox: p.commentsApprox ?? undefined,
    sentiment: { positive: 0, neutral: 0, negative: 0 },
    sentimentUnavailable: true,
    viewsTimeline: [],
    summary: `${p.source} · ${p.collectedAt ?? "collection date unavailable"}. Audience and creative analysis have not been generated.`,
    keyMoments: [],
    themes: [],
    recentComments: [],
    url: p.url,
    thumbnail: p.thumbnail ?? undefined,
    sourceKind: p.sourceKind === "historical" ? "historical" : "live",
    collectedAt: p.collectedAt ?? undefined,
    format: p.format,
    formatNote: p.formatNote,
    monitor: {
      status: "collecting",
      headline: "Public metrics collected",
      action: "Run content analysis for a qualitative assessment.",
    },
  }));
}
