import { create } from "zustand";
import { setToken } from "../live/http";
import { useMode } from "../live/mode";
import type {
  Assignment,
  Experiment,
  PlaybackEvent,
  Profile,
  QualityRecord,
  Review,
  Role,
  Session,
  ValidationStatus,
} from "./types";
import {
  demoVariants,
  experimentsFixture,
  qualityFixture,
  rewardSnapshots,
} from "./fixtures";
const profileFor = (role: Role): Profile => ({
  name: role === "artist" ? "Northline" : "Alex Morgan",
  role,
  genres: ["Indie", "Alternative"],
  market: "Romania",
  language: "English",
  age: "18–30",
  links: "",
  objectives: "Find the creative that connects.",
  discovery: ["Playlists"],
  consent: role === "fan",
  notifications: true,
  onboarded: true,
});
function readSession(): Session | null {
  try {
    if (useMode.getState().mode === "live") {
      const live = sessionStorage.getItem("hitlab-live-session");
      return live && sessionStorage.getItem("hitlab-live-token")
        ? JSON.parse(live)
        : null;
    }
    if (!import.meta.env.DEV) return null;
    const raw = sessionStorage.getItem("hitlab-demo-session");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
interface State {
  session: Session | null;
  profile: Profile;
  experiments: Experiment[];
  draft: Experiment | null;
  reviews: Review[];
  quality: QualityRecord[];
  assignment: Assignment | null;
  playback: PlaybackEvent[];
  feedback: Record<string, string | string[]>;
  rewards: typeof rewardSnapshots.initial;
  voucher: boolean;
  startDemo: (role: Role, onboarded?: boolean, email?: string) => void;
  /** Session issued by the live auth API. */
  startLive: (
    user: {
      id: string;
      email: string;
      name: string;
      role: Role;
      onboarded?: boolean;
    },
    expiresAt?: string,
  ) => void;
  logout: () => void;
  updateProfile: (p: Partial<Profile>) => void;
  saveExperiment: (e: Experiment) => void;
  setDraft: (e: Experiment | null) => void;
  assign: (id: string) => void;
  track: (e: PlaybackEvent) => void;
  answer: (id: string, a: string | string[]) => void;
  submit: () => string;
  setReviewStatus: (id: string, status: ValidationStatus, note: string) => void;
  loadValidatedSnapshot: () => void;
  decide: (id: string, status: ValidationStatus, note: string) => void;
  previewVoucher: () => void;
}
export const useResearch = create<State>((set, get) => ({
  session: readSession(),
  profile: {
    ...profileFor(readSession()?.role || "artist"),
    consent:
      sessionStorage.getItem("hitlab-demo-consent") === null
        ? readSession()?.role === "fan"
        : sessionStorage.getItem("hitlab-demo-consent") === "true",
  },
  experiments: experimentsFixture,
  draft: null,
  reviews: [],
  quality: qualityFixture,
  assignment: null,
  playback: [],
  feedback: {},
  rewards: rewardSnapshots.initial,
  voucher: false,
  startDemo: (role, onboarded = true, email = "demo@hitlab.local") => {
    if (!import.meta.env.DEV)
      throw new Error("Demo sessions are disabled in production.");
    const session: Session = {
      id: crypto.randomUUID(),
      email,
      role,
      demo: true,
      expiresAt: Date.now() + 8 * 60 * 60 * 1000,
    };
    sessionStorage.setItem("hitlab-demo-session", JSON.stringify(session));
    sessionStorage.setItem(
      "hitlab-demo-consent",
      String(role === "fan" && onboarded),
    );
    set({
      session,
      profile: {
        ...profileFor(role),
        onboarded,
        consent: role === "fan" && onboarded,
      },
      assignment: null,
      feedback: {},
      playback: [],
      experiments: onboarded
        ? get().experiments.length
          ? get().experiments
          : experimentsFixture
        : [],
      quality: onboarded ? qualityFixture : [],
      draft: null,
    });
  },
  startLive: (user, expiresAt) => {
    const session: Session = {
      id: user.id,
      email: user.email,
      role: user.role,
      demo: false,
      expiresAt: expiresAt
        ? new Date(expiresAt).getTime()
        : Date.now() + 8 * 60 * 60 * 1000,
    };
    try {
      sessionStorage.setItem("hitlab-live-session", JSON.stringify(session));
    } catch {
      /* ignore */
    }
    set({
      session,
      profile: {
        ...profileFor(user.role),
        name: user.name,
        onboarded: user.onboarded ?? false,
        consent: false,
      },
      assignment: null,
      feedback: {},
      playback: [],
      reviews: [],
      experiments: [],
      quality: [],
      draft: null,
    });
  },
  logout: () => {
    const s = get();
    setToken(null);
    try {
      sessionStorage.removeItem("hitlab-live-session");
      sessionStorage.removeItem("hitlab-live-token");
    } catch {
      /* ignore */
    }
    [...s.experiments.flatMap((e) => e.variants), ...(s.draft?.variants || [])]
      .filter((v) => v.local)
      .forEach((v) => URL.revokeObjectURL(v.src));
    sessionStorage.removeItem("hitlab-demo-session");
    sessionStorage.removeItem("hitlab-demo-consent");
    set({
      session: null,
      assignment: null,
      feedback: {},
      playback: [],
      reviews: [],
      experiments: experimentsFixture,
      draft: null,
      rewards: rewardSnapshots.initial,
      voucher: false,
    });
  },
  updateProfile: (p) => {
    if (p.consent !== undefined)
      sessionStorage.setItem("hitlab-demo-consent", String(p.consent));
    set((s) => ({ profile: { ...s.profile, ...p } }));
  },
  saveExperiment: (e) =>
    set((s) => ({
      experiments: s.experiments.some((x) => x.id === e.id)
        ? s.experiments.map((x) => (x.id === e.id ? e : x))
        : [e, ...s.experiments],
      draft: null,
    })),
  setDraft: (draft) => set({ draft }),
  assign: (id) => {
    const current = get().assignment;
    if (current?.opportunityId === id) return;
    set({
      assignment: {
        id: crypto.randomUUID(),
        opportunityId: id,
        variant:
          id === "visual-story"
            ? {
                ...demoVariants[0],
                image: "/media/sea.jpg",
                type: "carousel",
                src: "/media/sea.jpg",
                images: [
                  "/media/sea.jpg",
                  "/media/festival.jpg",
                  "/media/studio.jpg",
                ],
              }
            : id === "cover-art"
              ? {
                  ...demoVariants[0],
                  image: "/media/vinyl.jpg",
                  type: "image",
                  src: "/media/vinyl.jpg",
                }
              : demoVariants[0],
        blinded: true,
      },
      feedback: {},
      playback: [],
    });
  },
  track: (e) => set((s) => ({ playback: [...s.playback.slice(-199), e] })),
  answer: (id, a) => set((s) => ({ feedback: { ...s.feedback, [id]: a } })),
  submit: () => {
    const id = "R-" + crypto.randomUUID().slice(0, 6);
    const s = get();
    const review: Review = {
      id,
      opportunity: s.assignment?.opportunityId || "after-hours",
      status: "Pending",
      answers: s.feedback,
      submittedAt: new Date().toISOString(),
      reason:
        "Your response is awaiting validation. No points have been issued.",
      history: [],
    };
    set({
      reviews: [review, ...s.reviews],
      rewards: { ...s.rewards, pending: 1 },
    });
    return id;
  },
  setReviewStatus: (id, status, note) =>
    set((s) => ({
      reviews: s.reviews.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              reason: note,
              history: [
                ...r.history,
                { status, note, at: new Date().toISOString() },
              ],
            }
          : r,
      ),
    })),
  loadValidatedSnapshot: () => {
    if (import.meta.env.DEV) set({ rewards: rewardSnapshots.validated });
  },
  decide: (id, status, note) =>
    set((s) => ({
      quality: s.quality.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              reason: note,
              history: [
                ...r.history,
                { status, note, at: new Date().toISOString() },
              ],
            }
          : r,
      ),
    })),
  previewVoucher: () => set({ voucher: true }),
}));
export function go(path: string) {
  location.hash = path;
}
