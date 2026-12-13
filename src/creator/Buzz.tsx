import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import gsap from "gsap";
import { workspaceHref } from "./workspace";
import AudienceTests from "./AudienceTests";
import { Check, ImagePlus, Link2, Lock, Send, Star, X } from "lucide-react";
import { Button, PageHeader, useToast } from "../components/ui";
import { ErrorState, ProvenanceTag, mmss } from "../components/states";
import { youTubeId } from "../components/media";
import { describeError } from "../live/http";
import { useMode } from "../live/mode";
import { useCreator } from "./store";
import {
  creatorAdapter,
  demoCreatorAdapter,
  fromSaved,
  savedStudioAnalyses,
} from "./adapters";
import StrategyVerdict, { AssetPreview, DemoMedia } from "./StrategyVerdict";
import { audioOrigin } from "./strategy";
import StudioCompare from "./StudioCompare";
import { talentIdFromChannels } from "../pulse/talent";
import { artistOf } from "./globalRecords";
import { BriefPanel, BriefRow, useBrief } from "./BriefPanel";
import antoniaSaved from "../../data/demo-studio-antonia.json";
import type { Progress } from "./adapters";
import { creatorApi } from "./api";
import { topFollowersFor } from "./mock";
import {
  isSellyChannels,
  sellyPilotLink,
  sellyPilotTitle,
} from "./personas/selly";
import { PlatformBadge, Steps, ago, compact } from "./shared";
import type { SandboxAnalysis, SandboxMode, SandboxResult } from "./types";
import { conceptSteps, sandboxSteps } from "./api";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const VIDEO_TYPES = ["video/mp4"];
const MAX_IMAGE_MB = 10;
const MAX_VIDEO_MB = 250;
const MIN_DESCRIPTION = 20;

type Verdict = "publish" | "fix" | "hold";
const verdictFor = (score: number): Verdict =>
  score >= 75 ? "publish" : score >= 60 ? "fix" : "hold";
const verdictLabel: Record<SandboxMode, Record<Verdict, string>> = {
  video: { publish: "Publish", fix: "Fix first", hold: "Hold" },
  concept: { publish: "Film it", fix: "Rework", hold: "Hold" },
};
/** First sentence only; the full text lives under “Show details”. */
const firstSentence = (t: string) =>
  t.match(/^.*?[.!?](\s|$)/)?.[0].trim() ?? t;

const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts up to `target`; jumps straight there with reduced motion. */
function useCountUp(target: number, ms = 800) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reducedMotion()) {
      setValue(target);
      return;
    }
    let raf = 0;
    let start = 0;
    const tick = (t: number) => {
      start ||= t;
      const p = Math.min(1, (t - start) / ms);
      setValue(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

const RING = 2 * Math.PI * 44;
function ScoreRing({ score, tone }: { score: number; tone: Verdict }) {
  const shown = useCountUp(score);
  return (
    <div
      className={`bz-ring ${tone}`}
      role="img"
      aria-label={`Score ${score} out of 100`}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="44" className="track" />
        <circle
          cx="50"
          cy="50"
          r="44"
          className="bar"
          strokeDasharray={RING}
          strokeDashoffset={RING * (1 - score / 100)}
          style={{ ["--ring" as string]: RING }}
        />
      </svg>
      <strong aria-hidden="true">{shown}</strong>
    </div>
  );
}

function Fans({ r }: { r: SandboxResult }) {
  const { shared, feedback, share, addFeedback, channels } = useCreator();
  const topFollowers = topFollowersFor(channels);
  const [picked, setPicked] = useState<string[]>(
    topFollowers.slice(0, 4).map((f) => f.id),
  );
  const notify = useToast();
  const sent = shared[r.id];
  const received = feedback[r.id] || [];
  useEffect(() => {
    if (!sent || received.length >= sent.length) return;
    const pending = topFollowers.filter(
      (f) =>
        sent.includes(f.id) && !received.some((x) => x.followerId === f.id),
    );
    return creatorApi.requestFeedback(r.id, pending, (f) =>
      addFeedback(r.id, f),
    );
  }, [sent]);
  const avg = received.length
    ? received.reduce((s, f) => s + f.rating, 0) / received.length
    : 0;

  return (
    <section className="bz-sec">
      <div className="row between">
        <h3>Ask your top followers</h3>
        {received.length > 0 && (
          <span className="bz-rating">
            <Star size={13} aria-hidden="true" /> {avg.toFixed(1)} avg ·{" "}
            {received.length}/{sent?.length} replied
          </span>
        )}
      </div>
      {!sent ? (
        <>
          <ul className="bz-fans">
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
                  <span className="muted small">{f.segment}</span>
                </label>
              </li>
            ))}
          </ul>
          <Button
            disabled={!picked.length}
            onClick={() => {
              share(r.id, picked);
              notify(`Private link sent to ${picked.length} followers.`);
            }}
          >
            <Send size={14} /> Send to {picked.length} followers
          </Button>
        </>
      ) : (
        <ul className="bz-feedback" aria-live="polite">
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
                      <span
                        className="bz-stars"
                        aria-label={`${fb.rating} of 5`}
                      >
                        {"★".repeat(fb.rating)}
                        {"☆".repeat(5 - fb.rating)}
                      </span>
                      <p>{fb.text}</p>
                    </>
                  ) : (
                    <span className="muted small">Waiting for feedback…</span>
                  )}
                </li>
              );
            })}
        </ul>
      )}
    </section>
  );
}

