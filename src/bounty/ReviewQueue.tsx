import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, MessageSquare, X } from "lucide-react";
import { Button, Modal, Select, useToast } from "../components/ui";
import { Disclosure, ErrorState, Loading } from "../components/states";
import { useAsync } from "../lib/useAsync";
import { useMode } from "../live/mode";
import { describeError } from "../live/http";
import { useResearch } from "../research/state";
import { spring } from "../lib/motion";
import { bountyApi } from "./api";
import { StatusPill, shortDate } from "./ui";
import type {
  AssessmentStatus,
  HumanDecision,
  ReviewSubmission,
} from "./types";

const assessmentText: Record<AssessmentStatus, string> = {
  pending: "Assessing",
  "likely-valid": "Likely valid",
  uncertain: "Uncertain",
  "likely-invalid": "Likely invalid",
};
const recommendedText: Record<HumanDecision, string> = {
  accept: "Accept",
  clarify: "Request clarification",
  reject: "Reject with reason",
};
const filters = [
  { label: "Needs decision", match: ["pending", "appealed"] },
  { label: "Clarification", match: ["clarification"] },
  { label: "Approved", match: ["approved"] },
  { label: "Rejected", match: ["rejected"] },
  { label: "All", match: [] as string[] },
];

export default function ReviewQueue() {
  const mode = useMode((s) => s.mode);
  const session = useResearch((s) => s.session?.id);
  const res = useAsync(() => bountyApi().reviews(), [mode, session]);
  const [filter, setFilter] = useState(0);
  const [bounty, setBounty] = useState("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [decision, setDecision] = useState<HumanDecision | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const notify = useToast();

  const reviews = res.data ?? [];
  // The demo agent assesses on its own; LIVE assessments are requested.
  const awaitingAssessment =
    mode === "demo" &&
    reviews.some((r) => r.status === "pending" && !r.assessment);
  useEffect(() => {
    if (!awaitingAssessment) return;
    const t = setInterval(res.reload, 4000);
    return () => clearInterval(t);
  }, [awaitingAssessment, res.reload]);

  const f = filters[filter];
  const rows = useMemo(
    () =>
      reviews.filter(
        (r) =>
          (!f.match.length || f.match.includes(r.status)) &&
          (bounty === "all" || r.bountyId === bounty),
      ),
    [reviews, f, bounty],
  );
  // Keep a just-decided record in view even if the filter now excludes it.
  const record = reviews.find((r) => r.id === selected) ?? rows[0];
  const bounties = [
    ...new Map(reviews.map((r) => [r.bountyId, r.bountyTitle])).entries(),
  ];

  async function decide(e: React.FormEvent) {
    e.preventDefault();
    if (!record || !decision) return;
    setBusy(true);
    setErr(null);
    try {
      const updated = await bountyApi().decide(
        record.id,
        decision,
        reason.trim(),
        record.revision,
      );
      res.set(reviews.map((r) => (r.id === updated.id ? updated : r)));
      setSelected(updated.id);
      setDecision(null);
      setReason("");
      notify(`Decision saved: ${recommendedText[decision].toLowerCase()}.`);
    } catch (e2) {
      setErr(describeError(e2).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hl-page">
      <header className="hl-head">
        <div>
          <h1>Review queue</h1>
          <p className="muted">
            The quality agent suggests; you decide. Negative opinions are
            equally valid.
          </p>
        </div>
      </header>
      <div className="hl-filterbar">
        <div className="hl-chips" role="group" aria-label="Review status">
          {filters.map((x, i) => {
            const n = x.match.length
              ? reviews.filter((r) => x.match.includes(r.status)).length
              : reviews.length;
            return (
              <button
                key={x.label}
                aria-pressed={filter === i}
                className={filter === i ? "on" : ""}
                onClick={() => setFilter(i)}
              >
                {x.label} <b>{n}</b>
              </button>
            );
          })}
        </div>
        {bounties.length > 1 && (
          <Select
            aria-label="Bounty"
            value={bounty}
            onChange={(e) => setBounty(e.target.value)}
          >
            <option value="all">All bounties</option>
            {bounties.map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </Select>
        )}
      </div>
      {res.error ? (
        <ErrorState {...res.error} onRetry={res.reload} />
      ) : !res.data ? (
        <Loading label="Loading reviews" />
      ) : !rows.length && !record ? (
        <div className="hl-empty">
          <strong>Nothing to review here.</strong>
          <p className="muted">
            Submissions from your bounties appear as participants complete them.
          </p>
        </div>
      ) : (
        <div className="hl-queue">
          <ul className="hl-queue-list" aria-label="Submissions">
            {!rows.length && (
              <li className="small muted hl-queue-empty">
                Nothing else in this view.
              </li>
            )}
            {rows.map((r) => (
              <li key={r.id}>
                <button
                  className={r.id === record?.id ? "on" : ""}
                  aria-current={r.id === record?.id}
                  onClick={() => setSelected(r.id)}
                >
                  <span>
                    <strong>{r.participant}</strong>
                    <small>
                      {r.id.length > 10 ? r.id.slice(0, 8) : r.id} ·{" "}
                      {shortDate(r.submittedAt)}
                    </small>
                  </span>
                  {r.assessment ? (
                    <span className={`hl-assess ${r.assessment.status}`}>
                      {assessmentText[r.assessment.status]}
                    </span>
                  ) : (
                    <span className="hl-assess pending">
                      {mode === "demo" ? "Assessing" : "Not assessed"}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {record && (
            <AnimatePresence mode="wait">
              <motion.section
                key={record.id}
                className="hl-inspector"
                initial={{ x: 14, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={spring}
                aria-label={`Submission ${record.id}`}
              >
                <div className="row between">
                  <span className="small muted">{record.bountyTitle}</span>
                  <StatusPill status={record.status} />
                </div>
                <dl className="hl-answers">
                  {record.answers.map((a) => (
                    <div key={a.prompt}>
                      <dt>{a.prompt}</dt>
                      <dd>{a.answer}</dd>
                    </div>
                  ))}
                </dl>
                <Assessment
                  r={record}
                  live={mode === "live"}
                  onAssessed={res.reload}
                />
                {["pending", "appealed", "clarification"].includes(
                  record.status,
                ) ? (
                  <div className="hl-decide">
                    {(["accept", "clarify", "reject"] as HumanDecision[]).map(
                      (d) => (
                        <Button
                          key={d}
                          variant={
                            record.assessment?.recommended === d
                              ? "primary"
                              : "secondary"
                          }
                          onClick={() => {
                            setDecision(d);
                            setReason(
                              d === "accept"
                                ? "Reviewed the evidence. Accepted."
                                : "",
                            );
                          }}
                        >
                          {d === "accept" ? (
                            <Check size={14} />
                          ) : d === "clarify" ? (
                            <MessageSquare size={13} />
                          ) : (
                            <X size={13} />
                          )}
                          {recommendedText[d]}
                        </Button>
                      ),
                    )}
                  </div>
                ) : (
                  <p className="small muted">
                    Decision recorded. Participants can still appeal.
                  </p>
                )}
                {record.history.length > 0 && (
                  <Disclosure
                    summary={`Decision history (${record.history.length})`}
                  >
                    <ul className="hl-history-list">
                      {record.history.map((h, i) => (
                        <li key={i}>
                          <strong>{h.status}</strong> · {h.note}{" "}
                          <small>{shortDate(h.at)}</small>
                        </li>
                      ))}
                    </ul>
                  </Disclosure>
                )}
              </motion.section>
            </AnimatePresence>
          )}
        </div>
      )}
      <Modal
        open={decision !== null}
        onClose={() => !busy && setDecision(null)}
        title={decision ? recommendedText[decision] : ""}
        description="The participant sees this reason. Points are only credited after acceptance."
      >
        <form onSubmit={decide}>
          <label className="field-label">
            Reason
            <textarea
              required
              minLength={10}
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="What the evidence shows, and what the participant can do next"
            />
          </label>
          {err && <ErrorState compact title="Couldn't save" message={err} />}
          <div className="modal-actions">
            <Button
              type="button"
              onClick={() => setDecision(null)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={busy || reason.trim().length < 10}
            >
              {busy ? "Saving…" : "Save decision"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function Assessment({
  r,
  live,
  onAssessed,
}: {
  r: ReviewSubmission;
  live: boolean;
  onAssessed: () => void;
}) {
  const a = r.assessment;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<ReturnType<typeof describeError> | null>(null);
  if (!a && live)
    return (
      <div className="hl-assessment pending">
        <span>No AI assessment yet. You can decide without one.</span>
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              await bountyApi().assess(r.id);
              onAssessed();
            } catch (e) {
              setErr(describeError(e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Assessing…" : "Request AI assessment"}
        </Button>
        {err && <ErrorState compact title={err.title} message={err.message} />}
      </div>
    );
  if (!a)
    return (
      <div className="hl-assessment pending" role="status">
        <span className="hl-spinner" aria-hidden="true" /> The quality agent is
        assessing this submission. You can still decide.
      </div>
    );
  return (
    <div className={`hl-assessment ${a.status}`}>
      <div className="row between">
        <strong>
          <span className={`hl-assess ${a.status}`}>
            {assessmentText[a.status]}
          </span>
        </strong>
        <span className="small muted">Uncertainty: {a.uncertainty}</span>
      </div>
      <p>{a.explanation}</p>
      <p className="small">
        Suggested: <b>{recommendedText[a.recommended]}</b>
        {a.reasonCodes.map((c) => (
          <code key={c} className="hl-code">
            {c}
          </code>
        ))}
      </p>
      <Disclosure summary={`Evidence (${a.evidence.length})`}>
        <ul className="hl-evidence">
          {a.evidence.map((e) => (
            <li key={e.label} className={e.state}>
              {e.state === "pass" ? (
                <Check size={12} />
              ) : e.state === "missing" ? (
                <X size={12} />
              ) : (
                <AlertCircle size={12} />
              )}
              <span>
                <strong>{e.label}</strong> {e.value}
              </span>
            </li>
          ))}
        </ul>
        {a.model && (
          <small className="muted">
            Assessed by {a.model}. AI assessments can be wrong.
          </small>
        )}
      </Disclosure>
    </div>
  );
}
