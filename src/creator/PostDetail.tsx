import { useRef, useState } from "react";
import { ArrowLeft, Copy, Heart, MessageCircle, Play } from "lucide-react";
import { Button, DemoLabel, Empty, Modal, useToast } from "../components/ui";
import { go } from "../lib/session";
import { useCreator } from "./store";
import { adviseFor, draftFor, followUpFor } from "./api";
import {
  LoadError,
  Loading,
  PlatformBadge,
  SentimentBar,
  StatusBadge,
  ago,
  compact,
} from "./shared";
import type { Post } from "./types";

function DraftDialog({ post, onClose }: { post: Post; onClose: () => void }) {
  const [draft, setDraft] = useState(() => draftFor(post));
  const field = useRef<HTMLTextAreaElement>(null);
  const notify = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(draft);
      notify("Draft copied. Nothing was posted.");
    } catch {
      // No clipboard access, e.g. when the demo is opened over plain http.
      field.current?.select();
      notify("Copy the selected text with Ctrl+C or ⌘C.");
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Pinned reply"
      description="Replace the part in [brackets] with your own words."
    >
      <DemoLabel>Sample text · not posted anywhere</DemoLabel>
      <label className="field-label">
        Your draft
        <textarea
          ref={field}
          rows={9}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
      </label>
      <div className="modal-actions">
        <Button onClick={onClose}>Close</Button>
        <Button variant="primary" onClick={copy}>
          <Copy size={14} /> Copy draft
        </Button>
      </div>
    </Modal>
  );
}

export default function PostDetail({ id }: { id: string }) {
  const post = useCreator((s) => s.posts.find((p) => p.id === id));
  const status = useCreator((s) => s.postsStatus);
  const loadPosts = useCreator((s) => s.loadPosts);
  const setForm = useCreator((s) => s.setForm);
  const [drafting, setDrafting] = useState(false);
  if (!post && status === "error")
    return (
      <LoadError
        title="We couldn’t load this post."
        description="Check your connection and try again."
        onRetry={loadPosts}
      >
        <Button onClick={() => go("artist/posts")}>Back to posts</Button>
      </LoadError>
    );
  if (!post && status !== "ready") return <Loading label="Loading post" />;
  if (!post)
    return (
      <Empty
        title="Post not found."
        description="It isn’t in your list any more. It may belong to a channel you removed."
      >
        <Button onClick={() => go("artist/posts")}>Back to posts</Button>
      </Empty>
    );
  const a = adviseFor(post);
  return (
    <div className="cr-page">
      <button className="back-link" onClick={() => go("artist/posts")}>
        <ArrowLeft size={14} aria-hidden="true" /> All posts
      </button>
      <header className="cr-detail-head">
        <h1>{post.title}</h1>
        <div className="row cr-kpis">
          <PlatformBadge platform={post.platform} withLabel />
          <span>{ago(post.publishedAt)}</span>
          <span>
            <Play size={13} aria-hidden="true" /> {compact(post.views)} views
          </span>
          <span>
            <Heart size={13} aria-hidden="true" /> {compact(post.likes)} likes
          </span>
          <span>
            <MessageCircle size={13} aria-hidden="true" />{" "}
            {compact(post.comments)} comments
          </span>
          <DemoLabel>Simulated data</DemoLabel>
        </div>
      </header>

      <section className={`cr-card cr-advice-card ${a.status}`}>
        <div>
          <StatusBadge status={a.status} label={a.label} />
          <h2>{a.headline}</h2>
          <p>
            {post.flag} {a.detail}
          </p>
        </div>
        {a.action === "respond" && (
          <Button variant="primary" onClick={() => setDrafting(true)}>
            Draft a pinned reply
          </Button>
        )}
        {a.action === "follow-up" && (
          <Button
            variant="primary"
            onClick={() => {
              setForm({ idea: followUpFor(post) });
              go("artist/hitlab");
            }}
          >
            Test a follow-up
          </Button>
        )}
      </section>
      {drafting && (
        <DraftDialog post={post} onClose={() => setDrafting(false)} />
      )}

      <div className="cr-detail">
        <section className="cr-card">
          <h2>What the comments say</h2>
          <SentimentBar {...post.sentiment} />
          <p className="small muted">
            {post.sentiment.positive}% positive · {post.sentiment.neutral}%
            neutral · {post.sentiment.negative}% negative
          </p>
          <ul className="cr-themes">
            {post.themes.map((t) => (
              <li key={t.label} className={t.sentiment}>
                <div className="row between">
                  <h3>{t.label}</h3>
                  <strong>{t.share}%</strong>
                </div>
                {t.comments.map((c) => (
                  <p key={c.text}>
                    <q>{c.text}</q>{" "}
                    <span className="muted small">
                      {compact(c.likes)} likes
                    </span>
                  </p>
                ))}
              </li>
            ))}
          </ul>
        </section>
        <section className="cr-card">
          <h2>How it’s going</h2>
          <p>{post.summary}</p>
          <h3>Key moments</h3>
          <ul className="cr-moments">
            {post.keyMoments.map((m) => (
              <li key={m.time}>
                <code>{m.time}</code>
                {m.note}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
