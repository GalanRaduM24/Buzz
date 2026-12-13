// DEMO only: the historical Global Records snapshot and the prewritten
// (externally authored) AI briefings, matched by stable artist ID. Nothing
// here calls an API or a model. Observed values keep their source and
// collection date; null stays unavailable, never zero.
import artistsFile from "../../data/global-records-artists.json";
import briefsFile from "../../data/buzz-global-records-ai-briefs.json";
import goldenFile from "../../data/demo-golden-antonia.json";
import savedPulseFile from "../../data/demo-pulse-antonia.json";
import type { PulseScan } from "../pulse/types";
import type { Channel, CreatorOverview, Platform, Post } from "./types";
import type { PublicSnapshot } from "./publicData";
import { collectedOverview, collectedPosts } from "./publicData";

export const PROVENANCE_LABEL =
  "Historical public data · Prewritten AI briefing";
export const DEFAULT_ARTIST = "antonia";
const SOURCE = "global-records snapshot";
const PREFIX = "gr:";

type Item = {
  text?: string;
  title?: string;
  detail?: string;
  priority?: string;
  kind?: string;
};
export interface Brief {
  id: string;
  name: string;
  dataStatus: string;
  baseline?: {
    subscribers?: number | null;
    longVideoSampleCount?: number | null;
    longVideoMedianViews?: number | null;
    shortsSampleCount?: number | null;
    shortsMedianViews?: number | null;
    engagementSampleCount?: number | null;
    medianLikeRatePct?: number | null;
    medianCommentRatePct?: number | null;
    anchorTitleExcerpt?: string | null;
    anchorViewsRounded?: number | null;
  };
  sections: {
    summary: {
      executiveSummary: string;
      nextMove: string;
      riskToReview: string;
    };
    performance: { brief: string; risk?: string };
    audience: { brief: string; hypotheses: Item[]; measurementPlan: string };
    "content-series": {
      brief: string;
      seriesRecommendation: string;
      seriesStatus: string;
    };
    "internet-pulse": {
      status: string;
      brief: string;
      watchQueries: string[];
      watchQuestion: string;
    };
    benchmarking: { brief: string; peerRanking: unknown };
    "growth-strategy": {
      objective: string;
      actions: Item[];
      successMetrics: string;
      status: string;
    };
    content: { brief: string; recommendation: string; comparisonNote: string };
    studio: {
      status: string;
      title: string;
      objective: string;
      variantPlan: string;
      reviewCriteria: string[];
      measurementPlan: string;
      note: string;
    };
  };
}
export type DemoSnapshot = PublicSnapshot & { brief: Brief | null };

export interface RosterFormatSummary {
  posts_sampled?: number | null;
  median_views?: number | null;
  median_views_as_pct_of_subscribers?: number | null;
  best_post?: {
    title?: string;
    url?: string;
    views?: number | null;
    times_median?: number | null;
  };
}
interface Social {
  status?: string;
  url?: string | null;
  handle?: string | null;
  collected_at?: string;
  subscribers?: number | null;
  total_views?: number | null;
  public_uploads?: number | null;
  long_videos?: RosterFormatSummary & {
    oldest_sampled_age_days_approx?: number | null;
  };
  shorts?: RosterFormatSummary;
  consistency?: {
    days_since_last_post?: number | null;
    long_videos_last_90_days?: number | null;
    long_videos_last_90_days_is_minimum?: boolean;
  };
  engagement_latest_posts?: {
    posts_sampled?: number | null;
    median_like_rate_pct?: number | null;
    median_comment_rate_pct?: number | null;
  };
  latest_posts?: {
    format?: string;
    title: string;
    url: string;
    published_at?: string | null;
    views?: number | null;
    likes?: number | null;
    comments?: number | null;
    comments_approx?: number | null;
  }[];
}
export interface RosterArtist {
  id: string;
  name: string;
  label_page?: string | null;
  spotify_url?: string | null;
  youtube?: Social;
  instagram?: Social;
  tiktok?: Social;
}
const artists = (artistsFile as unknown as { artists: RosterArtist[] }).artists;
const briefs = (briefsFile as unknown as { artists: Record<string, Brief> })
  .artists;
