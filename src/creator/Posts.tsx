import { useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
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
import { BriefPanel, BriefRow, useBrief } from "./BriefPanel";
import PostDetail from "./PostDetail";
import { PostThumb } from "./PostThumb";
import {
  engagementRate,
  formatPublishedDate,
  metricAvailable,
  performanceAgainstPriorPosts,
  publishedDateTime,
} from "./contentMetrics";
import type { Post } from "./types";

function metricValue(post: Post, field: "views" | "likes" | "comments") {
  const value = post[field];
  return metricAvailable(value, post.metricsUnavailable) ? value : null;
}

function compareMetricDescending(a: number | null, b: number | null) {
  if (a === null) return b === null ? 0 : 1;
  if (b === null) return -1;
  return b - a;
}

const attentionOrder = [
  "critical",
  "warning",
  "opportunity",
  "collecting",
  "healthy",
];
export default function Posts({ selectedId }: { selectedId?: string }) {
  const reduceMotion = useReducedMotion();
  const {
    data,
    overview,
    posts,
    live,
    setLive,
    loadPosts,
    postsLoading,
    postsError,
    postsFetchedAt,
  } = useCreator();
  const mode = useMode((s) => s.mode);
  // Fixture posts are samples; a collected snapshot (DEMO roster) is observed.
  const sample = mode === "demo" && !data;
  const { platform, range } = useWorkspaceFilters();
  const [query, setQuery] = useState("");
  const [view, setView] = useState("posts");
  const [sort, setSort] = useState("attention");
  const [status, setStatus] = useState("all");
  const simulated =
    sample && posts.length > 0 && !posts.some((p) => p.analyzedAt);
  const latest =
    mode === "live"
      ? Date.now()
      : Math.max(0, ...posts.map((p) => p.publishedAt));
  const rows = useMemo(() => {
    const search = query.trim().toLowerCase();
    return posts
      .filter(
        (p) =>
          (platform === "all" || p.platform === platform) &&
          postInRange(p.publishedAt, range, latest),
      )
      .filter((p) =>
        `${p.title} ${p.platform} ${p.format ?? ""} ${p.themes
          .map((t) => t.label)
          .join(" ")}`
          .toLowerCase()
          .includes(search),
      )
      .filter(
        (p) =>
          view !== "flagged" ||
          ["warning", "critical"].includes(monitorOf(p).status),
      )
      .filter((p) => status === "all" || monitorOf(p).status === status)
      .sort((a, b) => {
        if (sort === "newest") return b.publishedAt - a.publishedAt;
        if (sort === "attention") {
          const priority =
            attentionOrder.indexOf(monitorOf(a).status) -
            attentionOrder.indexOf(monitorOf(b).status);
          if (priority) return priority;
        } else {
          const value = (post: Post) =>
            sort === "views"
              ? metricValue(post, "views")
              : sort === "likes"
                ? metricValue(post, "likes")
                : sort === "comments"
                  ? metricValue(post, "comments")
                  : engagementRate(post);
          const metricOrder = compareMetricDescending(value(a), value(b));
          if (metricOrder) return metricOrder;
        }
        return b.publishedAt - a.publishedAt || a.title.localeCompare(b.title);
      });
  }, [posts, platform, range, query, view, status, sort, latest]);
  const brief = useBrief();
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
        <DataStatus insights={!data?.insights} />
        {brief && (
          <BriefPanel title="Creative recommendation">
            <p>{brief.content.brief}</p>
            <BriefRow
              label="Recommendation"
              text={brief.content.recommendation}
            />
            <BriefRow
              label="Comparison rule"
              text={brief.content.comparisonNote}
            />
          </BriefPanel>
        )}
        {mode === "live" && data?.insights && (
          <section
            className="ns-content-advice"
            aria-label="AI content guidance"
          >
            <div>
              <span className="ns-eyebrow">AI CONTENT GUIDANCE</span>
              <h2>Recommendations</h2>
              <p>
                For {data.talent.name}, using collected public video metrics and
                history. Missing measurements are not inferred.
              </p>
            </div>
            {overview?.tips.length ? (
              <ol>
                {overview.tips.slice(0, 3).map((tip, index) => (
                  <li key={`${tip.title}-${index}`}>
                    <span className={`cr-priority ${tip.priority}`}>
                      {tip.priority}
                    </span>
                    <div>
                      <strong>{tip.title}</strong>
                      <p>{tip.detail}</p>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted">
                No evidence-supported recommendations were returned for this
                collection.
              </p>
            )}
          </section>
        )}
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
            <option value="likes">Most likes</option>
            <option value="comments">Most comments</option>
            <option value="engagement">Highest engagement rate</option>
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
              <span>Likes / comments</span>
              <span>Audience tone</span>
              <span>Signal</span>
            </div>
            <ul
              className="hl-feed ns-post-table"
              aria-label="Monitored content"
            >
              {rows.map((p) => {
                const m = monitorOf(p);
                const comparison = performanceAgainstPriorPosts(p, posts);
                const rate = engagementRate(p);
                return (
                  <motion.li
                    key={p.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 5 }}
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
                            {p.format ?? p.platform} ·{" "}
                            <time
                              dateTime={publishedDateTime(p.publishedAt)}
                              title={ago(p.publishedAt)}
                            >
                              {formatPublishedDate(p.publishedAt)}
                            </time>
                            {p.sourceKind === "historical"
                              ? " · Historical snapshot"
                              : ""}
                          </small>
                          {comparison.tier && (
                            <small
                              className={`ns-content-performance ${comparison.tier}`}
                            >
                              {sample ? "Demo · " : ""}
                              {comparison.tier === "top"
                                ? "Top-performing"
                                : comparison.tier === "under"
                                  ? "Underperforming"
                                  : "At median"}
                              {comparison.ratio !== null
                                ? ` · ${comparison.ratio.toFixed(1)}× median`
                                : ""}
                              {` · n=${comparison.sampleSize}`}
                            </small>
                          )}
                        </span>
                      </span>
                      <b>
                        {metricValue(p, "views") === null
                          ? "—"
                          : compact(p.views)}
                      </b>
                      <span className="ns-post-engagement">
                        <span>
                          {metricValue(p, "likes") === null
                            ? "Unavailable"
                            : compact(p.likes)}{" "}
                          likes
                        </span>
                        <span>
                          {metricValue(p, "comments") === null
                            ? "Unavailable"
                            : compact(p.comments)}{" "}
                          comments
                        </span>
                        {rate !== null && (
                          <small>{rate.toFixed(1)}% engagement</small>
                        )}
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
              <ProvenanceTag p={sample ? "demo" : "observed"} />
              <span>
                {sample
                  ? "Demo metrics are illustrative. Engagement = (likes + comments) ÷ views; comparisons use earlier demo posts."
                  : "Views, likes and comments are shown when collected. Engagement = (likes + comments) ÷ views; comparisons use earlier posts of the same talent, platform and format."}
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
