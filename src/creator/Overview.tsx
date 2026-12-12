import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, RefreshCw } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "../components/ui";
import { Disclosure, ErrorState, ProvenanceTag } from "../components/states";
import { go } from "../research/state";
import { useMode } from "../live/mode";
import { useCreator } from "./store";
import { platformMeta } from "./mock";
import { PlatformBadge, Steps, compact } from "./shared";
import type { AudienceSegment, CreatorOverview, Sentiment } from "./types";

function Growth({ value }: { value: number }) {
  return (
    <span className={value >= 0 ? "cr-up" : "cr-down"}>
      {value >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {Math.abs(value)}%
    </span>
  );
}

function SegmentRow({ s, rank }: { s: AudienceSegment; rank?: number }) {
  return (
    <li className="hl-seg">
      <span className="hl-seg-rank" aria-hidden="true">
        {rank ?? "↗"}
      </span>
      <div>
        <div className="row between">
          <strong>{s.name}</strong>
          {Number.isFinite(s.share) ? (
            <span className="small">
              {s.share}% <span className="muted">of audience</span>
              {Number.isFinite(s.growth) && (
                <>
                  {" "}
                  · <Growth value={s.growth} />{" "}
                  <span className="muted">90d</span>
                </>
              )}
            </span>
          ) : (
            s.kind && <span className="small muted">{s.kind}</span>
          )}
        </div>
        {Number.isFinite(s.share) && (
          <span className="hl-bar" aria-hidden="true">
            <i style={{ width: `${Math.min(100, s.share * 2)}%` }} />
          </span>
        )}
        {s.detail !== s.name && <small className="muted">{s.detail}</small>}
      </div>
    </li>
  );
}

const sentimentDot: Record<Sentiment, string> = {
  positive: "Positive",
  mixed: "Mixed",
  negative: "Negative",
};

export default function Overview() {
  const {
    channels,
    overview,
    analyzing,
    overviewStep,
    overviewProgress,
    overviewError,
    overviewWarnings,
    analyze,
  } = useCreator();
  const mode = useMode((s) => s.mode);
  useEffect(() => {
    if (!overview && !analyzing && !overviewError && channels.length)
      void analyze();
  }, [overview, analyzing, overviewError, channels.length, analyze]);

  if (!overview)
    return (
      <div className="hl-page">
        <header className="hl-head">
          <div>
            <h1>Overview</h1>
            <p className="muted">
              {channels.map((c) => `@${c.handle}`).join(" · ")}
            </p>
          </div>
        </header>
        {overviewError ? (
          <ErrorState
            title={overviewError.title}
            message={overviewError.message}
            onRetry={() => void analyze()}
            retryLabel="Retry analysis"
          />
        ) : overviewProgress && !overviewProgress.simulated ? (
          <div className="hl-progress" role="status" aria-live="polite">
            <strong>{overviewProgress.label}…</strong>
            <div className="hl-progress-bar">
              <i className="indeterminate" />
            </div>
          </div>
        ) : (
          <div className="cr-loading" role="status">
            <Steps
              steps={[
                "Searching the web for coverage",
                "Reading public profiles",
                "Sampling comments across channels",
                "Clustering audience and discussions",
                "Writing conclusion and advice",
              ]}
              current={analyzing ? overviewStep : 0}
            />
            {mode === "demo" && (
              <p className="small muted">Demo progress with sample data.</p>
            )}
          </div>
        )}
      </div>
    );
  return (
    <OverviewBody
      o={overview}
      warnings={overviewWarnings}
      analyzing={analyzing}
      onRefresh={() => void analyze()}
      errorTitle={overviewError?.message}
    />
  );
}

function OverviewBody({
  o,
  warnings,
  analyzing,
  onRefresh,
  errorTitle,
}: {
  o: CreatorOverview;
  warnings: string[];
  analyzing: boolean;
  onRefresh: () => void;
  errorTitle?: string;
}) {
  const channels = useCreator((s) => s.channels);
  const [about, setAbout] = useState(false);
  const p = o.provenance ?? {};
  const series = channels.filter((c) =>
    o.views.some((v) => v[c.platform] != null),
  );
  const tips = [...o.tips].sort(
    (a, b) =>
      ["high", "medium", "low"].indexOf(a.priority) -
      ["high", "medium", "low"].indexOf(b.priority),
  );
  const metrics = o.metrics ?? [
    {
      label: "Followers",
      value: o.totalFollowers,
      provenance: p.identity ?? ("missing" as const),
    },
  ];
  return (
    <div className="hl-page hl-overview">
      <header className="hl-identity">
        <div>
          <h1>{o.name}</h1>
          <p className={`hl-about ${about ? "open" : ""}`}>{o.description}</p>
          {o.description.length > 180 && (
            <button
              className="text-link"
              onClick={() => setAbout(!about)}
              aria-expanded={about}
            >
              {about ? "Less" : "More"}
            </button>
          )}
          <div className="hl-channels">
            {channels.map((c) => (
              <a
                key={c.id}
                href={c.url}
                target="_blank"
                rel="noreferrer"
                className="hl-channel"
              >
                <PlatformBadge platform={c.platform} /> @{c.handle}
                <span className="muted">{compact(c.followers)}</span>
              </a>
            ))}
            <button className="text-link" onClick={() => go("artist/channels")}>
              Edit channels
            </button>
          </div>
        </div>
        <div className="hl-identity-actions">
          <ProvenanceTag
            p={p.identity}
            title={o.asOf ? `Collected ${o.asOf}` : undefined}
          />
          <Button onClick={onRefresh} disabled={analyzing}>
            <RefreshCw size={14} className={analyzing ? "spin" : ""} />{" "}
            {analyzing ? "Refreshing" : "Refresh"}
          </Button>
        </div>
      </header>
      {errorTitle && (
        <ErrorState
          compact
          title="Refresh failed"
          message={`${errorTitle} Showing the previous analysis.`}
          onRetry={onRefresh}
        />
      )}
      {warnings.length > 0 && (
        <div className="hl-note warn" role="status">
          <strong>Partial analysis.</strong> {warnings.join(" ")}
        </div>
      )}

      <dl className="hl-metrics">
        {metrics.map((m) => (
          <div key={m.label}>
            <dt>{m.label}</dt>
            <dd>
              {m.display ? (
                <span className="hl-metric-text">{m.display}</span>
              ) : m.value === null ? (
                <span className="muted">—</span>
              ) : m.format === "percent" ? (
                `${m.value}%`
              ) : (
                compact(m.value)
              )}
              {m.change != null && <Growth value={m.change} />}
            </dd>
            {m.provenance !== "observed" && (
              <dd>
                <ProvenanceTag p={m.provenance} />
              </dd>
            )}
          </div>
        ))}
      </dl>

      <div className="hl-ov-grid">
        <section className="hl-ov-summary">
          <h2 className="hl-h3">Executive summary</h2>
          <p className="hl-editorial">{o.conclusion}</p>
          <h2 className="hl-h3">Recommendations</h2>
          <ol className="hl-recs">
            {tips.slice(0, 3).map((t) => (
              <li key={t.title}>
                <span className={`cr-priority ${t.priority}`}>
                  {t.priority}
                </span>
                <div>
                  <strong>{t.title}</strong>
                  <small>{t.detail}</small>
                </div>
              </li>
            ))}
          </ol>
          {tips.length > 3 && (
            <Disclosure summary={`${tips.length - 3} more`}>
              <ol className="hl-recs">
                {tips.slice(3).map((t) => (
                  <li key={t.title}>
                    <span className={`cr-priority ${t.priority}`}>
                      {t.priority}
                    </span>
                    <div>
                      <strong>{t.title}</strong>
                      <small>{t.detail}</small>
                    </div>
                  </li>
                ))}
              </ol>
            </Disclosure>
          )}
        </section>

        <section className="hl-ov-chart">
          <div className="row between">
            <h2 className="hl-h3">Views per month</h2>
            <ProvenanceTag p={p.views} />
          </div>
          {series.length ? (
            <div
              className="cr-chart"
              role="img"
              aria-label={`Monthly views for ${series.map((c) => platformMeta(c.platform).label).join(", ")}`}
            >
              <ResponsiveContainer width="100%" height={190}>
                <LineChart
                  data={o.views}
                  margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid stroke="#e7e2d9" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    fontSize={10}
                  />
                  <YAxis
                    tickFormatter={compact}
                    tickLine={false}
                    axisLine={false}
                    fontSize={10}
                    width={40}
                  />
                  <Tooltip formatter={(v: number) => compact(v)} />
                  {series.map((c) => (
                    <Line
                      key={c.id}
                      type="monotone"
                      dataKey={c.platform}
                      name={platformMeta(c.platform).label}
                      stroke={platformMeta(c.platform).color}
                      strokeWidth={2}
                      dot={false}
                      animationDuration={600}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="muted small">
              No view history available for these channels.
            </p>
          )}
          <p className="small muted">{o.viewsNote ?? "Last 6 months."}</p>
        </section>
      </div>

      <div className="hl-ov-grid even">
        <section>
          <div className="row between">
            <h2 className="hl-h3">Audience</h2>
            <ProvenanceTag p={p.audience} />
          </div>
          <ol className="hl-segs hl-main-audience">
            {o.mainAudience.slice(0, 3).map((s, i) => (
              <SegmentRow key={s.name} s={s} rank={i + 1} />
            ))}
          </ol>
          <h3 className="hl-h4">Growth opportunities</h3>
          <ol className="hl-segs">
            {o.emergingAudience.slice(0, 2).map((s) => (
              <SegmentRow key={s.name} s={s} />
            ))}
          </ol>
        </section>
        <section>
          <div className="row between">
            <h2 className="hl-h3">What people discuss</h2>
            <ProvenanceTag p={p.discussions} />
          </div>
          <ul className="hl-discussions">
            {o.discussions.slice(0, 5).map((d) => (
              <li key={d.title}>
                <Disclosure
                  summary={
                    <>
                      {d.sentiment && (
                        <i
                          className={`hl-sent ${d.sentiment}`}
                          aria-label={sentimentDot[d.sentiment]}
                        />
                      )}
                      <strong>{d.title}</strong>
                      {d.volume ? (
                        <small className="muted">
                          {compact(d.volume)} mentions
                        </small>
                      ) : null}
                    </>
                  }
                >
                  <p className="small">{d.summary}</p>
                  <small className="muted">
                    Sources: {d.sources.join(", ") || "not supplied"}
                  </small>
                </Disclosure>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {o.sources && o.sources.length > 0 && (
        <Disclosure
          summary={`${o.sources.length} sources${o.asOf ? ` · collected ${o.asOf}` : ""}`}
        >
          <ul className="hl-plain">
            {o.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
    </div>
  );
}
