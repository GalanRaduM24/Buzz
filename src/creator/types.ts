// Creator studio domain model. Everything here is fed by mocks through the
// CreatorApi seam in api.ts; swap that seam for real services.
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
  /** One short line. */
  detail: string;
  /** Growth over the last 90 days, percent. */
  growth: number;
}

/** What the creator types in step 3. */
export interface Idea {
  text: string;
  title: string;
  /** Image address; an uploaded file stays in the browser. */
  thumbnail?: string;
}

export interface IdeaTip {
  title: string;
  detail: string;
  /** Fills in the form when the creator picks “Test this”. */
  idea: Idea;
}

export interface CreatorOverview {
  name: string;
  /** One sentence. */
  description: string;
  mainAudience: AudienceSegment[];
  emergingAudience: AudienceSegment[];
  /** Two sentences. */
  conclusion: string;
  ideas: IdeaTip[];
  sources?: { label: string; url: string }[];
  generatedAt: number;
}

export type PostStatus = "rising" | "ok" | "watch" | "alert";

export type AdviceAction = "continue" | "follow-up" | "respond";

export interface ThemeComment {
  text: string;
  likes: number;
}

export interface CommentTheme {
  label: string;
  /** Share of this post’s comments, 0–100. */
  share: number;
  sentiment: Sentiment;
  /** Viewers ask for something here. */
  ask?: boolean;
  /** Proof, most liked first. */
  comments: ThemeComment[];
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
  summary: string;
  keyMoments: { time: string; note: string }[];
  themes: CommentTheme[];
  /** Flagged pattern, e.g. a group of people feeling offended. */
  flag?: string;
}

export interface Advice {
  status: PostStatus;
  label: string;
  action: AdviceAction;
  headline: string;
  detail: string;
}

export interface IdeaReaction {
  who: string;
  why: string;
  /** A viewer comment from step 2 that supports it. */
  comment?: string;
}

export interface IdeaResult {
  id: string;
  idea: Idea;
  createdAt: number;
  /** 0–100. */
  score: number;
  /** Two sentences. */
  verdict: string;
  /** The one thing to improve. */
  improve: string;
  likes: IdeaReaction[];
  objections: IdeaReaction[];
  opinions: { text: string; share: number; tone: Sentiment }[];
}
