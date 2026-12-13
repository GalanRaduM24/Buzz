import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, Pause, Play, RefreshCw, Search, X } from "lucide-react";
import { Button, Select } from "../components/ui";
import { ErrorState, Disclosure, ProvenanceTag } from "../components/states";
import { useMode } from "../live/mode";
import { useCreator } from "./store";
import {
  MonitorBadge,
  PlatformBadge,
  SentimentBar,
  ago,
  compact,
  monitorOf,
} from "./shared";
import { useWorkspaceFilters, workspaceHref, postInRange } from "./workspace";
import { Unavailable } from "./NightShell";
import AnalyzePost from "./AnalyzePost";
import DataStatus from "./DataStatus";
import PostDetail from "./PostDetail";
import { PostThumb } from "./PostThumb";
export default function Posts({ selectedId }: { selectedId?: string }) {
  const {
    posts,
    live,
    setLive,
    loadPosts,
    postsLoading,
    postsError,
    postsFetchedAt,
  } = useCreator();
  const mode = useMode((s) => s.mode);
  const { platform, range } = useWorkspaceFilters();
  const [query, setQuery] = useState("");
  const [view, setView] = useState("posts");
  const [sort, setSort] = useState("attention");
  const [status, setStatus] = useState("all");
  const simulated =
    mode === "demo" && posts.length > 0 && !posts.some((p) => p.analyzedAt);
  const latest =
    mode === "live"
      ? Date.now()
      : Math.max(0, ...posts.map((p) => p.publishedAt));
  const rows = useMemo(
    () =>
      posts
        .filter(
          (p) =>
            (platform === "all" || p.platform === platform) &&
            postInRange(p.publishedAt, range, latest),
        )
        .filter((p) =>
          `${p.title} ${p.themes.map((t) => t.label).join(" ")}`
            .toLowerCase()
            .includes(query.toLowerCase()),
        )
        .filter(
          (p) =>
            view !== "flagged" ||
            ["warning", "critical"].includes(monitorOf(p).status),
        )
        .filter((p) => status === "all" || monitorOf(p).status === status)
        .sort((a, b) =>
          sort === "newest"
            ? b.publishedAt - a.publishedAt
            : sort === "views"
              ? b.views - a.views
              : [
                  "critical",
                  "warning",
                  "opportunity",
                  "collecting",
                  "healthy",
                ].indexOf(monitorOf(a).status) -
                [
                  "critical",
                  "warning",
                  "opportunity",
                  "collecting",
                  "healthy",
                ].indexOf(monitorOf(b).status),
        ),
    [posts, platform, range, query, view, status, sort, latest],
  );
  return (
    <div className={`hl-page ns-content ${selectedId ? "has-detail" : ""}`}>
      <div className="ns-content-main">
        <header className="ns-page-heading">
          <div>
            <div className="ns-breadcrumb">Workspace / Content</div>
            <h1>Content</h1>
            <p>
              {postsFetchedAt
                ? `Updated ${ago(postsFetchedAt)}`
                : "Monitor what’s out in the world."}
              {simulated && live ? " · simulated activity" : ""}
            </p>
          </div>
          <div className="row">
            {simulated && (
              <Button aria-pressed={!live} onClick={() => setLive(!live)}>
                {live ? <Pause size={13} /> : <Play size={13} />}
                <span>{live ? "Pause simulation" : "Resume simulation"}</span>
              </Button>
            )}
            <Button
              onClick={() =>
                void (mode === "live"
                  ? useCreator.getState().syncData(true)
                  : loadPosts())
              }
              disabled={postsLoading}
              aria-label="Refresh posts"
            >
              <RefreshCw size={14} className={postsLoading ? "spin" : ""} />
            </Button>
          </div>
        </header>
        <DataStatus />
        {mode === "live" && (
          <Disclosure summary="Analyse a post" defaultOpen={!posts.length}>
            <AnalyzePost />
          </Disclosure>
        )}
        <div className="ns-content-toolbar">
          <div className="ns-tabs" aria-label="Content view">
            {["posts", "series", "flagged"].map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {v[0].toUpperCase() + v.slice(1)}
                {v === "posts" ? ` · ${posts.length}` : ""}
              </button>
            ))}
          </div>
          <label className="ns-search">
            <Search size={14} />
            <input
              aria-label="Search posts and themes"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search posts & themes"
            />
          </label>
          <Select
            aria-label="Sort content"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="attention">Needs attention</option>
            <option value="newest">Newest first</option>
            <option value="views">Most views</option>
          </Select>
          <Select
            aria-label="Filter content status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">All signals</option>
            {[
              "healthy",
              "opportunity",
              "warning",
              "critical",
              "collecting",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </div>
        {postsError && (
          <ErrorState
            title={postsError.title}
            message={postsError.message}
            onRetry={() => void loadPosts()}
          />
        )}
        {view === "series" ? (
          <Unavailable
            title="Series catalogue"
            reason="Verified episode membership and series IDs are not supplied by the existing API. Explore individual posts while series-level monitoring is planned."
            planned
          />
        ) : (
          <>
            <div className="ns-post-table-heading">
              <span>Post</span>
              <span>Views</span>
              <span>Engagement</span>
              <span>Audience tone</span>
              <span>Signal</span>
            </div>
            <ul
              className="hl-feed ns-post-table"
              aria-label="Monitored content"
            >
              {rows.map((p) => {
                const m = monitorOf(p);
                return (
                  <motion.li
                    key={p.id}
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <a
                      href={workspaceHref(`artist/content/${p.id}`)}
                      className={selectedId === p.id ? "selected" : ""}
                    >
                      <span className="ns-post-identity">
                        <PostThumb post={p} />
                        <span>
                          <strong>{p.title}</strong>
                          <small>
                            <PlatformBadge platform={p.platform} />
                            {p.format ?? p.platform} · {ago(p.publishedAt)}
                            {p.sourceKind === "historical"
                              ? " · Historical snapshot"
                              : ""}
                          </small>
                        </span>
                      </span>
                      <b>{p.metricsUnavailable ? "—" : compact(p.views)}</b>
                      <span className="ns-post-engagement">
                        {p.metricsUnavailable ||
                        !p.views ||
                        !Number.isFinite(p.likes + p.comments)
                          ? "Unavailable"
                          : `${(((p.likes + p.comments) / p.views) * 100).toFixed(1)}%`}
                      </span>
                      <span className="ns-post-sentiment">
                        {p.sentimentUnavailable || p.metricsUnavailable ? (
                          "Unavailable"
                        ) : (
                          <>
                            <SentimentBar {...p.sentiment} />
                            <small>{p.sentiment.negative}% negative</small>
                          </>
                        )}
                      </span>
                      <MonitorBadge status={m.status} />
                      <ArrowUpRight size={13} className="ns-post-arrow" />
                    </a>
                  </motion.li>
                );
              })}
            </ul>
            {!rows.length && !postsLoading && (
              <Unavailable
                title="No matching posts"
                reason="Try a different search, signal or platform filter."
              />
            )}
            {postsLoading && !posts.length && (
              <div
                className="skeleton"
                role="status"
                aria-label="Loading posts"
              >
                <div />
                <div />
              </div>
            )}
            <div className="ns-content-note">
              <ProvenanceTag p={simulated ? "demo" : "observed"} />
              <span>
                Engagement = (likes + comments) ÷ views. Audience tone and
                status are AI estimates.
              </span>
            </div>
          </>
        )}
      </div>
      {selectedId && (
        <aside className="ns-content-detail" aria-label="Content detail">
          <a
            className="ns-detail-close"
            href={workspaceHref("artist/content")}
            aria-label="Close content detail"
          >
            <X size={18} />
          </a>
          <PostDetail id={selectedId} />
        </aside>
      )}
    </div>
  );
}
