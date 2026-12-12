import type { CommentTheme, Post } from "./types";

export interface InsightTheme extends CommentTheme {
  postId: string;
  postTitle: string;
}
export interface Insights {
  comments: number;
  sentiment: Post["sentiment"];
  love: InsightTheme[];
  annoys: InsightTheme[];
  asks: InsightTheme[];
}

/** Sums up the comments of all posts: the overall mood, then what viewers
 *  love, what annoys them and what they ask for. */
export function insightsFrom(posts: Post[]): Insights {
  const comments = posts.reduce((n, p) => n + p.comments, 0);
  const average = (kind: "positive" | "negative") =>
    Math.round(
      posts.reduce((n, p) => n + p.sentiment[kind] * p.comments, 0) /
        (comments || 1),
    );
  const positive = average("positive");
  const negative = average("negative");
  // The strongest theme of a post by number of comments, at most one per post.
  const top = (keep: (t: CommentTheme) => boolean) =>
    posts
      .flatMap((p) => {
        const best = p.themes.filter(keep).sort((a, b) => b.share - a.share)[0];
        return best
          ? [
              {
                theme: { ...best, postId: p.id, postTitle: p.title },
                size: best.share * p.comments,
              },
            ]
          : [];
      })
      .sort((a, b) => b.size - a.size)
      .slice(0, 2)
      .map((x) => x.theme);
  return {
    comments,
    sentiment: { positive, negative, neutral: 100 - positive - negative },
    love: top((t) => t.sentiment === "positive" && !t.ask),
    annoys: top((t) => t.sentiment === "negative"),
    asks: top((t) => !!t.ask),
  };
}