const byId = new Map(artists.map((a) => [a.id, a]));

// Golden demo: Antonia's team-written strategy overlays her prewritten
// briefing section by section (same artist ID only).
{
  const g = goldenFile as unknown as {
    artistId: string;
    sections: Record<string, Record<string, unknown>>;
  };
  const target = briefs[g.artistId];
  if (target)
    for (const [k, v] of Object.entries(g.sections)) {
      const s = target.sections as unknown as Record<string, object>;
      s[k] = { ...s[k], ...v };
    }
}

/** A genuine saved Internet Pulse scan, replayed in DEMO (never re-run). */
export function savedPulseFor(
  artistId: string | null,
): { savedAt: string; report: PulseScan } | null {
  const f = savedPulseFile as unknown as {
    artistId: string;
    savedAt: string;
    report: PulseScan;
  };
  return artistId === f.artistId ? f : null;
}

const num = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const iso = (v?: string | null) =>
  v && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null;

/** The roster artist behind a set of demo channels, if any. */
export function artistOf(channels: Channel[]): string | null {
  const id = channels[0]?.id;
  return id?.startsWith(PREFIX) ? id.split(":")[1] : null;
}

function canonicalAccount(value: string) {
  try {
    return new URL(value).href.toLowerCase().replace(/\/$/, "");
  } catch {
    return value.replace(/^@/, "").toLowerCase();
  }
}

/** Resolves the selected channels to a unique roster identity when possible. */
export function artistIdForChannels(channels: Channel[]): string | null {
  const demoId = artistOf(channels);
  if (demoId && byId.has(demoId)) return demoId;
  const selected = channels.filter((channel) => channel.platform === "youtube");
  if (!selected.length) return null;
  const matches = artists.filter((artist) => {
    const rosterChannels = channelsFor(artist.id).filter(
      (channel) => channel.platform === "youtube",
    );
    return selected.every((channel) =>
      rosterChannels.some(
        (rosterChannel) =>
          canonicalAccount(channel.url) ===
            canonicalAccount(rosterChannel.url) ||
          canonicalAccount(channel.handle) ===
            canonicalAccount(rosterChannel.handle),
      ),
    );
  });
  return matches.length === 1 ? matches[0].id : null;
}

export function rosterArtist(id: string | null): RosterArtist | null {
  return id ? (byId.get(id) ?? null) : null;
}

export function briefingForArtist(id: string | null): Brief | null {
  return id ? (briefs[id] ?? null) : null;
}

export function rosterArtists(): RosterArtist[] {
  return artists;
}

export function channelsFor(artistId: string): Channel[] {
  const a = byId.get(artistId);
  if (!a) return [];
  const out: Channel[] = [];
  for (const platform of ["youtube", "instagram", "tiktok"] as Platform[]) {
    const s = a[platform as "youtube" | "instagram" | "tiktok"];
    if (!s?.url) continue;
    const handle =
      s.handle ??
      new URL(s.url).pathname.split("/").filter(Boolean).at(-1) ??
      a.id;
    out.push({
      id: `${PREFIX}${a.id}:${platform}`,
      platform,
      handle: handle.replace(/^@/, ""),
      url: s.url,
      // Only YouTube has collected counts; the rest stay unavailable.
      followers:
        platform === "youtube"
          ? (num(s.subscribers) ?? Number.NaN)
          : Number.NaN,
    });
  }
  // An artist with no linked account still needs one selectable entry.
  if (!out.length)
    out.push({
      id: `${PREFIX}${a.id}:none`,
      platform: "youtube",
      handle: `${a.name} · no linked channel`,
      url: a.label_page ?? "https://globalrecords.com/our-artists/",
      followers: Number.NaN,
    });
  return out;
}

export function talents() {
  return artists
    .map((a) => ({ id: a.id, name: a.name, channels: channelsFor(a.id) }))
    .sort((x, y) => x.name.localeCompare(y.name));
}

