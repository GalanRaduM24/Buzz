import { useEffect } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Lightbulb,
  MessageCircle,
  RefreshCw,
  Settings2,
  Sprout,
  Users,
} from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button, DemoLabel, PageHeader } from "../components/ui";
import { go } from "../research/state";
import { useCreator } from "./store";
import { overviewSteps } from "./api";
import { platformMeta } from "./mock";
import { PlatformBadge, SentimentTag, Steps, compact } from "./shared";
import type { AudienceSegment } from "./types";

function Segment({
  s,
  rank,
  emerging,
}: {
  s: AudienceSegment;
  rank: number;
  emerging?: boolean;
}) {
  return (
    <li className={`cr-segment ${emerging ? "emerging" : ""}`}>
      <span className="cr-rank">{emerging ? <Sprout size={14} /> : rank}</span>
      <div>
        <div className="row between">
          <strong>{s.name}</strong>
          <span className={s.growth >= 0 ? "cr-up" : "cr-down"}>
            {s.growth >= 0 ? (
              <ArrowUpRight size={12} />
            ) : (
              <ArrowDownRight size={12} />
            )}
            {Math.abs(s.growth)}% / 90d
          </span>
        </div>
        <div className="cr-share" aria-label={`${s.share}% of audience`}>
          <span style={{ width: `${Math.min(100, s.share * 2)}%` }} />
          <em>{s.share}%</em>
        </div>
        <p className="muted small">{s.detail}</p>
        <div className="row">
          {s.platforms.map((p) => (
            <PlatformBadge key={p} platform={p} />
          ))}
        </div>
      </div>
    </li>
  );
}

export default function Overview() {
  const { channels, overview, analyzing, overviewStep, analyze } = useCreator();
  useEffect(() => {
    if (!overview && !analyzing && channels.length) analyze();
  }, [overview, analyzing, channels.length, analyze]);

  if (!overview)
    return (
      <div className="cr-loading">
        <div className="eyebrow">BUILDING YOUR OVERVIEW</div>
        <h1>Reading the internet about you…</h1>
        <p className="muted">
          {channels.length} channel{channels.length === 1 ? "" : "s"}:{" "}
          {channels.map((c) => `@${c.handle}`).join(", ")}
        </p>
        <Steps steps={overviewSteps} current={analyzing ? overviewStep : 0} />
      </div>
    );

  const o = overview;
  return (
    <div className="cr-page">
      <PageHeader
        eyebrow="01 / OVERVIEW"
        title={o.name}
        subtitle={`${compact(o.totalFollowers)} followers across ${channels.length} channels`}
      >
        <DemoLabel>
          {o.asOf ? `Web data · ${o.asOf}` : "LLM analysis"}
        </DemoLabel>
        <Button variant="ghost" onClick={() => go("artist/channels")}>
          <Settings2 size={14} /> Channels
        </Button>
        <Button onClick={analyze} disabled={analyzing}>
          <RefreshCw size={14} /> {analyzing ? "Refreshing…" : "Refresh"}
        </Button>
      </PageHeader>

      <section className="cr-card cr-about">
        <div className="eyebrow">WHO THEY ARE · FROM WEB SEARCH</div>
        <p className="cr-lead">{o.description}</p>
        <div className="row cr-tags">
          {o.tags.map((t) => (
            <span key={t} className="cr-tag">
              {t}
            </span>
          ))}
          {channels.map((c) => (
            <a
              key={c.id}
              className="cr-tag"
              href={c.url}
              target="_blank"
              rel="noreferrer"
            >
              <PlatformBadge platform={c.platform} /> {compact(c.followers)}
            </a>
          ))}
        </div>
        {o.sources && (
          <details className="cr-sources">
            <summary className="small muted">
              {o.sources.length} sources
            </summary>
            <ul>
              {o.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noreferrer">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <div className="cr-grid-2">
        <section className="cr-card">
          <h2>
            <Users size={16} /> Main audience
          </h2>
          <p className="muted small">
            Top 3 segments by share, from commenters and engaged followers.
          </p>
          <ol className="cr-segments">
            {o.mainAudience.map((s, i) => (
              <Segment key={s.name} s={s} rank={i + 1} />
            ))}
          </ol>
          <h3 className="cr-subhead">High growth potential</h3>
          <ol className="cr-segments">
            {o.emergingAudience.map((s, i) => (
              <Segment key={s.name} s={s} rank={i + 1} emerging />
            ))}
          </ol>
        </section>

        <section className="cr-card">
          <h2>
            <MessageCircle size={16} /> What people are saying
          </h2>
          <p className="muted small">
            The 5 most important conversations about {o.name}.
          </p>
          <ol className="cr-discussions">
            {o.discussions.slice(0, 5).map((d) => (
              <li key={d.title}>
                <div className="row between">
                  <strong>{d.title}</strong>
                  <SentimentTag sentiment={d.sentiment} />
                </div>
                <p className="muted small">{d.summary}</p>
                <span className="small cr-meta">
                  {d.volume ? `${compact(d.volume)} mentions · ` : ""}
                  {d.sources.join(", ")}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="cr-card">
        <div className="row between">
          <h2>Views per month, by platform</h2>
          <span className="muted small">{o.viewsNote ?? "Last 6 months"}</span>
        </div>
        <div
          className="cr-chart"
          role="img"
          aria-label="Line chart of monthly views per platform"
        >
          <ResponsiveContainer width="100%" height={280}>
            <LineChart
              data={o.views}
              margin={{ top: 10, right: 16, left: 0, bottom: 0 }}
            >
              <CartesianGrid stroke="#e7e2d9" vertical={false} />
              <XAxis
                dataKey="month"
                tickLine={false}
                axisLine={false}
                fontSize={11}
              />
              <YAxis
                tickFormatter={compact}
                tickLine={false}
                axisLine={false}
                fontSize={11}
                width={48}
              />
              <Tooltip formatter={(v: number) => compact(v)} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
              {channels
                .filter((c) => o.views.some((v) => v[c.platform] != null))
                .map((c) => (
                  <Line
                    key={c.id}
                    type="monotone"
                    dataKey={c.platform}
                    name={platformMeta(c.platform).label}
                    stroke={platformMeta(c.platform).color}
                    strokeWidth={2}
                    dot={false}
                  />
                ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="cr-grid-2">
        <section className="cr-card cr-conclusion">
          <div className="eyebrow">CONCLUSION</div>
          <p className="cr-lead">{o.conclusion}</p>
        </section>
        <section className="cr-card">
          <h2>
            <Lightbulb size={16} /> How to improve
          </h2>
          <ol className="cr-tips">
            {o.tips.map((t) => (
              <li key={t.title}>
                <span className={`cr-priority ${t.priority}`}>
                  {t.priority}
                </span>
                <div>
                  <strong>{t.title}</strong>
                  <p className="muted small">{t.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
