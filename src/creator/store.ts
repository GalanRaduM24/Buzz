import { create } from "zustand";
import type {
  Channel,
  CreatorOverview,
  FollowerFeedback,
  Post,
  SandboxResult,
} from "./types";
import { creatorApi } from "./api";
import { incomingFor, makeComment } from "./mock";
import { isSellyChannels } from "./personas/selly";

const key = (sessionId: string) => `hitlab-creator-channels-${sessionId}`;

interface CreatorState {
  sessionId: string | null;
  channels: Channel[];
  overview: CreatorOverview | null;
  overviewStep: number;
  analyzing: boolean;
  posts: Post[];
  live: boolean;
  ticks: number;
  sandbox: SandboxResult[];
  feedback: Record<string, FollowerFeedback[]>;
  shared: Record<string, string[]>;
  hydrate: (sessionId: string | null) => void;
  setChannels: (channels: Channel[]) => void;
  analyze: () => Promise<void>;
  loadPosts: () => Promise<void>;
  setLive: (live: boolean) => void;
  tick: () => void;
  addSandbox: (r: SandboxResult) => void;
  share: (resultId: string, followerIds: string[]) => void;
  addFeedback: (resultId: string, f: FollowerFeedback) => void;
}

export const useCreator = create<CreatorState>((set, get) => ({
  sessionId: null,
  channels: [],
  overview: null,
  overviewStep: 0,
  analyzing: false,
  posts: [],
  live: true,
  ticks: 0,
  sandbox: [],
  feedback: {},
  shared: {},
  hydrate: (sessionId) => {
    if (sessionId === get().sessionId) return;
    let channels: Channel[] = [];
    try {
      channels = sessionId
        ? JSON.parse(sessionStorage.getItem(key(sessionId)) || "[]")
        : [];
    } catch {
      channels = [];
    }
    set({
      sessionId,
      channels,
      overview: null,
      posts: [],
      ticks: 0,
      sandbox: [],
      feedback: {},
      shared: {},
    });
  },
  setChannels: (channels) => {
    const id = get().sessionId;
    if (id) sessionStorage.setItem(key(id), JSON.stringify(channels));
    set({ channels, overview: null, posts: [], ticks: 0 });
  },
  analyze: async () => {
    if (get().analyzing) return;
    set({ analyzing: true, overviewStep: 0 });
    const overview = await creatorApi.analyzeCreator(get().channels, (s) =>
      set({ overviewStep: s }),
    );
    set({ overview, analyzing: false });
  },
  loadPosts: async () => {
    const posts = await creatorApi.listPosts(get().channels);
    set({ posts, ticks: 0 });
  },
  setLive: (live) => set({ live }),
  // Simulates the real-time stream: new views/comments, one post whose
  // criticism keeps growing, and fresh posts arriving every ~30 seconds.
  tick: () => {
    const { posts, channels, ticks } = get();
    if (!posts.length) return;
    const n = ticks + 1;
    const selly = isSellyChannels(channels);
    const next = posts.map((p) => {
      const ageH = (Date.now() - p.publishedAt) / 3600_000;
      const pace = p.isNew
        ? 1800
        : ageH < 12
          ? p.viewsTimeline.at(-1)! / 60
          : p.viewsTimeline.at(-1)! / 400;
      const inc = Math.round(pace * (0.6 + Math.random() * 0.8));
      const timeline = [...p.viewsTimeline];
      timeline[timeline.length - 1] += inc;
      if (n % 5 === 0)
        timeline.push(Math.round(timeline.at(-1)! * (p.isNew ? 1.4 : 0.92)));
      let sentiment = p.sentiment;
      if (p.escalateTo && sentiment.negative < p.escalateTo) {
        const neg = sentiment.negative + 1;
        sentiment = {
          positive: 100 - neg - sentiment.neutral,
          neutral: sentiment.neutral,
          negative: neg,
        };
      }
      const newComments = Math.max(0, Math.round(inc / 120));
      const roll = Math.random() * 100;
      const kind =
        roll < sentiment.negative
          ? "negative"
          : roll < sentiment.negative + sentiment.neutral
            ? "neutral"
            : "positive";
      return {
        ...p,
        views: p.views + inc,
        likes: p.likes + Math.round(inc / 9),
        comments: p.comments + newComments,
        viewsTimeline: timeline.slice(-24),
        sentiment,
        recentComments:
          newComments > 0 && Math.random() < 0.5
            ? [
                makeComment(kind, Math.random, selly),
                ...p.recentComments,
              ].slice(0, 6)
            : p.recentComments,
      };
    });
    const arriving = incomingFor(channels)[Math.floor(n / 8) - 1];
    if (
      n % 8 === 0 &&
      arriving &&
      channels.length &&
      !posts.some((p) => p.id === arriving.id)
    )
      next.unshift({
        ...arriving,
        platform: channels[(n / 8) % channels.length].platform,
        publishedAt: Date.now(),
        recentComments: [],
        isNew: true,
      });
    set({ posts: next, ticks: n });
  },
  addSandbox: (r) => set((s) => ({ sandbox: [r, ...s.sandbox] })),
  share: (resultId, ids) =>
    set((s) => ({
      shared: { ...s.shared, [resultId]: ids },
      feedback: { ...s.feedback, [resultId]: [] },
    })),
  addFeedback: (resultId, f) =>
    set((s) => ({
      feedback: {
        ...s.feedback,
        [resultId]: [...(s.feedback[resultId] || []), f],
      },
    })),
}));
