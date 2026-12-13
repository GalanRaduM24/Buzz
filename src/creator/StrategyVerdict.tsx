// The talent-aware Studio verdict: Claude's strategy over Gemini's
// observations of the actual video. Every row says what kind of claim it is.
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { mmss } from "../components/states";
import { request } from "../live/http";
import type { Basis, StudioStrategy } from "./strategy";
import "./strategy.css";

const basisLabel: Record<Basis, string> = {
  observed: "Observed in video",
  judgment: "AI judgment",
  hypothesis: "Hypothesis",
};
function Tag({ b }: { b: Basis }) {
  return <span className={`st-basis ${b}`}>{basisLabel[b]}</span>;
}
const at = (s: number | null, e?: number | null) =>
  s == null ? null : e != null && e > s ? `${mmss(s)}–${mmss(e)}` : mmss(s);

/** Signed preview of an uploaded asset (owner-only on the server). */
export function AssetPreview({ assetId }: { assetId: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    request<{ path: string }>(`/assets/${assetId}/access`)
      .then((r) => live && setSrc(r.path.replace(/^\/api\/live/, "")))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [assetId]);
  if (failed)
    return <p className="small muted">The original upload is unavailable.</p>;
  if (!src) return null;
  return (
    <video
      className="st-preview"
      src={`${import.meta.env.VITE_API_BASE_URL || "/api/live"}${src}`}
      controls
      preload="metadata"
    />
  );
}

/** Authorized demonstration media for a saved DEMO analysis. */
export function DemoMedia({
  media,
  compact = false,
}: {
  media: { url: string; label: string; note: string };
  compact?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className={`st-demo-media${compact ? " compact" : ""}`}>
      {failed ? (
        <p className="small muted">
          Demonstration media is not installed. Saved findings remain available.{" "}
          <a
            href="https://github.com/GalanRaduM24/Hackstage_hackathon/blob/main/docs/DEMO_MEDIA.md"
            target="_blank"
            rel="noreferrer"
          >
            Media setup
          </a>
        </p>
      ) : (
        <video
          className="st-preview"
          src={media.url}
          controls
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
        />
      )}
      <figcaption className="small muted">
        <strong>{media.label}</strong> · {media.note}
      </figcaption>
    </figure>
  );
}

export default function StrategyVerdict({ s }: { s: StudioStrategy }) {
  const reduced = useReducedMotion();
  const block = (i: number) => ({
    initial: reduced ? (false as const) : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: {
      delay: reduced ? 0 : 0.15 + i * 0.08,
      duration: reduced ? 0 : 0.45,
    },
  });
  return (
    <div className="st-root">
      <motion.section className="bz-todo st-exec" {...block(0)}>
        <span className="bz-label">Executive assessment · AI judgment</span>
        <p>{s.executiveAssessment}</p>
        <div className="st-fit">
          <strong>Talent fit</strong>
          <span>{s.talentFit.assessment}</span>
          <small>{s.talentFit.evidence}</small>
        </div>
      </motion.section>

      <motion.div className="st-two" {...block(1)}>
        <section className="bz-todo">
          <h2>Strengths</h2>
          <ul className="st-list">
            {s.strengths.map((x) => (
              <li key={x.point}>
                {at(x.startSeconds) && <code>{at(x.startSeconds)}</code>}
                <span>
                  <strong>{x.point}</strong>
                  <small>{x.evidence}</small>
                  <Tag b={x.basis} />
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="bz-todo">
          <h2>Weaknesses</h2>
          <ul className="st-list">
            {s.weaknesses.map((x) => (
              <li key={x.point}>
                {at(x.startSeconds) && <code>{at(x.startSeconds)}</code>}
                <span>
                  <strong>{x.point}</strong>
                  <small>{x.evidence}</small>
                  <Tag b={x.basis} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      </motion.div>

      <motion.section className="bz-todo" {...block(2)}>
        <h2>What to change, for this talent</h2>
        <ol className="st-recs">
          {s.recommendations.map((r) => (
            <li key={r.action}>
              <span className={`st-prio ${r.priority}`}>{r.priority}</span>
              <span>
                <strong>{r.action}</strong>
                <small>Why for this talent: {r.whyForThisTalent}</small>
                <Tag b={r.basis} />
              </span>
            </li>
          ))}
        </ol>
      </motion.section>

      {s.suggestedEdits.length > 0 && (
        <motion.section className="bz-todo" {...block(3)}>
          <h2>Suggested edits</h2>
          <ul className="st-list">
            {s.suggestedEdits.map((e) => (
              <li key={e.edit}>
                <code>{at(e.startSeconds, e.endSeconds) ?? "—"}</code>
                <span>
                  <strong>{e.edit}</strong>
                  <small>{e.reason}</small>
                </span>
              </li>
            ))}
          </ul>
        </motion.section>
      )}

      <motion.div className="st-two" {...block(4)}>
        <section className="bz-todo">
          <h2>Alternative hooks</h2>
          <ol className="st-hooks">
            {s.alternativeHooks.map((h) => (
              <li key={h.hook}>
                <strong>“{h.hook}”</strong>
                <small>{h.rationale}</small>
              </li>
            ))}
          </ol>
        </section>
        <section className="bz-todo">
          <h2>Publication experiments</h2>
          <ul className="st-list">
            {s.experiments.map((x) => (
              <li key={x.name}>
                <span>
                  <strong>{x.name}</strong>
                  <small>
                    {x.setup} · Success: {x.successMetric}
                  </small>
                  <Tag b="hypothesis" />
                </span>
              </li>
            ))}
          </ul>
        </section>
      </motion.div>

      <motion.section className="bz-todo" {...block(5)}>
        <h2>Monitor after publishing</h2>
        <ul className="st-metrics">
          {s.metricsToMonitor.map((m) => (
            <li key={m.metric}>
              <strong>{m.metric}</strong>
              <small>
                {m.why} · {m.window}
              </small>
            </li>
          ))}
        </ul>
        {s.limitations.length > 0 && (
          <p className="small muted st-limits">
            <strong>Limits:</strong> {s.limitations.join(" ")}
          </p>
        )}
      </motion.section>
    </div>
  );
}
