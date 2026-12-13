// Side-by-side comparison of two saved Studio analyses of the same talent.
// Pure presentation over stored results: no new inference. It is an AI
// assessment of two separate analyses, never an audience A/B test.
import { motion, useReducedMotion } from "motion/react";
import { mmss } from "../components/states";
import { audioOrigin } from "./strategy";
import type { SandboxAnalysis } from "./types";
import { DemoMedia } from "./StrategyVerdict";

type Row = { label: string; a: string; b: string };
const top = (xs: { point: string }[] | undefined, n = 2) =>
  xs?.length
    ? xs
        .slice(0, n)
        .map((x) => x.point)
        .join(" · ")
    : "—";

/** Higher AI readiness wins; ties go to fewer high-priority fixes. */
function pick(a: SandboxAnalysis, b: SandboxAnalysis) {
  const sa = a.strategy!,
    sb = b.strategy!;
  const highs = (x: typeof sa) =>
    x.recommendations.filter((r) => r.priority === "high").length;
  const winner =
    sa.verdict.aiScore !== sb.verdict.aiScore
      ? sa.verdict.aiScore > sb.verdict.aiScore
        ? "a"
        : "b"
      : highs(sa) <= highs(sb)
        ? "a"
        : "b";
  return winner;
}

export default function StudioCompare({
  a,
  b,
  onClose,
}: {
  a: SandboxAnalysis;
  b: SandboxAnalysis;
  onClose: () => void;
}) {
  const reduced = useReducedMotion();
  const sa = a.strategy!,
    sb = b.strategy!;
  const w = pick(a, b);
  const close = Math.abs(sa.verdict.aiScore - sb.verdict.aiScore) < 5;
  const win = w === "a" ? a : b,
    lose = w === "a" ? b : a;
  const sw = win.strategy!,
    sl = lose.strategy!;
  const rows: Row[] = [
    {
      label: "Opening hook",
      a: `${a.hook.verdict}${a.hook.start != null ? ` (${mmss(a.hook.start)})` : ""}`,
      b: `${b.hook.verdict}${b.hook.start != null ? ` (${mmss(b.hook.start)})` : ""}`,
    },
    {
      label: "Pacing & narrative",
      a: a.media?.pacing ?? "—",
      b: b.media?.pacing ?? "—",
    },
    {
      label: "Visual",
      a: a.media?.visual ?? "—",
      b: b.media?.visual ?? "—",
    },
    {
      label: "Audible",
      a: a.media?.audio ?? "—",
      b: b.media?.audio ?? "—",
    },
    {
      label: "Audio origin (inferred)",
      a: audioOrigin(a.media?.audioProvenance),
      b: audioOrigin(b.media?.audioProvenance),
    },
    {
      label: "Talent alignment",
      a: sa.talentFit.assessment,
      b: sb.talentFit.assessment,
    },
    { label: "Strengths", a: top(sa.strengths), b: top(sb.strengths) },
    { label: "Weaknesses", a: top(sa.weaknesses), b: top(sb.weaknesses) },
  ];
  const metrics = [
    ...new Map(
      [...sw.metricsToMonitor, ...sl.metricsToMonitor].map((m) => [
        m.metric
          .toLowerCase()
          .replace(/\bversus\b/g, "vs")
          .replace(/[^a-z0-9]/g, "")
          .slice(0, 28),
        m,
      ]),
    ).values(),
  ].slice(0, 6);
  return (
    <motion.section
      className="bz-todo st-compare"
      initial={reduced ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reduced ? 0 : 0.45 }}
      aria-label="Variant comparison"
    >
      <div className="st-compare-head">
        <span className="bz-label">
          AI comparison of two saved analyses · not an audience A/B test
        </span>
        <button type="button" className="text-link" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="st-compare-grid">
        <div />
        {[a, b].map((x, i) => (
          <div
            key={x.id}
            className={`st-compare-col ${!close && w === (i ? "b" : "a") ? "win" : ""}`}
          >
            <span className="bz-label">Variant {i ? "B" : "A"}</span>
            <strong>{x.source.name}</strong>
            {x.demoMedia && <DemoMedia media={x.demoMedia} compact />}
            <span className="st-compare-score">
              {x.strategy!.verdict.aiScore}
              <small>/100 AI assessment</small>
            </span>
          </div>
        ))}
        {rows.map((r) => (
          <div className="st-compare-row" key={r.label}>
            <span className="bz-label">{r.label}</span>
            <p>{r.a}</p>
            <p>{r.b}</p>
          </div>
        ))}
      </div>
      <div className="st-compare-pick">
        <span className="bz-label">Recommended variant · AI assessment</span>
        {close ? (
          <>
            <h3>Too close to call on AI assessment</h3>
            <p>
              Both variants score within 5 points ({sa.verdict.aiScore} vs{" "}
              {sb.verdict.aiScore}). Remaining gap in A:{" "}
              {sa.weaknesses[0]?.point ?? sa.verdict.headline}. Remaining gap in
              B: {sb.weaknesses[0]?.point ?? sb.verdict.headline}.
            </p>
            <p className="small muted">
              Fix the shared gaps first, then let real viewers decide with a
              platform A/B test.
            </p>
          </>
        ) : (
          <>
            <h3>
              Variant {w.toUpperCase()} · {win.source.name}
            </h3>
            <p>
              Higher AI-assessed readiness ({sw.verdict.aiScore} vs{" "}
              {sl.verdict.aiScore}). {sw.verdict.headline} The other variant’s
              main gap: {sl.weaknesses[0]?.point ?? sl.verdict.headline}
            </p>
            {sw.recommendations[0] && (
              <p className="small muted">
                Before publishing {w.toUpperCase()}:{" "}
                {sw.recommendations[0].action}
              </p>
            )}
          </>
        )}
      </div>
      <div>
        <span className="bz-label">Validate after publishing</span>
        <ul className="st-metrics">
          {metrics.map((m) => (
            <li key={m.metric}>
              <strong>{m.metric}</strong>
              <small>
                {m.why} · {m.window}
              </small>
            </li>
          ))}
        </ul>
        <p className="small muted st-limits">
          Only real viewers settle this: publish both as a platform A/B test
          (e.g. YouTube Test &amp; Compare or two Shorts in matched slots) or
          run an audience test before deciding.
        </p>
      </div>
    </motion.section>
  );
}
