import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronRight,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
} from "lucide-react";
import { Button, Select } from "../components/ui";
import { ErrorState } from "../components/states";
import { go } from "../research/state";
import { useMode } from "../live/mode";
import { useCreator } from "./store";
import { platforms } from "./mock";
import {
  MonitorBadge,
  PlatformBadge,
  ago,
  compact,
  monitorLabel,
  monitorOf,
} from "./shared";
import { PostThumb } from "./PostThumb";
import AnalyzePost from "./AnalyzePost";
import { Disclosure } from "../components/states";
import type { MonitorStatus } from "./types";

const order: Record<MonitorStatus, number> = {
  critical: 0,
  warning: 1,
  opportunity: 2,
  collecting: 3,
  healthy: 4,
};

export default function Posts() {
  const {
    posts,
    channels,
    live,
    setLive,
    loadPosts,
    postsLoading,
    postsLoaded,
    postsError,
    postsFetchedAt,
  } = useCreator();
  const mode = useMode((s) => s.mode);
  const simulated =
    mode === "demo" && posts.length > 0 && !posts.some((p) => p.analyzedAt);
  const [platform, setPlatform] = useState("all");
  const [status, setStatus] = useState<MonitorStatus | "all">("all");
  const [sort, setSort] = useState("attention");
  const all = useMemo(
    () => posts.map((p) => ({ p, m: monitorOf(p) })),
    [posts],
  );
  const rows = useMemo(
    () =>
      all
        .filter(({ p }) => platform === "all" || p.platform === platform)
        .filter(({ m }) => status === "all" || m.status === status)
        .sort((x, y) =>
          sort === "newest"
            ? y.p.publishedAt - x.p.publishedAt
            : sort === "views"
              ? y.p.views - x.p.views
              : order[x.m.status] - order[y.m.status] ||
                y.p.publishedAt - x.p.publishedAt,
        ),
    [all, platform, status, sort],
  );
  const counts = all.reduce<Partial<Record<MonitorStatus, number>>>(
    (acc, r) => ({ ...acc, [r.m.status]: (acc[r.m.status] || 0) + 1 }),
    {},
  );

  return (
    <div className="hl-page">
      <header className="hl-head">
        <div>
          <h1>Posts</h1>
          <p className="muted">
            {postsFetchedAt
              ? `Updated ${ago(postsFetchedAt)}`
              : "Comment signals across your channels"}
            {simulated && live ? " · simulated activity" : ""}
          </p>
        </div>
        <div className="row">
          {simulated && (
            <Button
              variant="ghost"
              onClick={() => setLive(!live)}
              aria-pressed={!live}
            >
              {live ? <Pause size={14} /> : <Play size={14} />}{" "}
              {live ? "Pause simulation" : "Resume simulation"}
            </Button>
          )}
          <Button onClick={() => void loadPosts()} disabled={postsLoading}>
            <RefreshCw size={14} className={postsLoading ? "spin" : ""} />{" "}
            Refresh
          </Button>
        </div>
      </header>

      {mode === "live" && (
        <Disclosure
          summary="Analyse a post with Gemini"
          defaultOpen={!posts.length}
        >
          <AnalyzePost />
        </Disclosure>
      )}

      <div className="hl-filterbar">
        <div className="hl-chips" role="group" aria-label="Filter by status">
          <button
            aria-pressed={status === "all"}
            className={status === "all" ? "on" : ""}
            onClick={() => setStatus("all")}
          >
            All <b>{all.length}</b>
          </button>
          {(Object.keys(order) as MonitorStatus[]).map((s) =>
            counts[s] ? (
              <button
                key={s}
                aria-pressed={status === s}
                className={`${status === s ? "on" : ""} st-${s}`}
                onClick={() => setStatus(s)}
              >
                {monitorLabel[s]} <b>{counts[s]}</b>
              </button>
            ) : null,
          )}
        </div>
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
          <option value="views">Most viewed</option>
        </Select>
      </div>

      {postsError ? (
        <ErrorState
          title={postsError.title}
          message={postsError.message}
          onRetry={() => void loadPosts()}
        />
      ) : !postsLoaded ? (
        <div
          className="skeleton"
          role="status"
          aria-busy="true"
          aria-label="Loading posts"
        >
          <div />
          <div />
        </div>
      ) : !posts.length ? (
        <div className="hl-empty">
          <strong>No posts yet.</strong>
          <p className="muted">
            {mode === "live"
              ? "The live service doesn't ingest channel feeds yet. Analyse a post above to monitor it here."
              : "New posts from your channels appear here once they're published."}
          </p>
        </div>
      ) : !rows.length ? (
        <div className="hl-empty">
          <strong>No posts match these filters.</strong>
        </div>
      ) : (
        <ul className="hl-feed">
          <AnimatePresence initial={false}>
            {rows.map(({ p, m }) => {
              const theme = [...p.themes].sort((a, b) => b.share - a.share)[0];
              return (
                <motion.li
                  key={p.id}
                  layout="position"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <button
                    className={`hl-post st-${m.status}`}
                    onClick={() => go(`artist/posts/${p.id}`)}
                  >
                    <PostThumb post={p} />
                    <span className="hl-post-main">
                      <span className="hl-post-top">
                        <PlatformBadge platform={p.platform} />
                        <strong>{p.title}</strong>
                        {p.isNew && <span className="cr-new">NEW</span>}
                      </span>
                      <span className="hl-post-metrics">
                        {p.metricsUnavailable ? (
                          <>
                            Analysed {ago(p.analyzedAt ?? p.publishedAt)} ·{" "}
                            {p.comments} comments supplied
                          </>
                        ) : (
                          <>
                            {ago(p.publishedAt)} · {compact(p.views)} views ·{" "}
                            {compact(p.comments)} comments
                            {p.sentiment.negative >= 15 && (
                              <> · {p.sentiment.negative}% negative</>
                            )}
                          </>
                        )}
                      </span>
                      {theme && (
                        <span className="hl-post-theme">
                          <MessageCircle size={12} aria-hidden="true" />{" "}
                          {theme.label}
                          {Number.isFinite(theme.share) && (
                            <span className="muted"> · {theme.share}%</span>
                          )}
                        </span>
                      )}
                    </span>
                    <span className="hl-post-side">
                      <MonitorBadge status={m.status} />
                      <span className="hl-post-action">{m.headline}</span>
                    </span>
                    <ChevronRight
                      size={16}
                      aria-hidden="true"
                      className="hl-chev"
                    />
                  </button>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
