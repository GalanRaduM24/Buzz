import { ArrowLeft, Flag, Heart, MessageCircle, Play } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Button, Empty, useToast } from "../components/ui";
import { go } from "../research/state";
import { useCreator } from "./store";
import { adviseFor } from "./api";
import {
  PlatformBadge,
  SentimentBar,
  SentimentTag,
  StatusBadge,
  ago,
  compact,
} from "./shared";

const actionLabels = {
  continue: "Keep going",
  "follow-up": "Plan follow-up in HitLab",
  respond: "Draft a pinned reply",
  "delete-apologize": "Draft apology script",
};

export default function PostDetail({ id }: { id: string }) {
  const post = useCreator((s) => s.posts.find((p) => p.id === id));
  const notify = useToast();
  if (!post)
    return (
      <Empty
        title="Post not found."
        description="It may still be loading, or it was removed from the stream."
      >
        <Button onClick={() => go("artist/posts")}>Back to posts</Button>
      </Empty>
    );
  const a = adviseFor(post);
  const verdict =
    post.sentiment.positive >= 70
      ? "Seen well"
      : post.sentiment.negative >= 35
        ? "Seen badly"
        : "Mixed reception";
  return (
    <div className="cr-page">
      <button className="back-link" onClick={() => go("artist/posts")}>
        <ArrowLeft size={14} /> All posts
      </button>
      <header className="cr-detail-head">
        <div className="row">
          <PlatformBadge platform={post.platform} withLabel />
          <span className="muted small">
            {ago(post.publishedAt)} · {Math.floor(post.durationSec / 60)}:
            {String(post.durationSec % 60).padStart(2, "0")}
          </span>
        </div>
        <h1>{post.title}</h1>
        <div className="row cr-kpis">
          <span>
            <Play size={13} /> {compact(post.views)} views
          </span>
          <span>
            <Heart size={13} /> {compact(post.likes)}
          </span>
          <span>
            <MessageCircle size={13} /> {compact(post.comments)} comments
          </span>
          <StatusBadge status={a.status} label={verdict} />
        </div>
      </header>

      <section
        className={`cr-card cr-advice-card ${a.status}`}
        aria-live="polite"
      >
        <div className="row between">
          <StatusBadge status={a.status} label={a.label} />
          <Button
            variant={a.status === "alert" ? "primary" : "secondary"}
            onClick={() =>
              a.action === "follow-up"
                ? go("artist/hitlab")
                : notify(`${actionLabels[a.action]}: draft prepared (demo).`)
            }
          >
            {actionLabels[a.action]}
          </Button>
        </div>
        <h2>{a.headline}</h2>
        <p>{a.detail}</p>
        {post.flag && (
          <p className="cr-flag">
            <Flag size={14} /> {post.flag}
          </p>
        )}
      </section>

      <div className="cr-grid-2">
        <section className="cr-card">
          <h2>How it’s going</h2>
          <p>{post.summary}</p>
          <div
            className="cr-chart"
            role="img"
            aria-label="Views per hour since publishing"
          >
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart
                data={post.viewsTimeline.map((v, i) => ({ h: `${i + 1}h`, v }))}
              >
                <XAxis
                  dataKey="h"
                  tickLine={false}
                  axisLine={false}
                  fontSize={10}
                />
                <Tooltip formatter={(v: number) => [compact(v), "views"]} />
                <Area
                  dataKey="v"
                  stroke="#b74a2d"
                  fill="#f5e7de"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <h3 className="cr-subhead">Key moments in the clip</h3>
          <ul className="cr-moments">
            {post.keyMoments.map((m) => (
              <li key={m.time}>
                <code>{m.time}</code>
                {m.note}
              </li>
            ))}
          </ul>
        </section>

        <section className="cr-card">
          <h2>What the comments agree on</h2>
          <SentimentBar {...post.sentiment} />
          <p className="small muted">
            {post.sentiment.positive}% positive · {post.sentiment.neutral}%
            neutral · {post.sentiment.negative}% negative
          </p>
          <ul className="cr-themes">
            {post.themes.map((t) => (
              <li key={t.label}>
                <div className="row between">
                  <strong>{t.label}</strong>
                  <span className="row">
                    <SentimentTag sentiment={t.sentiment} />{" "}
                    <span className="small">{t.share}%</span>
                  </span>
                </div>
                <q className="muted small">{t.example}</q>
              </li>
            ))}
          </ul>
          <h3 className="cr-subhead">Latest comments</h3>
          <ul className="cr-comments">
            {post.recentComments.length ? (
              post.recentComments.map((c) => (
                <li key={c.id} className={c.sentiment}>
                  <strong>@{c.author}</strong> {c.text}
                  <span className="muted small"> · {c.likes} likes</span>
                </li>
              ))
            ) : (
              <li className="muted small">No comments yet.</li>
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}
