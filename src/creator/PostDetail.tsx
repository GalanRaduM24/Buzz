import { useRef, useState } from "react";
import { ArrowLeft, Copy, Flag } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Button, Modal, useToast } from "../components/ui";
import { Disclosure, mmss, parseTime } from "../components/states";
import { SeekableMedia, youTubeId } from "../components/media";
import type { MediaHandle, MediaSource } from "../components/media";
import { useCreator } from "./store";
import { useMode } from "../live/mode";
import { postThumbnail } from "./PostThumb";
import {
  formatPublishedDate,
  metricAvailable,
  performanceAgainstPriorPosts,
  publishedDateTime,
} from "./contentMetrics";
import {
  MonitorBadge,
  PlatformBadge,
  SentimentBar,
  SentimentTag,
  ago,
  compact,
  monitorOf,
} from "./shared";
import type { Post } from "./types";
import { workspaceHref } from "./workspace";
import { Unavailable } from "./NightShell";

function sourceFor(p: Post): MediaSource {
  if (p.mediaUrl)
    return { kind: "video", src: p.mediaUrl, poster: p.thumbnail };
  const yt = p.url ? youTubeId(p.url) : null;
  if (yt) return { kind: "youtube", id: yt };
  const thumb = postThumbnail(p);
  if (thumb) return { kind: "image", src: thumb };
  return {
    kind: "none",
    reason: "This platform doesn't provide a playable preview.",
  };
}

function draftFor(p: Post, action: string) {
  const neg = p.themes.find((t) => t.sentiment === "negative");
  if (action === "delete-apologize")
    return `I've taken down "${p.title}". ${neg ? `Many of you told me it came across as ${neg.label.toLowerCase()}.` : "Many of you told me it missed the mark."} That wasn't my intention, and I understand why it landed that way. I'm sorry. I'll do better, and I'm reading every comment.`;
  if (action === "respond")
    return `Thanks for all the comments on this one. ${neg ? `I see the point about "${neg.label.toLowerCase()}" and I hear you.` : "I hear the feedback."} Here's what I meant, and what I'll change next time: …`;
  return `You asked for it, so part two is coming. Drop what you'd like to see next below 👇`;
}

const actionLabel: Record<string, string> = {
  "follow-up": "Plan the follow-up in Studio",
  respond: "Draft a pinned reply",
  "delete-apologize": "Draft an apology",
};

