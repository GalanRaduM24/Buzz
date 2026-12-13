import { create } from "zustand";
import type { Channel, CreatorOverview, FollowerFeedback, Post } from "./types";
import type { PulseReport, SandboxAnalysis } from "./types";
import { creatorAdapter } from "./adapters";
import { collect, collectedOverview, collectedPosts } from "./publicData";
import type { PublicSnapshot } from "./publicData";
import { studioAdapter } from "./studio";
import { refreshStudio } from "./studio";
import type { Progress } from "./adapters";
import { incomingFor, makeComment } from "./mock";
import { isSellyChannels } from "./personas/selly";
import { describeError } from "../live/http";
import { useMode } from "../live/mode";
import {
  DEFAULT_ARTIST,
  artistOf,
  channelsFor,
  demoOverview,
  demoPosts,
  snapshot,
} from "./globalRecords";

/** DEMO roster talent: built locally from the shipped snapshot and briefing. */
function rosterState(channels: Channel[]) {
  const artist = artistOf(channels);
  if (!artist || useMode.getState().mode !== "demo") return null;
  const data = snapshot(artist);
  return {
    data,
    overview: demoOverview(data, channels),
    posts: demoPosts(data),
    postsLoaded: true,
    postsFetchedAt: data.sync?.lastSuccessAt
      ? Date.parse(data.sync.lastSuccessAt)
      : null,
  };
}

let overviewAbort: AbortController | null = null;
let postsAbort: AbortController | null = null;
let requestVersion = 0;

type Err = { title: string; message: string; retryable: boolean } | null;

const channelsKey = (sessionId: string) =>
  `hitlab-creator-channels-${sessionId}`;

interface CreatorState {
  data: PublicSnapshot | null;
  syncData: (refresh?: boolean, more?: boolean) => Promise<void>;
  researchInsights: () => Promise<void>;
  sessionId: string | null;
  /** `${mode}:${sessionId}`; async results for another key are dropped. */
  key: string | null;
  channels: Channel[];
  overview: CreatorOverview | null;
  overviewStep: number;
  overviewProgress: Progress | null;
  overviewError: Err;
  overviewWarnings: string[];
  analyzing: boolean;
  posts: Post[];
  postsLoading: boolean;
  postsLoaded: boolean;
  postsError: Err;
  postsFetchedAt: number | null;
  analyses: SandboxAnalysis[];
  pulse: PulseReport | null;
  setAnalyses: (fn: (a: SandboxAnalysis[]) => SandboxAnalysis[]) => void;
  setPulse: (p: PulseReport | null) => void;
  /** Adds a post analysed on request (LIVE content analysis). */
  addPost: (p: Post) => void;
  live: boolean;
  ticks: number;
  feedback: Record<string, FollowerFeedback[]>;
  shared: Record<string, string[]>;
  hydrate: (sessionId: string | null) => void;
  setChannels: (channels: Channel[]) => void;
  analyze: () => Promise<void>;
  loadPosts: () => Promise<void>;
  setLive: (live: boolean) => void;
  tick: () => void;
  share: (resultId: string, followerIds: string[]) => void;
  addFeedback: (resultId: string, f: FollowerFeedback) => void;
}

