import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { AlertTriangle, ArrowLeft, Plus, Trash2, Upload } from "lucide-react";
import { Button, Select, useToast } from "../components/ui";
import { ErrorState, Loading } from "../components/states";
import { useAsync } from "../lib/useAsync";
import { useMode } from "../live/mode";
import { describeError } from "../live/http";
import { useResearch, go } from "../research/state";
import { useCreator } from "../creator/store";
import { bountyApi } from "./api";
import { defaultQuestionnaire } from "./demoServer";
import { MediaThumb, shortDate, timeLeft } from "./ui";
import type { BountyDraft, BountyMedia, Question, QuestionType } from "./types";

export default function CreatorBounties({ id }: { id?: string }) {
  if (id?.startsWith("new")) return <BountyBuilder />;
  if (id) return <BountyDetail id={id} />;
  return <BountyList />;
}

const fmt = (n: number) => n.toLocaleString("en");

function BountyList() {
  const mode = useMode((s) => s.mode);
  const session = useResearch((s) => s.session?.id);
  const list = useAsync(() => bountyApi().creatorBounties(), [mode, session]);
  const reviews = useAsync(() => bountyApi().reviews(), [mode, session]);
  const bounties = list.data ?? [];
  const pending = (reviews.data ?? []).filter(
    (r) => r.status === "pending",
  ).length;
  const total = bounties.reduce(
    (s, b) => ({
      reserved: s.reserved + b.budget.reserved,
      remaining: s.remaining + b.budget.remaining,
      validated: s.validated + b.stats.validated,
    }),
    { reserved: 0, remaining: 0, validated: 0 },
  );
  return (
    <div className="hl-page">
      <header className="hl-head">
        <div>
          <h1>Bounties</h1>
          <p className="muted">
            Paid audience research on your creative. Participants earn points
            per validated review.
          </p>
        </div>
        <Button variant="primary" onClick={() => go("artist/bounties/new")}>
          <Plus size={14} /> New bounty
        </Button>
      </header>
      {list.error ? (
        <ErrorState {...list.error} onRetry={list.reload} />
      ) : !list.data ? (
        <Loading label="Loading bounties" />
      ) : !bounties.length ? (
        <div className="hl-empty">
          <strong>No bounties yet.</strong>
          <p className="muted">
            Publish a research task and real people review your creative for
            points.
          </p>
          <Button variant="primary" onClick={() => go("artist/bounties/new")}>
            Create your first bounty
          </Button>
        </div>
      ) : (
        <>
          <div className="hl-statline" role="list">
            <span role="listitem">
              <strong>
                {bounties.filter((b) => b.status === "open").length}
              </strong>{" "}
              live
            </span>
            <span role="listitem">
              <strong>{fmt(total.validated)}</strong> validated reviews
            </span>
            <button
              role="listitem"
              className={pending ? "attn" : ""}
              onClick={() => go("artist/quality")}
            >
              <strong>{pending}</strong> waiting for your review
            </button>
            <span role="listitem">
              <strong>{fmt(total.remaining)}</strong> of {fmt(total.reserved)}{" "}
              pts budget left
            </span>
          </div>
          <ul className="hl-rows hl-creator-bounties">
            {bounties.map((b) => (
              <li key={b.id}>
                <button onClick={() => go(`artist/bounties/${b.id}`)}>
                  <MediaThumb media={b.media} alt="" />
                  <span className="hl-row-main">
                    <strong>{b.title}</strong>
                    <small>
                      {b.status === "open" ? timeLeft(b.deadline) : b.status} ·{" "}
                      {b.pointsPerReview} pts per review
                    </small>
                  </span>
                  <span className="hl-mini-stats">
                    <span>
                      <b>{b.slotsTotal - b.slotsRemaining}</b>/{b.slotsTotal}{" "}
                      claimed
                    </span>
                    <span>
                      <b>{b.stats.submitted}</b> submitted
                    </span>
                    <span>
                      <b>{b.stats.validated}</b> validated
                    </span>
                  </span>
                  <span className="hl-slots" aria-hidden="true">
                    <i
                      style={{
                        width: `${((b.slotsTotal - b.slotsRemaining) / b.slotsTotal) * 100}%`,
                      }}
                    />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function BountyDetail({ id }: { id: string }) {
  const mode = useMode((s) => s.mode);
  const list = useAsync(() => bountyApi().creatorBounties(), [mode, id]);
  const results = useAsync(() => bountyApi().results(id), [mode, id]);
  const b = list.data?.find((x) => x.id === id);
  if (list.error) return <ErrorState {...list.error} onRetry={list.reload} />;
  if (!list.data) return <Loading label="Loading bounty" />;
  if (!b)
    return (
      <div className="hl-empty">
        <strong>Bounty not found.</strong>
        <Button onClick={() => go("artist/bounties")}>All bounties</Button>
      </div>
    );
  const r = results.data?.bountyId === id ? results.data : null;
  return (
    <div className="hl-page">
      <button className="back-link" onClick={() => go("artist/bounties")}>
        <ArrowLeft size={14} /> All bounties
      </button>
      <header className="hl-head">
        <div>
          <h1>{b.title}</h1>
          <p className="muted">{b.objective}</p>
        </div>
        <Button onClick={() => go("artist/quality")}>Review submissions</Button>
      </header>
      <div className="hl-detail-grid narrow">
        <div className="hl-detail-media">
          <MediaThumb media={b.media} alt={`Material for ${b.title}`} />
        </div>
        <dl className="hl-facts">
          <div>
            <dt>Available slots</dt>
            <dd>
              {b.slotsRemaining} of {b.slotsTotal}
            </dd>
          </div>
          <div>
            <dt>Active assignments</dt>
            <dd>{b.stats.active}</dd>
          </div>
          <div>
            <dt>Submitted</dt>
            <dd>{b.stats.submitted}</dd>
          </div>
          <div>
            <dt>Validated</dt>
            <dd>{b.stats.validated}</dd>
          </div>
          <div>
            <dt>Budget left</dt>
            <dd>
              {fmt(b.budget.remaining)}{" "}
              <small>of {fmt(b.budget.reserved)} pts</small>
            </dd>
          </div>
          <div>
            <dt>Deadline</dt>
            <dd>{shortDate(b.deadline)}</dd>
          </div>
        </dl>
      </div>
      <section className="hl-section">
        <h2 className="hl-h2">Results</h2>
        {results.error ? (
          <ErrorState {...results.error} onRetry={results.reload} />
        ) : !r ? (
          <Loading label="Loading results" />
        ) : r.validated === 0 ? (
          <div className="hl-empty left">
            <strong>No validated reviews yet.</strong>
            <p className="muted">
              Results use validated responses only.{" "}
              {b.stats.submitted
                ? `${b.stats.submitted} submissions are waiting in the review queue.`
                : ""}
            </p>
          </div>
        ) : (
          <div className="hl-results">
            <p className="small muted">
              Based on {r.validated} validated review
              {r.validated === 1 ? "" : "s"}
              {r.validated < 30 ? " · small sample, treat as directional" : ""}
              {r.provenance === "demo" ? " · demo data" : ""}
            </p>
            {r.retention && (
              <div className="hl-result-q">
                <strong>Measured playback coverage</strong>
                <p className="small muted">
                  Consented playback from {r.retention.sampleSize} participant
                  {r.retention.sampleSize === 1 ? "" : "s"}. Seeks are excluded.
                </p>
                <ul className="hl-bars">
                  {r.retention.points.slice(0, 12).map((pt) => (
                    <li key={pt.seconds}>
                      <span>
                        {Math.floor(pt.seconds / 60)}:
                        {String(Math.round(pt.seconds % 60)).padStart(2, "0")}
                      </span>
                      <span className="hl-bar">
                        <i
                          style={{
                            width: `${pt.percent}%`,
                            background: "var(--positive)",
                          }}
                        />
                      </span>
                      <b>{Math.round(pt.percent)}%</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {r.questions.map((q) => (
              <div key={q.id} className="hl-result-q">
                <strong>{q.prompt}</strong>
                {q.counts && (
                  <ul className="hl-bars">
                    {q.counts.map((c) => (
                      <li key={c.option}>
                        <span>{c.option}</span>
                        <span className="hl-bar">
                          <motion.i
                            initial={{ width: 0 }}
                            animate={{
                              width: `${(c.n / Math.max(1, r.validated)) * 100}%`,
                            }}
                          />
                        </span>
                        <b>
                          {c.n}/{r.validated}
                        </b>
                      </li>
                    ))}
                  </ul>
                )}
                {q.mean !== undefined && (
                  <p>
                    Mean <b>{q.mean.toFixed(1)}</b> / 5{" "}
                    <small className="muted">(n = {r.validated})</small>
                  </p>
                )}
                {q.quotes && (
                  <ul className="hl-quotes">
                    {q.quotes.map((t, i) => (
                      <li key={i}>“{t}”</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

const leading =
  /\b(love|amazing|great|awesome|best|perfect|don't you|wouldn't you|how much did you enjoy)\b/i;

function BountyBuilder() {
  const seed = useCreator((s) => s.experimentSeed);
  const setSeed = useCreator((s) => s.setExperimentSeed);
  const notify = useToast();
  const defaultDeadline = useMemo(() => {
    const d = new Date(Date.now() + 5 * 86_400_000);
    d.setMinutes(0, 0, 0);
    return d.toISOString().slice(0, 16);
  }, []);
  const [draft, setDraft] = useState<BountyDraft>(() => ({
    title: seed?.title ?? "",
    media: seed?.media ?? null,
    objective: seed?.objective ?? "",
    criteria: ["18+"],
    instructions: "Watch the clip, then answer four short questions.",
    questionnaire: [
      ...defaultQuestionnaire,
      ...(seed?.questions ?? []).map((p, i) => ({
        id: `seed-${i}`,
        prompt: p,
        type: "text" as QuestionType,
        required: false,
      })),
    ],
    pointsPerReview: 40,
    participants: 40,
    deadline: defaultDeadline,
    analysisId: seed?.analysisId,
    assetId: seed?.assetId,
  }));
  const [file, setFile] = useState<File | null>(seed?.file ?? null);
  const [criterion, setCriterion] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const urls = useRef<string[]>([]);
  useEffect(
    () => () => urls.current.forEach((u) => URL.revokeObjectURL(u)),
    [],
  );
  const set = (p: Partial<BountyDraft>) => setDraft((d) => ({ ...d, ...p }));
  const budget = draft.pointsPerReview * draft.participants;

  function pickFile(f: File) {
    const type = f.type.startsWith("video")
      ? "video"
      : f.type.startsWith("image")
        ? "image"
        : f.type.startsWith("audio")
          ? "audio"
          : null;
    if (!type) return setErrors(["Use a video, image or audio file."]);
    if (
      useMode.getState().mode === "live" &&
      f.type !== "video/mp4" &&
      f.type !== "video/webm"
    )
      return setErrors(["LIVE bounties need an MP4 or WebM video."]);
    const url = URL.createObjectURL(f);
    urls.current.push(url);
    setFile(f);
    set({ media: { type, src: url } as BountyMedia, assetId: undefined });
  }

  async function takeSample() {
    try {
      const blob = await (await fetch("/media/performance.mp4")).blob();
      pickFile(
        new File([blob], "performance-sample.mp4", { type: "video/mp4" }),
      );
      set({
        media: {
          type: "video",
          src: "/media/performance.mp4",
          poster: "/media/artist.jpg",
          durationSec: 11,
        },
      });
    } catch {
      setErrors(["The sample clip couldn't be loaded."]);
    }
  }

  function validate() {
    const e: string[] = [];
    if (!draft.title.trim()) e.push("Add a title.");
    if (!draft.media) e.push("Add the creative material.");
    if (!draft.objective.trim()) e.push("Describe the research objective.");
    if (!draft.questionnaire.length) e.push("Add at least one question.");
    if (draft.questionnaire.some((q) => !q.prompt.trim()))
      e.push("Every question needs wording.");
    if (draft.pointsPerReview < 5 || draft.pointsPerReview > 500)
      e.push("Points per review must be 5–500.");
    if (draft.participants < 1 || draft.participants > 1000)
      e.push("Participants must be 1–1000.");
    if (new Date(draft.deadline).getTime() <= Date.now())
      e.push("The deadline must be in the future.");
    setErrors(e);
    return !e.length;
  }

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    setSubmitError(null);
    try {
      const media = draft.media!;
      let assetId = draft.assetId;
      if (useMode.getState().mode === "live" && !assetId) {
        if (!file)
          throw new Error(
            "Upload the material as an MP4 or WebM video for LIVE.",
          );
        assetId = (await bountyApi().uploadMedia(file)).id;
        set({ assetId });
      }
      const created = await bountyApi().createBounty({
        ...draft,
        media,
        assetId,
        title: draft.title.trim(),
      });
      setSeed(null);
      notify("Bounty published.");
      go(`artist/bounties/${created.id}`);
    } catch (err) {
      setSubmitError(describeError(err));
    } finally {
      setBusy(false);
    }
  }

  const updateQ = (i: number, p: Partial<Question>) =>
    set({
      questionnaire: draft.questionnaire.map((q, j) =>
        j === i ? { ...q, ...p } : q,
      ),
    });

  return (
    <div className="hl-page">
      <button className="back-link" onClick={() => go("artist/bounties")}>
        <ArrowLeft size={14} /> All bounties
      </button>
      <header className="hl-head">
        <div>
          <h1>New bounty</h1>
          {seed && (
            <p className="muted">
              Continues the HitLab analysis of “{seed.title}”.
            </p>
          )}
        </div>
      </header>
      <form className="hl-builder" onSubmit={publish} noValidate>
        <div className="hl-builder-main">
          <label className="field-label">
            Title
            <input
              value={draft.title}
              onChange={(e) => set({ title: e.target.value })}
              placeholder="e.g. Does the opening hold you?"
            />
          </label>
          <div className="field-label">
            Creative material
            <div className="hl-material">
              {draft.media ? (
                <>
                  <MediaThumb media={draft.media} alt="Selected material" />
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      set({ media: null, assetId: undefined });
                      setFile(null);
                    }}
                  >
                    Replace
                  </Button>
                </>
              ) : (
                <>
                  <label className="button secondary hl-file">
                    <Upload size={14} /> Upload file
                    <input
                      type="file"
                      accept="video/*,image/*,audio/*"
                      onChange={(e) =>
                        e.target.files?.[0] && pickFile(e.target.files[0])
                      }
                    />
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => void takeSample()}
                  >
                    Use sample clip
                  </Button>
                </>
              )}
            </div>
          </div>
          <label className="field-label">
            Research objective
            <textarea
              rows={2}
              value={draft.objective}
              onChange={(e) => set({ objective: e.target.value })}
              placeholder="What decision will these reviews inform?"
            />
          </label>
          <label className="field-label">
            Instructions for participants
            <textarea
              rows={2}
              value={draft.instructions}
              onChange={(e) => set({ instructions: e.target.value })}
            />
          </label>
          <div className="field-label">
            Audience criteria
            <div className="hl-chips">
              {draft.criteria.map((c) => (
                <button
                  type="button"
                  key={c}
                  className="on"
                  aria-label={`Remove ${c}`}
                  onClick={() =>
                    set({ criteria: draft.criteria.filter((x) => x !== c) })
                  }
                >
                  {c} ×
                </button>
              ))}
              <input
                className="hl-chip-input"
                aria-label="Add audience criterion"
                placeholder="Add criterion, press Enter"
                value={criterion}
                onChange={(e) => setCriterion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && criterion.trim()) {
                    e.preventDefault();
                    if (!draft.criteria.includes(criterion.trim()))
                      set({ criteria: [...draft.criteria, criterion.trim()] });
                    setCriterion("");
                  }
                }}
              />
            </div>
          </div>

          <fieldset className="hl-questions">
            <legend>Questionnaire</legend>
            <p className="small muted">
              Keep it short and neutral. Rewards never depend on positive
              answers.
            </p>
            {draft.questionnaire.map((q, i) => (
              <div key={q.id} className="hl-q-edit">
                <span className="hl-q-num">{i + 1}</span>
                <div>
                  <input
                    aria-label={`Question ${i + 1}`}
                    value={q.prompt}
                    onChange={(e) => updateQ(i, { prompt: e.target.value })}
                  />
                  {leading.test(q.prompt) && (
                    <small className="hl-warn">
                      <AlertTriangle size={11} /> This wording may lead
                      participants toward a positive answer.
                    </small>
                  )}
                  <div className="row">
                    <Select
                      aria-label={`Question ${i + 1} type`}
                      value={q.type}
                      onChange={(e) =>
                        updateQ(i, {
                          type: e.target.value as QuestionType,
                          options:
                            e.target.value === "single" ||
                            e.target.value === "multi"
                              ? (q.options ?? ["Yes", "No"])
                              : undefined,
                          anchors:
                            e.target.value === "scale"
                              ? ["Very unlikely", "Very likely"]
                              : undefined,
                        })
                      }
                    >
                      <option value="single">Single choice</option>
                      <option value="multi">Multiple choice</option>
                      <option value="scale">1–5 scale</option>
                      <option value="text">Open text</option>
                    </Select>
                    {(q.type === "single" || q.type === "multi") && (
                      <input
                        aria-label={`Question ${i + 1} options`}
                        value={(q.options ?? []).join(", ")}
                        onChange={(e) =>
                          updateQ(i, {
                            options: e.target.value
                              .split(",")
                              .map((x) => x.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="Options, comma separated"
                      />
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove question ${i + 1}`}
                  onClick={() =>
                    set({
                      questionnaire: draft.questionnaire.filter(
                        (_, j) => j !== i,
                      ),
                    })
                  }
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            {draft.questionnaire.length < 8 && (
              <Button
                type="button"
                variant="ghost"
                onClick={() =>
                  set({
                    questionnaire: [
                      ...draft.questionnaire,
                      {
                        id: `q-${Date.now()}`,
                        prompt: "",
                        type: "text",
                        required: true,
                      },
                    ],
                  })
                }
              >
                <Plus size={13} /> Add question
              </Button>
            )}
          </fieldset>
        </div>

        <aside className="hl-builder-side">
          <label className="field-label">
            Points per validated review
            <input
              type="number"
              min={5}
              max={500}
              value={draft.pointsPerReview}
              onChange={(e) =>
                set({ pointsPerReview: Number(e.target.value) || 0 })
              }
            />
          </label>
          <label className="field-label">
            Participants
            <input
              type="number"
              min={1}
              max={1000}
              value={draft.participants}
              onChange={(e) =>
                set({ participants: Number(e.target.value) || 0 })
              }
            />
          </label>
          <label className="field-label">
            Deadline
            <input
              type="datetime-local"
              value={draft.deadline}
              onChange={(e) => set({ deadline: e.target.value })}
            />
          </label>
          <div className="hl-budget" aria-live="polite">
            <span>Maximum reserved budget</span>
            <strong>{fmt(budget)} pts</strong>
            <small>
              {draft.pointsPerReview} pts × {draft.participants} participants.
              Only validated reviews are paid; the service manages balances.
            </small>
          </div>
          {errors.length > 0 && (
            <ul className="form-error" role="alert">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          {submitError && (
            <ErrorState
              compact
              title={submitError.title}
              message={submitError.message}
            />
          )}
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? "Publishing…" : "Publish bounty"}
          </Button>
        </aside>
      </form>
    </div>
  );
}
