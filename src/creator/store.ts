import { create } from "zustand";
import type { Channel, CreatorOverview, Idea, IdeaResult, Post } from "./types";
import { creatorApi } from "./api";

/** Request state for data the UI can retry. */
export type LoadStatus = "idle" | "loading" | "ready" | "error";

/** The form in step 3. `slot` is the version it fills; without one, the idea
 *  starts a new set of versions. */
export interface IdeaForm {
  idea: Idea;
  slot?: number;
}

export const maxVersions = 3;
export const emptyIdea: Idea = { title: "", text: "" };

const key = (sessionId: string) => `hitlab-creator-channels-${sessionId}`;

interface CreatorState {
  sessionId: string | null;
  channels: Channel[];
  overview: CreatorOverview | null;
  overviewStep: number;
  analyzing: boolean;
  overviewError: boolean;
  posts: Post[];
  postsStatus: LoadStatus;
  /** Tested versions of one idea: A, B and C. */
  versions: IdeaResult[];
  shown: number;
  form: IdeaForm | null;
  testing: boolean;
  testStep: number;
  testError: boolean;
  hydrate: (sessionId: string | null) => void;
  setChannels: (channels: Channel[]) => void;
  analyze: () => Promise<void>;
  loadPosts: () => Promise<void>;
  show: (version: number) => void;
  setForm: (form: IdeaForm | null) => void;
  runTest: () => Promise<void>;
}

// A reply is only applied if its request is still the latest one, so data for
// previous channels or a changed idea can never land in the wrong place.
let overviewRequest = 0;
let postsRequest = 0;
let testRequest = 0;

/** Drops everything derived from the channels, including pending requests. */
function emptyChannelData() {
  overviewRequest++;
  postsRequest++;
  return {
    overview: null,
    overviewStep: 0,
    analyzing: false,
    overviewError: false,
    posts: [],
    postsStatus: "idle" as LoadStatus,
  };
}
function emptyTests() {
  testRequest++;
  return {
    versions: [],
    shown: 0,
    form: null,
    testing: false,
    testStep: 0,
    testError: false,
  };
}

export const useCreator = create<CreatorState>((set, get) => ({
  sessionId: null,
  channels: [],
  ...emptyChannelData(),
  ...emptyTests(),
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
    set({ sessionId, channels, ...emptyChannelData(), ...emptyTests() });
  },
  setChannels: (channels) => {
    const id = get().sessionId;
    if (id) sessionStorage.setItem(key(id), JSON.stringify(channels));
    // Editing a list keeps the channel ids. No id in common means another
    // creator, whose tests must not stay.
    const previous = get().channels;
    const sameCreator =
      !previous.length ||
      previous.some((p) => channels.some((c) => c.id === p.id));
    set({
      channels,
      ...emptyChannelData(),
      ...(sameCreator ? {} : emptyTests()),
    });
  },
  analyze: async () => {
    if (get().analyzing) return;
    const request = ++overviewRequest;
    const current = () => request === overviewRequest;
    set({ analyzing: true, overviewStep: 0, overviewError: false });
    try {
      const overview = await creatorApi.analyzeCreator(get().channels, (s) => {
        if (current()) set({ overviewStep: s });
      });
      if (current()) set({ overview, analyzing: false });
    } catch {
      if (current()) set({ analyzing: false, overviewError: true });
    }
  },
  loadPosts: async () => {
    if (get().postsStatus === "loading") return;
    const request = ++postsRequest;
    set({ postsStatus: "loading" });
    try {
      const posts = await creatorApi.listPosts(get().channels);
      if (request === postsRequest) set({ posts, postsStatus: "ready" });
    } catch {
      if (request === postsRequest) set({ postsStatus: "error" });
    }
  },
  show: (shown) => {
    testRequest++;
    set({ shown, form: null, testing: false });
  },
  setForm: (form) => {
    testRequest++;
    set({ form, testing: false, testError: false });
  },
  runTest: async () => {
    const { form, channels } = get();
    if (!form || get().testing) return;
    const request = ++testRequest;
    const current = () => request === testRequest;
    const idea = {
      ...form.idea,
      title: form.idea.title.trim(),
      text: form.idea.text.trim(),
    };
    set({ testing: true, testStep: 0, testError: false });
    try {
      const result = await creatorApi.testIdea({ idea, channels }, (s) => {
        if (current()) set({ testStep: s });
      });
      if (!current()) return;
      const versions = form.slot === undefined ? [] : [...get().versions];
      const shown = form.slot ?? 0;
      versions[shown] = result;
      set({ versions, shown, form: null, testing: false });
    } catch {
      if (current()) set({ testing: false, testError: true });
    }
  },
}));
