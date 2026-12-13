import type { Channel, Post } from "./types";
import {
  artistIdForChannels,
  briefingForArtist,
  rosterArtist,
  rosterArtists,
} from "./globalRecords";
import type { Brief, RosterArtist, RosterFormatSummary } from "./globalRecords";

export type ChannelSizeTier =
  | "Emerging"
  | "Developing"
  | "Established"
  | "Major"
  | "Superstar"
  | "Unknown";

export function classifyChannelSize(
  subscribers: number | null | undefined,
): ChannelSizeTier {
  if (
    typeof subscribers !== "number" ||
    !Number.isFinite(subscribers) ||
    subscribers < 0
  )
    return "Unknown";
  if (subscribers < 10_000) return "Emerging";
  if (subscribers < 100_000) return "Developing";
  if (subscribers < 500_000) return "Established";
  if (subscribers < 2_000_000) return "Major";
  return "Superstar";
}

export function scaleGuidance(tier: ChannelSizeTier) {
  switch (tier) {
    case "Emerging":
      return "Focus on discovery, community prompts and repeatable creative formats. Test ideas within the artist’s own baseline; this tier does not imply a particular budget or team size.";
    case "Developing":
      return "Build repeatable catalogue and community touchpoints. Use collaborations and format tests when the available evidence supports them.";
    case "Established":
      return "Connect release campaigns to the catalogue, optimize creative variations and consider strategic collaborations supported by the roster.";
    case "Major":
      return "Coordinate release campaigns, creative optimization and selective catalogue collaborations; keep each format’s baseline distinct.";
    case "Superstar":
      return "Activate the catalogue across formats. Consider international campaign experiments only where market, rights and platform data support them.";
    case "Unknown":
      return "Verify the official YouTube channel and subscriber count before making a scale-specific recommendation.";
  }
}

export type GrowthFormat = "shorts" | "longform";
export interface FormatEvidence {
  format: GrowthFormat;
  sampleSize: number;
  medianViews: number | null;
  viewsPerSubscriberPct: number | null;
  likeRatePct: number | null;
  likeSampleSize: number;
  commentRatePct: number | null;
  commentSampleSize: number;
  commentsApproximate: boolean;
  source: "selected posts" | "historical roster sample";
}

const finiteCount = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function formatOf(post: Post): GrowthFormat | null {
  if (post.platform !== "youtube") return null;
  const format = post.format?.toLowerCase().replace(/[\s_-]/g, "");
  if (format === "short" || format === "shorts") return "shorts";
  if (format === "video" || format === "longform" || format === "longvideo")
    return "longform";
  return null;
}

function postEvidence(
  posts: Post[],
  format: GrowthFormat,
  subscribers: number | null,
): FormatEvidence {
  const matching = posts.filter((post) => formatOf(post) === format);
  const withViews = matching.filter(
    (post) => finiteCount(post.views) && post.views > 0,
  );
  const likeRates = withViews.flatMap((post) =>
    finiteCount(post.likes) ? [(post.likes / post.views) * 100] : [],
  );
  const commentRates: number[] = [];
  let commentsApproximate = false;
  for (const post of withViews) {
    if (finiteCount(post.comments)) {
      commentRates.push((post.comments / post.views) * 100);
    } else if (finiteCount(post.commentsApprox)) {
      commentRates.push((post.commentsApprox / post.views) * 100);
      commentsApproximate = true;
    }
  }
  const medianViews = median(withViews.map((post) => post.views));
  return {
    format,
    sampleSize: withViews.length,
    medianViews,
    viewsPerSubscriberPct:
      medianViews !== null && finiteCount(subscribers) && subscribers > 0
        ? (medianViews / subscribers) * 100
        : null,
    likeRatePct: median(likeRates),
    likeSampleSize: likeRates.length,
    commentRatePct: median(commentRates),
    commentSampleSize: commentRates.length,
    commentsApproximate,
    source: "selected posts",
  };
}

function snapshotEvidence(
  format: GrowthFormat,
  source: RosterFormatSummary | undefined,
  subscribers: number | null,
): Partial<FormatEvidence> {
  if (!source) return {};
  const medianViews = finiteCount(source.median_views)
    ? source.median_views
    : null;
  return {
    sampleSize: finiteCount(source.posts_sampled)
      ? source.posts_sampled
      : undefined,
    medianViews,
    viewsPerSubscriberPct: finiteCount(
      source.median_views_as_pct_of_subscribers,
    )
      ? source.median_views_as_pct_of_subscribers
      : medianViews !== null && finiteCount(subscribers) && subscribers > 0
        ? (medianViews / subscribers) * 100
        : null,
    source: "historical roster sample",
  };
}

