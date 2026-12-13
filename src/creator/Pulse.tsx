import { useEffect, useRef, useState } from "react";
import { Radio, ArrowUpRight } from "lucide-react";
import { Button } from "../components/ui";
import { Disclosure, ErrorState, ProvenanceTag } from "../components/states";
import { describeError } from "../live/http";
import { creatorAdapter } from "./adapters";
import type { Progress } from "./adapters";
import { useCreator } from "./store";
import { PanelHeader } from "./Analytics";
import type { CreatorOverview } from "./types";
export default function Pulse({ o }: { o: CreatorOverview }) {
  const { channels, pulse, setPulse, key } = useCreator();
  const [query, setQuery] = useState(o.name);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<ReturnType<typeof describeError> | null>(
    null,
  );
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  async function run() {
    setRunning(true);
    setError(null);
    abort.current = new AbortController();
    try {
      const result = await creatorAdapter().pulse(
        query,
        channels,
        setProgress,
        abort.current.signal,
      );
      if (
        useCreator.getState().key === key &&
        useCreator.getState().channels === channels
      )
        setPulse(result);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setError(describeError(e));
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }
  return (
    <>
      <form
        className="ns-pulse-search"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <Radio size={20} />
        <label className="field-label">
          Research a conversation
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            required
            disabled={running}
          />
        </label>
        <Button variant="primary" disabled={running || !query.trim()}>
          {running ? "Researching…" : "Run now"}
          <ArrowUpRight size={14} />
        </Button>
        {running && (
          <Button type="button" onClick={() => abort.current?.abort()}>
            Cancel
          </Button>
        )}
      </form>
      {running && (
        <p role="status">
          {progress?.label ?? "Connecting to research service"}
          {progress?.simulated ? " · Demo simulation" : ""}…
        </p>
      )}
      {error && (
        <ErrorState
          title={error.title}
          message={error.message}
          onRetry={() => void run()}
          compact
        />
      )}
      {pulse ? (
        <>
          <PanelHeader title={pulse.story.headline} meta="Research result" />
          <p className="ns-editorial">{pulse.conclusion}</p>
          <ProvenanceTag
            p={pulse.provenance === "demo" ? "demo" : "estimate"}
          />
          <div className="ns-two-columns">
            <section>
              <PanelHeader title="Narratives & evidence" />
              {pulse.narratives.map((n) => (
                <article className="ns-narrative" key={n.id}>
                  <h3>{n.title}</h3>
                  <p>{n.summary}</p>
                  <Disclosure
                    summary={`${n.evidence.length} source references`}
                  >
                    {n.evidence.map((e, i) => (
                      <blockquote key={i}>
                        {e.excerpt}
                        <cite>
                          {e.url ? (
                            <a href={e.url} target="_blank" rel="noreferrer">
                              {e.source} ↗
                            </a>
                          ) : (
                            e.source
                          )}
                        </cite>
                      </blockquote>
                    ))}
                  </Disclosure>
                </article>
              ))}
            </section>
            <section>
              <PanelHeader title="Opportunities & risks" />
              {pulse.opportunities.map((t) => (
                <p className="ns-pulse-signal positive" key={t}>
                  Opportunity · {t}
                </p>
              ))}
              {pulse.risks.map((t) => (
                <p className="ns-pulse-signal negative" key={t}>
                  Risk · {t}
                </p>
              ))}
              {pulse.warnings?.length && (
                <p className="muted">{pulse.warnings.join(" ")}</p>
              )}
            </section>
          </div>
        </>
      ) : (
        <>
          <PanelHeader
            title="What people discuss"
            meta="From creator research"
          />
          <ul className="hl-discussions ns-discussions">
            {o.discussions.map((d) => (
              <li key={d.title}>
                <span className={`ns-eyebrow ${d.sentiment ?? ""}`}>
                  {d.sentiment ?? "Coverage"}
                </span>
                <h3>{d.title}</h3>
                <p>{d.summary}</p>
                <small>Sources: {d.sources.join(", ") || "Not supplied"}</small>
                {d.link && (
                  <a href={d.link.url} target="_blank" rel="noreferrer">
                    {d.link.label}
                    <ArrowUpRight size={14} />
                  </a>
                )}
              </li>
            ))}
          </ul>
          <ProvenanceTag p={o.provenance?.discussions} />
        </>
      )}
    </>
  );
}
