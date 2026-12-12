import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronRight, Pause, Play, Radio } from "lucide-react";
import { Button, DemoLabel, PageHeader, Select } from "../components/ui";
import { go } from "../research/state";
import { useCreator } from "./store";
import { adviseFor } from "./api";
import { platforms } from "./mock";
import {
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
  const { posts, channels, live, setLive } = useCreator();
  const [platform, setPlatform] = useState("all");
  const [sort, setSort] = useState("attention");
  const rows = useMemo(
    () =>
      posts
        .map((p) => ({ p, a: adviseFor(p) }))
        .filter(({ p }) => platform === "all" || p.platform === platform)
        .sort((x, y) =>
          sort === "newest"
            ? y.p.publishedAt - x.p.publishedAt
            : order[x.a.status] - order[y.a.status] ||
              y.p.publishedAt - x.p.publishedAt,
        ),
    [posts, platform, sort],
  );
  const counts = rows.reduce<Record<string, number>>(
    (m, r) => ({ ...m, [r.a.status]: (m[r.a.status] || 0) + 1 }),
    {},
  );

  return (
    <div className="cr-page">
      <PageHeader
        eyebrow="02 / POSTS"
        title="Every post, live."
        subtitle="Status from comment signals across all your channels."
      >
        <span className={`cr-live ${live ? "on" : ""}`}>
          <Radio size={13} /> {live ? "Live" : "Paused"}
        </span>
        <Button
          variant="ghost"
          onClick={() => setLive(!live)}
          aria-pressed={!live}
        >
          {live ? <Pause size={14} /> : <Play size={14} />}{" "}
          {live ? "Pause" : "Resume"}
        </Button>
      </PageHeader>

      <div className="cr-toolbar">
        <div className="row cr-counts">
          {(["alert", "watch", "rising", "ok"] as PostStatus[]).map((s) => (
            <StatusBadge
              key={s}
              status={s}
              label={`${counts[s] || 0} ${s === "ok" ? "on track" : s === "alert" ? "need action" : s}`}
            />
          ))}
        </div>
        <div className="row">
          <Select
            aria-label="Platform"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
          >
            <option value="all">All platforms</option>
            {platforms
              .filter((p) => channels.some((c) => c.platform === p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
          </Select>
          <Select
            aria-label="Sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="attention">Needs attention first</option>
            <option value="newest">Newest first</option>
          </Select>
        </div>
      </div>

      {!posts.length ? (
        <div
          className="skeleton"
          role="status"
          aria-busy="true"
          aria-label="Loading posts"
        >
          <div />
          <div />
        </div>
      ) : (
        <ul className="cr-post-list">
          <AnimatePresence initial={false}>
            {rows.map(({ p, a }) => (
              <motion.li
                key={p.id}
                layout
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <button
                  className={`cr-post ${a.status}`}
                  onClick={() => go(`artist/posts/${p.id}`)}
                >
                  <StatusBadge status={a.status} label={a.label} />
                  <div className="cr-post-main">
                    <div className="row">
                      <PlatformBadge platform={p.platform} />
                      <strong>{p.title}</strong>
                      {p.isNew && <span className="cr-new">NEW</span>}
                    </div>
                    <span className="small muted">
                      {ago(p.publishedAt)} · {compact(p.views)} views ·{" "}
                      {compact(p.comments)} comments
                    </span>
                    <span className="cr-advice small">{a.headline}</span>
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
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
      <DemoLabel>Simulated stream · numbers update every few seconds</DemoLabel>
    </div>
  );
}
