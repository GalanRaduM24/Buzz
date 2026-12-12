import { create } from "zustand";
import type { Story } from "../data/fixtures";
interface State {
  saved: string[];
  toggleSave: (id: string) => void;
  context: Story | null;
  setContext: (s: Story) => void;
}
export const useStore = create<State>((set) => ({
  saved: [],
  toggleSave: (id) =>
    set((s) => ({
      saved: s.saved.includes(id)
        ? s.saved.filter((x) => x !== id)
        : [...s.saved, id],
    })),
  context: null,
  setContext: (context) => set({ context }),
}));
export function navigate(module: "pulse" | "hitlab") {
  window.location.hash = module === "pulse" ? "artist/pulse" : "artist/new";
}
export function downloadJson(value: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
