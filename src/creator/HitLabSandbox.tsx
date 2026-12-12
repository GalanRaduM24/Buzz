import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  FileVideo,
  Link2,
  Plus,
  Send,
  Sparkles,
  Star,
  Upload,
  X,
} from "lucide-react";
import { Button, useToast } from "../components/ui";
import {
  Disclosure,
  ErrorState,
  ProvenanceTag,
  mmss,
} from "../components/states";
import { SeekableMedia, youTubeId } from "../components/media";
import type { MediaHandle, MediaSource } from "../components/media";
import { useMode } from "../live/mode";
import { useStudio } from "./studio";
import { describeError } from "../live/http";
import { go } from "../research/state";
import { spring } from "../lib/motion";
import { useCreator } from "./store";
import { creatorAdapter } from "./adapters";
import type { Progress } from "./adapters";
import { creatorApi } from "./api";
import { topFollowersFor } from "./mock";
import {
  isSellyChannels,
  sellyPilotLink,
  sellyPilotTitle,
} from "./personas/selly";
import { PlatformBadge, ago } from "./shared";
import type { Observation, SandboxAnalysis } from "./types";

// Media previews per analysis for this tab (object URLs or embeds).
const previews = new Map<string, MediaSource>();

const objectives = [
  "Will the opening hold my audience?",
  "Will this reach a new audience?",
  "Which moments should I cut or keep?",
  "Is anything likely to be misread?",
];

function linkSource(link: string): MediaSource {
  const yt = youTubeId(link);
  if (yt) return { kind: "youtube", id: yt };
  if (/\.(mp4|webm|mov)(\?|$)/i.test(link)) return { kind: "video", src: link };
  return {
    kind: "none",
    reason:
      "Preview isn't available for this link. The analysis still runs on the server.",
  };
}

function validLink(v: string) {
  try {
    const u = new URL(v.trim());
    return (
      (u.protocol === "https:" || u.protocol === "http:") &&
      u.hostname.includes(".")
    );
  } catch {
    return false;
  }
}

