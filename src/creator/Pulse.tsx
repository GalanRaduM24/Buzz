import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Minus,
  Search,
} from "lucide-react";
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
import { useMode } from "../live/mode";
import { useStudio } from "./studio";
import { describeError } from "../live/http";
import { spring } from "../lib/motion";
import { useCreator } from "./store";
import { creatorAdapter } from "./adapters";
import type { Progress } from "./adapters";
import { SentimentBar, compact } from "./shared";

export default function Pulse() {
  const { channels, overview, pulse, setPulse } = useCreator();
  const key = useCreator((s) => s.key);
  const mode = useMode((s) => s.mode);
  const studio = useStudio((s) => s.status);
  const [query, setQuery] = useState(
    pulse?.query ?? overview?.tags?.[0] ?? "Music & culture on short video",
  );
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<ReturnType<typeof describeError> | null>(
    null,
  );
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  async function run(e?: React.FormEvent) {
    e?.preventDefault();
    if (!query.trim()) return;
    setRunning(true);
    setError(null);
    abort.current = new AbortController();
    try {
      const r = await creatorAdapter().pulse(
        query.trim(),
        channels,
        setProgress,
        abort.current.signal,
      );
      if (useCreator.getState().key === key) setPulse(r);
    } catch (err) {
      if ((err as Error).name !== "AbortError") setError(describeError(err));
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }

  const r = pulse;
  return (
    <div className="hl-page hl-pulse">
      <header className="hl-head">
        <div>
          <h1>Pulse</h1>
          <p className="muted">
            What the internet is saying in your space, with the sources behind
            it.
          </p>
        </div>
      </header>
      <form className="hl-pulse-query" onSubmit={run}>
        <label className="hl-search">
          <Search size={15} aria-hidden="true" />
          <input
            aria-label="Research topic"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="A topic, trend or format"
            disabled={running}
          />
        </label>
        <Button
          variant="primary"
          type="submit"
          disabled={running || !query.trim()}
        >
          {running
            ? `${progress?.label ?? "Researching"}…`
            : r
              ? "Run again"
              : "Research"}
        </Button>
        {running && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => abort.current?.abort()}
          >
            Cancel
          </Button>
        )}
      </form>
      {running && progress?.simulated && (
        <p className="small muted">Demo progress, not a live search.</p>
      )}
      {error && (
        <ErrorState
          {...error}
          onRetry={error.retryable ? () => void run() : undefined}
        />
      )}

      {!r && !running && !error && (
        <div className="hl-empty left">
          <strong>Start with a topic.</strong>
          <p className="muted">
            {mode === "live" || studio?.configured
              ? `${studio?.provider === "claude" && mode !== "live" ? "Claude" : "Gemini"} searches public sources and cites each narrative.`
              : "DEMO uses the sample Internet Pulse story."}
          </p>
        </div>
      )}

      {r && (
        <motion.article
          className="hl-report"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
          aria-busy={running}
        >
          {(r.partial || (r.warnings && r.warnings.length > 0)) && (
            <div className="hl-note warn" role="status">
              <strong>Partial result.</strong>{" "}
              {r.warnings?.join(" ") || "Some sections are missing."}
            </div>
          )}
          <section className="hl-story">
            {r.story.image && <img src={r.story.image} alt="" />}
            <div>
              <span className="row">
                <span className="hl-kicker">Story</span>
                <ProvenanceTag
                  p={r.provenance === "demo" ? "demo" : "estimate"}
                />
              </span>
              <h2>{r.story.headline}</h2>
              <p>{r.story.dek}</p>
            </div>
          </section>

          <section className="hl-conclusion">
            <span className="hl-kicker">Conclusion</span>
            <p className="hl-editorial">{r.conclusion}</p>
            <ul className="hl-observations">
              {r.observations.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </section>

          <div className="hl-report-grid">
            <section>
              <span className="hl-kicker">Reaction</span>
              {r.reaction ? (
                <>
                  <SentimentBar
                    positive={r.reaction.positive}
                    neutral={r.reaction.neutral}
                    negative={r.reaction.negative}
                  />
                  <p className="small muted">
                    {r.reaction.positive}% positive · {r.reaction.neutral}%
                    neutral · {r.reaction.negative}% negative
                  </p>
                  <p>{r.reaction.summary}</p>
                </>
              ) : (
                <p className="muted small">Reaction data not available.</p>
              )}
            </section>
            <section>
              <span className="hl-kicker">Momentum</span>
              {r.momentum.length ? (
                <div
                  className="hl-mini-chart"
                  role="img"
                  aria-label="Mentions this week compared with last week"
                >
                  <ResponsiveContainer width="100%" height={140}>
                    <LineChart
                      data={r.momentum}
                      margin={{ top: 6, right: 6, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        stroke="var(--buzz-rule)"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        fontSize={10}
                      />
                      <YAxis
                        tickFormatter={compact}
                        tickLine={false}
                        axisLine={false}
                        fontSize={10}
                        width={36}
                      />
                      <Tooltip formatter={(v: number) => compact(v)} />
                      <Line
                        dataKey="previous"
                        name="Previous"
                        stroke="var(--buzz-rule)"
                        strokeDasharray="3 3"
                        dot={false}
                      />
                      <Line
                        dataKey="value"
                        name="Mentions"
                        stroke="var(--buzz-violet-text)"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="muted small">No momentum data.</p>
              )}
            </section>
            <section>
              <span className="hl-kicker">Signals</span>
              <ul className="hl-signals">
                {r.signals.map((s) => (
                  <li key={s.label} className={s.direction}>
                    {s.direction === "up" ? (
                      <ArrowUpRight size={13} />
                    ) : s.direction === "down" ? (
                      <ArrowDownRight size={13} />
                    ) : (
                      <Minus size={13} />
                    )}
                    <span>{s.label}</span>
                    <small>{s.strength}</small>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section>
            <span className="hl-kicker">Narratives</span>
            <div className="hl-narratives">
              {r.narratives.map((n) => (
                <Disclosure
                  key={n.id}
                  summary={
                    <>
                      <strong>{n.title}</strong>
                      <span className="small muted">
                        {n.share !== undefined
                          ? `${n.share}% of conversation`
                          : ""}
                        {n.momentum !== undefined
                          ? ` · +${n.momentum}% momentum`
                          : ""}
                        {` · ${n.evidence.length} source${n.evidence.length === 1 ? "" : "s"}`}
                      </span>
                    </>
                  }
                >
                  <p>{n.summary}</p>
                  <ul className="hl-evidence-list">
                    {n.evidence.map((e, i) => (
                      <li key={i}>
                        <q>{e.excerpt}</q>
                        <small>
                          {e.url ? (
                            <a href={e.url} target="_blank" rel="noreferrer">
                              {e.source}
                            </a>
                          ) : (
                            e.source
                          )}
                          {e.at ? ` · ${e.at}` : ""}
                        </small>
                      </li>
                    ))}
                  </ul>
                </Disclosure>
              ))}
            </div>
          </section>

          <div className="hl-report-grid">
            <section>
              <span className="hl-kicker">Opportunities</span>
              <ul className="hl-plain">
                {r.opportunities.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </section>
            <section>
              <span className="hl-kicker">Risks</span>
              <ul className="hl-plain warn">
                {r.risks.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </section>
            <section>
              <span className="hl-kicker">Recommendations</span>
              <ul className="hl-plain">
                {r.recommendations.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <a className="text-link" href="#artist/hitlab">
                Test an idea in Buzz <ArrowRight size={13} />
              </a>
            </section>
          </div>
        </motion.article>
      )}
    </div>
  );
}
