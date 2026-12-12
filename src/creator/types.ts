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
  sentiment: Sentiment;
  /** Mentions found during the scan, when known. */
  volume?: number;
  sources: string[];
}

export interface Tip {
  title: string;
  detail: string;
  priority: "high" | "medium" | "low";
}

export type ViewsPoint = { month: string } & Partial<Record<Platform, number>>;

export interface CreatorOverview {
  name: string;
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
  viewsNote?: string;
  sources?: { label: string; url: string }[];
  generatedAt: number;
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
  sentiment: Sentiment;
  likes: number;
}

export interface Post {
  id: string;
  platform: Platform;
  title: string;
  publishedAt: number;
  durationSec: number;
  views: number;
  likes: number;
  comments: number;
  /** Shares of comments, sum to 100. */
  sentiment: { positive: number; neutral: number; negative: number };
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
}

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

export interface SandboxResult {
  id: string;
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
