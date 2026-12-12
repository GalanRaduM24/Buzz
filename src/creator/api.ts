// Integration seam for the creator studio. The mock implementation below
// stands in for: an LLM with web search (overview), platform APIs/scrapers
// plus comment classification (posts), and a video-understanding model
// (HitLab). Replace `creatorApi` with a real client; the UI only uses this.
import type {
  Advice,
  ConceptInput,
  Channel,
  CreatorOverview,
  FollowerFeedback,
  Post,
  SandboxResult,
  TopFollower,
} from "./types";
import { isSellyChannels } from "./personas/selly";
import {
  mockConcept,
  mockFeedback,
  mockOverview,
  mockPosts,
  mockSandbox,
  withKeyMetrics,
} from "./mock";

export type Progress = (step: number) => void;

export interface CreatorApi {
  analyzeCreator: (
    channels: Channel[],
    onStep?: Progress,
  ) => Promise<CreatorOverview>;
  listPosts: (channels: Channel[]) => Promise<Post[]>;
  analyzeClip: (
    input: { link: string; title: string; goal: string; channels: Channel[] },
    onStep?: Progress,
  ) => Promise<SandboxResult>;
  /** Test a video idea before it is filmed: thumbnail + description. */
  testConcept: (
    input: ConceptInput,
    onStep?: Progress,
  ) => Promise<SandboxResult>;
  requestFeedback: (
    resultId: string,
    followers: TopFollower[],
    onFeedback: (f: FollowerFeedback) => void,
  ) => () => void;
}

export const overviewSteps = [
  "Searching the web for coverage",
  "Reading public profiles",
  "Sampling comments across channels",
  "Clustering audience and discussions",
  "Writing conclusion and advice",
];
export const sandboxSteps = [
  "Fetching the unlisted clip",
  "Transcribing and detecting scenes",
  "Matching against your audience segments",
  "Simulating reactions per segment",
];

export const conceptSteps = [
  "Reading the thumbnail",
  "Checking the title and promise",
  "Matching against your audience segments",
  "Simulating reactions per segment",
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function staged(n: number, onStep?: Progress, ms = 650) {
  for (let i = 0; i < n; i++) {
    onStep?.(i);
    await wait(ms);
  }
}

export const creatorApi: CreatorApi = {
  async analyzeCreator(channels, onStep) {
    await staged(overviewSteps.length, onStep);
    return mockOverview(channels);
  },
  async listPosts(channels) {
    await wait(300);
    return mockPosts(channels);
  },
  async analyzeClip(input, onStep) {
    await staged(sandboxSteps.length, onStep, 800);
    return withKeyMetrics({
      ...mockSandbox(
        input.link,
        input.title,
        input.goal,
        isSellyChannels(input.channels),
      ),
      mode: "video",
    });
  },
  async testConcept(input, onStep) {
    await staged(conceptSteps.length, onStep, 700);
    return mockConcept(input);
  },
  requestFeedback(_id, followers, onFeedback) {
    const timers = followers.map((f, i) =>
      setTimeout(
        () => onFeedback(mockFeedback(f, i)),
        1800 + i * 1500 + Math.random() * 900,
      ),
    );
    return () => timers.forEach(clearTimeout);
  },
};

/** Rule-based status + advice from comment signals. A real backend would
 *  produce this with an LLM over the comment stream. */
export function adviseFor(post: Post): Advice {
  const { positive, negative } = post.sentiment;
  const ageH = (Date.now() - post.publishedAt) / 3600_000;
  const recent = post.viewsTimeline.slice(-3);
  const accelerating = recent.length === 3 && recent[2] > recent[0] * 1.15;
  const ask = post.themes.find((t) => /next|series|part|weekly/i.test(t.label));
  if (post.flag || negative >= 35)
    return {
      status: "alert",
      label: "Action needed",
      action: negative >= 45 ? "delete-apologize" : "respond",
      headline:
        negative >= 45
          ? "Consider taking it down and posting a short apology"
          : "Respond quickly before this becomes the story",
      detail:
        negative >= 45
          ? "Criticism now outweighs support and is concentrated in one group. Archive the clip and post a sincere, short apology video in the next few hours."
          : `A specific group feels hurt (${post.themes.find((t) => t.sentiment === "negative")?.label ?? "negative cluster"}). Pin a reply that acknowledges it, or record a 30-second follow-up today. If negative share passes 45%, take it down.`,
    };
  if (ageH < 1)
    return {
      status: "ok",
      label: "Collecting",
      action: "continue",
      headline: "Early signal is collecting",
      detail:
        "Too few comments for a reliable read. Check back after the first hour.",
    };
  if (negative >= 20)
    return {
      status: "watch",
      label: "Watch",
      action: "respond",
      headline: "A complaint is building up",
      detail: `“${post.themes.find((t) => t.sentiment === "negative")?.example ?? "criticism"}” keeps coming back. Reply to the top critical comment and keep an eye on it.`,
    };
  if (positive >= 75 && (accelerating || ask))
    return {
      status: "rising",
      label: "Rising",
      action: "follow-up",
      headline: ask
        ? "Audience is asking for more: post a follow-up fast"
        : "Momentum is accelerating",
      detail: ask
        ? `${ask.share}% of comments ask for a continuation. A follow-up within 24–48 hours usually captures most of this demand.`
        : "Views per hour are still climbing. Pin a comment and reply to early fans to keep it in feeds.",
    };
  return {
    status: "ok",
    label: "On track",
    action: "continue",
    headline: "Performing as expected",
    detail: "Sentiment is healthy. No action needed; keep the format going.",
  };
}