function Details({ r }: { r: SandboxResult }) {
  const long = firstSentence(r.verdict) !== r.verdict;
  return (
    <details className="bz-more">
      <summary>Show details</summary>
      <div className="bz-more-body">
        {long && (
          <section className="bz-sec">
            <h3>Full read</h3>
            <p>{r.verdict}</p>
          </section>
        )}
        {r.premise && (
          <section className="bz-sec">
            <h3>Premise</h3>
            <p>{r.premise}</p>
          </section>
        )}
        {r.perception && (
          <section className="bz-sec">
            <h3>What people will think</h3>
            <ul className="bz-rows">
              {r.perception.map((p) => (
                <li key={p.opinion}>
                  <span className={`bz-pct ${p.tone}`}>{p.share}%</span>
                  <span>{p.opinion}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="bz-sec">
          <h3>Who it’s for</h3>
          <ul className="bz-rows">
            {r.targetAudience.map((t) => (
              <li key={t.name}>
                <span className="bz-pct">{t.fit}%</span>
                <span>
                  <strong>{t.name}</strong>
                  <span className="muted"> · {t.why}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="bz-sec">
          <h3>How your audience would react</h3>
          <ul className="bz-rows">
            {r.reactions.map((x) => (
              <li key={x.segment}>
                <span
                  className={`bz-pct ${x.score >= 0 ? "positive" : "negative"}`}
                >
                  {x.score > 0 ? "+" : ""}
                  {x.score}
                </span>
                <span>
                  <strong>{x.segment}</strong>
                  <q className="muted">{x.quote}</q>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="bz-sec">
          <h3>Gain and risk</h3>
          <ul className="bz-rows">
            {r.gains.map((g) => (
              <li key={g.segment}>
                <span className="bz-pct positive" aria-label="Gain">
                  ↑
                </span>
                <span>
                  <strong>{g.segment}</strong>{" "}
                  <span className="cr-up">{g.size}</span>
                </span>
              </li>
            ))}
            {r.risks.map((g) => (
              <li key={g.segment}>
                <span className="bz-pct negative" aria-label="Risk">
                  ↓
                </span>
                <span>
                  <strong>{g.segment}</strong>{" "}
                  <span className="cr-down">{g.size}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        {r.moments.length > 0 && (
          <section className="bz-sec">
            <h3>Moments that matter</h3>
            <ul className="bz-rows">
              {r.moments.map((m) => (
                <li key={m.time}>
                  <code>{m.time}</code>
                  <span>{m.note}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {r.mode !== "concept" && <Fans r={r} />}
      </div>
    </details>
  );
}

function Hero({
  a,
  word,
  tone,
  score,
  verdict,
  meta,
}: {
  a: SandboxAnalysis;
  word: string;
  tone: Verdict;
  score?: number;
  verdict: string;
  meta: string;
}) {
  const mode = a.mode ?? "video";
  const thumb = a.thumbnail ?? a.legacy?.thumbnail;
  const img = <img src={thumb} alt={`Thumbnail of ${a.source.name}`} />;
  return (
    <div className={`bz-hero ${tone}`}>
      {thumb && (
        <div className="bz-thumb">
          {mode === "video" && a.source.url ? (
            <a href={a.source.url} target="_blank" rel="noreferrer">
              {img}
              <span className="bz-badge">
                <Lock size={11} aria-hidden="true" /> Unlisted
              </span>
            </a>
          ) : (
            <>
              {img}
              <span className="bz-badge">
                {mode === "concept" ? "Concept" : "Video file"}
              </span>
            </>
          )}
        </div>
      )}
      <div className="bz-verdict">
        <span className="bz-label">Verdict</span>
        <strong className="bz-word">{word}</strong>
        <p>{firstSentence(verdict)}</p>
        <span className="small muted">{meta}</span>
      </div>
      {score !== undefined && <ScoreRing score={score} tone={tone} />}
    </div>
  );
}

function Todo({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <section className="bz-todo">
      <h2>{title}</h2>
      <ol>
        {items.slice(0, 3).map((s) => (
          <li key={s}>
            <Check size={14} aria-hidden="true" />
            {s}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Details of a real (LLM) analysis: only what the model returned. */
function LlmDetails({ a }: { a: SandboxAnalysis }) {
  const rows = (title: string, items: { key: string; text: string }[]) =>
    items.length > 0 && (
      <section className="bz-sec">
        <h3>{title}</h3>
        <ul className="bz-rows">
          {items.map((x) => (
            <li key={x.key}>
              <span>
                <strong>{x.key}</strong>
                {x.text !== x.key && <span className="muted"> · {x.text}</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>
    );
  return (
    <details className="bz-more">
      <summary>Show details</summary>
      <div className="bz-more-body">
        <section className="bz-sec">
          <h3>Full read</h3>
          <p>{a.summary}</p>
        </section>
        <section className="bz-sec">
          <h3>Opening hook</h3>
          <p>
            <strong>{a.hook.verdict}</strong>{" "}
            <span className="muted">{a.hook.detail}</span>
          </p>
        </section>
        {a.media && (
          <section className="bz-sec">
            <h3>What Gemini saw and heard</h3>
            <ul className="bz-rows">
              <li>
                <span>
                  <strong>Pacing & narrative</strong>
                  <span className="muted"> · {a.media.pacing}</span>
                </span>
              </li>
              {a.media.visual && (
                <li>
                  <span>
                    <strong>Visual</strong>
                    <span className="muted"> · {a.media.visual}</span>
                  </span>
                </li>
              )}
              {a.media.audio && (
                <li>
                  <span>
                    <strong>Audible</strong>
                    <span className="muted"> · {a.media.audio}</span>
                  </span>
                </li>
              )}
              <li>
                <span>
                  <strong>Audio origin</strong>
                  <span className="muted">
                    {" "}
                    · {audioOrigin(a.media.audioProvenance)}
                  </span>
                </span>
              </li>
            </ul>
          </section>
        )}
        {a.observations.length > 0 && (
          <section className="bz-sec">
            <h3>Moments that matter</h3>
            <ul className="bz-rows">
              {a.observations.map((o) => (
                <li key={o.id}>
                  <code>{o.untimed ? "—" : mmss(o.start)}</code>
                  <span>
                    <strong>{o.title}</strong>
                    {o.title !== o.detail && (
                      <span className="muted"> · {o.detail}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {rows(
          "Your audience",
          a.audience.existing.map((x) => ({
            key: Number.isFinite(x.fit)
              ? `${x.segment} (${x.fit}% fit)`
              : x.segment,
            text: x.note,
          })),
        )}
        {rows(
          "Could expand to",
          a.audience.expansion.map((x) => ({
            key: x.segment,
            text: x.rationale,
          })),
        )}
        {rows(
          "Possible mismatch",
          a.audience.mismatch.map((x) => ({
            key: x.segment,
            text: x.rationale,
          })),
        )}
        {rows(
          "Comparable work",
          a.competitive.map((c) => ({ key: c.title, text: c.note })),
        )}
      </div>
    </details>
  );
}

const strategyTone = {
  publish: "publish",
  revise: "fix",
  rethink: "hold",
} as const;
function Result({ a }: { a: SandboxAnalysis }) {
  const r = a.legacy;
  const mode = a.mode ?? "video";
  const s = a.strategy;
  const score = r?.score ?? a.score;
  const tone = s
    ? strategyTone[s.verdict.label]
    : score === undefined
      ? "fix"
      : verdictFor(score);
  const word = s || score !== undefined ? verdictLabel[mode][tone] : "Review";
  const todo = tone === "publish" ? "Before you go" : "Fix these first";
  return (
    <section className="bz-result" aria-label="Result">
      <div className="bz-source small muted">
        <ProvenanceTag p={a.provenance === "demo" ? "demo" : "estimate"} />
        {a.model && <span>{a.model}</span>}
        {a.savedAt && (
          <span className="st-saved">
            Previously generated · {new Date(a.savedAt).toLocaleString()} ·
            reopened without a new AI request
          </span>
        )}
      </div>
      {a.demoMedia ? (
        <DemoMedia media={a.demoMedia} />
      ) : (
        a.source.assetId &&
        a.provenance !== "demo" && <AssetPreview assetId={a.source.assetId} />
      )}
      {a.strategyError && (
        <p className="small muted" role="status">
          <strong>Strategy step unavailable:</strong> {a.strategyError} Showing
          Gemini&apos;s observations only.
        </p>
      )}
      {!r && a.warnings && a.warnings.length > 0 && (
        <p className="small muted" role="status">
          <strong>Not checked:</strong> {a.warnings.join(" ")}
        </p>
      )}
      <Hero
        a={a}
        word={word}
        tone={tone}
        score={score}
        verdict={r?.verdict ?? s?.verdict.headline ?? a.summary}
        meta={
          r
            ? `${a.source.name} · est. first-week views ${compact(r.predictedViews[0])}–${compact(r.predictedViews[1])}`
            : s
              ? `${a.source.name} · score is an AI assessment of readiness, not measured performance`
              : a.source.name
        }
      />
      {r?.keyMetrics && (
        <ul className="bz-metrics">
          {r.keyMetrics.map((m) => (
            <li key={m.label}>
              <span className="bz-label">{m.label}</span>
              <strong>{m.value}</strong>
              <span className="small muted">{m.hint}</span>
            </li>
          ))}
        </ul>
      )}
      {s ? (
        <StrategyVerdict s={s} />
      ) : (
        <Todo
          title={todo}
          items={r?.suggestions ?? a.recommendations.map((x) => x.action)}
        />
      )}
      {r ? <Details r={{ ...r, id: a.id, mode }} /> : <LlmDetails a={a} />}
    </section>
  );
}

type Media = {
  kind: "image" | "video";
  url: string;
  name: string;
  size: number;
  file: File;
};

/** One frame of a local video, as a data URL (undefined if it can't decode). */
function captureFrame(url: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    const done = (d?: string) => {
      v.removeAttribute("src");
      resolve(d);
    };
    const timer = setTimeout(() => done(), 4000);
    v.muted = true;
    v.preload = "auto";
    v.onerror = () => {
      clearTimeout(timer);
      done();
    };
    v.onloadeddata = () => {
      v.currentTime = Math.min(0.5, (v.duration || 1) / 2);
    };
    v.onseeked = () => {
      clearTimeout(timer);
      try {
        const c = document.createElement("canvas");
        c.width = 640;
        c.height =
          Math.round((640 * v.videoHeight) / (v.videoWidth || 1)) || 360;
        c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
        done(c.toDataURL("image/jpeg", 0.8));
      } catch {
        done();
      }
    };
    v.src = url;
  });
}

/** Media picker: an MP4, an image, or a pasted link. */
function Dropzone({
  value,
  link,
  onPick,
  onLink,
  onError,
  disabled,
}: {
  value: Media | null;
  link: string;
  onPick: (v: Media | null) => void;
  onLink: (url: string) => void;
  onError: (msg: string) => void;
  disabled: boolean;
}) {
  const [over, setOver] = useState(false);
  const isUrl = (t: string) => /^https?:\/\/\S+\.\S+$/.test(t.trim());
  // A link can be pasted anywhere on the page (outside text fields) or dropped in.
  useEffect(() => {
    if (disabled) return;
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.("input, textarea, [contenteditable]")) return;
      const text = e.clipboardData?.getData("text") ?? "";
      if (isUrl(text)) {
        onError("");
        onLink(text.trim());
      }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [disabled, onLink, onError]);
  function take(file?: File) {
    if (!file) return;
    const video = VIDEO_TYPES.includes(file.type);
    if (!video && !IMAGE_TYPES.includes(file.type))
      return onError("Use an MP4 video or a PNG, JPG or WebP image.");
    if (file.size > (video ? MAX_VIDEO_MB : MAX_IMAGE_MB) * 1024 * 1024)
      return onError(
        `That file is too large (max ${video ? MAX_VIDEO_MB : MAX_IMAGE_MB} MB).`,
      );
    onError("");
    if (video)
      return onPick({
        kind: "video",
        url: URL.createObjectURL(file),
        name: file.name,
        size: file.size,
        file,
      });
    const reader = new FileReader();
    reader.onerror = () => onError("Could not read that image. Try another.");
    reader.onload = () =>
      onPick({
        kind: "image",
        url: String(reader.result),
        name: file.name,
        size: file.size,
        file,
      });
    reader.readAsDataURL(file);
  }
  return (
    <div className="field-label bz-field">
      <span id="bz-media-label">Video or image</span>
      <div
        className={`bz-drop${over ? " over" : ""}${value ? " has" : ""}${!value && link ? " link" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (disabled) return;
          const file = e.dataTransfer.files[0];
          if (file) return take(file);
          const text =
            e.dataTransfer.getData("text/uri-list") ||
            e.dataTransfer.getData("text/plain");
          if (isUrl(text.split("\n")[0])) {
            onError("");
            onLink(text.split("\n")[0].trim());
          }
        }}
      >
        {value ? (
          <>
            {value.kind === "video" ? (
              <video
                src={value.url}
                controls
                muted
                aria-label="Video preview"
              />
            ) : (
              <img src={value.url} alt="Thumbnail preview" />
            )}
            <button
              type="button"
              className="bz-drop-clear"
              aria-label="Remove file"
              disabled={disabled}
              onClick={() => onPick(null)}
            >
              <X size={14} />
            </button>
          </>
        ) : link ? (
          <div className="bz-link">
            <Link2 size={16} aria-hidden="true" />
            <a href={link} target="_blank" rel="noreferrer">
              {link}
            </a>
            <button
              type="button"
              className="bz-link-clear"
              aria-label="Remove link"
              disabled={disabled}
              onClick={() => onLink("")}
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <label>
            <input
              type="file"
              accept={[...VIDEO_TYPES, ...IMAGE_TYPES].join(",")}
              aria-labelledby="bz-media-label"
              disabled={disabled}
              onChange={(e) => {
                take(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <ImagePlus size={22} aria-hidden="true" />
            <span>
              <strong>Drop an MP4 or a thumbnail</strong>, click to browse, or
              paste a link
            </span>
            <span className="small muted">
              MP4 up to 250 MB · PNG, JPG or WebP up to 10 MB
            </span>
          </label>
        )}
      </div>
    </div>
  );
}

export default function Buzz() {
  const { analyses, setAnalyses, channels } = useCreator();
  const key = useCreator((s) => s.key);
  const mode = useMode((s) => s.mode);
  const selly = mode === "demo" && isSellyChannels(channels);
  // Selly's form comes pre-filled with the “Fugiți de acasă” pilot link;
  // nothing is analysed until the user runs the test.
  const [link, setLink] = useState(selly ? sellyPilotLink : "");
  const [media, setMedia] = useState<Media | null>(null);
  const [ideaOnly, setIdeaOnly] = useState(false);
  const [title, setTitle] = useState(selly ? sellyPilotTitle : "");
  const origin = new URLSearchParams(location.hash.split("?")[1]).get("from");
  const originPost = origin?.startsWith("post:")
    ? useCreator.getState().posts.find((p) => p.id === origin.slice(5))
    : null;
  const originTip = origin?.startsWith("action:")
    ? useCreator.getState().overview?.tips[Number(origin.slice(7))]
    : null;
  const [desc, setDesc] = useState(
    originPost?.summary ?? originTip?.detail ?? "",
  );
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!stage.current || reducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".ns-studio .page-header",
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" },
      );
      gsap.fromTo(
        ".ns-studio-sidebar",
        { opacity: 0, x: 12 },
        { opacity: 1, x: 0, duration: 0.5, delay: 0.1, ease: "power3.out" },
      );
    }, stage);
    return () => ctx.revert();
  }, []);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const [error, setError] = useState("");
  const [failure, setFailure] = useState<ReturnType<
    typeof describeError
  > | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const [openId, setOpenId] = useState<string | null>(analyses[0]?.id ?? null);
  // LIVE: reopen this talent's saved analyses from the server. No AI request.
  useEffect(() => {
    if (mode !== "live" || !channels.length) return;
    const ctl = new AbortController();
    savedStudioAnalyses(channels, ctl.signal)
      .then((saved) => {
        if (useCreator.getState().channels !== channels) return;
        const tid = talentIdFromChannels(channels);
        setAnalyses((list) => [
          ...list,
          ...saved
            .filter((x) => !list.some((y) => y.id === x.id))
            .map((x) => ({ ...x, talentId: tid })),
        ]);
        setOpenId((id) => id ?? saved[0]?.id ?? null);
      })
      .catch(() => {
        /* Saved history is optional; the form still works. */
      });
    return () => ctl.abort();
  }, [mode, channels, setAnalyses]);
  // DEMO roster: reopen only real saved analyses shipped for this artist.
  const rosterArtist = mode === "demo" ? artistOf(channels) : null;
  const brief = useBrief();
  useEffect(() => {
    if (rosterArtist !== antoniaSaved.artistId) return;
    const tid = talentIdFromChannels(channels);
    const saved = antoniaSaved.analyses.map((x) => ({
      ...fromSaved(x as unknown as Parameters<typeof fromSaved>[0], channels),
      talentId: tid,
      demoMedia: (x as { media?: SandboxAnalysis["demoMedia"] }).media,
    }));
    setAnalyses((list) => [
      ...list,
      ...saved.filter((x) => !list.some((y) => y.id === x.id)),
    ]);
    setOpenId((id) => id ?? saved[0]?.id ?? null);
  }, [rosterArtist, channels, setAnalyses]);
  const open = analyses.find((a) => a.id === openId);
  // Comparison: only this talent's analyses that carry a Studio strategy.
  const talentId = talentIdFromChannels(channels);
  const comparable = analyses.filter(
    (a) => a.strategy && a.talentId === talentId,
  );
  const [pair, setPair] = useState<[string?, string?]>([]);
  const [comparing, setComparing] = useState(false);
  const pairA = comparable.find((a) => a.id === pair[0]);
  const pairB = comparable.find((a) => a.id === pair[1]);
  const resultRef = useRef<HTMLDivElement>(null);
  const idea = media?.kind === "image" || ideaOnly;

  function pick(m: Media | null) {
    if (media?.kind === "video") URL.revokeObjectURL(media.url);
    setMedia(m);
    if (m) {
      setIdeaOnly(false);
      setLink("");
      if (title === sellyPilotTitle) setTitle("");
    }
  }

  function show(a: SandboxAnalysis) {
    setAnalyses((list) => [a, ...list]);
    setOpenId(a.id);
    setTimeout(
      () =>
        resultRef.current?.scrollIntoView({
          behavior: reducedMotion() ? "auto" : "smooth",
          block: "center",
        }),
      60,
    );
  }

  async function run(e: React.FormEvent) {
    e.preventDefault();
    if (rosterArtist)
      return setError(
        "This demo shows the prewritten creative brief and saved analyses only. Switch to LIVE to analyse a new video.",
      );
    const url = link.trim();
    if (!media && !url && !ideaOnly)
      return setError("Add an MP4, a thumbnail, or paste a link.");
    if (!media && !ideaOnly && !/^https?:\/\/\S+\.\S+/.test(url))
      return setError(
        "Paste a full link, e.g. an unlisted YouTube or private Drive link.",
      );
    // A thumbnail means the video is not filmed yet, so the idea must be told.
    if (idea && !title.trim()) return setError("Give the video a title.");
    if (idea && desc.trim().length < MIN_DESCRIPTION)
      return setError(
        `Explain the idea in at least ${MIN_DESCRIPTION} characters.`,
      );
    setError("");
    setFailure(null);
    setRunning(true);
    abort.current = new AbortController();
    try {
      const image = media?.kind === "image";
      const video = media?.kind === "video";
      const name =
        title.trim() || (media ? media.name.replace(/\.[^.]+$/, "") : url);
      const thumbnail = image
        ? media.url
        : video
          ? await captureFrame(media.url)
          : undefined;
      const yt = !media ? youTubeId(url) : null;
      // DEMO never reaches a paid model: fixtures only.
      const adapter = mode === "live" ? creatorAdapter() : demoCreatorAdapter;
      const a = await adapter.analyzeMedia(
        {
          file: video ? media.file : undefined,
          link: media || ideaOnly ? undefined : url,
          concept: image
            ? { thumbnail: media.url, fileKey: `${media.name}:${media.size}` }
            : ideaOnly
              ? { thumbnail: "", fileKey: `idea:${name}:${desc.trim()}` }
              : undefined,
          name,
          objective: desc.trim(),
          context: desc.trim(),
          channels,
        },
        setProgress,
        abort.current.signal,
      );
      // Drop results that finish after a session or mode switch.
      if (
        useCreator.getState().key !== key ||
        useCreator.getState().channels !== channels
      )
        return;
      setComparing(false);
      show({
        ...a,
        talentId: talentIdFromChannels(channels),
        mode: idea ? "concept" : "video",
        thumbnail:
          thumbnail ??
          (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : undefined),
      });
      pick(null);
      setLink("");
      setTitle("");
      setDesc("");
      setIdeaOnly(false);
    } catch (err) {
      const e = err as { name?: string; kind?: string };
      if (e.name !== "AbortError" && e.kind !== "aborted")
        setFailure(describeError(err));
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }

  return (
    <div className="bz-page ns-studio" ref={stage}>
      <PageHeader
        eyebrow="Workspace / Studio"
        title="Test it before the world sees it."
        subtitle="Video, thumbnail or idea. A clearer next move, before you publish."
      ></PageHeader>
      {brief && (
        <BriefPanel title={brief.studio.title}>
          <span className="ns-tag">Creative brief · not an analysis</span>
          <p className="ns-editorial">{brief.studio.objective}</p>
          <BriefRow
            label="Proposed experiment"
            text={brief.studio.variantPlan}
          />
          <BriefRow
            label="Review criteria"
            text={brief.studio.reviewCriteria.join(" · ")}
          />
          <BriefRow label="Measure" text={brief.studio.measurementPlan} />
          <BriefRow label="Note" text={brief.studio.note} />
        </BriefPanel>
      )}

      <form className="bz-card" onSubmit={run} ref={form} noValidate>
        {(originPost || originTip) && (
          <div className="ns-studio-context">
            <small>
              From {originPost ? "Content" : "Overview · recommended action"}
            </small>
            <h3>{originPost?.title ?? originTip?.title}</h3>
            <p>{originPost?.summary ?? originTip?.detail}</p>
            <a
              className="text-link"
              href={workspaceHref(
                originPost
                  ? `artist/content/${originPost.id}`
                  : "artist/overview/growth-strategy",
              )}
            >
              Back to evidence ↗
            </a>
          </div>
        )}
        <h2 className="bz-card-title">
          {idea ? "Test a concept" : "Analyse a video or thumbnail"}
        </h2>
        <div className="ns-studio-input-modes">
          <button
            type="button"
            aria-pressed={!ideaOnly}
            disabled={running}
            onClick={() => setIdeaOnly(false)}
          >
            Video or thumbnail
          </button>
          <button
            type="button"
            aria-pressed={ideaOnly}
            disabled={running}
            onClick={() => {
              pick(null);
              setLink("");
              setTitle("");
              setIdeaOnly(true);
            }}
          >
            Write an idea
          </button>
        </div>
        {!ideaOnly && (
          <Dropzone
            value={media}
            link={link}
            onLink={(u) => {
              pick(null);
              setLink(u);
            }}
            onPick={pick}
            onError={setError}
            disabled={running}
          />
        )}
        {ideaOnly && (
          <p className="ns-source-note">
            Text concept analysis. Add a title and describe the idea; no video
            or thumbnail is evaluated.
          </p>
        )}
        <label className="field-label bz-field">
          Title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
            placeholder="The title you would post"
            disabled={running}
          />
        </label>
        <label className="field-label bz-field">
          Describe your idea
          <textarea
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            rows={6}
            placeholder={
              idea
                ? "This video is not made yet. Explain the idea: what happens, who is in it, the twist or ending, and why people would watch."
                : "Optional for a finished clip. For a thumbnail, explain what the video will be."
            }
            disabled={running}
          />
        </label>
        {error && (
          <p className="cr-error bz-error" role="alert">
            {error}
          </p>
        )}
        {failure && (
          <ErrorState
            title={failure.title}
            message={failure.message}
            onRetry={
              failure.retryable
                ? () => form.current?.requestSubmit()
                : undefined
            }
            retryLabel="Retry analysis"
            compact
          />
        )}
        {running ? (
          <motion.div
            className="ns-running"
            role="status"
            aria-live="polite"
            initial={reducedMotion() ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="ns-running-heading">
              <span className="ns-running-orb" /> Reading the creative
            </div>
            {progress?.simulated ? (
              <Steps
                steps={idea ? conceptSteps : sandboxSteps}
                current={progress.step}
              />
            ) : (
              <p>{progress?.label ?? "Starting"}…</p>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => abort.current?.abort()}
            >
              Cancel
            </Button>
          </motion.div>
        ) : (
          <>
            <Button variant="primary" type="submit">
              Test it
            </Button>
            <p className="small muted">
              {mode === "live"
                ? "Gemini watches and listens to the video; Claude turns its observations into a verdict for this talent. Results are AI estimates."
                : rosterArtist
                  ? "Demo roster: shows saved analyses and the prewritten creative brief only. New verdicts require LIVE. No AI request is made."
                  : "DEMO returns a sample analysis. No AI request is made."}
            </p>
          </>
        )}
      </form>

      <aside className="ns-studio-sidebar">
        <h2>In this session</h2>
        {analyses.length === 0 && (
          <p>
            Your experiments will appear here. Run an analysis to start building
            a creative point of view.
          </p>
        )}
        {analyses.length > 0 && (
          <nav className="bz-recent" aria-label="Recent tests">
            <span className="bz-label">Recent</span>
            {analyses.map((a) => (
              <button
                key={a.id}
                className={a.id === open?.id ? "active" : ""}
                aria-current={a.id === open?.id ? "true" : undefined}
                onClick={() => {
                  setComparing(false);
                  setOpenId(a.id);
                }}
              >
                <strong>{a.legacy?.score ?? a.score ?? "–"}</strong>
                <span>{a.source.name}</span>
                <span className="small muted">
                  {a.savedAt ? "Saved · " : ""}
                  {ago(a.createdAt)}
                </span>
              </button>
            ))}
          </nav>
        )}

        <p>
          {mode === "live"
            ? "LIVE analyses are saved per talent and reopen without a new AI request."
            : "Analysis history stays in this session."}{" "}
          AI verdicts are estimates; audience testing supplies measured
          feedback.
        </p>
        <AudienceTests />
        {comparable.length > 1 && (
          <div className="ns-variant-comparison">
            <h2>Compare variants</h2>
            <p>
              Two saved analyses of this talent, side by side. An AI assessment,
              not an audience A/B test.
            </p>
            {(["A", "B"] as const).map((v, i) => (
              <label className="field-label" key={v}>
                Variant {v}
                <select
                  value={pair[i] ?? ""}
                  onChange={(e) =>
                    setPair((p) =>
                      i ? [p[0], e.target.value] : [e.target.value, p[1]],
                    )
                  }
                >
                  <option value="">Choose an analysis</option>
                  {comparable.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.source.name} · {x.strategy!.verdict.aiScore}/100 ·{" "}
                      {new Date(x.createdAt).toLocaleDateString()}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <Button
              type="button"
              disabled={!pairA || !pairB || pairA === pairB}
              onClick={() => {
                setComparing(true);
                setTimeout(
                  () =>
                    resultRef.current?.scrollIntoView({
                      behavior: reducedMotion() ? "auto" : "smooth",
                      block: "start",
                    }),
                  60,
                );
              }}
            >
              Compare A and B
            </Button>
          </div>
        )}
      </aside>
      <div ref={resultRef} className="bz-anchor">
        <AnimatePresence mode="wait">
          {comparing && pairA && pairB ? (
            <StudioCompare
              key={`${pairA.id}:${pairB.id}`}
              a={pairA}
              b={pairB}
              onClose={() => setComparing(false)}
            />
          ) : (
            open && (
              <motion.div
                key={open.id}
                initial={
                  reducedMotion()
                    ? false
                    : { opacity: 0, y: 16, filter: "blur(5px)" }
                }
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                <Result a={open} />
              </motion.div>
            )
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
