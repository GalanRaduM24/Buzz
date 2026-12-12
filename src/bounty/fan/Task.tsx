import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import { AnimatedStepForm, Button, IconButton } from "../../components/ui";
import { ErrorState, Loading } from "../../components/states";
import { useAsync } from "../../lib/useAsync";
import { useMode } from "../../live/mode";
import { describeError } from "../../live/http";
import { go, useResearch } from "../../research/state";
import { spring } from "../../lib/motion";
import { bountyApi } from "../api";
import { useFan } from "../store";
import { Points, timeLeft } from "../ui";
import { SeekableMedia, youTubeId } from "../../components/media";
import type { Answers, Bounty, Question } from "../types";

const draftKey = (id: string) => `hitlab-draft-${id}`;
function loadDraft(id: string): Answers {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey(id)) || "{}");
  } catch {
    return {};
  }
}

export default function Task({ id }: { id: string }) {
  const mode = useMode((s) => s.mode);
  const {
    assignments,
    assignmentsLoaded,
    assignmentsError,
    refreshAssignments,
    upsert,
  } = useFan();
  useEffect(() => {
    if (!assignmentsLoaded) void refreshAssignments();
  }, [assignmentsLoaded, refreshAssignments]);
  const assignment = assignments.find((a) => a.id === id);
  const bounty = useAsync(
    () =>
      assignment ? bountyApi().material(assignment.id) : Promise.resolve(null),
    [assignment?.id, mode],
  );
  // In LIVE a clarification request is answered by revising the review.
  const revising = mode === "live" && assignment?.status === "clarification";
  const submitted = assignment && assignment.status !== "claimed" && !revising;
  useEffect(() => {
    if (submitted) go(`fan/submission/${id}`);
  }, [submitted, id]);
  if (assignmentsError)
    return (
      <ErrorState
        title="Couldn't load your assignment"
        message={assignmentsError}
        onRetry={refreshAssignments}
      />
    );
  if (!assignmentsLoaded) return <Loading label="Loading assignment" />;
  if (!assignment)
    return (
      <div className="hl-empty">
        <strong>Assignment not found.</strong>
        <p className="muted">
          It may have expired or belong to another account.
        </p>
        <Button onClick={() => go("fan/discover")}>Browse bounties</Button>
      </div>
    );
  if (submitted) return null;
  if (bounty.error)
    return <ErrorState {...bounty.error} onRetry={bounty.reload} />;
  if (!bounty.data) return <Loading label="Loading material" />;
  return (
    <TaskFlow
      key={assignment.id}
      assignmentId={assignment.id}
      expiresAt={assignment.expiresAt}
      revision={assignment.revision}
      b={bounty.data}
      onSubmitted={upsert}
    />
  );
}

