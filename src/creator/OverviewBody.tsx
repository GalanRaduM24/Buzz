import { useState } from "react";
import { ArrowUpRight, RefreshCw, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Button } from "../components/ui";
import { Disclosure, ErrorState, ProvenanceTag } from "../components/states";
import { useCreator } from "./store";
import { useMode } from "../live/mode";
import { platformMeta } from "./mock";
import { compact, monitorOf } from "./shared";
import { metricAvailable } from "./contentMetrics";
import {
  sections,
  useWorkspaceFilters,
  sliceRange,
  workspaceHref,
  postInRange,
} from "./workspace";
import {
  median,
  publicationWeekdayPattern,
  publishingFrequency,
  youtubeViewSnapshots,
} from "./performanceMetrics";
import {
  PanelHeader,
  PerformanceChart,
  Growth,
  AudienceList,
  PlatformBreakdown,
  Recommendations,
} from "./Analytics";
import { Unavailable } from "./NightShell";
import DataStatus from "./DataStatus";
import InternetPulse from "../pulse/InternetPulse";
import { talentFromCreator } from "../pulse/talent";
import type { CreatorOverview } from "./types";
import { BriefPanel, BriefRow, Watchlist, useBrief } from "./BriefPanel";
import GrowthStrategy from "./GrowthStrategy";
import { artistOf, savedPulseFor } from "./globalRecords";

