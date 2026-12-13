// Creator studio domain model. Everything here is fed by mocks in mock.ts
// through the CreatorApi seam in api.ts; swap that seam for real services.
export type Platform =
  | "instagram"
  | "tiktok"
  | "youtube"
  | "x"
  | "twitch"
  | "facebook";

export interface Channel {
  id: string;
  platform: Platform;
  handle: string;
  url: string;
  followers: number;
}

export type Sentiment = "positive" | "mixed" | "negative";

export interface AudienceSegment {
  name: string;
  /** observed / estimate / hypothesis when supplied by live research. */
  kind?: "observed" | "estimate" | "hypothesis";
  /** Share of the current audience, 0–100. */
  share: number;
  detail: string;
  /** Growth over the last 90 days, percent. */
  growth: number;
  platforms: Platform[];
}

export interface Discussion {
  title: string;
  summary: string;
  /** Unknown for live narratives, which carry no sentiment. */
  sentiment?: Sentiment;
  /** Mentions found during the scan, when known. */
  volume?: number;
  sources: string[];
  /** Where to read it: a comment thread, video or article. */
  link?: { label: string; url: string };
}

export interface Tip {
  title: string;
  detail: string;
  priority: "high" | "medium" | "low";
}

export type ViewsPoint = { month: string } & Partial<Record<Platform, number>>;

/** Tone of comments and mentions in a month, shares summing to 100. */
export interface ReactionsPoint {
  month: string;
  positive: number;
  mixed: number;
  negative: number;
  /** What drove the reactions that month. */
  event?: string;
}

export interface CreatorOverview {
  name: string;
  /** e.g. "Romanian influencer", "artist". */
  role?: string;
  description: string;
  tags: string[];
  totalFollowers: number;
  mainAudience: AudienceSegment[];
  emergingAudience: AudienceSegment[];
  discussions: Discussion[];
  views: ViewsPoint[];
  conclusion: string;
  tips: Tip[];
  /** Date the public data was collected. */
  asOf?: string;
  /** Follower counts found by research, keyed `${platform}:${handle}`. */
  followersByChannel?: Record<string, number>;
  viewsNote?: string;
  reactions?: ReactionsPoint[];
  reactionsNote?: string;
  sources?: { label: string; url: string }[];
  generatedAt: number;
  /** Where each block came from. Missing keys render as "not supplied". */
  provenance?: Partial<
    Record<
      "identity" | "audience" | "discussions" | "views" | "advice",
      Provenance
    >
  >;
  /** Headline metrics; only observed values are shown as facts. */
  metrics?: OverviewMetric[];
}

/** observed = read from a platform/API; estimate = AI inference;
 *  missing = not available; demo = fixture data. */
export type Provenance =
  | "observed"
  | "estimate"
  | "missing"
  | "demo"
  /** Externally authored AI text shipped with the demo dataset. */
  | "prewritten";

export interface OverviewMetric {
  label: string;
  value: number | null;
  /** Change versus the previous period, percent. */
  change?: number | null;
  format?: "number" | "percent";
  /** Text value when the source reports it as prose (e.g. "3.9M, Nov"). */
  display?: string;
  provenance: Provenance;
}

export type PostStatus = "rising" | "ok" | "watch" | "alert";

export type AdviceAction =
  | "continue"
  | "follow-up"
  | "respond"
  | "delete-apologize";

export interface CommentTheme {
  label: string;
  share: number;
  sentiment: Sentiment;
  example: string;
}

export interface PostComment {
  id: string;
  author: string;
  text: string;
  sentiment?: Sentiment;
  likes: number;
}

export interface Post {
  sourceKind?: "historical" | "live";
  /** Demo snapshot post: never load remote thumbnails or players. */
  offline?: boolean;
  collectedAt?: string;
  format?: string;
  formatNote?: string;
  id: string;
  platform: Platform;
  title: string;
  publishedAt: number;
  durationSec: number;
  views: number;
  likes: number;
  comments: number;
  /** Approximate public comment count when an exact count was unavailable. */
  commentsApprox?: number;
  /** Shares of comments, sum to 100. */
  sentiment: { positive: number; neutral: number; negative: number };
  /** No comment sample supported numerical sentiment. */
  sentimentUnavailable?: boolean;
  /** Views per hour since publish, newest last. */
  viewsTimeline: number[];
  summary: string;
  keyMoments: { time: string; note: string }[];
  themes: CommentTheme[];
  recentComments: PostComment[];
  /** Flagged pattern, e.g. a group of people feeling offended. */
  flag?: string;
  /** Simulation only: negative share this post's criticism grows to. */
  escalateTo?: number;
  isNew?: boolean;
  /** Public URL of the post, when known. */
  url?: string;
  thumbnail?: string;
  /** Directly playable media (mp4) when the backend can supply it. */
  mediaUrl?: string;
  /** Timestamps (seconds) the analysis refers to. */
  evidence?: { at?: number; quote: string; source: string }[];
  /** Server-computed monitor status; falls back to adviseFor() in demo. */
  monitor?: { status: MonitorStatus; headline: string; action: string };
  /** When the last analysis of this post completed. */
  analyzedAt?: number;
  /** Views/likes/comments were not supplied (live content analysis). */
  metricsUnavailable?: boolean;
  /** Recommendations from live content analysis. */
  recommendations?: {
    action: string;
    priority: "high" | "medium" | "low";
    rationale: string;
  }[];
}

export type MonitorStatus =
  | "healthy"
  | "opportunity"
  | "warning"
  | "critical"
  | "collecting";

export interface Advice {
  status: PostStatus;
  label: string;
  action: AdviceAction;
  headline: string;
  detail: string;
}