function TaskFlow({
  assignmentId,
  expiresAt,
  revision,
  b,
  onSubmitted,
}: {
  assignmentId: string;
  expiresAt: string;
  revision?: number;
  b: Bounty;
  onSubmitted: (a: import("../types").Assignment) => void;
}) {
  const [stage, setStage] = useState<"media" | number>("media");
  const [answers, setAnswers] = useState<Answers>(() =>
    loadDraft(assignmentId),
  );
  const [error, setError] = useState("");
  const [submitError, setSubmitError] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const playback = useRef<{ type: string; t: number; at: string }[]>([]);
  const [engaged, setEngaged] = useState(false);
  useEffect(() => {
    try {
      sessionStorage.setItem(draftKey(assignmentId), JSON.stringify(answers));
    } catch {
      /* ignore */
    }
  }, [answers, assignmentId]);

  const qs = b.questionnaire;
  const q: Question | undefined =
    typeof stage === "number" ? qs[stage] : undefined;
  const value = q ? answers[q.id] : undefined;

  function valid(q: Question, v: Answers[string] | undefined) {
    if (!q.required) return true;
    if (v === undefined || v === "") return false;
    if (Array.isArray(v)) return v.length > 0;
    if (q.type === "text") return String(v).trim().length >= 10;
    return true;
  }

  async function next(e: React.FormEvent) {
    e.preventDefault();
    if (!q || typeof stage !== "number") return;
    if (!valid(q, value)) {
      setError(
        q.type === "text"
          ? "Add at least 10 characters about the material."
          : "Choose an answer to continue.",
      );
      return;
    }
    setError("");
    if (stage < qs.length - 1) return setStage(stage + 1);
    setBusy(true);
    setSubmitError(null);
    try {
      const a = await bountyApi().submit(
        assignmentId,
        answers,
        playback.current,
        revision,
      );
      onSubmitted(a);
      try {
        sessionStorage.removeItem(draftKey(assignmentId));
      } catch {
        /* ignore */
      }
      go(`fan/submission/${a.id}`);
    } catch (err) {
      // Answers stay in state and in the session draft for a retry.
      setSubmitError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  const consent = useResearch((s) => s.profile.consent);
  // Playback telemetry is sent only with consent, in order, never blocking.
  useEffect(() => {
    void bountyApi()
      .consent(assignmentId, consent)
      .catch(() => {});
  }, [assignmentId, consent]);
  const queue = useRef(Promise.resolve());
  const lastProgress = useRef(0);
  const track = (type: string, t: number) => {
    if (type === "progress") {
      if (Date.now() - lastProgress.current < 5000) return;
      lastProgress.current = Date.now();
    }
    playback.current.push({ type, t, at: new Date().toISOString() });
    if (type !== "progress") setEngaged(true);
    const live = {
      play: "play",
      pause: "pause",
      seek: "seek",
      complete: "end",
      progress: "progress",
    } as const;
    const kind = live[type as keyof typeof live];
    if (!kind || !consent) return;
    queue.current = queue.current.then(() =>
      bountyApi()
        .event(assignmentId, kind, t)
        .catch(() => {}),
    );
  };

  return (
    <div className="hl-page hl-task">
      <div className="hl-task-top">
        <button
          className="back-link"
          onClick={() =>
            typeof stage === "number"
              ? setStage(stage === 0 ? "media" : stage - 1)
              : go("fan/activity")
          }
        >
          <ArrowLeft size={14} />{" "}
          {typeof stage === "number" ? "Back" : "My activity"}
        </button>
        <span className="small muted">
          {timeLeft(expiresAt)} · <Points value={b.pointsPerReview} />
        </span>
      </div>
      <div className="hl-task-progress" aria-hidden="true">
        {["media", ...qs.map((_, i) => i)].map((_, i) => (
          <span key={i}>
            <motion.i
              animate={{
                scaleX:
                  stage === "media"
                    ? i === 0
                      ? 1
                      : 0
                    : i <= (stage as number) + 1
                      ? 1
                      : 0,
              }}
              transition={spring}
            />
          </span>
        ))}
      </div>

      <motion.div
        layout
        transition={spring}
        className={`hl-task-media ${stage === "media" ? "full" : "mini"}`}
      >
        <TaskMedia b={b} onEvent={track} compact={stage !== "media"} />
      </motion.div>

      <AnimatePresence mode="wait">
        {stage === "media" ? (
          <motion.div
            key="media"
            className="hl-task-intro"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <h1>{b.title}</h1>
            <p className="muted">{b.task}</p>
            <Button variant="primary" onClick={() => setStage(0)}>
              {engaged || b.media.type === "image"
                ? "Answer questions"
                : "Skip to questions"}
              <ArrowRight size={14} />
            </Button>
            <span className="hl-fine">
              <ShieldCheck size={13} aria-hidden="true" /> Playback actions are
              recorded with your consent. No camera or microphone.
            </span>
          </motion.div>
        ) : q ? (
          <AnimatedStepForm
            key={q.id}
            className="hl-question"
            onSubmit={next}
            initial={{ x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -18, opacity: 0 }}
            transition={spring}
          >
            <span className="small muted">
              Question {(stage as number) + 1} of {qs.length}
            </span>
            <h1 id={`q-${q.id}`}>{q.prompt}</h1>
            <QuestionInput
              q={q}
              value={value}
              onChange={(v) => {
                setAnswers({ ...answers, [q.id]: v });
                setError("");
              }}
            />
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {submitError && (
              <ErrorState
                compact
                title={submitError.title}
                message={`${submitError.message} Your answers are saved; try again.`}
              />
            )}
            <div className="hl-question-foot">
              <span className="hl-fine">
                Honest negative answers count the same as positive ones.
              </span>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy
                  ? "Submitting…"
                  : (stage as number) === qs.length - 1
                    ? submitError
                      ? "Retry submit"
                      : "Submit review"
                    : "Continue"}
                <ArrowRight size={14} />
              </Button>
            </div>
          </AnimatedStepForm>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function QuestionInput({
  q,
  value,
  onChange,
}: {
  q: Question;
  value: Answers[string] | undefined;
  onChange: (v: Answers[string]) => void;
}) {
  if (q.type === "text")
    return (
      <label className="field-label">
        <span className="sr-only">{q.prompt}</span>
        <textarea
          autoFocus
          rows={5}
          maxLength={2000}
          value={typeof value === "string" ? value : ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder="What you noticed, and why"
        />
        <span className="feedback-length">
          {typeof value === "string" ? value.length : 0} / 2000
        </span>
      </label>
    );
  if (q.type === "scale")
    return (
      <div>
        <div
          className="hl-scale"
          role="radiogroup"
          aria-labelledby={`q-${q.id}`}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              type="button"
              key={n}
              role="radio"
              aria-checked={value === n}
              className={value === n ? "on" : ""}
              onClick={() => onChange(n)}
            >
              {n}
            </button>
          ))}
        </div>
        {q.anchors && (
          <div className="rating-anchors">
            <span>{q.anchors[0]}</span>
            <span>{q.anchors[1]}</span>
          </div>
        )}
      </div>
    );
  const multi = q.type === "multi";
  const arr = Array.isArray(value) ? value : [];
  return (
    <div
      className="hl-options"
      role={multi ? "group" : "radiogroup"}
      aria-labelledby={`q-${q.id}`}
    >
      {(q.options || []).map((o) => {
        const on = multi ? arr.includes(o) : value === o;
        return (
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            key={o}
            role={multi ? undefined : "radio"}
            aria-checked={multi ? undefined : on}
            aria-pressed={multi ? on : undefined}
            className={on ? "on" : ""}
            onClick={() =>
              onChange(
                multi ? (on ? arr.filter((x) => x !== o) : [...arr, o]) : o,
              )
            }
          >
            {o}
            <i aria-hidden="true">{on && <Check size={12} />}</i>
          </motion.button>
        );
      })}
    </div>
  );
}

function TaskMedia({
  b,
  onEvent,
  compact,
}: {
  b: Bounty;
  onEvent: (type: string, t: number) => void;
  compact: boolean;
}) {
  const [frame, setFrame] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (compact) video.current?.pause();
  }, [compact]);
  const m = b.media;
  const yt = m.type === "youtube" ? youTubeId(m.src) : null;
  if (yt)
    return (
      <SeekableMedia
        source={{ kind: "youtube", id: yt }}
        label={`Material for ${b.title}`}
        onTime={(t) => onEvent("progress", t)}
      />
    );
  if (failed)
    return (
      <div
        className="hl-media hl-media-missing"
        role="img"
        aria-label="Media unavailable"
      >
        The media could not be loaded.{" "}
        <button className="text-link" onClick={() => setFailed(false)}>
          Retry
        </button>
      </div>
    );
  if (m.type === "video" || m.type === "audio")
    return (
      <div className="hl-media">
        <video
          ref={video}
          src={m.src}
          poster={m.poster}
          controls
          playsInline
          preload="metadata"
          aria-label={`Material for ${b.title}`}
          onPlay={(e) => onEvent("play", e.currentTarget.currentTime)}
          onPause={(e) => onEvent("pause", e.currentTarget.currentTime)}
          onSeeked={(e) => onEvent("seek", e.currentTarget.currentTime)}
          onTimeUpdate={(e) => onEvent("progress", e.currentTarget.currentTime)}
          onEnded={(e) => onEvent("complete", e.currentTarget.currentTime)}
          onError={() => setFailed(true)}
        />
      </div>
    );
  const imgs = m.type === "carousel" ? m.images || [m.src] : [m.src];
  return (
    <div className="hl-media hl-media-images">
      <AnimatePresence mode="wait">
        <motion.img
          key={frame}
          src={imgs[frame]}
          alt={`${b.title}, image ${frame + 1} of ${imgs.length}`}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={spring}
          onLoad={() => onEvent("view", frame)}
          onError={() => setFailed(true)}
        />
      </AnimatePresence>
      {imgs.length > 1 && !compact && (
        <div className="hl-carousel-nav">
          <IconButton
            aria-label="Previous image"
            disabled={frame === 0}
            onClick={() => setFrame(frame - 1)}
          >
            <ChevronLeft size={16} />
          </IconButton>
          <span>
            {frame + 1} / {imgs.length}
          </span>
          <IconButton
            aria-label="Next image"
            disabled={frame === imgs.length - 1}
            onClick={() => setFrame(frame + 1)}
          >
            <ChevronRight size={16} />
          </IconButton>
        </div>
      )}
    </div>
  );
}