export function formatEvidence(
  posts: Post[],
  subscribers: number | null,
  roster: RosterArtist | null,
  useHistoricalRoster: boolean,
): FormatEvidence[] {
  const youtube = roster?.youtube;
  return (["shorts", "longform"] as const).map((format) => {
    const current = postEvidence(posts, format, subscribers);
    if (!useHistoricalRoster) return current;
    const historical = snapshotEvidence(
      format,
      format === "shorts" ? youtube?.shorts : youtube?.long_videos,
      subscribers,
    );
    return { ...current, ...historical };
  });
}

export function cadenceEvidence(posts: Post[]) {
  const dated = posts
    .filter(
      (post) =>
        post.platform === "youtube" &&
        Number.isFinite(post.publishedAt) &&
        post.publishedAt > 0,
    )
    .map((post) => post.publishedAt)
    .sort((a, b) => a - b);
  const gaps = dated
    .slice(1)
    .map((date, index) => (date - dated[index]) / 86_400_000)
    .filter((days) => days >= 0);
  return {
    sampleSize: dated.length,
    medianGapDays: median(gaps),
    latestPostAt: dated.at(-1) ?? null,
  };
}

export function subscribersForTalent(
  channels: Channel[],
  data: {
    accounts: {
      platform: string;
      handle: string;
      metrics: { subscribers: number | null } | null;
    }[];
  } | null,
  fallback: number,
  observed: boolean,
): number | null {
  const youtube = channels.filter((channel) => channel.platform === "youtube");
  const collected = youtube.flatMap((channel) => {
    const account = data?.accounts.find(
      (candidate) =>
        candidate.platform === "youtube" &&
        candidate.handle.replace(/^@/, "").toLowerCase() ===
          channel.handle.replace(/^@/, "").toLowerCase(),
    );
    return finiteCount(account?.metrics?.subscribers)
      ? [account!.metrics!.subscribers!]
      : [];
  });
  if (collected.length) return Math.max(...collected);
  return observed || !finiteCount(fallback) ? null : fallback;
}

export interface CatalogueEvidence {
  artistId: string;
  title: string;
  url?: string;
  views: number | null;
  sourceLabel: string;
  collectedAt?: string;
}

export interface CatalogueConnection {
  ids: [string, string];
  title: string;
  evidence: CatalogueEvidence;
}

const catalogueSeeds: Omit<CatalogueConnection, "evidence">[] = [
  { ids: ["adi", "holy-molly"], title: "Totul meu" },
  { ids: ["antonia", "florianrus"], title: "Dududum" },
  { ids: ["inna", "florianrus"], title: "7 Zile" },
  { ids: ["minelli", "florianrus"], title: "Ceruri Aurii" },
  { ids: ["irina-rimes", "the-motans"], title: "Oare m-ai iubi" },
  { ids: ["em44", "adi"], title: "Când timpul face pași" },
  { ids: ["sickotoy", "minelli"], title: "Yesterday" },
];

const fold = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

function catalogueCandidates(artist: RosterArtist) {
  const youtube = artist.youtube;
  return [
    ...(youtube?.long_videos?.best_post
      ? [
          {
            ...youtube.long_videos.best_post,
            sourceLabel: "sampled long-form standout",
          },
        ]
      : []),
    ...(youtube?.shorts?.best_post
      ? [
          {
            ...youtube.shorts.best_post,
            sourceLabel: "sampled Shorts standout",
          },
        ]
      : []),
    ...(youtube?.latest_posts ?? []).map((post) => ({
      ...post,
      sourceLabel: "sampled recent upload",
    })),
  ];
}

function verifiedEvidence(
  ids: string[],
  title: string,
): CatalogueEvidence | null {
  for (const id of ids) {
    const artist = rosterArtist(id);
    if (!artist) continue;
    const match = catalogueCandidates(artist).find((candidate) =>
      fold(candidate.title ?? "").includes(fold(title)),
    );
    if (match) {
      return {
        artistId: id,
        title: match.title ?? title,
        url: match.url,
        views: finiteCount(match.views) ? match.views : null,
        sourceLabel: match.sourceLabel,
        collectedAt: artist.youtube?.collected_at,
      };
    }
  }
  return null;
}

export function catalogueConnectionsFor(
  artistId: string | null,
): CatalogueConnection[] {
  if (!artistId) return [];
  return catalogueSeeds.flatMap((seed) => {
    if (!seed.ids.includes(artistId)) return [];
    const evidence = verifiedEvidence(seed.ids, seed.title);
    return evidence ? [{ ...seed, evidence }] : [];
  });
}

function tierRank(tier: ChannelSizeTier) {
  return (
    ["Emerging", "Developing", "Established", "Major", "Superstar"] as const
  ).indexOf(tier as Exclude<ChannelSizeTier, "Unknown">);
}

