import { useEffect, useState } from "react";
import type { Platform } from "./types";

export type OverviewSection =
  | "summary"
  | "performance"
  | "audience"
  | "content-series"
  | "internet-pulse"
  | "benchmarking"
  | "growth-strategy";
export const sections: {
  id: OverviewSection;
  label: string;
  caption: string;
}[] = [
  { id: "summary", label: "Summary", caption: "The manager’s view" },
  {
    id: "performance",
    label: "Performance",
    caption: "Reach & platform signals",
  },
  {
    id: "audience",
    label: "Audience",
    caption: "People, segments & perception",
  },
  {
    id: "content-series",
    label: "Content & Series",
    caption: "What earns attention",
  },
  {
    id: "internet-pulse",
    label: "Internet Pulse",
    caption: "The conversation around your talent",
  },
  {
    id: "benchmarking",
    label: "Benchmarking",
    caption: "Context before comparison",
  },
  {
    id: "growth-strategy",
    label: "Growth & Strategy",
    caption: "Turn signals into the next move",
  },
];
export type WorkspaceFilters = {
  platform: Platform | "all";
  range: "all" | "3m" | "1m" | "7d" | "365d";
};
const platforms = [
  "all",
  "youtube",
  "instagram",
  "tiktok",
  "x",
  "twitch",
  "facebook",
];
export function readFilters(): WorkspaceFilters {
  const q = new URLSearchParams(location.hash.split("?")[1]);
  return {
    platform: platforms.includes(q.get("platform") ?? "")
      ? (q.get("platform") as WorkspaceFilters["platform"])
      : "all",
    range: ["3m", "1m", "7d", "365d"].includes(q.get("range") ?? "")
      ? (q.get("range") as WorkspaceFilters["range"])
      : "all",
  };
}
export function workspaceHref(path: string, extra?: Record<string, string>) {
  const q = new URLSearchParams(location.hash.split("?")[1]);
  q.delete("from");
  for (const [k, v] of Object.entries(extra ?? {})) q.set(k, v);
  return `#${path}${q.size ? `?${q}` : ""}`;
}
export function useWorkspaceFilters() {
  const [filters, setFilters] = useState(readFilters);
  useEffect(() => {
    const update = () => setFilters(readFilters());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  function update(patch: Partial<WorkspaceFilters>) {
    const next = { ...readFilters(), ...patch };
    const q = new URLSearchParams(location.hash.split("?")[1]);
    q.set("platform", next.platform);
    q.set("range", next.range);
    location.hash = `${location.hash.slice(1).split("?")[0]}?${q}`;
  }
  return { ...filters, update };
}
export const rangeDays = (range: WorkspaceFilters["range"]) =>
  range === "all"
    ? null
    : range === "3m"
      ? 90
      : range === "7d"
        ? 7
        : range === "365d"
          ? 365
          : 30;
export function sliceRange<T>(rows: T[], range: WorkspaceFilters["range"]) {
  return range === "all"
    ? rows
    : rows.slice(range === "365d" ? -12 : range === "3m" ? -3 : -1);
}
export function postInRange(
  timestamp: number,
  range: WorkspaceFilters["range"],
  latest: number,
) {
  return (
    range === "all" ||
    (timestamp > 0 &&
      timestamp <= latest &&
      timestamp >= latest - (rangeDays(range) ?? 0) * 86400000)
  );
}

/** Phase 2 services must supply these fields; the frontend never invents them. */
export interface AnalyticsIntegrations {
  followerHistory: {
    talentId: string;
    date: string;
    platform: Platform;
    followers: number;
    source: string;
  }[];
  series: { id: string; title: string; postIds: string[]; source: string }[];
  benchmarks: {
    peerId: string;
    metric: string;
    value: number;
    period: string;
    sampleSize: number;
    source: string;
  }[];
  objectives: {
    id: string;
    talentId: string;
    metric: string;
    baseline: number;
    target: number;
    dueAt: string;
    current: number;
  }[];
}
