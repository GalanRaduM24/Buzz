import type { Post } from "./types";

export type PerformanceTier = "top" | "under" | "median";

export function metricAvailable(value: number, unavailable = false) {
  return !unavailable && Number.isFinite(value) && value >= 0;
}

export function engagementRate(post: Post) {
  if (
    post.views <= 0 ||
    !metricAvailable(post.views, post.metricsUnavailable) ||
    !metricAvailable(post.likes, post.metricsUnavailable) ||
    !metricAvailable(post.comments, post.metricsUnavailable)
  )
    return null;
  return ((post.likes + post.comments) / post.views) * 100;
}

export function performanceAgainstPriorPosts(post: Post, posts: Post[]) {
  const priorViews = posts
    .filter(
      (candidate) =>
        candidate.id !== post.id &&
        candidate.platform === post.platform &&
        candidate.format === post.format &&
        post.publishedAt > 0 &&
        candidate.publishedAt > 0 &&
        candidate.publishedAt < post.publishedAt &&
        metricAvailable(candidate.views, candidate.metricsUnavailable),
    )
    .map((candidate) => candidate.views)
    .sort((a, b) => a - b);
  const middle = Math.floor(priorViews.length / 2);
  const medianViews = priorViews.length
    ? priorViews.length % 2
      ? priorViews[middle]
      : (priorViews[middle - 1] + priorViews[middle]) / 2
    : null;
  const hasViews = metricAvailable(post.views, post.metricsUnavailable);
  const tier: PerformanceTier | null =
    medianViews === null || !hasViews
      ? null
      : post.views > medianViews
        ? "top"
        : post.views < medianViews
          ? "under"
          : "median";
  return {
    sampleSize: priorViews.length,
    medianViews,
    ratio:
      medianViews && medianViews > 0 && hasViews
        ? post.views / medianViews
        : null,
    tier,
  };
}

export function formatPublishedDate(timestamp: number) {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return "Date unavailable";
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

export function publishedDateTime(timestamp: number) {
  if (!Number.isFinite(timestamp) || timestamp <= 0) return undefined;
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
