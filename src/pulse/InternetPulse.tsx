// Internet Pulse: observed public coverage around one talent, with an AI
// reading that is always labelled and always cites the observed records.
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, RefreshCw, Sparkles } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button, Select } from "../components/ui";
import { ErrorState, Loading, ProvenanceTag } from "../components/states";
import { describeError, accountScope } from "../live/http";
import { talentIdFromChannels } from "./talent";
import { useMode } from "../live/mode";
import { recentPulse } from "../creator/strategy";
import { PanelHeader } from "../creator/Analytics";
import { scanPulse } from "./api";
import type {
  PulseLocale,
  PulseMention,
  PulseScan,
  PulseSignal,
  SignalCategory,
  TalentContext,
} from "./types";
import "./pulse.css";

const markets: { label: string; value: PulseLocale }[] = [
  { label: "Global · English", value: { language: "en", country: "US" } },
  { label: "United Kingdom", value: { language: "en", country: "GB" } },
  { label: "Romania", value: { language: "ro", country: "RO" } },
  { label: "Moldova", value: { language: "ro", country: "MD" } },
  { label: "Germany", value: { language: "de", country: "DE" } },
  { label: "France", value: { language: "fr", country: "FR" } },
  { label: "Spain", value: { language: "es", country: "ES" } },
  { label: "Italy", value: { language: "it", country: "IT" } },
];
const marketKey = (m: PulseLocale) => `${m.language}-${m.country}`;

export const categoryLabel: Record<SignalCategory, string> = {
  emerging_trend: "Emerging trend",
  public_discussion: "Discussion",
  mention: "Mention",
  sentiment_shift: "Sentiment shift",
  reputation_risk: "Reputation risk",
  content_opportunity: "Content opportunity",
  cultural_event: "Cultural event",
  momentum: "Momentum",
  strategic_opportunity: "Strategic opportunity",
};
const rank = { now: 0, soon: 1, watch: 2, high: 0, medium: 1, low: 2 };

// Results survive section switches; the server also caches for 20 minutes.
const memo = new Map<string, PulseScan>();
const prefKey = (id: string) => `buzz-pulse-market:${id}`;

function delta(now: number | null, prev: number | null) {
  if (now == null || prev == null || prev === 0) return null;
  return Math.round((now / prev - 1) * 100);
}
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
const ago = (iso: string) => {
  const h = (Date.now() - Date.parse(iso)) / 3_600_000;
  return h < 1
    ? "just now"
    : h < 24
      ? `${Math.round(h)}h ago`
      : `${Math.round(h / 24)}d ago`;
};