export default function PostDetail({ id }: { id: string }) {
  const post = useCreator((s) => s.posts.find((p) => p.id === id));
  const posts = useCreator((s) => s.posts);
  const loaded = useCreator((s) => s.postsLoaded);
  const data = useCreator((s) => s.data);
  const mode = useMode((s) => s.mode);
  const player = useRef<MediaHandle>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const notify = useToast();
  if (!post)
    return (
      <div className="hl-empty">
        <strong>{loaded ? "Post not found." : "Loading post…"}</strong>
        {loaded && (
          <p className="muted">It may have been removed from the feed.</p>
        )}
        <Button
          onClick={() =>
            (location.hash = workspaceHref("artist/content").slice(1))
          }
        >
          All posts
        </Button>
      </div>
    );
  const m = monitorOf(post);
  const comparison = performanceAgainstPriorPosts(post, posts);
  const media = sourceFor(post);
  const seekable = media.kind === "video" || media.kind === "youtube";
  const seek = (t: number | null) => t !== null && player.current?.seek(t);
  return (
    <div className="hl-page hl-post-detail">
      <button
        className="back-link"
        onClick={() =>
          (location.hash = workspaceHref("artist/content").slice(1))
        }
      >
        <ArrowLeft size={14} /> All posts
      </button>
      <header className="hl-head">
        <div>
          <span className="row small muted">
            <PlatformBadge platform={post.platform} withLabel /> · published{" "}
            <time
              dateTime={publishedDateTime(post.publishedAt)}
              title={ago(post.publishedAt)}
            >
              {formatPublishedDate(post.publishedAt)}
            </time>
            {post.publishedAt > 0 && ` · ${ago(post.publishedAt)}`}
            {post.durationSec > 0 && ` · ${mmss(post.durationSec)}`}
            {post.analyzedAt && ` · analysed ${ago(post.analyzedAt)}`}
          </span>
          <h1>{post.title}</h1>
          <p className="muted small">
            {post.metricsUnavailable
              ? `Views and likes not supplied · ${post.comments} comments analysed`
              : `${compact(post.views)} views · ${compact(post.likes)} likes · ${compact(post.comments)} comments`}
          </p>
        </div>
        <MonitorBadge status={m.status} />
      </header>

      <div className="hl-pd-grid">
        <div className="hl-pd-media">
          <SeekableMedia
            ref={player}
            source={media}
            label={`Preview of ${post.title}`}
          />
          {post.url && (
            <a
              className="text-link small"
              href={post.url}
              target="_blank"
              rel="noreferrer"
            >
              Open on {post.platform === "x" ? "X" : post.platform}
            </a>
          )}
          {post.keyMoments.length > 0 && (
            <>
              <h2 className="hl-h3">Moments</h2>
              <ul className="hl-moments">
                {post.keyMoments.map((km) => {
                  const t = parseTime(km.time);
                  return (
                    <li key={km.time + km.note}>
                      <button
                        type="button"
                        disabled={!seekable || t === null}
                        onClick={() => seek(t)}
                      >
                        <code>{km.time}</code>
                        <span>{km.note}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {post.viewsTimeline.length > 0 && (
            <div
              className="cr-chart"
              role="img"
              aria-label="Views per hour since publishing"
            >
              <ResponsiveContainer width="100%" height={110}>
                <AreaChart
                  data={post.viewsTimeline.map((v, i) => ({
                    h: `${i + 1}h`,
                    v,
                  }))}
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
                    stroke="var(--buzz-violet-text)"
                    fill="var(--buzz-lavender-tint)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="hl-pd-side">
          <section className={`hl-action-card ${m.status}`} aria-live="polite">
            <h2>{m.headline}</h2>
            <p>{m.detail}</p>
            {post.recommendations && post.recommendations.length > 0 && (
              <ol className="hl-recs">
                {post.recommendations.map((r) => (
                  <li key={r.action}>
                    <span className={`cr-priority ${r.priority}`}>
                      {r.priority}
                    </span>
                    <div>
                      <strong>{r.action}</strong>
                      <small>{r.rationale}</small>
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {post.flag && (
              <p className="cr-flag">
                <Flag size={14} aria-hidden="true" /> {post.flag}
              </p>
            )}
            {m.action === "follow-up" ? (
              <Button
                variant="primary"
                onClick={() => {
                  location.hash = workspaceHref("artist/studio", {
                    from: `post:${post.id}`,
                  }).slice(1);
                }}
              >
                {actionLabel[m.action]}
              </Button>
            ) : m.action === "respond" || m.action === "delete-apologize" ? (
              <Button
                variant={m.status === "critical" ? "primary" : "secondary"}
                onClick={() => setDraft(draftFor(post, m.action))}
              >
                {actionLabel[m.action]}
              </Button>
            ) : null}
          </section>

          <section>
            <h2 className="hl-h3">Audience reaction</h2>
            <p>{post.summary}</p>
            {!post.metricsUnavailable && !post.sentimentUnavailable && (
              <>
                <SentimentBar {...post.sentiment} />
                <p className="small muted">
                  {post.sentiment.positive}% positive · {post.sentiment.neutral}
                  % neutral · {post.sentiment.negative}% negative
                </p>
              </>
            )}
            {post.sentimentUnavailable && (
              <p className="small muted">
                Numerical sentiment unavailable: no supporting comment sample
                was supplied.
              </p>
            )}
          </section>

          <section>
            <h2 className="hl-h3">Themes</h2>
            <ul className="hl-themes">
              {post.themes.map((t) => (
                <li key={t.label}>
                  <div className="row between">
                    <strong>{t.label}</strong>
                    <span className="row small">
                      <SentimentTag sentiment={t.sentiment} />
                      {Number.isFinite(t.share) && ` ${t.share}%`}
                    </span>
                  </div>
                  <q className="small muted">{t.example}</q>
                </li>
              ))}
            </ul>
          </section>

          {post.evidence && post.evidence.length > 0 && (
            <Disclosure summary={`Evidence (${post.evidence.length})`}>
              <ul className="hl-evidence-list">
                {post.evidence.map((e, i) => (
                  <li key={i}>
                    <q>{e.quote}</q>
                    <small>
                      {e.source}
                      {e.at !== undefined && seekable && (
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => seek(e.at!)}
                        >
                          {mmss(e.at)}
                        </button>
                      )}
                    </small>
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}

          <Unavailable
            title="Measured retention"
            reason="Requires consented playback from an audience test. The platform source does not supply a retention curve."
          />
          <section>
            <h2 className="hl-h3">Performance vs prior posts</h2>
            {comparison.medianViews !== null ? (
              <>
                {comparison.tier && (
                  <p
                    className={`ns-content-performance ${comparison.tier}`}
                    role="status"
                  >
                    {mode === "demo" && !data ? "Demo sample · " : ""}
                    {comparison.tier === "top"
                      ? "Top-performing"
                      : comparison.tier === "under"
                        ? "Underperforming"
                        : "At median"}
                    {comparison.ratio !== null
                      ? ` · ${comparison.ratio.toFixed(1)}× median`
                      : ""}
                  </p>
                )}
                <p className="small muted">
                  Median {compact(comparison.medianViews)} views across{" "}
                  {comparison.sampleSize} earlier {post.format ?? "unspecified"}{" "}
                  {post.platform} posts for {data?.talent.name ?? "this talent"}
                  . Only collected posts with known views are included.
                </p>
              </>
            ) : (
              <p className="small muted">
                {metricAvailable(post.views, post.metricsUnavailable)
                  ? "No earlier comparable posts with available views are loaded for this talent."
                  : "This post has no collected view count for comparison."}
              </p>
            )}
          </section>
          <Disclosure
            summary={`Latest comments (${post.recentComments.length})`}
          >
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
          </Disclosure>
        </div>
      </div>

      <Modal
        open={draft !== null}
        onClose={() => setDraft(null)}
        title={
          m.action === "delete-apologize"
            ? "Apology draft"
            : "Pinned reply draft"
        }
        description="A starting point from a template. Edit it in your own voice before posting."
      >
        <label className="field-label">
          <span className="sr-only">Draft</span>
          <textarea
            rows={6}
            value={draft ?? ""}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <div className="modal-actions">
          <Button onClick={() => setDraft(null)}>Close</Button>
          <Button
            variant="primary"
            onClick={() =>
              navigator.clipboard
                .writeText(draft ?? "")
                .then(() => notify("Draft copied."))
                .catch(() => notify("Select the text to copy it."))
            }
          >
            <Copy size={13} /> Copy
          </Button>
        </div>
      </Modal>
    </div>
  );
}