export default function HitLabSandbox() {
  const { channels, analyses, setAnalyses } = useCreator();
  const key = useCreator((s) => s.key);
  const mode = useMode((s) => s.mode);
  const selly = isSellyChannels(channels);
  const [openId, setOpenId] = useState<string | null>(analyses[0]?.id ?? null);
  const [composing, setComposing] = useState(!analyses.length);
  const open = analyses.find((a) => a.id === openId);

  return (
    <div className="hl-page hl-sandbox">
      <header className="hl-head">
        <div>
          <h1>Buzz</h1>
          <p className="muted">
            Test a video before you publish it. Predictions are hypotheses until
            real people review it.
          </p>
        </div>
        {!composing && (
          <Button onClick={() => setComposing(true)}>
            <Plus size={14} /> New analysis
          </Button>
        )}
      </header>

      {analyses.length > 0 && (
        <div
          className="hl-chips hl-history-chips"
          role="group"
          aria-label="Previous analyses"
        >
          {analyses.map((a) => (
            <button
              key={a.id}
              className={a.id === open?.id && !composing ? "on" : ""}
              aria-pressed={a.id === open?.id && !composing}
              onClick={() => {
                setOpenId(a.id);
                setComposing(false);
              }}
            >
              {a.source.name} <small>{ago(a.createdAt)}</small>
            </button>
          ))}
        </div>
      )}

      <AnimatePresence mode="wait">
        {composing || !open ? (
          <motion.div
            key="compose"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <Composer
              selly={selly}
              mode={mode}
              onCancel={analyses.length ? () => setComposing(false) : undefined}
              onDone={(a, media) => {
                // Drop results that finish after a session or mode switch.
                if (useCreator.getState().key !== key) return;
                previews.set(a.id, media);
                setAnalyses((list) => [a, ...list]);
                setOpenId(a.id);
                setComposing(false);
              }}
            />
          </motion.div>
        ) : (
          <motion.div
            key={open.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Results
              a={open}
              media={
                previews.get(open.id) ??
                (open.source.url
                  ? linkSource(open.source.url)
                  : {
                      kind: "none",
                      reason:
                        "The original media is not available in this session.",
                    })
              }
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Composer({
  selly,
  mode,
  onDone,
  onCancel,
}: {
  selly: boolean;
  mode: string;
  onDone: (a: SandboxAnalysis, media: MediaSource) => void;
  onCancel?: () => void;
}) {
  const channels = useCreator((s) => s.channels);
  const studio = useStudio((s) => s.status);
  const [file, setFile] = useState<File | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [link, setLink] = useState(selly ? sellyPilotLink : "");
  const [name, setName] = useState(selly ? sellyPilotTitle : "");
  const [objective, setObjective] = useState("");
  const [context, setContext] = useState("");
  const [duration, setDuration] = useState<number | undefined>();
  const [drag, setDrag] = useState(false);
  const [inputError, setInputError] = useState("");
  const [progress, setProgress] = useState<Progress | null>(null);
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<ReturnType<typeof describeError> | null>(
    null,
  );
  const abort = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(
      () => setElapsed(Math.round((Date.now() - startedAt) / 1000)),
      1000,
    );
    return () => clearInterval(t);
  }, [running, startedAt]);

  function takeFile(f: File) {
    if (!/^(video|image)\//.test(f.type)) {
      setInputError("Use a video or image file, or paste a link.");
      return;
    }
    if (f.size > 500 * 1024 * 1024) {
      setInputError("Files up to 500 MB are supported.");
      return;
    }
    setFile(f);
    setFileUrl(URL.createObjectURL(f));
    setLink("");
    setDuration(undefined);
    setName((n) =>
      n && n !== sellyPilotTitle ? n : f.name.replace(/\.[^.]+$/, ""),
    );
    setInputError("");
  }

  async function sample() {
    try {
      const blob = await (await fetch("/media/performance.mp4")).blob();
      takeFile(
        new File([blob], "performance-sample.mp4", { type: "video/mp4" }),
      );
      setName("Live performance sample");
    } catch {
      setInputError("The sample clip couldn't be loaded.");
    }
  }

  const source: MediaSource | null =
    file && fileUrl
      ? file.type.startsWith("image")
        ? { kind: "image", src: fileUrl }
        : { kind: "video", src: fileUrl }
      : link && validLink(link)
        ? linkSource(link.trim())
        : null;

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (!file && !validLink(link)) {
      setInputError(
        link
          ? "Enter a full link starting with https://"
          : "Upload a file or paste a link.",
      );
      return;
    }
    if (!objective.trim()) {
      setInputError(
        "Say what you want to learn, so the analysis can focus on it.",
      );
      return;
    }
    setInputError("");
    setError(null);
    setRunning(true);
    setStartedAt(Date.now());
    setElapsed(0);
    abort.current = new AbortController();
    try {
      const a = await creatorAdapter().analyzeMedia(
        {
          file: file ?? undefined,
          link: file ? undefined : link.trim(),
          name: name.trim() || file?.name || link.trim(),
          objective: objective.trim(),
          context: context.trim(),
          durationSec: duration,
          channels,
        },
        setProgress,
        abort.current.signal,
      );
      onDone(a, source ?? { kind: "none", reason: "No preview." });
    } catch (err) {
      const cancelled =
        (err as Error).name === "AbortError" ||
        (err as { kind?: string }).kind === "aborted";
      setError(cancelled ? null : describeError(err));
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }

  return (
    <form className="hl-composer" onSubmit={run} ref={form}>
      <div className="hl-composer-media">
        {source ? (
          <div className="hl-preview">
            <SeekableMedia
              source={source}
              label="Preview of the media to analyse"
              onDuration={setDuration}
            />
            <div className="hl-preview-meta">
              <span>
                <FileVideo size={13} aria-hidden="true" />{" "}
                {file
                  ? `${file.name} · ${(file.size / 1048576).toFixed(1)} MB`
                  : source.kind === "youtube"
                    ? "YouTube link"
                    : "Linked media"}
                {duration ? ` · ${mmss(duration)}` : ""}
              </span>
              {!running && (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    if (fileUrl) URL.revokeObjectURL(fileUrl);
                    setFile(null);
                    setFileUrl(null);
                    setLink("");
                  }}
                >
                  <X size={12} /> Remove
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            className={`hl-drop ${drag ? "drag" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              const f = e.dataTransfer.files?.[0];
              if (f) takeFile(f);
            }}
          >
            <Upload size={22} aria-hidden="true" />
            <strong>Drop a video here</strong>
            <span className="muted small">
              MP4, MOV or WebM. Only upload media you're authorised to test.
            </span>
            <div className="row">
              <Button type="button" onClick={() => fileInput.current?.click()}>
                Choose file
              </Button>
              <Button type="button" variant="ghost" onClick={sample}>
                Use sample clip
              </Button>
            </div>
            <input
              ref={fileInput}
              type="file"
              accept="video/*,image/*"
              hidden
              aria-label="Upload media"
              onChange={(e) =>
                e.target.files?.[0] && takeFile(e.target.files[0])
              }
            />
          </div>
        )}
        {!file && (
          <label className="field-label">
            Or paste a link
            <span className="cr-input-icon">
              <Link2 size={14} aria-hidden="true" />
              <input
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://youtu.be/… (unlisted is fine)"
                disabled={running}
              />
            </span>
          </label>
        )}
      </div>

      <div className="hl-composer-form">
        <label className="field-label">
          Title
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Working title"
            disabled={running}
          />
        </label>
        <label className="field-label">
          What do you want to learn?
          <textarea
            rows={2}
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            disabled={running}
            placeholder="e.g. Will the opening hold my audience?"
          />
        </label>
        <div
          className="hl-chips small"
          role="group"
          aria-label="Suggested objectives"
        >
          {objectives.map((o) => (
            <button
              type="button"
              key={o}
              onClick={() => setObjective(o)}
              disabled={running}
            >
              {o}
            </button>
          ))}
        </div>
        <label className="field-label">
          <span>
            Context <span className="muted">(optional)</span>
          </span>
          <textarea
            rows={2}
            value={context}
            onChange={(e) => setContext(e.target.value)}
            disabled={running}
            placeholder="Where it will be posted, who it's for, what's different about it"
          />
        </label>
        {inputError && (
          <p className="form-error" role="alert">
            {inputError}
          </p>
        )}
        {error && (
          <ErrorState
            title={error.title}
            message={error.message}
            onRetry={
              error.retryable ? () => form.current?.requestSubmit() : undefined
            }
            retryLabel="Retry analysis"
            compact
          />
        )}
        {running ? (
          <div className="hl-progress" role="status" aria-live="polite">
            <div className="row between">
              <strong>{progress?.label ?? "Starting"}…</strong>
              <span className="small muted">{elapsed}s</span>
            </div>
            <div className="hl-progress-bar">
              {progress && progress.total > 0 ? (
                <motion.i
                  animate={{
                    width: `${((progress.step + 1) / progress.total) * 100}%`,
                  }}
                  transition={spring}
                />
              ) : (
                <i className="indeterminate" />
              )}
            </div>
            <div className="row between">
              <span className="small muted">
                {progress?.simulated
                  ? "Demo progress, not a real analysis"
                  : progress && progress.total
                    ? `Step ${progress.step + 1} of ${progress.total}`
                    : "Waiting for the analysis service"}
              </span>
              <Button
                type="button"
                variant="ghost"
                onClick={() => abort.current?.abort()}
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <div className="row hl-compose-actions">
            <Button variant="primary" type="submit">
              <Sparkles size={14} /> Analyse
            </Button>
            {onCancel && (
              <Button type="button" variant="ghost" onClick={onCancel}>
                Back to results
              </Button>
            )}
            <span className="small muted">
              {mode === "live"
                ? "Runs on Gemini through the Buzz service."
                : studio?.configured
                  ? `Runs on ${studio.provider === "claude" ? "Claude" : "Gemini"} through the Buzz server. Paste the clip link.`
                  : "DEMO returns a sample analysis."}
            </span>
          </div>
        )}
      </div>
    </form>
  );
}

const kindLabel: Record<Observation["kind"], string> = {
  hook: "Hook",
  "retention-risk": "Drop-off risk",
  "strong-moment": "Strong moment",
  hotspot: "Hotspot",
  mismatch: "Possible misread",
};

function Results({ a, media }: { a: SandboxAnalysis; media: MediaSource }) {
  const player = useRef<MediaHandle>(null);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(a.source.durationSec ?? 0);
  const setSeed = useCreator((s) => s.setExperimentSeed);
  const span =
    duration ||
    a.source.durationSec ||
    Math.max(10, ...a.observations.map((o) => o.end ?? o.start + 1));
  const seek = useCallback((t: number) => {
    player.current?.seek(t);
    setTime(t);
  }, []);
  const active = a.observations.find(
    (o) =>
      time >= o.start && time <= (o.end ?? o.start + Math.max(2, span * 0.04)),
  );
  const seekable = media.kind === "video" || media.kind === "youtube";

  return (
    <div className="hl-results-ws">
      <div className="hl-results-head">
        <div>
          <h2 className="hl-h2">{a.source.name}</h2>
          <span className="small muted">{a.objective}</span>
        </div>
        <span className="row">
          <ProvenanceTag p={a.provenance === "demo" ? "demo" : "estimate"} />
          {a.model && <span className="small muted">{a.model}</span>}
        </span>
      </div>
      {(a.partial || (a.warnings && a.warnings.length > 0)) && (
        <div className="hl-note warn" role="status">
          <strong>Partial result.</strong>{" "}
          {a.warnings?.join(" ") || "Some sections could not be completed."}
        </div>
      )}

      <div className="hl-ws-grid">
        <div className="hl-ws-player">
          <SeekableMedia
            ref={player}
            source={media}
            label={`Media for ${a.source.name}`}
            onTime={setTime}
            onDuration={setDuration}
          />
          <Timeline
            a={a}
            span={span}
            time={time}
            onSeek={seekable ? seek : undefined}
          />
          <ul className="hl-obs" aria-label="Timestamped observations">
            {a.observations.map((o) => (
              <li
                key={o.id}
                className={`${o.kind} ${active?.id === o.id ? "on" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => seek(o.start)}
                  disabled={!seekable || o.untimed}
                  aria-label={
                    o.untimed
                      ? `${kindLabel[o.kind]}: ${o.title}`
                      : `${kindLabel[o.kind]} at ${mmss(o.start)}: ${o.title}`
                  }
                >
                  <code>{o.untimed ? "—" : mmss(o.start)}</code>
                  <span>
                    <b>{kindLabel[o.kind]}</b>
                    {o.title !== o.detail && <strong>{o.title}</strong>}
                    <small>{o.detail}</small>
                    {o.uncertainty && (
                      <small className="muted">
                        Uncertainty: {o.uncertainty}
                      </small>
                    )}
                  </span>
                  <em className={`hl-conf ${o.confidence}`}>{o.confidence}</em>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <aside className="hl-ws-side">
          <section>
            <h3 className="hl-h3">Conclusion</h3>
            <p className="hl-editorial">{a.summary}</p>
          </section>
          <section className="hl-hook">
            <h3 className="hl-h3">Opening hook</h3>
            <button
              type="button"
              onClick={() => seek(a.hook.start)}
              disabled={!seekable}
            >
              <code>
                {mmss(a.hook.start)}–{mmss(a.hook.end)}
              </code>
              <strong>{a.hook.verdict}</strong>
            </button>
            <p className="small muted">{a.hook.detail}</p>
          </section>
          <section>
            <h3 className="hl-h3">Recommendations</h3>
            <ol className="hl-recs">
              {a.recommendations.map((r, i) => (
                <li key={i}>
                  <span className={`cr-priority ${r.priority ?? "none"}`}>
                    {r.priority ?? i + 1}
                  </span>
                  <div>
                    <strong>{r.action}</strong>
                    {r.rationale && <small>{r.rationale}</small>}
                    {r.at !== undefined && seekable && (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => seek(r.at!)}
                      >
                        Jump to {mmss(r.at)}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
          <div className="hl-next">
            <strong>Validate with real people</strong>
            <span className="small muted">
              Publish a paid bounty. Measured results replace these predictions.
            </span>
            <Button
              variant="primary"
              onClick={() => {
                setSeed({
                  analysisId: a.jobId ?? a.id,
                  assetId: a.source.assetId,
                  title: a.source.name,
                  objective: a.objective,
                  media:
                    media.kind === "video"
                      ? {
                          type: "video",
                          src: media.src,
                          durationSec: duration || a.source.durationSec,
                        }
                      : media.kind === "image"
                        ? { type: "image", src: media.src }
                        : media.kind === "youtube"
                          ? {
                              type: "youtube",
                              src: `https://www.youtube.com/watch?v=${media.id}`,
                            }
                          : null,
                  questions: a.humanTestingQuestions?.length
                    ? a.humanTestingQuestions.slice(0, 3)
                    : a.observations
                        .filter(
                          (o) =>
                            !o.untimed &&
                            (o.kind === "retention-risk" ||
                              o.kind === "mismatch"),
                        )
                        .slice(0, 1)
                        .map(
                          (o) =>
                            `What did you think of the moment at ${mmss(o.start)}?`,
                        ),
                });
                go("artist/bounties/new");
              }}
            >
              Create audience experiment <ArrowRight size={14} />
            </Button>
          </div>
        </aside>
      </div>

      <section className="hl-section">
        <div className="row between">
          <h3 className="hl-h2">Audience fit</h3>
          <span className="hl-hypo">Predicted · hypothesis</span>
        </div>
        <div className="hl-audience-grid">
          <div>
            <h4>Your existing audience</h4>
            <ul className="hl-fit">
              {!a.audience.existing.length && (
                <li className="muted small">No fit assessment returned.</li>
              )}
              {a.audience.existing.map((x) => (
                <li key={x.segment}>
                  <div className="row between">
                    <strong>{x.segment}</strong>
                    {Number.isFinite(x.fit) && <span>{x.fit}% fit</span>}
                  </div>
                  {Number.isFinite(x.fit) && (
                    <span className="hl-bar">
                      <motion.i
                        initial={{ width: 0 }}
                        animate={{ width: `${x.fit}%` }}
                        transition={spring}
                      />
                    </span>
                  )}
                  <small className="muted">{x.note}</small>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4>Could expand to</h4>
            <ul className="hl-plain">
              {a.audience.expansion.map((x) => (
                <li key={x.segment}>
                  <strong>{x.segment}</strong>
                  {x.rationale !== x.segment && (
                    <small className="muted">{x.rationale}</small>
                  )}
                </li>
              ))}
              {!a.audience.expansion.length && (
                <li className="muted small">No expansion signal.</li>
              )}
            </ul>
          </div>
          <div>
            <h4>Possible mismatch</h4>
            <ul className="hl-plain warn">
              {a.audience.mismatch.map((x) => (
                <li key={x.segment}>
                  <strong>{x.segment}</strong>
                  {x.rationale !== x.segment && (
                    <small className="muted">{x.rationale}</small>
                  )}
                </li>
              ))}
              {!a.audience.mismatch.length && (
                <li className="muted small">No mismatch flagged.</li>
              )}
            </ul>
          </div>
        </div>
      </section>

      <Disclosure summary={`Competitive research (${a.competitive.length})`}>
        <ul className="hl-plain">
          {a.competitive.map((c) => (
            <li key={c.title}>
              {c.url ? (
                <a href={c.url} target="_blank" rel="noreferrer">
                  <strong>{c.title}</strong>
                </a>
              ) : (
                <strong>{c.title}</strong>
              )}
              <small className="muted">{c.note}</small>
            </li>
          ))}
        </ul>
      </Disclosure>
      <Disclosure summary="Ask your top followers (quick, unpaid)">
        <FollowerFeedback resultId={a.id} />
      </Disclosure>
    </div>
  );
}

function Timeline({
  a,
  span,
  time,
  onSeek,
}: {
  a: SandboxAnalysis;
  span: number;
  time: number;
  onSeek?: (t: number) => void;
}) {
  const W = 1000,
    H = 64;
  const x = (t: number) => (Math.min(span, Math.max(0, t)) / span) * W;
  const curve = a.predictedAttention;
  const measured = a.measuredRetention;
  const path = (pts: { t: number; value: number }[]) =>
    pts
      .map(
        (p, i) =>
          `${i ? "L" : "M"}${x(p.t).toFixed(1)},${(H - (p.value / 100) * (H - 8)).toFixed(1)}`,
      )
      .join(" ");
  return (
    <div className="hl-timeline-wrap">
      <div className="hl-timeline-legend small muted">
        {curve && (
          <span>
            <i className="pred" /> Predicted attention (hypothesis)
          </span>
        )}
        {measured ? (
          <span>
            <i className="meas" /> Measured retention (n = {measured[0]?.n})
          </span>
        ) : (
          <span>No measured retention yet</span>
        )}
      </div>
      <div
        className={`hl-timeline ${onSeek ? "" : "static"}`}
        onClick={(e) => {
          if (!onSeek) return;
          const r = e.currentTarget.getBoundingClientRect();
          onSeek(((e.clientX - r.left) / r.width) * span);
        }}
      >
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {curve && (
            <path
              d={`${path(curve)} L${W},${H} L0,${H} Z`}
              className="pred-area"
            />
          )}
          {curve && <path d={path(curve)} className="pred-line" />}
          {measured && <path d={path(measured)} className="meas-line" />}
          <line x1={x(time)} x2={x(time)} y1={0} y2={H} className="playhead" />
        </svg>
        {a.observations
          .filter((o) => !o.untimed)
          .map((o) => (
            <button
              type="button"
              key={o.id}
              className={`hl-marker ${o.kind}`}
              style={{ left: `${(x(o.start) / W) * 100}%` }}
              onClick={(e) => {
                e.stopPropagation();
                onSeek?.(o.start);
              }}
              disabled={!onSeek}
              aria-label={`Seek to ${mmss(o.start)}: ${o.title}`}
              title={`${mmss(o.start)} · ${o.title}`}
            />
          ))}
      </div>
      <div className="hl-timeline-axis small muted" aria-hidden="true">
        <span>0:00</span>
        <span>{mmss(span / 2)}</span>
        <span>{mmss(span)}</span>
      </div>
    </div>
  );
}

function FollowerFeedback({ resultId }: { resultId: string }) {
  const { shared, feedback, share, addFeedback, channels } = useCreator();
  const topFollowers = topFollowersFor(channels);
  const [picked, setPicked] = useState<string[]>(
    topFollowers.slice(0, 4).map((f) => f.id),
  );
  const notify = useToast();
  const mode = useMode((s) => s.mode);
  const studio = useStudio((s) => s.status);
  const sent = shared[resultId];
  const received = feedback[resultId] || [];
  useEffect(() => {
    if (
      !sent ||
      received.length >= sent.length ||
      mode !== "demo" ||
      studio?.configured
    )
      return;
    const pending = topFollowers.filter(
      (f) =>
        sent.includes(f.id) && !received.some((x) => x.followerId === f.id),
    );
    return creatorApi.requestFeedback(resultId, pending, (f) =>
      addFeedback(resultId, f),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent]);
  if (mode === "live" || studio?.configured)
    return (
      <p className="muted small">
        Follower invitations aren't connected yet. Use a bounty to collect
        feedback.
      </p>
    );
  const avg = received.length
    ? received.reduce((s, f) => s + f.rating, 0) / received.length
    : 0;
  if (!sent)
    return (
      <div>
        <ul className="cr-followers">
          {topFollowers.map((f) => (
            <li key={f.id}>
              <label>
                <input
                  type="checkbox"
                  checked={picked.includes(f.id)}
                  onChange={() =>
                    setPicked(
                      picked.includes(f.id)
                        ? picked.filter((x) => x !== f.id)
                        : [...picked, f.id],
                    )
                  }
                />
                <PlatformBadge platform={f.platform} />
                <strong>{f.name}</strong>
                <span className="muted small">
                  @{f.handle} · {f.segment}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <Button
          disabled={!picked.length}
          onClick={() => {
            share(resultId, picked);
            notify(`Demo: private link sent to ${picked.length} followers.`);
          }}
        >
          <Send size={14} /> Send to {picked.length} followers
        </Button>
        <p className="small muted">Demo: replies are simulated.</p>
      </div>
    );
  return (
    <div>
      {received.length > 0 && (
        <p className="cr-rating">
          <Star size={13} /> {avg.toFixed(1)} avg · {received.length}/
          {sent.length} replied · demo
        </p>
      )}
      <ul className="cr-feedback" aria-live="polite">
        {topFollowers
          .filter((f) => sent.includes(f.id))
          .map((f) => {
            const fb = received.find((x) => x.followerId === f.id);
            return (
              <li key={f.id} className={fb ? "" : "pending"}>
                <PlatformBadge platform={f.platform} />
                <strong>{f.name}</strong>
                {fb ? (
                  <>
                    <span className="cr-stars" aria-label={`${fb.rating} of 5`}>
                      {"★".repeat(fb.rating)}
                      {"☆".repeat(5 - fb.rating)}
                    </span>
                    <p>{fb.text}</p>
                  </>
                ) : (
                  <span className="muted small">Waiting…</span>
                )}
              </li>
            );
          })}
      </ul>
    </div>
  );
}