export default function InternetPulse({
  talent,
  saved,
}: {
  talent: TalentContext;
  /** DEMO replay of a genuine earlier scan: shown as saved, never re-run. */
  saved?: { savedAt: string; report: PulseScan } | null;
}) {
  const mode = useMode((s) => s.mode);
  if (mode !== "live" && saved)
    return (
      <div className="ip-root">
        <div className="ip-toolbar">
          <span className="ns-tag">Saved scan</span>
          <span className="ip-updated">
            Collected{" "}
            {new Date(saved.report.generatedAt).toLocaleString(undefined, {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            · {saved.report.market.language}-{saved.report.market.country} ·{" "}
            {saved.report.mentions.length} records · reopened without a new scan
            or AI request
          </span>
        </div>
        <PulseView scan={saved.report} />
      </div>
    );
  // DEMO never calls live sources or the AI provider.
  if (mode !== "live")
    return (
      <div className="ns-unavailable">
        <span className="ns-tag">Demo workspace</span>
        <h3>Internet Pulse runs on live public sources</h3>
        <p>
          A scan reads news indexes and Wikipedia attention, then runs a paid AI
          reading, so it is off in DEMO. Switch to LIVE and sign in to scan{" "}
          {talent.name}.
        </p>
      </div>
    );
  return <LivePulse key={JSON.stringify(talent)} talent={talent} />;
}

function LivePulse({ talent }: { talent: TalentContext }) {
  const reduced = useReducedMotion();
  const saved = (): PulseLocale | null => {
    try {
      return JSON.parse(localStorage.getItem(prefKey(talent.id)) ?? "null");
    } catch {
      return null;
    }
  };
  // Manager's explicit choice > verified profile locale > global English.
  const [market, setMarket] = useState<PulseLocale>(
    () => saved() ?? talent.locale ?? markets[0].value,
  );
  const [chosen, setChosen] = useState(() => saved() !== null);
  useEffect(() => {
    setMarket(saved() ?? talent.locale ?? markets[0].value);
    setChosen(saved() !== null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [talent.id, talent.locale?.language, talent.locale?.country]);
  // Account, mode, talent and market scope also protect a reused browser session.
  const account = accountScope();
  const key = `${account}|live|${JSON.stringify(talent)}|${marketKey(market)}`;
  const [scan, setScan] = useState<PulseScan | null>(
    () => memo.get(key) ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ReturnType<typeof describeError> | null>(
    null,
  );
  const abort = useRef<AbortController | null>(null);

  async function run(refresh = false) {
    abort.current?.abort();
    const ctl = (abort.current = new AbortController());
    setLoading(true);
    setError(null);
    try {
      const result = await scanPulse(talent, {
        market,
        refresh,
        signal: ctl.signal,
      });
      memo.set(key, result);
      // Studio Intelligence reuses signals already loaded (no extra call).
      if (talent.channels?.length) {
        recentPulse.set(
          `${account}:${talentIdFromChannels(talent.channels)}`,
          (result.interpretation?.signals ?? []).slice(0, 8).map((s) => ({
            title: s.title,
            category: s.category,
            polarity: s.polarity,
            interpretation: s.interpretation,
            action: s.action,
          })),
        );
      }
      if (!ctl.signal.aborted) setScan(result);
    } catch (e) {
      if (!ctl.signal.aborted) setError(describeError(e));
    } finally {
      if (!ctl.signal.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const cached = memo.get(key);
    setScan(cached ?? null);
    setError(null);
    if (cached) setLoading(false);
    else void run();
    return () => abort.current?.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  function changeMarket(value: string) {
    const next = markets.find((m) => marketKey(m.value) === value)?.value;
    if (!next) return;
    try {
      localStorage.setItem(prefKey(talent.id), JSON.stringify(next));
    } catch {
      /* Optional preference. */
    }
    setChosen(true);
    setMarket(next);
  }

  const knownMarket = markets.some(
    (m) => marketKey(m.value) === marketKey(market),
  );

  return (
    <div className="ip-root">
      <div className="ip-toolbar">
        <label className="ip-market">
          <span>Market</span>
          <Select
            value={marketKey(market)}
            onChange={(e) => changeMarket(e.target.value)}
            disabled={loading}
            aria-label="News market"
          >
            {!knownMarket && (
              <option value={marketKey(market)}>{marketKey(market)}</option>
            )}
            {markets.map((m) => (
              <option key={marketKey(m.value)} value={marketKey(m.value)}>
                {m.label}
              </option>
            ))}
          </Select>
        </label>
        {!chosen && !talent.locale && (
          <span className="ip-updated">
            No verified home market in the profile · choose one
          </span>
        )}
        {scan && (
          <span className="ip-updated">
            Updated {ago(scan.generatedAt)} · {scan.mentions.length} records
          </span>
        )}
        <Button
          onClick={() => void run(true)}
          disabled={loading}
          className="ip-refresh"
        >
          <RefreshCw size={13} className={loading ? "ip-spin" : ""} />
          {loading ? "Scanning…" : "Refresh"}
        </Button>
      </div>

      {error && (
        <ErrorState
          title={error.title}
          message={error.message}
          onRetry={() => void run(true)}
          compact
        />
      )}
      {loading && !scan && (
        <div className="ip-loading">
          <p role="status">
            Reading news indexes, Wikipedia attention and news tone for{" "}
            {talent.name}, then interpreting the evidence…
          </p>
          <Loading label="Scanning Internet Pulse" lines={4} />
        </div>
      )}
      <AnimatePresence mode="wait">
        {scan && (
          <motion.div
            key={scan.generatedAt + key}
            initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 6 }}
            animate={{ opacity: loading ? 0.55 : 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <PulseView scan={scan} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function PulseView({ scan }: { scan: PulseScan }) {
  const ai = scan.interpretation;
  const byId = useMemo(
    () => new Map(scan.mentions.map((m) => [m.id, m])),
    [scan],
  );
  const signals = ai?.signals ?? [];
  const risks = signals.filter((s) => s.polarity === "risk").length;
  const opps = signals.filter((s) => s.polarity === "opportunity").length;
  const m = scan.metrics;
  const coverageDelta = delta(m.coverage7d, m.coveragePrev7d);
  const attentionDelta = delta(m.attention7d, m.attentionPrev7d);

  const failed = scan.sources.filter((s) => s.status === "error");
  if (!scan.mentions.length && !scan.series.attention && failed.length)
    return (
      <div className="ns-unavailable">
        <span className="ns-tag">Sources unavailable</span>
        <h3>The public sources did not answer</h3>
        <p>
          {failed.map((s) => `${s.label}: ${s.detail}`).join(" · ")}. Nothing is
          shown rather than partial guesses. Try Refresh in a minute.
        </p>
        <SourceList scan={scan} />
      </div>
    );
  if (!scan.mentions.length && !scan.series.attention)
    return (
      <div className="ns-unavailable">
        <span className="ns-tag">No coverage</span>
        <h3>Nothing indexed for “{scan.talent.name}” in this market</h3>
        <p>
          No headlines in the last 60 days and no Wikipedia article. Try another
          market, or add aliases to the talent profile.
        </p>
        <SourceList scan={scan} />
      </div>
    );

  return (
    <>
      <div className="ip-kpis">
        <Kpi
          label="Coverage · 7 days"
          value={m.coverage7d}
          change={coverageDelta}
          note={
            scan.series.coverage.filtered
              ? "Headlines about the talent (AI-filtered)"
              : "Indexed headlines matching the name"
          }
        />
        <Kpi
          label="Attention · 7 days"
          value={m.attention7d}
          change={attentionDelta}
          note={
            scan.series.attention
              ? `Wikipedia views · ${scan.series.attention.article}`
              : "No Wikipedia article"
          }
        />
        <Kpi
          label="News tone · 14 days"
          value={m.tone14d}
          change={null}
          note={
            m.tone14d == null
              ? "GDELT tone unavailable"
              : `GDELT · −10 negative … +10 positive${m.tonePrev14d != null ? ` · prev ${m.tonePrev14d}` : ""}`
          }
          signed
        />
        <div className="ip-kpi">
          <span>Signals</span>
          <strong>{ai ? signals.length : "—"}</strong>
          <small>
            {ai
              ? `${opps} opportunities · ${risks} risks`
              : "AI interpretation off"}
          </small>
          <ProvenanceTag p={ai ? "estimate" : "missing"} />
        </div>
      </div>

      {ai && (
        <div className="ip-brief">
          <Sparkles size={16} />
          <p>{ai.summary}</p>
          <span className="ip-ai-tag" title={`${ai.provider} · ${ai.model}`}>
            AI interpretation
          </span>
        </div>
      )}

      <TrendChart scan={scan} />

      <SignalsPanel scan={scan} signals={signals} byId={byId} />

      <MentionsPanel scan={scan} />

      <section className="ip-footer">
        <SourceList scan={scan} />
        {[...scan.warnings, ...(ai?.limitations ?? [])].map((w) => (
          <p className="ns-source-note" key={w}>
            {w}
          </p>
        ))}
      </section>
    </>
  );
}

function Kpi({
  label,
  value,
  change,
  note,
  signed,
}: {
  label: string;
  value: number | null;
  change: number | null;
  note: string;
  signed?: boolean;
}) {
  return (
    <div className="ip-kpi">
      <span>{label}</span>
      <strong>
        {value == null
          ? "—"
          : signed && value > 0
            ? `+${value}`
            : value.toLocaleString()}
        {change != null && (
          <em className={change >= 0 ? "cr-up" : "cr-down"}>
            {change >= 0 ? "+" : ""}
            {change}%
          </em>
        )}
      </strong>
      <small>{note}</small>
      <ProvenanceTag p={value == null ? "missing" : "observed"} />
    </div>
  );
}

type View = "attention" | "coverage" | "tone";
function TrendChart({ scan }: { scan: PulseScan }) {
  const { attention, coverage, tone } = scan.series;
  const available: { id: View; label: string; ok: boolean }[] = [
    {
      id: "attention",
      label: "Attention",
      ok: (attention?.points.length ?? 0) >= 14,
    },
    {
      id: "coverage",
      label: "Coverage",
      ok:
        coverage.points.length >= 3 && coverage.points.some((p) => p.count > 0),
    },
    { id: "tone", label: "News tone", ok: (tone?.points.length ?? 0) >= 7 },
  ];
  const first = available.find((a) => a.ok)?.id;
  const [view, setView] = useState<View | undefined>(first);
  const current = available.find((a) => a.id === view && a.ok) ? view : first;
  if (!current) return null;
  const tick = { fill: "#a5a299", fontSize: 10 };
  const tooltip = {
    contentStyle: {
      background: "#1e1e1b",
      border: "1px solid #ffffff3d",
      borderRadius: 8,
      fontSize: 11,
    },
    labelStyle: { color: "#f7f6f2" },
  };
  return (
    <section className="ip-trend">
      <PanelHeader
        title="Trend"
        meta={
          current === "attention"
            ? `Daily Wikipedia pageviews · ${attention?.lang}.wikipedia/${attention?.article}${attention?.confirmed ? "" : " · matched by name"}`
            : current === "coverage"
              ? `Headlines per week · Google News${coverage.filtered ? " · AI relevance-filtered" : ""}${coverage.capped ? " · sample capped at 100" : ""}`
              : "Average daily tone of matching online news · GDELT"
        }
      />
      <div className="ns-tabs" aria-label="Trend metric">
        {available.map((a) => (
          <button
            key={a.id}
            aria-pressed={current === a.id}
            disabled={!a.ok}
            title={a.ok ? undefined : "Not enough data points"}
            onClick={() => setView(a.id)}
          >
            {a.label}
            {!a.ok && " · unavailable"}
          </button>
        ))}
      </div>
      <div className="ns-chart" role="img" aria-label={`${current} over time`}>
        <ResponsiveContainer
          key={current}
          width="100%"
          height={200}
          minWidth={0}
          debounce={0}
        >
          {current === "attention" ? (
            <AreaChart
              data={attention!.points}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="ip-att" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ae9bff" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#ae9bff" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border-hairline)" />
              <XAxis
                dataKey="date"
                tickFormatter={fmtDate}
                axisLine={false}
                tickLine={false}
                tick={tick}
                minTickGap={30}
              />
              <YAxis width={38} axisLine={false} tickLine={false} tick={tick} />
              <Tooltip
                {...tooltip}
                labelFormatter={(d) => fmtDate(String(d))}
              />
              <Area
                isAnimationActive={false}
                dataKey="views"
                name="Views"
                stroke="#ae9bff"
                fill="url(#ip-att)"
                strokeWidth={1.5}
              />
            </AreaChart>
          ) : current === "coverage" ? (
            <BarChart
              data={coverage.points}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--border-hairline)" />
              <XAxis
                dataKey="week"
                tickFormatter={(d) => `w/c ${fmtDate(d)}`}
                axisLine={false}
                tickLine={false}
                tick={tick}
              />
              <YAxis
                width={30}
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={tick}
              />
              <Tooltip
                {...tooltip}
                cursor={{ fill: "#ffffff08" }}
                labelFormatter={(d) => `Week of ${fmtDate(String(d))}`}
              />
              <Bar
                isAnimationActive={false}
                dataKey="count"
                name="Headlines"
                fill="#e8ff47"
                radius={[3, 3, 0, 0]}
                maxBarSize={28}
              />
            </BarChart>
          ) : (
            <LineChart
              data={tone!.points}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="var(--border-hairline)" />
              <XAxis
                dataKey="date"
                tickFormatter={fmtDate}
                axisLine={false}
                tickLine={false}
                tick={tick}
                minTickGap={30}
              />
              <YAxis width={30} axisLine={false} tickLine={false} tick={tick} />
              <Tooltip
                {...tooltip}
                labelFormatter={(d) => fmtDate(String(d))}
              />
              <Line
                isAnimationActive={false}
                dataKey="tone"
                name="Tone"
                stroke="#8fd19e"
                dot={false}
                strokeWidth={1.5}
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function SignalsPanel({
  scan,
  signals,
  byId,
}: {
  scan: PulseScan;
  signals: PulseSignal[];
  byId: Map<string, PulseMention>;
}) {
  const [polarity, setPolarity] = useState<"all" | "opportunity" | "risk">(
    "all",
  );
  const [category, setCategory] = useState<SignalCategory | "all">("all");
  const [sort, setSort] = useState<"priority" | "relevance" | "recent">(
    "priority",
  );
  const [selected, setSelected] = useState<string | null>(null);
  const latest = (s: PulseSignal) =>
    Math.max(
      ...s.evidenceIds.map((id) =>
        Date.parse(byId.get(id)?.publishedAt ?? "0"),
      ),
    );
  const list = signals
    .filter(
      (s) =>
        (polarity === "all" || s.polarity === polarity) &&
        (category === "all" || s.category === category),
    )
    .sort((a, b) =>
      sort === "recent"
        ? latest(b) - latest(a)
        : sort === "relevance"
          ? rank[a.relevance] - rank[b.relevance]
          : rank[a.priority] - rank[b.priority] ||
            rank[a.relevance] - rank[b.relevance],
    );
  const active = list.find((s) => s.id === selected) ?? null;
  const cats = [...new Set(signals.map((s) => s.category))];

  if (!scan.interpretation)
    return (
      <section>
        <PanelHeader title="Signals" meta="Opportunities & risks" />
        <div className="ns-unavailable">
          <span className="ns-tag">Unavailable</span>
          <h3>AI interpretation is off for this scan</h3>
          <p>
            Observed coverage is listed below. Signals need the AI provider to
            classify relevance and connect records.
          </p>
        </div>
      </section>
    );

  return (
    <section>
      <PanelHeader
        title="Signals"
        meta={`${signals.length} · each backed by cited records`}
      />
      <div className="ns-content-toolbar">
        <div className="ns-tabs" aria-label="Signal type">
          {(["all", "opportunity", "risk"] as const).map((p) => (
            <button
              key={p}
              aria-pressed={polarity === p}
              onClick={() => setPolarity(p)}
            >
              {p === "all" ? "All" : p === "risk" ? "Risks" : "Opportunities"}
            </button>
          ))}
        </div>
        <Select
          value={category}
          onChange={(e) =>
            setCategory(e.target.value as SignalCategory | "all")
          }
          aria-label="Signal category"
        >
          <option value="all">All categories</option>
          {cats.map((c) => (
            <option key={c} value={c}>
              {categoryLabel[c]}
            </option>
          ))}
        </Select>
        <Select
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          aria-label="Sort signals"
        >
          <option value="priority">Sort · priority</option>
          <option value="relevance">Sort · relevance</option>
          <option value="recent">Sort · most recent</option>
        </Select>
      </div>
      {!list.length ? (
        <p className="ns-source-note">No signals match these filters.</p>
      ) : (
        <div className={`ip-signals ${active ? "has-detail" : ""}`}>
          <ul>
            {list.map((s) => (
              <li key={s.id}>
                <button
                  className={`ip-signal ${s.polarity} ${active?.id === s.id ? "selected" : ""}`}
                  aria-expanded={active?.id === s.id}
                  onClick={() => setSelected(active?.id === s.id ? null : s.id)}
                >
                  <span className={`ip-priority ${s.priority}`}>
                    {s.priority}
                  </span>
                  <span className="ip-signal-main">
                    <strong>{s.title}</strong>
                    <small>
                      {categoryLabel[s.category]} · {s.relevance} relevance ·{" "}
                      {s.evidenceIds.length} records
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <AnimatePresence>
            {active && (
              <motion.aside
                key={active.id}
                className="ip-detail"
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <span className="ip-ai-tag">AI interpretation</span>
                <h3>{active.title}</h3>
                <p>{active.interpretation}</p>
                <dl>
                  <dt>Why it matters for {scan.talent.name}</dt>
                  <dd>{active.relevanceReason}</dd>
                  <dt>Recommended action</dt>
                  <dd className="ip-action">{active.action}</dd>
                </dl>
                <h4>
                  Observed evidence <ProvenanceTag p="observed" />
                </h4>
                <ul className="ip-evidence">
                  {active.evidenceIds.map((id) => {
                    const e = byId.get(id);
                    return (
                      e && (
                        <li key={id}>
                          <a href={e.url} target="_blank" rel="noreferrer">
                            {e.title}
                            <ArrowUpRight size={12} />
                          </a>
                          <small>
                            {e.publisher} · {fmtDate(e.publishedAt)}
                          </small>
                        </li>
                      )
                    );
                  })}
                </ul>
              </motion.aside>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}

function MentionsPanel({ scan }: { scan: PulseScan }) {
  const ai = Boolean(scan.interpretation);
  const hasContext = scan.mentions.some((m) => m.match?.context.length);
  const filtered = ai || hasContext;
  const about = (m: PulseMention) =>
    ai ? Boolean(m.ai?.relevant) : Boolean(m.match?.context.length);
  const [scope, setScope] = useState<"relevant" | "all">("relevant");
  const [stance, setStance] = useState<"all" | "positive" | "negative">("all");
  const [limit, setLimit] = useState(12);
  const list = scan.mentions.filter(
    (m) =>
      (!filtered || scope === "all" || about(m)) &&
      (stance === "all" || m.ai?.stance === stance),
  );
  return (
    <section>
      <PanelHeader
        title="Mentions & discussions"
        meta={`${list.length} of ${scan.mentions.length} indexed headlines · newest first`}
      />
      {filtered && (
        <div className="ns-content-toolbar">
          <div className="ns-tabs" aria-label="Mention scope">
            <button
              aria-pressed={scope === "relevant"}
              onClick={() => setScope("relevant")}
            >
              About the talent
            </button>
            <button
              aria-pressed={scope === "all"}
              onClick={() => setScope("all")}
            >
              All name matches
            </button>
          </div>
          {ai && (
            <Select
              value={stance}
              onChange={(e) => setStance(e.target.value as typeof stance)}
              aria-label="Headline stance"
            >
              <option value="all">Any stance</option>
              <option value="positive">Positive headlines</option>
              <option value="negative">Negative headlines</option>
            </Select>
          )}
        </div>
      )}
      {!list.length ? (
        <p className="ns-source-note">No headlines match these filters.</p>
      ) : (
        <ul className="ip-mentions">
          {list.slice(0, limit).map((m) => (
            <li key={m.id} className={filtered && !about(m) ? "off" : ""}>
              <time dateTime={m.publishedAt}>{fmtDate(m.publishedAt)}</time>
              <a href={m.url} target="_blank" rel="noreferrer">
                <strong>{m.title}</strong>
                <small>
                  {m.publisher}
                  {m.ai?.topic ? ` · ${m.ai.topic}` : ""}
                  {m.match?.context.length
                    ? ` · matched ${m.match.context.join(", ")}`
                    : ""}
                </small>
              </a>
              {m.ai && (
                <span
                  className={`ip-stance ${m.ai.stance}`}
                  title="AI reading of the headline"
                >
                  {m.ai.relevant ? m.ai.stance : "not about talent"}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {list.length > limit && (
        <Button variant="ghost" onClick={() => setLimit(limit + 20)}>
          Show more ({list.length - limit})
        </Button>
      )}
    </section>
  );
}

function SourceList({ scan }: { scan: PulseScan }) {
  return (
    <ul className="ip-sources" aria-label="Sources">
      {scan.sources.map((s) => (
        <li key={s.id} className={`is-${s.status}`} title={s.detail}>
          <i />
          {s.url ? (
            <a href={s.url} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          ) : (
            s.label
          )}
          <small>{s.detail}</small>
        </li>
      ))}
    </ul>
  );
}