export interface SegmentReaction {
  segment: string;
  /** Predicted reaction, -100 (hostile) to 100 (love). */
  score: number;
  stayProbability: number;
  quote: string;
}

export type SandboxMode = "video" | "concept";

export interface KeyMetric {
  label: string;
  value: string;
  hint: string;
}

export interface ConceptInput {
  title: string;
  description: string;
  /** Thumbnail as a data URL (preview only; nothing is uploaded). */
  thumbnail: string;
  /** File name + size, used to keep the mock result repeatable. */
  fileKey: string;
}

export interface SandboxResult {
  id: string;
  /** "concept" = thumbnail + description of a video that is not filmed yet. */
  mode?: SandboxMode;
  /** The three numbers shown first: CTR, attention, promise clarity. */
  keyMetrics?: KeyMetric[];
  link: string;
  title: string;
  createdAt: number;
  verdict: string;
  score: number;
  predictedViews: [number, number];
  targetAudience: { name: string; fit: number; why: string }[];
  reactions: SegmentReaction[];
  gains: { segment: string; size: string; why: string }[];
  risks: { segment: string; size: string; why: string }[];
  moments: { time: string; note: string; tone: Sentiment }[];
  suggestions: string[];
  /** Optional richer read used for series pilots. */
  thumbnail?: string;
  kind?: string;
  premise?: string;
  perception?: { opinion: string; share: number; tone: Sentiment }[];
  impact?: { label: string; value: string; detail: string }[];
}

export interface TopFollower {
  id: string;
  name: string;
  handle: string;
  platform: Platform;
  segment: string;
  engagement: number;
}

export interface FollowerFeedback {
  followerId: string;
  rating: number;
  text: string;
  wouldShare: boolean;
  receivedAt: number;
}

// ---- HitLab Sandbox ---------------------------------------------------------

export type Confidence = "low" | "medium" | "high";

export interface Observation {
  id: string;
  /** Seconds from the start of the media. */
  start: number;
  end?: number;
  kind: "hook" | "retention-risk" | "strong-moment" | "hotspot" | "mismatch";
  title: string;
  detail: string;
  confidence: Confidence;
  /** Model-stated uncertainty in its own words (live). */
  uncertainty?: string;
  /** No timestamp supplied; listed but not placed on the timeline. */
  untimed?: boolean;
}

export interface SandboxAnalysis {
  mode?: SandboxMode;
  /** Talent-aware Claude strategy over the Gemini observations (LIVE). */
  strategy?: import("./strategy").StudioStrategy;
  strategyError?: string;
  /** Gemini's structured read of the footage and audio (LIVE). */
  media?: {
    structure: string;
    topic: string;
    pacing: string;
    visual: string | null;
    audio: string | null;
    audioProvenance?: {
      heard: string;
      origin:
        | "live_capture"
        | "soundtrack_or_overlay"
        | "voiceover"
        | "mixed"
        | "undetermined"
        | "no_audio";
      evidence: string;
      confidence: "low" | "medium" | "high";
    } | null;
  };
  /** DEMO only: authorized demonstration media served locally. */
  demoMedia?: { url: string; label: string; note: string };
  /** Talent the analysis belongs to (channel-derived id). */
  talentId?: string;
  /** Set when reopened from the server: generated earlier, no new AI call. */
  savedAt?: string;
  thumbnail?: string;
  /** 0-100 publish readiness, when the model returns one. */
  score?: number;
  id: string;
  createdAt: number;
  source: {
    kind: "upload" | "link";
    name: string;
    url?: string;
    durationSec?: number;
    /** Live asset id, reusable for an audience experiment. */
    assetId?: string;
  };
  /** Live job id, passed on as analysisJobId. */
  jobId?: string;
  /** Questions the model suggests testing with real people. */
  humanTestingQuestions?: string[];
  objective: string;
  context?: string;
  /** "gemini"/"claude" for model output; "demo" for fixtures. */
  provenance: "gemini" | "claude" | "demo";
  model?: string;
  partial?: boolean;
  warnings?: string[];
  summary: string;
  hook: {
    verdict: string;
    detail: string;
    start: number;
    end: number;
    confidence: Confidence;
  };
  observations: Observation[];
  audience: {
    existing: { segment: string; fit: number; note: string }[];
    expansion: { segment: string; rationale: string }[];
    mismatch: { segment: string; rationale: string }[];
  };
  competitive: { title: string; note: string; url?: string }[];
  recommendations: {
    priority?: "high" | "medium" | "low";
    action: string;
    rationale: string;
    at?: number;
  }[];
  /** Predicted attention curve: a hypothesis, never measured. 0–100. */
  predictedAttention?: { t: number; value: number }[];
  /** Real playback retention, only when supplied by experiment data. */
  measuredRetention?: { t: number; value: number; n: number }[];
  /** Legacy result kept for the original demo sections. */
  legacy?: SandboxResult;
}

// ---- Research (Internet Pulse) ---------------------------------------------

export interface PulseEvidence {
  source: string;
  url?: string;
  excerpt: string;
  at?: string;
}

export interface PulseReport {
  id: string;
  query: string;
  createdAt: number;
  provenance: "gemini" | "claude" | "demo";
  partial?: boolean;
  warnings?: string[];
  story: { headline: string; dek: string; image?: string };
  conclusion: string;
  reaction: {
    summary: string;
    positive: number;
    neutral: number;
    negative: number;
  } | null;
  observations: string[];
  narratives: {
    id: string;
    title: string;
    summary: string;
    share?: number;
    momentum?: number;
    evidence: PulseEvidence[];
  }[];
  momentum: { label: string; value: number; previous?: number }[];
  signals: {
    label: string;
    direction: "up" | "down" | "flat";
    strength: Confidence;
  }[];
  opportunities: string[];
  risks: string[];
  recommendations: string[];
}