function subscriberDistance(a: number, b: number) {
  return Math.abs(Math.log10(Math.max(1, a)) - Math.log10(Math.max(1, b)));
}

function leadingFormat(artist: RosterArtist): GrowthFormat | null {
  const shorts = artist.youtube?.shorts?.median_views_as_pct_of_subscribers;
  const longform =
    artist.youtube?.long_videos?.median_views_as_pct_of_subscribers;
  if (!finiteCount(shorts) && !finiteCount(longform)) return null;
  if (!finiteCount(shorts)) return "longform";
  if (!finiteCount(longform)) return "shorts";
  if (shorts === longform) return null;
  return shorts > longform ? "shorts" : "longform";
}

function knownRosterArtist(artist: RosterArtist) {
  const subscribers = artist.youtube?.subscribers;
  return (
    finiteCount(subscribers) &&
    (finiteCount(artist.youtube?.shorts?.posts_sampled) ||
      finiteCount(artist.youtube?.long_videos?.posts_sampled))
  );
}

export type NewPartnershipKind =
  | "Comparable-scale partnership"
  | "Cross-tier growth opportunity"
  | "Experimental new partnership";

export interface NewPartnershipSuggestion {
  kind: NewPartnershipKind;
  partner: RosterArtist;
}

function pairKey(a: string, b: string) {
  return [a, b].sort().join("|");
}

export function newPartnershipSuggestions(
  artistId: string | null,
): NewPartnershipSuggestion[] {
  const current = rosterArtist(artistId);
  const currentSubscribers = current?.youtube?.subscribers;
  const currentTier = classifyChannelSize(currentSubscribers);
  if (!current || currentTier === "Unknown" || !knownRosterArtist(current))
    return [];
  const existing = new Set(
    catalogueSeeds.map(({ ids }) => pairKey(ids[0], ids[1])),
  );
  const candidates = rosterArtists().filter(
    (artist) =>
      artist.id !== current.id &&
      knownRosterArtist(artist) &&
      !existing.has(pairKey(current.id, artist.id)),
  );
  const used = new Set<string>();
  const suggestions: NewPartnershipSuggestion[] = [];
  const choose = (
    kind: NewPartnershipKind,
    pool: RosterArtist[],
    sort: (a: RosterArtist, b: RosterArtist) => number,
  ) => {
    const partner = pool
      .filter((candidate) => !used.has(candidate.id))
      .sort(sort)[0];
    if (!partner) return;
    used.add(partner.id);
    suggestions.push({ kind, partner });
  };
  const sameTier = candidates.filter(
    (candidate) =>
      classifyChannelSize(candidate.youtube?.subscribers) === currentTier,
  );
  choose("Comparable-scale partnership", sameTier, (a, b) => {
    const distance =
      subscriberDistance(currentSubscribers!, a.youtube!.subscribers!) -
      subscriberDistance(currentSubscribers!, b.youtube!.subscribers!);
    return distance || a.id.localeCompare(b.id);
  });
  const currentRank = tierRank(currentTier);
  const crossTier = candidates.filter((candidate) => {
    const rank = tierRank(classifyChannelSize(candidate.youtube?.subscribers));
    return rank >= 0 && Math.abs(rank - currentRank) === 1;
  });
  choose("Cross-tier growth opportunity", crossTier, (a, b) => {
    const aComplement = leadingFormat(a) !== leadingFormat(current) ? 0 : 1;
    const bComplement = leadingFormat(b) !== leadingFormat(current) ? 0 : 1;
    const complement = aComplement - bComplement;
    const distance =
      subscriberDistance(currentSubscribers!, a.youtube!.subscribers!) -
      subscriberDistance(currentSubscribers!, b.youtube!.subscribers!);
    return complement || distance || a.id.localeCompare(b.id);
  });
  const experimental = candidates.filter(
    (candidate) => !used.has(candidate.id),
  );
  choose("Experimental new partnership", experimental, (a, b) => {
    const aComplement = leadingFormat(a) !== leadingFormat(current) ? 0 : 1;
    const bComplement = leadingFormat(b) !== leadingFormat(current) ? 0 : 1;
    const complement = aComplement - bComplement;
    const aHasBoth =
      finiteCount(a.youtube?.shorts?.posts_sampled) &&
      finiteCount(a.youtube?.long_videos?.posts_sampled);
    const bHasBoth =
      finiteCount(b.youtube?.shorts?.posts_sampled) &&
      finiteCount(b.youtube?.long_videos?.posts_sampled);
    return (
      complement ||
      Number(bHasBoth) - Number(aHasBoth) ||
      a.id.localeCompare(b.id)
    );
  });
  return suggestions;
}

export function briefingForChannels(channels: Channel[]): Brief | null {
  return briefingForArtist(artistIdForChannels(channels));
}
