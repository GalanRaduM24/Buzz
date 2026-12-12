import { useMemo, useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { Button, DemoLabel, Empty, PageHeader, Select } from "../components/ui";
import { go } from "../lib/session";
import { useCreator } from "./store";
import { adviseFor } from "./api";
import { platformMeta, platforms } from "./mock";
import {
  LoadError,
  Loading,
  PlatformBadge,
  SentimentBar,
  StatusBadge,
  ago,
  compact,
} from "./shared";
import type { PostStatus } from "./types";

const order: Record<PostStatus, number> = {
  alert: 0,
  watch: 1,
  rising: 2,
  ok: 3,
};

export default function Posts() {
  const { posts, postsStatus, channels, loadPosts } = useCreator();
  const [platform, setPlatform] = useState("all");
  // Posts that need an answer come first, then the newest.
  const rows = useMemo(
    () =>
      posts
        .map((p) => ({ p, a: adviseFor(p) }))
        .filter(({ p }) => platform === "all" || p.platform === platform)
        .sort(
          (x, y) =>
            order[x.a.status] - order[y.a.status] ||
            y.p.publishedAt - x.p.publishedAt,
        ),
    [posts, platform],
  );
  const used = platforms.filter((p) => posts.some((x) => x.platform === p.id));

  return (
    <div className="cr-page">
      <button className="back-link" onClick={() => go("artist/overview")}>
        <ArrowLeft size={14} aria-hidden="true" /> Audience
      </button>
      <PageHeader
        title="Your posts"
        subtitle="Posts that need an answer come first."
      >
        {posts.length > 0 && <DemoLabel>Simulated data</DemoLabel>}
        {used.length > 1 && (
          <Select
            aria-label="Platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
          >
            <option value="all">All platforms</option>
            {used.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </Select>
        )}
      </PageHeader>

      {posts.length ? (
        <ul className="cr-post-list">
          {rows.map(({ p, a }) => (
            <li key={p.id}>
              <button
                className={`cr-post ${a.status}`}
                onClick={() => go(`artist/posts/${p.id}`)}
              >
                <StatusBadge status={a.status} label={a.label} />
                <div className="cr-post-main">
                  <div className="row">
                    <PlatformBadge platform={p.platform} />
                    <strong>{p.title}</strong>
                  </div>
                  <span className="small muted">
                    {ago(p.publishedAt)} · {compact(p.views)} views ·{" "}
                    {compact(p.comments)} comments
                  </span>
                  {a.action !== "continue" && <span>{a.headline}</span>}
                </div>
                <div className="cr-post-sent">
                  <SentimentBar {...p.sentiment} />
                  <span className="small muted">
                    {p.sentiment.positive}% positive · {p.sentiment.negative}%
                    negative
                  </span>
                </div>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : postsStatus === "error" ? (
        <LoadError
          title="We couldn’t load your posts."
          description="Your channels are saved. Check your connection and try again."
          onRetry={loadPosts}
        />
      ) : postsStatus === "ready" ? (
        <Empty
          title="No posts yet."
          description={`We found no posts on ${new Intl.ListFormat("en").format(
            channels.map(
              (c) => `${platformMeta(c.platform).label} (@${c.handle})`,
            ),
          )}. Add another channel, or check again after you publish.`}
        >
          <Button variant="primary" onClick={() => go("artist/channels")}>
            Add a channel
          </Button>{" "}
          <Button onClick={loadPosts}>Check again</Button>
        </Empty>
      ) : (
        <Loading label="Loading posts" />
      )}
    </div>
  );
}