/** Same shape the LIVE backend builds from this roster file. */
export function snapshot(artistId: string): DemoSnapshot {
  const a = byId.get(artistId)!;
  const yt = a.youtube?.status === "collected" ? a.youtube : undefined;
  const collectedAt = iso(yt?.collected_at);
  const accounts: PublicSnapshot["accounts"] = channelsFor(artistId)
    .filter((c) => !c.id.endsWith(":none"))
    .map((c) => ({
      id: c.id,
      platform: c.platform,
      handle: c.handle,
      url: c.url,
      collected_at: c.platform === "youtube" ? collectedAt : null,
      metrics:
        c.platform === "youtube" && yt
          ? {
              title: a.name,
              subscribers: num(yt.subscribers),
              views: num(yt.total_views),
              videos: num(yt.public_uploads),
              source: SOURCE,
              sourceKind: "historical",
              collectedAt,
            }
          : null,
    }));
  const posts: PublicSnapshot["posts"] = (yt?.latest_posts ?? []).flatMap(
    (p) => {
      const u = new URL(p.url);
      const id =
        u.searchParams.get("v") ?? u.pathname.split("/").filter(Boolean).at(-1);
      if (!id || !/^[\w-]{11}$/.test(id)) return [];
      return [
        {
          id,
          title: p.title,
          publishedAt: iso(p.published_at),
          url: p.url,
          thumbnail: null,
          views: num(p.views),
          likes: num(p.likes),
          comments: num(p.comments),
          commentsApprox: num(p.comments_approx),
          durationSec: null,
          platform: "youtube" as const,
          format: p.format === "short" ? "shorts" : "video",
          formatNote: "Format from collected roster snapshot.",
          source: SOURCE,
          sourceKind: "historical",
          collectedAt,
        },
      ];
    },
  );
  return {
    period: null,
    talent: {
      id: `${PREFIX}${a.id}`,
      name: a.name,
      origin: "global-records",
      profile: {
        labelPage: a.label_page ?? null,
        spotifyUrl: a.spotify_url ?? null,
      },
    },
    accounts,
    posts,
    sync: {
      status: "historical",
      lastSuccessAt: collectedAt,
      lastAttemptAt: collectedAt ?? "",
      complete: true,
      cursors: {},
      errors: [],
      unavailable: 0,
    },
    insights: null,
    roster: { status: "imported", imported: artists.length },
    // No matched dated series exists in the snapshot: no fabricated history.
    history: [],
    brief: briefs[a.id] ?? null,
  };
}

/** Overview from the snapshot, with the prewritten briefing as its text. */
export function demoOverview(
  data: DemoSnapshot,
  channels: Channel[],
): CreatorOverview {
  const o = collectedOverview(data, channels);
  const b = data.brief?.sections;
  if (!b) return o;
  return {
    ...o,
    description: b.performance.brief,
    conclusion: b.summary.executiveSummary,
    // Hypotheses only: no shares, no growth, no measured demographics.
    mainAudience: b.audience.hypotheses.map((h, i) => ({
      name: `Audience hypothesis ${i + 1}`,
      kind: "hypothesis" as const,
      share: Number.NaN,
      growth: Number.NaN,
      detail: h.text ?? "",
      platforms: channels.map((c) => c.platform),
    })),
    emergingAudience: [],
    discussions: [],
    tips: b["growth-strategy"].actions.map((x) => ({
      title: x.title ?? "",
      detail: x.detail ?? "",
      priority: (["high", "medium", "low"].includes(x.priority ?? "")
        ? x.priority
        : "medium") as "high" | "medium" | "low",
    })),
    provenance: {
      ...o.provenance,
      audience: "prewritten",
      advice: "prewritten",
      discussions: "missing",
    },
  };
}

export function demoPosts(data: DemoSnapshot): Post[] {
  return collectedPosts(data).map((p) => ({
    ...p,
    offline: true,
    summary: `${SOURCE} · collected ${p.collectedAt ?? "date unavailable"}. Historical public metrics; no creative analysis was run.`,
    monitor: {
      status: "collecting",
      headline: "Historical public metrics",
      action: "Open the Content brief for the prewritten recommendation.",
    },
  }));
}