export const useCreator = create<CreatorState>((set, get) => ({
  data: null,
  syncData: async (refresh = false, more = false) => {
    const k = get().key,
      version = requestVersion;
    if (get().analyzing) return;
    set({
      analyzing: true,
      postsLoading: true,
      overviewProgress: {
        step: 0,
        total: 0,
        label: "Collecting official YouTube channel statistics and uploads",
        simulated: false,
      },
      overviewError: null,
      postsError: null,
    });
    try {
      const data = await collect(get().channels, {
        refresh,
        ...(more && get().data?.sync
          ? { cursors: get().data!.sync!.cursors }
          : {}),
      });
      if (get().key !== k || requestVersion !== version) return;
      set((s) => ({
        data,
        overview: collectedOverview(data, s.channels),
        overviewWarnings: [],
        posts: [
          ...s.posts.filter((p) => p.id.startsWith("live-")),
          ...collectedPosts(data),
        ],
        postsLoaded: true,
        postsFetchedAt: data.sync?.lastSuccessAt
          ? Date.parse(data.sync.lastSuccessAt)
          : null,
      }));
    } catch (e) {
      if (get().key === k && requestVersion === version)
        set({
          overviewError: describeError(e),
          postsError: describeError(e),
          postsLoaded: true,
        });
    } finally {
      if (get().key === k && requestVersion === version)
        set({ analyzing: false, postsLoading: false, overviewProgress: null });
    }
  },
  researchInsights: async () => {
    if (get().analyzing || !get().data) return;
    const k = get().key,
      version = requestVersion;
    set({ analyzing: true, overviewError: null });
    try {
      refreshStudio();
      await studioAdapter.overview(get().channels, (p) => {
        if (requestVersion === version) set({ overviewProgress: p });
      });
      if (get().key !== k || requestVersion !== version) return;
      const data = await collect(get().channels);
      if (get().key !== k || requestVersion !== version) return;
      set({ data, overview: collectedOverview(data, get().channels) });
    } catch (e) {
      if (get().key === k && requestVersion === version)
        set({ overviewError: describeError(e) });
    } finally {
      if (get().key === k && requestVersion === version)
        set({ analyzing: false, overviewProgress: null });
    }
  },
  sessionId: null,
  key: null,
  channels: [],
  overview: null,
  overviewStep: 0,
  overviewProgress: null,
  overviewError: null,
  overviewWarnings: [],
  analyzing: false,
  posts: [],
  postsLoading: false,
  postsLoaded: false,
  postsError: null,
  postsFetchedAt: null,
  analyses: [],
  pulse: null,
  setAnalyses: (fn) => set((s) => ({ analyses: fn(s.analyses) })),
  setPulse: (pulse) => set({ pulse }),
  addPost: (p) =>
    set((s) => ({
      posts: [p, ...s.posts.filter((x) => x.id !== p.id)],
      postsLoaded: true,
    })),
  live: true,
  ticks: 0,
  feedback: {},
  shared: {},
  hydrate: (sessionId) => {
    const key = sessionId ? `${useMode.getState().mode}:${sessionId}` : null;
    if (key === get().key) return;
    let channels: Channel[] = [];
    try {
      channels = sessionId
        ? JSON.parse(sessionStorage.getItem(channelsKey(sessionId)) || "[]")
        : [];
    } catch {
      channels = [];
    }
    // The demo opens on a Global Records artist; Selly stays selectable.
    if (sessionId && !channels.length && useMode.getState().mode === "demo")
      channels = channelsFor(DEFAULT_ARTIST);
    requestVersion++;
    overviewAbort?.abort();
    postsAbort?.abort();
    set({
      sessionId,
      key,
      channels,
      data: null,
      overview: null,
      overviewError: null,
      overviewProgress: null,
      overviewWarnings: [],
      analyzing: false,
      posts: [],
      postsLoaded: false,
      postsLoading: false,
      postsError: null,
      postsFetchedAt: null,
      ticks: 0,
      analyses: [],
      pulse: null,
      feedback: {},
      shared: {},
    });
  },
  setChannels: (channels) => {
    if (useMode.getState().mode === "live")
      channels = channels.map((c) => ({ ...c, followers: 0 }));
    requestVersion++;
    overviewAbort?.abort();
    postsAbort?.abort();
    const id = get().sessionId;
    if (id) sessionStorage.setItem(channelsKey(id), JSON.stringify(channels));
    set({
      channels,
      analyzing: false,
      overviewProgress: null,
      overviewWarnings: [],
      analyses: [],
      pulse: null,
      feedback: {},
      shared: {},
      postsLoading: false,
      data: null,
      overview: null,
      overviewError: null,
      posts: [],
      postsLoaded: false,
      postsError: null,
      ticks: 0,
    });
  },
  analyze: async () => {
    if (useMode.getState().mode === "live") return get().syncData(true);
    const roster = rosterState(get().channels);
    if (roster)
      return set({ ...roster, overviewError: null, analyzing: false });
    if (get().analyzing) return;
    if (get().overview) refreshStudio();
    const k = get().key;
    const version = requestVersion;
    overviewAbort = new AbortController();
    set({
      analyzing: true,
      overviewStep: 0,
      overviewError: null,
      overviewProgress: null,
    });
    try {
      const { overview, warnings } = await creatorAdapter().overview(
        get().channels,
        (p) => {
          if (get().key === k && version === requestVersion)
            set({ overviewStep: p.step, overviewProgress: p });
        },
        overviewAbort.signal,
      );
      if (get().key !== k || version !== requestVersion) return;
      set({ overview, overviewWarnings: warnings });
    } catch (e) {
      if (get().key === k && version === requestVersion)
        set({ overviewError: describeError(e) });
    } finally {
      if (get().key === k && version === requestVersion)
        set({ analyzing: false, overviewProgress: null });
    }
  },
  loadPosts: async () => {
    if (useMode.getState().mode === "live") return get().syncData();
    const roster = rosterState(get().channels);
    if (roster)
      return set({ ...roster, postsError: null, postsLoading: false });
    if (get().postsLoading) return;
    const k = get().key;
    const version = requestVersion;
    postsAbort = new AbortController();
    set({ postsLoading: true, postsError: null });
    try {
      const posts = await creatorAdapter().posts(
        get().channels,
        postsAbort.signal,
      );
      if (get().key !== k || version !== requestVersion) return;
      set((s) => ({
        posts: [
          ...s.posts.filter(
            (p) =>
              p.id.startsWith("live-") &&
              !posts.some((next) => next.id === p.id),
          ),
          ...posts,
        ],
        ticks: 0,
        postsLoaded: true,
        postsFetchedAt: Date.now(),
      }));
    } catch (e) {
      if (get().key === k && version === requestVersion)
        set({ postsError: describeError(e), postsLoaded: true });
    } finally {
      if (get().key === k && version === requestVersion)
        set({ postsLoading: false });
    }
  },
  setLive: (live) => set({ live }),
  // Simulates the real-time stream: new views/comments, one post whose
  // criticism keeps growing, and fresh posts arriving every ~30 seconds.
  tick: () => {
    const { posts, channels, ticks } = get();
    // Simulated activity is a DEMO-only feature; LIVE shows fetched data only.
    if (
      !posts.length ||
      useMode.getState().mode !== "demo" ||
      // Historical snapshot metrics never receive simulated activity.
      artistOf(channels) ||
      posts.some((p) => p.analyzedAt)
    )
      return;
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
