// DEMO vs LIVE data mode. DEMO keeps the original fixture adapters; LIVE
// talks to the backend through src/live/http.ts. Nothing falls back from
// LIVE to fixtures: a failing live call surfaces as an error state.
import { create } from "zustand";

export type DataMode = "demo" | "live";

const KEY = "hitlab-data-mode";
const envDefault: DataMode =
  import.meta.env.VITE_HITLAB_MODE === "live" ? "live" : "demo";

function initial(): DataMode {
  try {
    const v = sessionStorage.getItem(KEY);
    if (v === "demo" || v === "live") return v;
  } catch {
    /* storage unavailable */
  }
  return envDefault;
}

export type LiveHealth = "unknown" | "checking" | "ok" | "degraded" | "down";

interface ModeState {
  mode: DataMode;
  health: LiveHealth;
  healthDetail: string;
  setMode: (m: DataMode) => void;
  setHealth: (h: LiveHealth, detail?: string) => void;
}

export const useMode = create<ModeState>((set) => ({
  mode: initial(),
  health: "unknown",
  healthDetail: "",
  setMode: (mode) => {
    try {
      sessionStorage.setItem(KEY, mode);
    } catch {
      /* ignore */
    }
    set({ mode, health: "unknown", healthDetail: "" });
  },
  setHealth: (health, healthDetail = "") => set({ health, healthDetail }),
}));

export const isLive = () => useMode.getState().mode === "live";