export default function OverviewBody({
  o,
  section,
  warnings,
  analyzing,
  onRefresh,
  errorTitle,
}: {
  o: CreatorOverview;
  section: string;
  warnings: string[];
  analyzing: boolean;
  onRefresh: () => void;
  errorTitle?: string;
}) {
  const { platform, range } = useWorkspaceFilters();
  const reduceMotion = useReducedMotion();
  const { posts, channels, analyses, data } = useCreator();
  const mode = useMode((s) => s.mode);
  // A collected snapshot (LIVE, or the DEMO roster) renders as observed data.
  const observed = mode === "live" || !!data;
  const brief = useBrief();
  const current = sections.find((s) => s.id === section) ?? sections[0];
  const latest =
    mode === "live"
      ? Date.now()
      : Math.max(0, ...posts.map((p) => p.publishedAt));
  const filtered = posts.filter(
    (p) =>
      (platform === "all" || p.platform === platform) &&
      (!p.publishedAt || p.publishedAt <= latest) &&
      postInRange(p.publishedAt, range, latest),
  );
  const values = sliceRange(o.views, range);
  const latestViews = values.at(-1);
  const periodLabel =
    range === "all"
      ? "all available history"
      : range === "7d"
        ? "the last 7 days"
        : range === "1m"
          ? "the last 30 days"
          : range === "3m"
            ? "the last 90 days"
            : "the last 365 days";
  const availablePlatforms = [
    ...new Set(channels.map((c) => c.platform)),
  ].filter(
    (p) =>
      (platform === "all" || p === platform) &&
      values.some((v) => v[p] != null),
  );
  const views = availablePlatforms.reduce(
    (n, p) => n + (latestViews?.[p] ?? 0),
    0,
  );
  const followers =
    platform === "all"
      ? o.totalFollowers
      : channels
          .filter((c) => c.platform === platform)
          .reduce(
            (n, c) =>
              n +
              (o.followersByChannel?.[
                `${c.platform}:${c.handle.toLowerCase()}`
              ] ?? (observed ? Number.NaN : c.followers)),
            0,
          );
  const risks = filtered.filter((p) =>
    ["warning", "critical"].includes(monitorOf(p).status),
  );
  const best = filtered
    .filter((p) => metricAvailable(p.views, p.metricsUnavailable))
    .sort((a, b) => b.views - a.views);
  const postViews = filtered.filter((p) =>
    metricAvailable(p.views, p.metricsUnavailable),
  );
  const postViewsTotal = postViews.reduce(
    (total, post) => total + post.views,
    0,
  );
  const medianPostViews = median(postViews.map((post) => post.views));
  const engagementPosts = filtered.filter(
    (post) =>
      metricAvailable(post.views, post.metricsUnavailable) &&
      metricAvailable(post.likes, post.metricsUnavailable) &&
      metricAvailable(post.comments, post.metricsUnavailable),
  );
  const engagementViews = engagementPosts.reduce(
    (total, post) => total + post.views,
    0,
  );
  const knownLikePosts = filtered.filter((post) =>
    metricAvailable(post.likes, post.metricsUnavailable),
  );
  const knownCommentPosts = filtered.filter((post) =>
    metricAvailable(post.comments, post.metricsUnavailable),
  );
  const availableLikes = knownLikePosts.reduce(
    (total, post) => total + post.likes,
    0,
  );
  const availableComments = knownCommentPosts.reduce(
    (total, post) => total + post.comments,
    0,
  );
  const engagementLikes = engagementPosts.reduce(
    (total, post) => total + post.likes,
    0,
  );
  const engagementComments = engagementPosts.reduce(
    (total, post) => total + post.comments,
    0,
  );
  const engagementTotal = engagementLikes + engagementComments;
  const engagementPercent =
    engagementViews > 0 ? (engagementTotal / engagementViews) * 100 : null;
  const youtubeAccounts =
    platform === "all" || platform === "youtube"
      ? (data?.accounts.filter((account) => account.platform === "youtube") ??
        [])
      : [];
  const channelViewAccounts = youtubeAccounts.filter((account) =>
    metricAvailable(account.metrics?.views ?? Number.NaN),
  );
  const channelViewsTotal = channelViewAccounts.reduce(
    (total, account) => total + (account.metrics?.views ?? 0),
    0,
  );
  const publicationDates = filtered
    .map((post) => post.publishedAt)
    .filter(
      (timestamp) =>
        Number.isFinite(timestamp) && timestamp > 0 && timestamp <= latest,
    );
  const frequency = publishingFrequency(
    publicationDates,
    range,
    mode === "demo" || data?.sync?.complete === true,
  );
  const weekdayPattern = publicationWeekdayPattern(publicationDates);
  const frequencyValue =
    frequency.postsPerWeek === null
      ? mode === "live" && data?.sync?.complete !== true
        ? "Collection incomplete"
        : "Insufficient data"
      : `${frequency.postsPerWeek.toFixed(1)}/wk`;
  const frequencyNote =
    mode === "live" && data?.sync?.complete !== true
      ? `${frequency.sampleSize}/${filtered.length} dated posts · collection incomplete`
      : `${frequency.sampleSize}/${filtered.length} dated posts · selected range`;
  const snapshotStats = youtubeViewSnapshots(data, platform, range, latest);
  const liveMetrics = [
    {
      label: "Followers",
      value: Number.isFinite(followers) ? compact(followers) : "Unavailable",
      note: "Latest public snapshot · date range independent; change unavailable",
      p: Number.isFinite(followers)
        ? ("observed" as const)
        : ("missing" as const),
    },
    {
      label: "Lifetime YouTube views",
      value: channelViewAccounts.length
        ? compact(channelViewsTotal)
        : "Unavailable",
      note: youtubeAccounts.length
        ? `${channelViewAccounts.length}/${youtubeAccounts.length} channel totals · lifetime, not period views`
        : "No YouTube channel totals in this platform selection",
      p: channelViewAccounts.length
        ? ("observed" as const)
        : ("missing" as const),
    },
    {
      label: "Views on posts",
      value: postViews.length ? compact(postViewsTotal) : "Unavailable",
      note: `${postViews.length}/${filtered.length} posts with views · ${periodLabel}`,
      p: postViews.length ? ("observed" as const) : ("missing" as const),
    },
    {
      label: "Engagement rate",
      value:
        engagementPercent === null
          ? "Insufficient data"
          : `${engagementPercent.toFixed(1)}%`,
      note: `${engagementPosts.length}/${filtered.length} complete for rate · ${knownLikePosts.length} posts with ${compact(availableLikes)} likes, ${knownCommentPosts.length} with ${compact(availableComments)} comments`,
      p:
        engagementPercent === null
          ? ("missing" as const)
          : ("observed" as const),
    },
    {
      label: "Publishing frequency",
      value: frequencyValue,
      note: frequencyNote,
      p:
        frequency.postsPerWeek === null
          ? ("missing" as const)
          : ("observed" as const),
    },
    {
      label: "Median views per post",
      value:
        medianPostViews === null ? "Unavailable" : compact(medianPostViews),
      note: `${postViews.length}/${filtered.length} posts with known views · ${periodLabel}`,
      p:
        medianPostViews === null ? ("missing" as const) : ("observed" as const),
    },
    {
      label: "Monitored posts",
      value: String(filtered.length),
      note:
        range === "all"
          ? "All available posts"
          : mode === "live"
            ? "Published within the selected period"
            : "Relative to latest monitored post",
      p: filtered.length ? ("observed" as const) : ("missing" as const),
    },
    {
      label: "Needs attention",
      value: !filtered.some((p) => p.analyzedAt)
        ? "Unavailable"
        : String(risks.length),
      note: "Warnings & critical signals · requires analyzed posts",
      p:
        !observed && !filtered.some((p) => p.analyzedAt)
          ? ("demo" as const)
          : !filtered.some((p) => p.analyzedAt)
            ? ("missing" as const)
            : ("estimate" as const),
    },
  ];
  const demoMetrics = [
    {
      label: "Followers",
      value: Number.isFinite(followers) ? compact(followers) : "—",
      note: "Public snapshot · change unavailable",
      p: o.provenance?.identity,
    },
    {
      label: `Monthly views · ${latestViews?.month ?? "—"}`,
      value: availablePlatforms.length ? compact(views) : "—",
      note: "Available platform history",
      p: o.provenance?.views,
    },
    {
      label: "Monitored posts",
      value: String(filtered.length),
      note:
        range === "all"
          ? "All available posts"
          : "Relative to latest monitored post",
      p: "demo" as const,
    },
    {
      label: "Needs attention",
      value: !filtered.some((p) => p.analyzedAt) ? "—" : String(risks.length),
      note: "Warnings & critical signals · AI estimate",
      p: "demo" as const,
    },
  ];
  const metrics = observed ? liveMetrics : demoMetrics;
  return (
    <div className={`hl-page ns-overview ns-section-${current.id}`}>
      <header className="ns-page-heading">
        <div>
          <div className="ns-breadcrumb">
            Overview <span>/</span> {current.label}
          </div>
          <h1>{current.label}</h1>
          <p>{current.caption}</p>
        </div>
        <Button onClick={onRefresh} disabled={analyzing}>
          <RefreshCw size={13} className={analyzing ? "spin" : ""} />
          {analyzing
            ? "Refreshing"
            : mode === "live"
              ? "Refresh Data"
              : "Refresh research"}
        </Button>
      </header>
      <DataStatus insights />
      {warnings.length > 0 && (
        <p className="hl-note warn" role="status">
          Partial analysis. {warnings.join(" ")}
        </p>
      )}
      {errorTitle && (
        <ErrorState
          compact
          title="Refresh failed"
          message={`${errorTitle} ${o.provenance?.advice === "missing" ? "Showing collected data only." : "Showing previous analysis."}`}
          onRetry={onRefresh}
        />
      )}
      {(section === "summary" || section === "performance") && (
        <dl className="ns-kpis">
          {metrics.map((m) => (
            <div key={m.label}>
              <dt>{m.label}</dt>
              <motion.dd
                key={`${o.name}:${m.value}`}
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {m.value}
              </motion.dd>
              <dd className="ns-kpi-meta">
                <small>{m.note}</small>
                <ProvenanceTag p={m.p} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {section === "summary" && (
        <>
          <div className="ns-summary-grid">
            <PerformanceChart o={o} compactView />
            <section className="ns-briefing">
              <PanelHeader title="Manager Briefing" meta={o.asOf} />
              <div className="ns-brief-lead">
                <Sparkles size={16} />
                <span>Executive summary</span>
              </div>
              <p className="ns-editorial">
                {o.conclusion.split(/(?<=[.!?])\s+/)[0]}
              </p>
              {o.conclusion.split(/(?<=[.!?])\s+/).length > 1 && (
                <Disclosure summary="Read full briefing">
                  <p className="small muted">{o.conclusion}</p>
                </Disclosure>
              )}
              <ProvenanceTag p={o.provenance?.advice} />
              {brief && (
                <>
                  <div className="ns-brief-signal">
                    <span className="ns-eyebrow positive">Next move</span>
                    <p>{brief.summary.nextMove}</p>
                  </div>
                  <div className="ns-brief-signal">
                    <span className="ns-eyebrow negative">Risk to review</span>
                    <p>{brief.summary.riskToReview}</p>
                  </div>
                </>
              )}
              {!brief && o.tips[0] && (
                <div className="ns-brief-signal">
                  <span className="ns-eyebrow positive">Next move</span>
                  <h3>{o.tips[0].title}</h3>
                  <p>{o.tips[0].detail}</p>
                  <a
                    className="ns-lime-link"
                    href={workspaceHref("artist/studio", { from: "action:0" })}
                  >
                    Plan in Studio <ArrowUpRight size={14} />
                  </a>
                </div>
              )}
              {risks[0] && (
                <a
                  className="ns-risk-link"
                  href={workspaceHref(`artist/content/${risks[0].id}`)}
                >
                  <span className="ns-eyebrow negative">Risk to review</span>
                  <strong>{risks[0].title}</strong>
                  <ArrowUpRight size={14} />
                </a>
              )}
            </section>
          </div>
          <div className="ns-summary-bottom">
            <Recommendations o={o} limit={2} />
            {brief ? (
              <Watchlist b={brief} />
            ) : (
              <section>
                <PanelHeader
                  title="On the radar"
                  link="Internet Pulse"
                  href={workspaceHref("artist/overview/internet-pulse")}
                />
                {o.discussions.slice(0, 2).map((d) => (
                  <div className="ns-radar" key={d.title}>
                    <span className={`ns-eyebrow ${d.sentiment ?? ""}`}>
                      {d.sentiment ?? "Coverage"}
                    </span>
                    <h3>{d.title}</h3>
                    <p>{d.summary}</p>
                  </div>
                ))}
              </section>
            )}
          </div>
        </>
      )}
      {section === "performance" && (
        <>
          {brief && (
            <BriefPanel title="Performance interpretation">
              <p className="ns-editorial">{brief.performance.brief}</p>
              <BriefRow label="Risk to review" text={brief.performance.risk} />
            </BriefPanel>
          )}
          {data && <SnapshotHistory />}
          <PerformanceChart o={o} />
          <div className="ns-two-columns">
            <PlatformBreakdown o={o} />
            {observed ? (
              <SnapshotChange stats={snapshotStats} />
            ) : (
              <Unavailable
                title="Previous period comparison"
                reason="The demo has no verified matched snapshots for a previous-period comparison."
              />
            )}
          </div>
        </>
      )}
      {section === "audience" && (
        <>
          {brief && (
            <BriefPanel title="Audience hypotheses">
              <p>{brief.audience.brief}</p>
              <BriefRow
                label="How to validate"
                text={brief.audience.measurementPlan}
              />
            </BriefPanel>
          )}
          <div className="ns-two-columns">
            <section>
              <PanelHeader title="Core audience" meta="Segment estimates" />
              <AudienceList
                main
                segments={o.mainAudience.filter(
                  (s) => platform === "all" || s.platforms.includes(platform),
                )}
              />
              <ProvenanceTag p={o.provenance?.audience} />
            </section>
            <section>
              <PanelHeader
                title="Emerging audiences"
                meta="Explore the edges"
              />
              <AudienceList
                segments={o.emergingAudience.filter(
                  (s) => platform === "all" || s.platforms.includes(platform),
                )}
              />
              <Unavailable
                title="Audience demographics"
                reason="Verified age, geography and overlap require first-party platform analytics. Segment shares are source-labelled estimates."
              />
            </section>
          </div>
          <PerformanceChart o={o} />
        </>
      )}
      {section === "content-series" && (
        <>
          {brief && (
            <BriefPanel title="Content analysis">
              <p>{brief["content-series"].brief}</p>
              <BriefRow
                label="Editorial recommendation"
                text={brief["content-series"].seriesRecommendation}
              />
              <BriefRow
                label="Series status"
                text={brief["content-series"].seriesStatus}
              />
            </BriefPanel>
          )}
          <div className="ns-two-columns">
            <section>
              <PanelHeader
                title="Top-performing content"
                meta={`${best.length} posts ranked by known views`}
                link="Open Content"
                href={workspaceHref("artist/content")}
              />
              <div className="ns-top-posts">
                {best.map((p, i) => (
                  <a key={p.id} href={workspaceHref(`artist/content/${p.id}`)}>
                    <span className="ns-rank">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span>
                      <strong>{p.title}</strong>
                      <small>
                        {p.platform} ·{" "}
                        {p.publishedAt > 0
                          ? new Date(p.publishedAt).toLocaleDateString()
                          : "Date unavailable"}{" "}
                        · {monitorOf(p).headline}
                      </small>
                    </span>
                    <b>{compact(p.views)}</b>
                    <ArrowUpRight size={14} />
                  </a>
                ))}
              </div>
              {!best.length && (
                <Unavailable
                  title="No posts with known views"
                  reason="No post in this platform and date selection has an available view count."
                />
              )}
            </section>
            <section>
              <PanelHeader
                title="Publishing patterns"
                meta={`${weekdayPattern.sampleSize} dated posts · UTC`}
              />
              <div className="ns-publishing-patterns">
                <div>
                  <span>Frequency</span>
                  <strong>{frequencyValue}</strong>
                </div>
                <div>
                  <span>Common weekday</span>
                  <strong>
                    {weekdayPattern.label ?? "Insufficient sample"}
                  </strong>
                </div>
              </div>
              <p className="ns-source-note">
                {frequencyNote}. Weekday patterns require at least three dated
                posts across more than one publication date.
              </p>
              <ProvenanceTag p={observed ? "observed" : "demo"} />
              <PanelHeader title="Series intelligence" />
              <Unavailable
                title="Series-level metrics"
                reason="A verified post-to-series catalogue is not supplied. Content remains available per post; series comparisons need stable series IDs and episode membership."
                planned
              />
              <Unavailable
                title="Measured retention"
                reason="Requires consented playback from an audience experiment. Platform views do not measure where viewers leave."
              />
            </section>
          </div>
        </>
      )}
      {section === "internet-pulse" &&
        (brief && savedPulseFor(artistOf(channels)) ? (
          <InternetPulse
            talent={talentFromCreator(o, channels, data)}
            saved={savedPulseFor(artistOf(channels))}
          />
        ) : brief ? (
          <Watchlist b={brief} />
        ) : (
          <InternetPulse talent={talentFromCreator(o, channels, data)} />
        ))}
      {section === "benchmarking" && (
        <>
          {brief && (
            <BriefPanel title="Historical self-benchmark">
              <p>{brief.benchmarking.brief}</p>
            </BriefPanel>
          )}
          <div className="ns-two-columns">
            <PlatformBreakdown o={o} />
            <section>
              <PanelHeader title="Peer comparison" />
              <Unavailable
                title="A fair comparison needs a cohort"
                reason="No verified peer cohort, matched time period or normalized performance metrics are supplied by creator research. Numeric rankings remain unavailable."
              />
              {analyses.flatMap((a) => a.competitive).length > 0 && (
                <>
                  <h3>Qualitative context from Studio</h3>
                  {analyses
                    .flatMap((a) => a.competitive)
                    .map((c, i) => (
                      <p key={i}>
                        <strong>{c.title}</strong> · {c.note}
                      </p>
                    ))}
                  <ProvenanceTag p="estimate" />
                </>
              )}
            </section>
          </div>
          <div className="ns-method">
            <h3>Compare like with like</h3>
            <p>
              Platform, format, publishing window and audience size must align
              before a peer result becomes a benchmark. AI-selected comparable
              work is qualitative context.
            </p>
          </div>
        </>
      )}
      {section === "growth-strategy" && (
        <>
          <GrowthStrategy
            overview={o}
            posts={posts}
            channels={channels}
            data={data}
            brief={brief}
            mode={mode}
            range={range}
            latest={latest}
          />
          <div className="ns-two-columns">
            <Recommendations o={o} />
            <section>
              <PanelHeader title="Growth objectives" meta="Local planning" />
              <Objective o={o} />
              <PanelHeader title="Audience opportunity" />
              <AudienceList
                segments={o.emergingAudience.filter(
                  (s) => platform === "all" || s.platforms.includes(platform),
                )}
              />
            </section>
          </div>
        </>
      )}
      <div className="ns-provenance-footer">
        <span>
          {mode === "demo" ? "Demo session" : "Live session"} · {o.name} ·{" "}
          {o.asOf ?? "Collection date not supplied"}
        </span>
        <Disclosure summary="Definitions & sources">
          <p>{`${o.name} is ${/^[aeiou]/i.test(o.role ?? "creator") ? "an" : "a"} ${o.role ?? "creator"} with ${channels
            .map((c) => {
              const n =
                o.followersByChannel?.[
                  `${c.platform}:${c.handle.toLowerCase()}`
                ] ?? (observed ? Number.NaN : c.followers);
              const precise = !Number.isFinite(n)
                ? "Unavailable"
                : new Intl.NumberFormat("en", {
                    notation: "compact",
                    maximumFractionDigits: 2,
                  }).format(n);
              return `${precise} ${c.platform === "youtube" ? "subscribers" : "followers"} on ${platformMeta(c.platform).label}`;
            })
            .join(" · ")}.`}</p>
          <p>{o.description}</p>
          <p>
            Observed: supplied by a source. AI estimate: inferred, not measured.
            Demo: illustrative fixtures. Unavailable: no supporting integration.
          </p>
          {o.sources?.map((s) => (
            <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
              {s.label} ↗{" "}
            </a>
          ))}
        </Disclosure>
      </div>
    </div>
  );
}
function SnapshotHistory() {
  const data = useCreator((s) => s.data);
  const { platform, range } = useWorkspaceFilters();
  if (!data) return null;
  const latest = Date.now();
  const accountIds = new Set(
    (platform === "all" || platform === "youtube"
      ? data.accounts.filter((account) => account.platform === "youtube")
      : []
    ).map((account) => account.id),
  );
  const rows = data.history
    .filter((snapshot) => {
      const timestamp = Date.parse(snapshot.collected_at);
      return (
        snapshot.source === "YouTube Data API v3" &&
        accountIds.has(snapshot.account_id) &&
        Number.isFinite(timestamp) &&
        timestamp > 0 &&
        timestamp <= latest &&
        postInRange(timestamp, range, latest)
      );
    })
    .sort((a, b) => Date.parse(b.collected_at) - Date.parse(a.collected_at));
  return (
    <section>
      <PanelHeader
        title="Collected channel snapshots"
        meta={`${rows.length} observations in selected range`}
      />
      {rows.length ? (
        <div className="ns-snapshot-scroll">
          <table className="ns-snapshot-table">
            <thead>
              <tr>
                <th>Collected</th>
                <th>Source</th>
                <th>Subscribers</th>
                <th>Lifetime views</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s, i) => (
                <tr key={`${s.resource_id}:${s.collected_at}:${i}`}>
                  <td>{new Date(s.collected_at).toLocaleString()}</td>
                  <td>{s.source}</td>
                  <td>
                    {s.metrics.subscribers == null
                      ? "Unavailable"
                      : compact(s.metrics.subscribers)}
                  </td>
                  <td>
                    {s.metrics.views == null
                      ? "Unavailable"
                      : compact(s.metrics.views)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Unavailable
          title="No snapshots for this selection"
          reason="No official YouTube channel observations match the selected talent, platform and date range."
        />
      )}
      <p className="small muted">
        These are dated channel totals, not monthly earned views. Changes are
        shown only when two matched observations are available.
      </p>
    </section>
  );
}
function SnapshotChange({
  stats,
}: {
  stats: ReturnType<typeof youtubeViewSnapshots>;
}) {
  const { accounts, points, current, previous, changeViews, changePercent } =
    stats;
  const unavailableReason =
    accounts.length === 0
      ? "No YouTube channels are included in this platform selection."
      : points.length === 1
        ? "Only one matched snapshot is available. A comparison needs at least two dates."
        : "Matched snapshots for all selected YouTube channels are unavailable in this date range.";
  return (
    <section>
      <PanelHeader
        title="Snapshot change"
        meta={`${points.length} matched dates`}
      />
      {current && previous && changeViews !== null ? (
        <>
          <div className="ns-chart-stat">
            <strong>
              {changeViews > 0 ? "+" : ""}
              {compact(changeViews)}
            </strong>
            <span>Observed lifetime channel-view change</span>
            {changePercent === null ? (
              <span>Percentage change unavailable · prior total is zero</span>
            ) : (
              <Growth value={changePercent} />
            )}
          </div>
          <p className="ns-source-note">
            {previous.date} → {current.date} UTC · difference between matched
            channel totals, not exact views earned in this period.
          </p>
        </>
      ) : (
        <Unavailable
          title="Insufficient snapshot history"
          reason={unavailableReason}
        />
      )}
    </section>
  );
}
function Objective({ o }: { o: CreatorOverview }) {
  const key = `buzz-objective-${useCreator((s) => s.key)}-${o.name}`;
  const [target, setTarget] = useState(() => {
    try {
      return sessionStorage.getItem(key) ?? "";
    } catch {
      return "";
    }
  });
  const [draft, setDraft] = useState(target);
  const [editing, setEditing] = useState(false);
  return (
    <div className="ns-objective">
      <span className="ns-tag">Browser session only</span>
      <h3>{target || "What should your next move achieve?"}</h3>
      <p>
        Set a planning objective. Automatic tracking requires saved objectives
        and historical metrics from the backend.
      </p>
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            setTarget(draft.trim());
            try {
              sessionStorage.setItem(key, draft.trim());
            } catch {
              /* Optional persistence. */
            }
            setEditing(false);
          }}
        >
          <label className="field-label">
            Objective
            <input
              value={draft}
              maxLength={160}
              required
              onChange={(e) => setDraft(e.target.value)}
              placeholder="e.g. Test a new weekly YouTube format"
              autoFocus
            />
          </label>
          <Button type="submit" variant="primary">
            Save objective
          </Button>
          <Button type="button" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </form>
      ) : (
        <Button onClick={() => setEditing(true)}>
          {target ? "Edit objective" : "Set an objective"}
          <ArrowUpRight size={14} />
        </Button>
      )}
    </div>
  );
}
