import { useId, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useReducedMotion, motion } from "motion/react";
import { ArrowDownRight, ArrowUpRight, ArrowRight } from "lucide-react";
import { Disclosure, ProvenanceTag } from "../components/states";
import { useCreator } from "./store";
import { compact } from "./shared";
import { platformMeta } from "./mock";
import { sliceRange, useWorkspaceFilters, workspaceHref } from "./workspace";
import { Unavailable } from "./NightShell";
import { useMode } from "../live/mode";
import { youtubeViewSnapshots } from "./performanceMetrics";
import type {
  AudienceSegment,
  CreatorOverview,
  Platform,
  Provenance,
} from "./types";
const colors: Record<string, string> = {
  youtube: "#e8ff47",
  instagram: "#a48aff",
  tiktok: "#bbb9b0",
  x: "#8fd19e",
  twitch: "#a48aff",
  facebook: "#84bfff",
};
export function PanelHeader({
  title,
  meta,
  link,
  href,
}: {
  title: string;
  meta?: string;
  link?: string;
  href?: string;
}) {
  return (
    <div className="ns-panel-head">
      <h2>{title}</h2>
      {meta && <span>{meta}</span>}
      {link && href && (
        <a href={href}>
          {link}
          <ArrowUpRight size={14} />
        </a>
      )}
    </div>
  );
}
export function Growth({ value }: { value: number }) {
  return (
    <span className={value >= 0 ? "cr-up" : "cr-down"}>
      {value >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{" "}
      {Math.abs(value).toFixed(1)}%
    </span>
  );
}
export function PerformanceChart({
  o,
  compactView = false,
}: {
  o: CreatorOverview;
  compactView?: boolean;
}) {
  const { platform, range } = useWorkspaceFilters();
  const reduced = useReducedMotion();
  const id = useId().replace(/:/g, "");
  const [view, setView] = useState("views");
  const channels = useCreator((s) => s.channels);
  const publicData = useCreator((s) => s.data);
  const mode = useMode((s) => s.mode);
  const liveViews = mode === "live" && view === "views";
  const snapshots = youtubeViewSnapshots(publicData, platform, range);
  const monthlyViews = sliceRange(o.views, range);
  const monthlyReactions = sliceRange(o.reactions ?? [], range);
  const data = liveViews
    ? snapshots.points.map((point) => ({
        month: point.date,
        totalViews: point.totalViews,
      }))
    : view === "views"
      ? monthlyViews
      : monthlyReactions;
  const monthlySeries: Platform[] = [
    ...new Set(channels.map((c) => c.platform)),
  ].filter(
    (p) =>
      (platform === "all" || platform === p) &&
      o.views.some((v) => v[p] != null),
  );
  const series: (Platform | "totalViews")[] = liveViews
    ? snapshots.points.length
      ? ["totalViews"]
      : []
    : monthlySeries;
  const last = monthlyViews.at(-1);
  const prev = monthlyViews.at(-2);
  const total = liveViews
    ? (snapshots.current?.totalViews ?? 0)
    : monthlySeries.reduce((sum, p) => sum + (last?.[p] ?? 0), 0);
  const previous = liveViews
    ? (snapshots.previous?.totalViews ?? 0)
    : monthlySeries.reduce((sum, p) => sum + (prev?.[p] ?? 0), 0);
  const percentChange = liveViews
    ? snapshots.changePercent
    : previous > 0
      ? (total / previous - 1) * 100
      : null;
  const seriesColor = (p: Platform | "totalViews") =>
    p === "totalViews" ? colors.youtube : colors[p];
  const seriesLabel = (p: Platform | "totalViews") =>
    p === "totalViews" ? "Selected YouTube channels" : platformMeta(p).label;
  return (
    <section className="ns-performance">
      <PanelHeader
        title="Performance"
        meta={
          compactView
            ? "At a glance"
            : liveViews
              ? "Observed YouTube channel snapshots"
              : "Available monthly history"
        }
        link={compactView ? "Explore" : undefined}
        href={workspaceHref("artist/overview/performance")}
      />
      {!compactView && (
        <div className="ns-tabs" aria-label="Performance metric">
          <button
            aria-pressed={view === "views"}
            onClick={() => setView("views")}
          >
            Views
          </button>
          <button
            aria-pressed={view === "tone"}
            onClick={() => setView("tone")}
          >
            Reaction tone
          </button>
          <button disabled title="Daily follower snapshots are not supplied">
            Followers · unavailable
          </button>
        </div>
      )}
      <div className="ns-chart-stat">
        <motion.strong
          key={`${view}:${platform}:${range}`}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {view === "views"
            ? series.length
              ? compact(total)
              : liveViews
                ? "Unavailable"
                : "—"
            : "Audience tone"}
        </motion.strong>
        <span>
          {view === "views"
            ? liveViews
              ? snapshots.current
                ? `Lifetime channel views · ${snapshots.current.date} UTC`
                : "No matched channel snapshot"
              : `Views · ${last?.month ?? "no history"}`
            : "AI estimate · comment & coverage sample"}
        </span>
        {view === "views" && percentChange !== null && (
          <Growth value={percentChange} />
        )}
      </div>
      {!data.length || (view === "views" && !series.length) ? (
        <Unavailable
          title={
            liveViews
              ? snapshots.accounts.length
                ? "No matched snapshots for this selection"
                : "No YouTube channel in this selection"
              : "No history for this selection"
          }
          reason={
            liveViews
              ? snapshots.accounts.length
                ? "A chart point requires an official snapshot for every selected YouTube channel on the same UTC date."
                : "Live channel-view history is available only when YouTube is included in the platform filter."
              : "The current source does not supply a monthly series for this platform. Try All platforms."
          }
        />
      ) : (
        <motion.div
          key={`${platform}:${range}:${view}`}
          initial={{ opacity: reduced ? 1 : 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="ns-chart"
          role="img"
          aria-label={
            view === "views"
              ? liveViews
                ? "Lifetime YouTube channel views by snapshot date"
                : "Views per month"
              : "Reactions per month"
          }
        >
          <ResponsiveContainer
            width="100%"
            height={compactView ? 220 : 300}
            minWidth={0}
            debounce={0}
          >
            {view === "views" ? (
              <AreaChart
                data={data}
                margin={{ top: 12, right: 16, left: 0, bottom: 0 }}
                accessibilityLayer
              >
                <defs>
                  {series.map((p) => (
                    <linearGradient
                      key={p}
                      id={`${id}-${p}`}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor={seriesColor(p)}
                        stopOpacity={0.2}
                      />
                      <stop
                        offset="100%"
                        stopColor={seriesColor(p)}
                        stopOpacity={0}
                      />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border-hairline)"
                />
                <XAxis
                  dataKey="month"
                  tickFormatter={
                    liveViews
                      ? (value: string) =>
                          new Date(`${value}T00:00:00Z`).toLocaleDateString(
                            undefined,
                            { month: "short", day: "numeric" },
                          )
                      : undefined
                  }
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#a5a299", fontSize: 11 }}
                />
                <YAxis
                  domain={[0, "auto"]}
                  width={44}
                  tickFormatter={compact}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#a5a299", fontSize: 11 }}
                />
                <Tooltip
                  formatter={(n: number) => compact(n)}
                  labelFormatter={(label) =>
                    liveViews ? `${String(label)} UTC` : String(label)
                  }
                  contentStyle={{
                    background: "#1e1e1b",
                    border: "1px solid #ffffff26",
                    borderRadius: 8,
                    color: "#f7f6f2",
                  }}
                />
                {series.map((p) => (
                  <Area
                    key={p}
                    type="monotone"
                    dataKey={p}
                    name={seriesLabel(p)}
                    stroke={seriesColor(p)}
                    fill={`url(#${id}-${p})`}
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#0e0e0c", strokeWidth: 2 }}
                    activeDot={{ r: 5 }}
                    isAnimationActive={false}
                    animationDuration={450}
                  />
                ))}
              </AreaChart>
            ) : (
              <BarChart data={data} accessibilityLayer>
                <CartesianGrid
                  vertical={false}
                  stroke="var(--border-hairline)"
                />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#a5a299", fontSize: 11 }}
                />
                <YAxis
                  width={40}
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#a5a299", fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    background: "#1e1e1b",
                    border: "1px solid #ffffff26",
                    color: "#f7f6f2",
                  }}
                  formatter={(n: number) => `${n}%`}
                />
                {["positive", "mixed", "negative"].map((p, i) => (
                  <Bar
                    key={p}
                    dataKey={p}
                    stackId="tone"
                    fill={["#8fd19e", "#8a877f", "#ff8a80"][i]}
                    isAnimationActive={false}
                    animationDuration={400}
                  />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </motion.div>
      )}
      <div className="ns-chart-legend">
        {view === "views"
          ? series.map((p) => (
              <span key={p}>
                <i style={{ background: seriesColor(p) }} />
                {seriesLabel(p)}
              </span>
            ))
          : ["Positive", "Mixed", "Negative"].map((p, i) => (
              <span key={p}>
                <i
                  style={{ background: ["#8fd19e", "#8a877f", "#ff8a80"][i] }}
                />
                {p}
              </span>
            ))}
      </div>
      <p className="ns-source-note">
        {view === "views"
          ? liveViews
            ? "Official YouTube Data API v3 cumulative channel totals, matched by UTC date. Not monthly earned views."
            : (o.viewsNote ?? "Only available platform history is shown.")
          : (o.reactionsNote ??
            "Tone is an AI estimate, not a population survey.")}
      </p>
      <ProvenanceTag
        p={
          view === "views"
            ? liveViews
              ? snapshots.points.length
                ? "observed"
                : "missing"
              : o.provenance?.views
            : o.provenance?.audience
        }
      />
      {!compactView && (
        <Disclosure summary="View chart data & source notes">
          <table className="ns-data-table">
            <thead>
              <tr>
                <th>{liveViews ? "Date (UTC)" : "Month"}</th>
                {view === "views"
                  ? series.map((p) => <th key={p}>{seriesLabel(p)}</th>)
                  : ["positive", "mixed", "negative"].map((p) => (
                      <th key={p}>{p}</th>
                    ))}
              </tr>
            </thead>
            <tbody>
              {data.map((r, i) => (
                <tr key={i}>
                  <td>{r.month}</td>
                  {view === "views"
                    ? series.map((p) => (
                        <td key={p}>
                          {(r as Record<string, unknown>)[p] == null
                            ? "Unavailable"
                            : String((r as Record<string, unknown>)[p])}
                        </td>
                      ))
                    : ["positive", "mixed", "negative"].map((p) => (
                        <td key={p}>
                          {(r as Record<string, unknown>)[p] == null
                            ? "Unavailable"
                            : String((r as Record<string, unknown>)[p])}
                        </td>
                      ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Disclosure>
      )}
    </section>
  );
}
export function AudienceList({
  segments,
  main = false,
}: {
  segments: AudienceSegment[];
  main?: boolean;
}) {
  return (
    <ol className={`hl-segs ${main ? "hl-main-audience" : ""}`}>
      {segments.map((s, i) => (
        <li className="ns-segment" key={s.name}>
          <span className="ns-rank">{String(i + 1).padStart(2, "0")}</span>
          <div>
            <div className="row between">
              <strong>{s.name}</strong>
              <span>
                {Number.isFinite(s.share) ? `${s.share}%` : "Share unavailable"}
              </span>
            </div>
            {Number.isFinite(s.share) && (
              <div className="ns-meter">
                <motion.i
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  style={{ width: `${Math.min(100, s.share)}%` }}
                />
              </div>
            )}
            <p>{s.detail}</p>
            <span className="small muted">
              {s.kind ?? "Source-defined segment"}{" "}
              {Number.isFinite(s.growth) && (
                <>
                  · <Growth value={s.growth} /> over 90 days
                </>
              )}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
export function PlatformBreakdown({ o }: { o: CreatorOverview }) {
  const channels = useCreator((s) => s.channels);
  const { platform } = useWorkspaceFilters();
  const selected = channels.filter(
    (c) => platform === "all" || c.platform === platform,
  );
  return (
    <section>
      <PanelHeader title="Platform breakdown" meta="Public channel snapshot" />
      <div className="ns-platforms">
        {selected.map((c) => {
          const n =
            o.followersByChannel?.[`${c.platform}:${c.handle.toLowerCase()}`] ??
            c.followers;
          return (
            <a key={c.id} href={c.url} target="_blank" rel="noreferrer">
              <span>
                <i style={{ background: colors[c.platform] }} />
                {platformMeta(c.platform).label}
                <small>@{c.handle}</small>
              </span>
              <strong>{n ? compact(n) : "Unavailable"}</strong>
              <div className="ns-meter">
                <i
                  style={{
                    width: `${o.totalFollowers ? (n / o.totalFollowers) * 100 : 0}%`,
                    background: colors[c.platform],
                  }}
                />
              </div>
              <ArrowUpRight size={14} />
            </a>
          );
        })}
      </div>
      <ProvenanceTag p={o.provenance?.identity} />
      <p className="ns-source-note">
        Follower change unavailable: no daily snapshot history.
      </p>
    </section>
  );
}
export function Recommendations({
  o,
  limit,
}: {
  o: CreatorOverview;
  limit?: number;
}) {
  const tips = [...o.tips].sort(
    (a, b) =>
      ["high", "medium", "low"].indexOf(a.priority) -
      ["high", "medium", "low"].indexOf(b.priority),
  );
  return (
    <section>
      <PanelHeader title="Recommended actions" meta="Ordered by priority" />
      <ol className="ns-actions">
        {tips.slice(0, limit).map((t, i) => (
          <li key={t.title}>
            <span className="ns-action-number">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <span className={`cr-priority ${t.priority}`}>{t.priority}</span>
              <h3>{t.title}</h3>
              <Disclosure summary="Evidence & rationale">
                <p>{t.detail}</p>
                <ProvenanceTag p={o.provenance?.advice} />
              </Disclosure>
            </div>
            <a
              className="ns-plan"
              href={workspaceHref("artist/studio", { from: `action:${i}` })}
            >
              Plan in Studio
              <ArrowRight size={15} />
            </a>
          </li>
        ))}
      </ol>
      {!tips.length && (
        <Unavailable
          title="No recommendations supplied"
          reason="Run creator research to request source-backed advice."
        />
      )}
    </section>
  );
}
export function DataTag({ p }: { p?: Provenance }) {
  return <ProvenanceTag p={p} />;
}
