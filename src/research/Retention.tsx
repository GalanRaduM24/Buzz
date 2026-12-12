import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Download,
  Info,
  Maximize,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  Button,
  DemoLabel,
  Empty,
  IconButton,
  PageHeader,
  Select,
} from "../components/ui";
import { useResearch, go } from "./state";
import { retentionFixture, retentionEvents } from "./retentionData";
import { resultVariants } from "./fixtures";
import { downloadJson } from "../lib/store";
import { spring } from "../lib/motion";
const colors = [
  "var(--buzz-violet-text)",
  "var(--buzz-green)",
  "var(--buzz-lavender)",
];
export default function Retention({ id = "after-hours" }: { id?: string }) {
  const experiment = useResearch((s) => s.experiments.find((e) => e.id === id));
  const [variant, setVariant] = useState(0);
  const [segment, setSegment] = useState<"all" | "indie">("all");
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(11);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [compare, setCompare] = useState(true);
  const [hover, setHover] = useState<number | null>(null);
  const [eventIndex, setEventIndex] = useState(1);
  const [advisor, setAdvisor] = useState(true);
  const [prompt, setPrompt] = useState("Why do viewers leave?");
  const [asked, setAsked] = useState(false);
  const [error, setError] = useState(false);
  const [metric, setMetric] = useState("Listening intent");
  const video = useRef<HTMLVideoElement>(null);
  const data = retentionFixture[segment];
  const event = retentionEvents[eventIndex];
  const n = data.n[variant];
  const counts = data.counts[variant];
  function seek(t: number) {
    const next = Math.max(0, Math.min(duration, t));
    if (video.current) video.current.currentTime = next;
    setTime(next);
  }
  function selectEvent(i: number) {
    setEventIndex(i);
    setAdvisor(true);
    seek(retentionEvents[i].time);
  }
  async function toggle() {
    if (!video.current) return;
    if (playing) video.current.pause();
    else
      try {
        await video.current.play();
      } catch {
        setError(true);
      }
  }
  function choose(i: number) {
    setVariant(i);
    setPlaying(false);
    setTime(0);
    setError(false);
  }
  if (!experiment)
    return (
      <Empty
        title="This experiment isn’t in your workspace."
        description="Choose a saved experiment to inspect its research."
      >
        <Button onClick={() => go("artist/experiments")}>
          All experiments
        </Button>
      </Empty>
    );
  // Synthetic analytics exist only for the After Hours example; never show
  // its statistics under another experiment.
  const hasAnalytics = experiment.id === "after-hours";
  if (experiment.valid === 0 || !hasAnalytics)
    return (
      <>
        <PageHeader
          eyebrow="BUZZ / RESEARCH"
          title={experiment.title}
          subtitle={
            experiment.valid === 0
              ? "Your demo configuration is ready. Awaiting audience observations."
              : "Analytics not supplied for this experiment."
          }
        >
          <Button onClick={() => go("artist/audience")}>
            Invite participants
            <Users size={14} />
          </Button>
        </PageHeader>
        <Empty
          title="Good research takes real responses."
          description={
            experiment.valid === 0
              ? "No observations have been supplied for this experiment. Recruitment, validation, and analytics need the backend APIs."
              : `${experiment.valid} responses are recorded, but no analytics have been supplied for this experiment yet.`
          }
        >
          <Button onClick={() => go("artist/results/after-hours")}>
            Explore the synthetic research example
            <ArrowRight size={14} />
          </Button>
        </Empty>
      </>
    );
  const pathFor = (arr: number[], total: number) =>
    arr
      .map(
        (c, t) => `${t ? "L" : "M"}${50 + t * 50},${185 - (c / total) * 145}`,
      )
      .join(" ");
  return (
    <>
      <button className="back-link" onClick={() => go("artist/experiments")}>
        <ArrowLeft size={13} />
        All experiments
      </button>
      <PageHeader
        eyebrow="BUZZ / AUDIENCE INTELLIGENCE"
        title={experiment.title}
        subtitle="A closer look at what holds attention—and what might not."
      >
        <Button onClick={() => go("artist/quality")}>
          <ShieldCheck size={14} />
          Quality review
        </Button>
        <Button
          onClick={() =>
            downloadJson(
              {
                source: "synthetic",
                sample: 120,
                retention: retentionFixture,
                variants: resultVariants,
              },
              "buzz-synthetic-research.json",
            )
          }
        >
          <Download size={14} />
          Export data
        </Button>
      </PageHeader>
      <div className="results-context">
        <div className="row">
          <span className="research-status">
            <span className="status-dot" />
            Collecting
          </span>
          <span>120 validated / 132 submitted</span>
          <span>8 pending · 4 excluded</span>
        </div>
        <DemoLabel>
          Synthetic data · preliminary · significance not established
        </DemoLabel>
      </div>
      <div className="results-topline">
        <div>
          <span>LISTENING INTENT</span>
          <strong>
            58.3<small>%</small>
          </strong>
          <span>70 yes / 120 validated</span>
        </div>
        <div>
          <span>AVERAGE WATCH TIME</span>
          <strong>
            {data.average[variant]}
            <small>s</small>
          </strong>
          <span>
            Variant {String.fromCharCode(65 + variant)} · n={n} · 11s clip
          </span>
        </div>
        <div>
          <span>COMPLETION RATE</span>
          <strong>
            {Math.round((counts[11] / n) * 100)}
            <small>%</small>
          </strong>
          <span>
            {counts[11]} completions / {n} viewers
          </span>
        </div>
        <div>
          <span>REPLAYED THE CREATIVE</span>
          <strong>
            {data.replays[variant]}
            <small> / {n}</small>
          </strong>
          <span>Unique replaying participants</span>
        </div>
      </div>
      <section className="retention-workspace">
        <div className="retention-heading">
          <div>
            <span className="eyebrow accent">ATTENTION, SECOND BY SECOND</span>
            <h2>Find the moment that matters.</h2>
          </div>
          <Select
            aria-label="Audience segment"
            value={segment}
            onChange={(e) => {
              setSegment(e.target.value as "all" | "indie");
              setHover(null);
            }}
          >
            <option value="all">All eligible listeners · n=120</option>
            <option value="indie">Indie listeners · n=71</option>
          </Select>
        </div>
        <div className="retention-body">
          <div className="retention-media">
            <div className="retention-video">
              <video
                key={variant}
                ref={video}
                src={
                  experiment.variants[variant]?.src || "/media/performance.mp4"
                }
                playsInline
                muted={muted}
                onLoadedMetadata={() => {
                  const d = video.current!.duration;
                  if (Number.isFinite(d)) setDuration(d);
                }}
                onTimeUpdate={() => setTime(video.current!.currentTime)}
                onPlay={() => setPlaying(true)}
                onPause={() => setPlaying(false)}
                onError={() => setError(true)}
              />
              <span className="video-variant-label">
                {String.fromCharCode(65 + variant)} /{" "}
                {resultVariants[variant].name}
              </span>
              <span className="video-demo-label">LICENSED DEMO FOOTAGE</span>
              {!playing && !error && (
                <button
                  className="retention-play"
                  aria-label="Play research video"
                  onClick={() => void toggle()}
                >
                  <Play size={23} fill="currentColor" />
                </button>
              )}
              {error && (
                <div className="media-error">
                  <p>Media preview unavailable</p>
                  <Button
                    onClick={() => {
                      setError(false);
                      video.current?.load();
                    }}
                  >
                    Retry
                  </Button>
                </div>
              )}
              <div className="retention-video-caption">
                After
                <br />
                <em>Hours.</em>
              </div>
            </div>
            <div className="research-player-controls">
              <IconButton
                aria-label={
                  playing ? "Pause research video" : "Play research video"
                }
                onClick={() => void toggle()}
              >
                {playing ? <Pause size={15} /> : <Play size={15} />}
              </IconButton>
              <span>
                {time.toFixed(1)} <small>/ {duration.toFixed(1)}s</small>
              </span>
              <IconButton
                aria-label="Replay research video"
                onClick={() => {
                  seek(0);
                  void video.current?.play();
                }}
              >
                <RotateCcw size={14} />
              </IconButton>
              <IconButton
                aria-label={
                  muted ? "Unmute research video" : "Mute research video"
                }
                onClick={() => setMuted(!muted)}
              >
                {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              </IconButton>
              <IconButton
                aria-label="Fullscreen research video"
                onClick={() => void video.current?.requestFullscreen()}
              >
                <Maximize size={14} />
              </IconButton>
            </div>
            <input
              aria-label="Research video timeline"
              type="range"
              min={0}
              max={duration}
              step=".05"
              value={time}
              onChange={(e) => seek(Number(e.target.value))}
            />
          </div>
          <div className="retention-analysis">
            <div className="row between">
              <div className="variant-switch">
                {resultVariants.map((v, i) => (
                  <button
                    key={v.name}
                    className={variant === i ? "active" : ""}
                    onClick={() => choose(i)}
                  >
                    <i style={{ background: colors[i] }} />
                    {String.fromCharCode(65 + i)}
                    <span>{v.name}</span>
                    {variant === i && (
                      <motion.b layoutId="variant-tab" transition={spring} />
                    )}
                  </button>
                ))}
              </div>
              <label className="compare-checkbox">
                <input
                  type="checkbox"
                  checked={compare}
                  onChange={(e) => setCompare(e.target.checked)}
                />
                Compare
              </label>
            </div>
            <div
              className="retention-chart"
              onMouseLeave={() => setHover(null)}
            >
              <svg
                viewBox="0 0 640 230"
                role="group"
                aria-label={`Retention over 11 seconds, variant ${String.fromCharCode(65 + variant)}, ${n} synthetic viewers. Use the timestamp controls to seek.`}
              >
                {[0, 25, 50, 75, 100].map((v) => (
                  <g key={v}>
                    <line
                      x1="50"
                      x2="600"
                      y1={185 - v * 1.45}
                      y2={185 - v * 1.45}
                      stroke="var(--buzz-rule)"
                      strokeDasharray="3 4"
                    />
                    <text
                      x="34"
                      y={189 - v * 1.45}
                      textAnchor="end"
                      className="chart-axis-label"
                    >
                      {v}%
                    </text>
                  </g>
                ))}
                {Array.from({ length: 12 }, (_, i) => (
                  <text
                    key={i}
                    x={50 + i * 50}
                    y="210"
                    textAnchor="middle"
                    className="chart-axis-label"
                  >
                    {i}s
                  </text>
                ))}
                {data.counts.map(
                  (arr, i) =>
                    (compare || i === variant) && (
                      <motion.path
                        key={i}
                        animate={{
                          d: pathFor(arr, data.n[i]),
                          opacity: i === variant ? 1 : 0.3,
                        }}
                        transition={spring}
                        fill="none"
                        stroke={colors[i]}
                        strokeWidth={i === variant ? 3 : 1.6}
                        strokeDasharray={i === variant ? "" : "4 4"}
                      />
                    ),
                )}
                <motion.line
                  animate={{
                    x1: 50 + Math.min(11, time) * 50,
                    x2: 50 + Math.min(11, time) * 50,
                  }}
                  transition={{ duration: 0.1 }}
                  y1="27"
                  y2="187"
                  stroke={colors[variant]}
                  strokeWidth="1"
                />
                <circle
                  cx={50 + Math.min(11, time) * 50}
                  cy={185 - (counts[Math.min(11, Math.floor(time))] / n) * 145}
                  r="4"
                  fill={colors[variant]}
                  stroke="var(--buzz-paper)"
                  strokeWidth="2"
                />
                {retentionEvents.map((e, i) => (
                  <g
                    key={e.time}
                    className="retention-event-dot"
                    role="button"
                    tabIndex={0}
                    aria-label={`Seek to ${e.time} seconds: ${e.type}`}
                    onClick={() => selectEvent(i)}
                    onKeyDown={(ev) => {
                      if (ev.key === "Enter" || ev.key === " ") {
                        ev.preventDefault();
                        selectEvent(i);
                      }
                    }}
                  >
                    <circle
                      cx={50 + e.time * 50}
                      cy={185 - (counts[e.time] / n) * 145}
                      r="7"
                      fill="var(--surface)"
                      stroke={colors[variant]}
                      strokeWidth="2"
                    />
                    <circle
                      cx={50 + e.time * 50}
                      cy={185 - (counts[e.time] / n) * 145}
                      r="2"
                      fill={colors[variant]}
                    />
                    <title>
                      {e.type} · {e.time}s
                    </title>
                  </g>
                ))}
                <rect
                  x="50"
                  y="25"
                  width="550"
                  height="160"
                  fill="transparent"
                  onMouseMove={(e) => {
                    const box = e.currentTarget.getBoundingClientRect();
                    setHover(
                      Math.max(
                        0,
                        Math.min(
                          11,
                          Math.round(((e.clientX - box.left) / box.width) * 11),
                        ),
                      ),
                    );
                  }}
                  onClick={() => {
                    if (hover !== null) {
                      seek(hover);
                      const idx = retentionEvents.findIndex(
                        (e) => e.time === hover,
                      );
                      if (idx >= 0) selectEvent(idx);
                    }
                  }}
                />
                {hover !== null && (
                  <g pointerEvents="none">
                    <line
                      x1={50 + hover * 50}
                      x2={50 + hover * 50}
                      y1="25"
                      y2="185"
                      stroke="var(--buzz-dark-muted)"
                      strokeDasharray="3 3"
                    />
                    <rect
                      x={Math.min(475, Math.max(50, hover * 50))}
                      y="5"
                      width="125"
                      height="24"
                      rx="3"
                      fill="var(--buzz-ink)"
                    />
                    <text
                      x={Math.min(475, Math.max(50, hover * 50)) + 62}
                      y="21"
                      textAnchor="middle"
                      fill="white"
                      fontSize="9"
                    >
                      {hover}s · {counts[hover]} / {n} remain
                    </text>
                  </g>
                )}
              </svg>
            </div>
            <div className="retention-chart-footer">
              <span>
                Click the curve to seek. Select a moment to inspect the
                evidence.
              </span>
              <span>
                n={n} · {data.label}
              </span>
            </div>
            <div className="retention-event-list">
              {retentionEvents.map((e, i) => (
                <button
                  key={e.time}
                  onClick={() => selectEvent(i)}
                  className={eventIndex === i ? "active" : ""}
                >
                  <span>{String(e.time).padStart(2, "0")}s</span>
                  <strong>{e.type}</strong>
                  <ArrowUpRight size={12} />
                </button>
              ))}
            </div>
            <div className="retention-sample-note">
              <Info size={12} />
              {segment === "all"
                ? "Early exits: 8/40 (A), 5/40 (B), 11/40 (C)."
                : "Early exits: 4/24 (A), 2/22 (B), 6/25 (C)."}{" "}
              Descriptive samples; no causal claim.
            </div>
          </div>
        </div>
        <motion.div layout className="research-advisor">
          <button
            className="advisor-toggle"
            aria-expanded={advisor}
            onClick={() => setAdvisor(!advisor)}
          >
            <span className="advisor-icon">
              <Sparkles size={17} />
            </span>
            <div>
              <span className="eyebrow">
                AI ADVISOR / DEMO · OVERALL SAMPLE · VARIANT A
              </span>
              <strong>{event.title}</strong>
            </div>
            <span className="advisor-time">{event.time}s</span>
            <ChevronDown
              size={16}
              style={{ transform: advisor ? "rotate(180deg)" : "none" }}
            />
          </button>
          <AnimatePresence initial={false}>
            {advisor && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={spring}
                className="advisor-expansion"
              >
                <div className="advisor-evidence-grid">
                  <div>
                    <span className="eyebrow">OBSERVED IN THE FIXTURE</span>
                    <p>{event.observation}</p>
                    <button
                      className="evidence-link"
                      onClick={() => seek(event.time)}
                    >
                      {event.evidence}
                      <ArrowUpRight size={12} />
                    </button>
                    <blockquote>{event.quote}</blockquote>
                    <span className="small muted">
                      {event.support} Qualitative fixture, associated with
                      variant A.
                    </span>
                  </div>
                  <div>
                    <span className="eyebrow">
                      POSSIBLE EXPLANATION / HYPOTHESIS
                    </span>
                    <p>{event.hypothesis}</p>
                    <span className="eyebrow accent">A NEXT STEP TO TEST</span>
                    <p>{event.recommendation}</p>
                    <span className="uncertainty-note">
                      <Info size={12} />
                      {event.confidence}. Intervals overlap.
                    </span>
                  </div>
                </div>
                <form
                  className="advisor-question"
                  onSubmit={(e) => {
                    e.preventDefault();
                    setAsked(true);
                  }}
                >
                  <MessageSquare size={15} />
                  <input
                    aria-label="Ask the research advisor"
                    value={prompt}
                    onChange={(e) => {
                      setPrompt(e.target.value);
                      setAsked(false);
                    }}
                    placeholder="Ask about these results…"
                    required
                  />
                  <Button type="submit">
                    <Send size={13} />
                    Ask demo advisor
                  </Button>
                </form>
                {asked && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    className="advisor-answer"
                  >
                    <DemoLabel>
                      Fixed demonstration answer · no AI request
                    </DemoLabel>
                    <p>
                      The sample is preliminary: 40 validated responses per
                      variant, with overlapping 95% Wilson intervals. Inspect
                      the retention event at {event.time}s and its associated
                      comments. The fixture supports a follow-up test, rather
                      than a confident winner.
                    </p>
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </section>
      <div className="research-comparison-grid">
        <section className="comparison-panel">
          <div className="row between">
            <h2>Which creative connects?</h2>
            <Select
              aria-label="Comparison metric"
              value={metric}
              onChange={(e) => setMetric(e.target.value)}
            >
              <option>Listening intent</option>
              <option>Sharing intent</option>
              <option>Completion rate</option>
            </Select>
          </div>
          <p className="small muted">
            All eligible listeners · 40 validated responses per variant ·
            Synthetic observations
          </p>
          {resultVariants.map((v, i) => {
            const count =
              metric === "Listening intent"
                ? v.yes
                : metric === "Sharing intent"
                  ? v.share
                  : retentionFixture.all.counts[i][11];
            return (
              <button
                key={v.name}
                className={`outcome-row ${variant === i ? "selected" : ""}`}
                onClick={() => choose(i)}
              >
                <div className="row between">
                  <span>
                    {String.fromCharCode(65 + i)} / {v.name}
                  </span>
                  <strong>
                    {((count / 40) * 100).toFixed(1)}%{" "}
                    <small>
                      {count}/40
                      {metric === "Listening intent"
                        ? ` · 95% CI ${v.low}–${v.high}%`
                        : ""}
                    </small>
                  </strong>
                </div>
                <div className="outcome-track">
                  <motion.i
                    animate={{ width: `${(count / 40) * 100}%` }}
                    style={{ background: colors[i] }}
                  />
                  {metric === "Listening intent" && (
                    <span
                      className="outcome-interval"
                      style={{ left: `${v.low}%`, width: `${v.high - v.low}%` }}
                    />
                  )}
                </div>
              </button>
            );
          })}
          <p className="comparison-caveat">
            <Info size={12} />
            Intervals overlap. Continue collecting before choosing a winner.
          </p>
        </section>
        <section className="feedback-theme-panel">
          <span className="eyebrow accent">WHAT’S BEHIND THE NUMBERS</span>
          <h2>The audience, in their words.</h2>
          <div className="feedback-theme">
            <span>01</span>
            <div>
              <strong>“Let me hear the chorus sooner.”</strong>
              <p>Introduction length · 6 / 40 responses for A</p>
            </div>
            <button
              aria-label="Inspect introduction feedback"
              onClick={() => selectEvent(1)}
            >
              <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="feedback-theme">
            <span>02</span>
            <div>
              <strong>“That transition stayed with me.”</strong>
              <p>Replay interest · 3 / 40 responses for A</p>
            </div>
            <button
              aria-label="Inspect replay feedback"
              onClick={() => selectEvent(2)}
            >
              <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="emotion-summary">
            <span>Emotion labels · 120 / 120 responses</span>
            <div>
              <span>
                Curious <b>54/120</b>
              </span>
              <span>
                Moved <b>36/120</b>
              </span>
              <span>
                Neutral <b>30/120</b>
              </span>
            </div>
          </div>
          <Button onClick={() => go("artist/simulation")}>
            Inspect adaptive simulation
            <ArrowRight size={14} />
          </Button>
        </section>
      </div>
    </>
  );
}
