// Fan-side shared state (wallet, assignments) bound to `${mode}:${session}`.
// Responses that land after the key changed are dropped.
import { create } from "zustand";
import type { Assignment, Wallet } from "./types";
import { bountyApi } from "./api";
import { describeError } from "../live/http";

interface FanState {
  key: string | null;
  wallet: Wallet | null;
  walletError: string | null;
  assignments: Assignment[];
  assignmentsLoaded: boolean;
  assignmentsError: string | null;
  /** Wallet balance last confirmed by the API, used to animate increases. */
  confirmedBalance: number | null;
  bind: (key: string | null) => void;
  refreshWallet: () => Promise<void>;
  refreshAssignments: () => Promise<void>;
  upsert: (a: Assignment) => void;
  setWallet: (w: Wallet) => void;
}

export const useFan = create<FanState>((set, get) => ({
  key: null,
  wallet: null,
  walletError: null,
  assignments: [],
  assignmentsLoaded: false,
  assignmentsError: null,
  confirmedBalance: null,
  bind: (key) => {
    if (key === get().key) return;
    set({
      key,
      wallet: null,
      walletError: null,
      assignments: [],
      assignmentsLoaded: false,
      assignmentsError: null,
      confirmedBalance: null,
    });
  },
  refreshWallet: async () => {
    const k = get().key;
    if (!k) return;
    try {
      const wallet = await bountyApi().wallet();
      if (get().key !== k) return;
      set({ wallet, walletError: null, confirmedBalance: wallet.available });
    } catch (e) {
      if (get().key === k) set({ walletError: describeError(e).message });
    }
  },
  refreshAssignments: async () => {
    const k = get().key;
    if (!k) return;
    try {
      const assignments = await bountyApi().assignments();
      if (get().key !== k) return;
      set({ assignments, assignmentsLoaded: true, assignmentsError: null });
    } catch (e) {
      if (get().key === k)
        set({
          assignmentsLoaded: true,
          assignmentsError: describeError(e).message,
        });
    }
  },
  upsert: (a) =>
    set((s) => ({
      assignments: s.assignments.some((x) => x.id === a.id)
        ? s.assignments.map((x) => (x.id === a.id ? a : x))
        : [a, ...s.assignments],
    })),
  setWallet: (wallet) => set({ wallet, confirmedBalance: wallet.available }),
}));
