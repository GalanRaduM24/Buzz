import { useState } from "react";
import { ArrowUpRight, RefreshCw, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "../components/ui";
import { Disclosure, ErrorState, ProvenanceTag } from "../components/states";
import { useCreator } from "./store";
import { useMode } from "../live/mode";
import { platformMeta } from "./mock";
import { compact, monitorOf } from "./shared";
import {
  sections,
  useWorkspaceFilters,
  sliceRange,
  workspaceHref,
  postInRange,
} from "./workspace";
import {
  PanelHeader,
  PerformanceChart,
  AudienceList,
  PlatformBreakdown,
  Recommendations,
} from "./Analytics";
import { Unavailable } from "./NightShell";
import DataStatus from "./DataStatus";
import InternetPulse from "../pulse/InternetPulse";
import { talentFromCreator } from "../pulse/talent";
import type { CreatorOverview } from "./types";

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
  const { posts, channels, analyses, data } = useCreator();
  const mode = useMode((s) => s.mode);
  const current = sections.find((s) => s.id === section) ?? sections[0];
  const latest =
    mode === "live"
      ? Date.now()
      : Math.max(0, ...posts.map((p) => p.publishedAt));
  const filtered = posts.filter(
    (p) =>
      (platform === "all" || p.platform === platform) &&
      postInRange(p.publishedAt, range, latest),
  );
  const values = sliceRange(o.views, range);
  const latestViews = values.at(-1);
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
              ] ?? (mode === "live" ? Number.NaN : c.followers)),
            0,
          );
  const risks = filtered.filter((p) =>
    ["warning", "critical"].includes(monitorOf(p).status),
  );
  const best = [...filtered].sort((a, b) => b.views - a.views);
  const metrics = [
    {
      label: "Followers",
      value: Number.isFinite(followers) ? compact(followers) : "—",
      note: data
        ? "Known public counts only · change unavailable"
        : "Public snapshot · change unavailable",
      p: o.provenance?.identity,
    },
    {
      label: data
        ? "Public lifetime views · YouTube"
        : `Monthly views · ${latestViews?.month ?? "—"}`,
      value: data
        ? (platform === "all" || platform === "youtube") &&
          data.accounts.some(
            (a) => a.platform === "youtube" && a.metrics?.views != null,
          )
          ? compact(
              data.accounts
                .filter((a) => a.platform === "youtube")
                .reduce((n, a) => n + (a.metrics?.views ?? 0), 0),
            )
          : "—"
        : availablePlatforms.length
          ? compact(views)
          : "—",
      note: data
        ? "Official public channel total; not period views"
        : "Available platform history",
      p: data
        ? (platform === "all" || platform === "youtube") &&
          data.accounts.some((a) => a.metrics?.views != null)
          ? ("observed" as const)
          : ("missing" as const)
        : o.provenance?.views,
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
      p:
        mode === "demo" && !filtered.some((p) => p.analyzedAt)
          ? ("demo" as const)
          : ("observed" as const),
    },
    {
      label: "Needs attention",
      value:
        data && !filtered.some((p) => p.analyzedAt)
          ? "—"
          : String(risks.length),
      note: "Warnings & critical signals · AI estimate",
      p:
        mode === "demo" && !filtered.some((p) => p.analyzedAt)
          ? ("demo" as const)
          : ("estimate" as const),
    },
  ];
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
          message={`${errorTitle} Showing previous analysis.`}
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
                initial={{ opacity: 0, y: 6 }}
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
              {o.tips[0] && (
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
          </div>
        </>
      )}
      {section === "performance" && (
        <>
          {data && <SnapshotHistory />}
          <PerformanceChart o={o} />
          <div className="ns-two-columns">
            <PlatformBreakdown o={o} />
            <Unavailable
              title="Previous period comparison"
              reason="The source does not supply a matched preceding period. Current monthly values are available in the chart data."
            />
          </div>
        </>
      )}
      {section === "audience" && (
        <>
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
          <div className="ns-two-columns">
            <section>
              <PanelHeader
                title="Content performance"
                meta="Ranked by available views"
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
                        {p.platform} · {monitorOf(p).headline}
                      </small>
                    </span>
                    <b>
                      {p.metricsUnavailable ? "Unavailable" : compact(p.views)}
                    </b>
                    <ArrowUpRight size={14} />
                  </a>
                ))}
              </div>
              {!best.length && (
                <Unavailable
                  title="No posts in this selection"
                  reason="Change the platform or date range to view monitored content."
                />
              )}
            </section>
            <section>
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
      {section === "internet-pulse" && (
        <InternetPulse talent={talentFromCreator(o, channels, data)} />
      )}
      {section === "benchmarking" && (
        <>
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
                ] ?? (mode === "live" ? Number.NaN : c.followers);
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
  if (!data) return null;
  return (
    <section>
      <PanelHeader
        title="Collected channel snapshots"
        meta="Public observations · no inferred growth"
      />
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
            {data.history.map((s, i) => (
              <tr key={`${s.resource_id}:${s.collected_at}:${i}`}>
                <td>
                  {s.collected_at
                    ? new Date(s.collected_at).toLocaleString()
                    : "Date unavailable"}
                </td>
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
      <p className="small muted">
        These are dated channel totals, not monthly earned views. Growth is not
        calculated from a single snapshot.
      </p>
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
