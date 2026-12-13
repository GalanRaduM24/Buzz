import { postInRange, rangeDays } from "./workspace";
import type { WorkspaceFilters } from "./workspace";
import type { PublicSnapshot } from "./publicData";

export interface ChannelViewSnapshot {
  date: string;
  timestamp: number;
  totalViews: number;
}

export function youtubeViewSnapshots(
  data: PublicSnapshot | null,
  platform: WorkspaceFilters["platform"],
  range: WorkspaceFilters["range"],
  latest = Date.now(),
) {
  const accounts =
    platform === "all" || platform === "youtube"
      ? (data?.accounts.filter((account) => account.platform === "youtube") ??
        [])
      : [];
  const accountIds = new Set(accounts.map((account) => account.id));
  const byDate = new Map<
    string,
    {
      timestamp: number;
      values: Map<string, { timestamp: number; views: number }>;
    }
  >();

  for (const snapshot of data?.history ?? []) {
    if (
      snapshot.source !== "YouTube Data API v3" ||
      !accountIds.has(snapshot.account_id) ||
      snapshot.metrics.views === null ||
      !Number.isFinite(snapshot.metrics.views) ||
      snapshot.metrics.views < 0
    )
      continue;
    const timestamp = Date.parse(snapshot.collected_at);
    if (
      !Number.isFinite(timestamp) ||
      timestamp <= 0 ||
      timestamp > latest ||
      !postInRange(timestamp, range, latest)
    )
      continue;
    const date = new Date(timestamp).toISOString().slice(0, 10);
    let day = byDate.get(date);
    if (!day) byDate.set(date, (day = { timestamp, values: new Map() }));
    day.timestamp = Math.max(day.timestamp, timestamp);
    const previous = day.values.get(snapshot.account_id);
    if (!previous || timestamp >= previous.timestamp)
      day.values.set(snapshot.account_id, {
        timestamp,
        views: snapshot.metrics.views,
      });
  }

  const points: ChannelViewSnapshot[] = [...byDate.entries()]
    .flatMap(([date, day]) => {
      const values = accounts.map(
        (account) => day.values.get(account.id)?.views,
      );
      if (values.some((value) => value === undefined)) return [];
      return [
        {
          date,
          timestamp: day.timestamp,
          totalViews: values.reduce<number>(
            (total, value) => total + (value ?? 0),
            0,
          ),
        },
      ];
    })
    .sort((a, b) => a.timestamp - b.timestamp);
  const previous = points.at(-2) ?? null;
  const current = points.at(-1) ?? null;
  const changeViews =
    current && previous ? current.totalViews - previous.totalViews : null;
  return {
    accounts,
    points,
    current,
    previous,
    changeViews,
    changePercent:
      changeViews !== null && previous && previous.totalViews > 0
        ? (changeViews / previous.totalViews) * 100
        : null,
  };
}

export function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function publicationWeekdayPattern(
  timestamps: number[],
  minimumSample = 3,
) {
  const valid = timestamps.filter(
    (timestamp) => Number.isFinite(timestamp) && timestamp > 0,
  );
  if (valid.length < minimumSample)
    return { label: null, sampleSize: valid.length };
  const distinctDates = new Set(
    valid.map((timestamp) => new Date(timestamp).toISOString().slice(0, 10)),
  );
  if (distinctDates.size < 2) return { label: null, sampleSize: valid.length };
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const counts = new Map<number, number>();
  for (const timestamp of valid) {
    const day = new Date(timestamp).getUTCDay();
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  const max = Math.max(...counts.values());
  const leaders = [...counts.entries()]
    .filter(([, count]) => count === max)
    .map(([day]) => days[day]);
  return {
    label: `${leaders.join(" & ")} · ${max} of ${valid.length} posts`,
    sampleSize: valid.length,
  };
}

export function publishingFrequency(
  timestamps: number[],
  range: WorkspaceFilters["range"],
  complete: boolean,
) {
  const valid = timestamps
    .filter((timestamp) => Number.isFinite(timestamp) && timestamp > 0)
    .sort((a, b) => a - b);
  if (!complete) return { postsPerWeek: null, sampleSize: valid.length };
  if (range === "all") {
    const first = valid[0];
    const last = valid.at(-1);
    if (first === undefined || last === undefined || valid.length < 2)
      return { postsPerWeek: null, sampleSize: valid.length };
    const weeks = (last - first) / (7 * 86400000);
    return {
      postsPerWeek: weeks >= 1 ? (valid.length - 1) / weeks : null,
      sampleSize: valid.length,
    };
  }
  const days = rangeDays(range);
  return {
    postsPerWeek: days ? (valid.length / days) * 7 : null,
    sampleSize: valid.length,
  };
}
