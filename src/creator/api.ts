// Integration seam for the creator studio. The mock implementation below
// stands in for: an LLM with web search (overview), platform APIs/scrapers
// plus comment classification (posts), and a model that checks an idea
// against those comments. Replace `creatorApi` with a real client; the UI
// only uses this.
import type {
  Advice,
  Channel,
  CreatorOverview,
  Idea,
  IdeaResult,
  Post,
} from "./types";
import { mockOverview, mockPosts, signalsFor } from "./mock";
import { mockIdea } from "./mockIdea";

export type Progress = (step: number) => void;

export interface CreatorApi {
  analyzeCreator: (
    channels: Channel[],
    onStep?: Progress,
  ) => Promise<CreatorOverview>;
  listPosts: (channels: Channel[]) => Promise<Post[]>;
  testIdea: (
    input: { idea: Idea; channels: Channel[] },
    onStep?: Progress,
  ) => Promise<IdeaResult>;
}

export const overviewSteps = [
  "Reading your public profiles",
  "Sampling comments on your posts",
  "Sorting what viewers love, dislike and ask for",
  "Finding ideas worth testing",
];
export const ideaSteps = [
  "Reading your idea",
  "Checking it against your comments",
  "Working out who may object",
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
  async testIdea({ idea, channels }, onStep) {
    await staged(ideaSteps.length, onStep);
    return mockIdea(idea, signalsFor(channels), mockPosts(channels));
  },
};

/** Rule-based status + advice from comment signals. A real backend would
 *  produce this with an LLM over the comment stream. */
export function adviseFor(post: Post): Advice {
  const { positive, negative } = post.sentiment;
  const ageH = (Date.now() - post.publishedAt) / 3600_000;
  const complaint = post.themes.find((t) => t.sentiment === "negative");
  const ask = post.themes.find((t) => t.ask);
  if (post.flag || negative >= 35)
    return {
      status: "alert",
      label: "Action needed",
      action: "respond",
      headline: "Answer before this becomes the story",
      detail: "Pin a reply, or record a 30-second answer today.",
    };
  if (ageH < 1)
    return {
      status: "ok",
      label: "Too early to say",
      action: "continue",
      headline: "Comments are still coming in",
      detail: "Check back an hour after posting.",
    };
  if (negative >= 20)
    return {
      status: "watch",
      label: "Watch",
      action: "respond",
      headline: "A complaint is growing",
      detail: `${complaint ? `${complaint.share}% of comments are about “${complaint.label}”. ` : ""}Reply to the most liked one.`,
    };
  if (positive >= 75 && ask)
    return {
      status: "rising",
      label: "Follow up",
      action: "follow-up",
      headline: "Viewers ask for more",
      detail: `${ask.share}% of comments are about “${ask.label}”.`,
    };
  return {
    status: "ok",
    label: "On track",
    action: "continue",
    headline: "Nothing to do",
    detail: "The comments are healthy.",
  };
}

/** An idea to test, built from what viewers of this post ask for. */
export function followUpFor(post: Post): Idea {
  const ask = post.themes.find((t) => t.ask);
  return {
    title: `Follow-up: ${post.title}`,
    text: `A follow-up to “${post.title}”. ${ask ? `Viewers ask: “${ask.comments[0].text}”` : ""}`,
  };
}

/** A sample reply. It is a fixed template filled from the post; a real
 *  backend would write it with an LLM. */
export function draftFor(post: Post): string {
  const concern = post.themes.find((t) => t.sentiment === "negative")?.label;
  return `Thank you for being honest with me. I’ve read your comments${concern ? ` about “${concern}”` : ""} and I understand why it matters to you.

[Say what you will check or change, and by when.]

I’m reading the replies here today, so tell me if I missed something.`;
}
