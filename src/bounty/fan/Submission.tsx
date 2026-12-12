import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Info,
  RotateCcw,
} from "lucide-react";
import { Button, Modal, useToast } from "../../components/ui";
import { ErrorState, Loading } from "../../components/states";
import { useAsync } from "../../lib/useAsync";
import { useMode } from "../../live/mode";
import { describeError } from "../../live/http";
import { go } from "../../research/state";
import { spring } from "../../lib/motion";
import { bountyApi } from "../api";
import { demoDecideForAssignment } from "../demoServer";
import { useFan } from "../store";
import { Points, StatusPill, shortDate } from "../ui";
import type { AssignmentStatus, HumanDecision } from "../types";

const headline: Record<AssignmentStatus, string> = {
  claimed: "Not submitted yet.",
  submitted: "Submitted.",
  pending: "Your review is in.",
  approved: "Review approved.",
  clarification: "One more detail, please.",
  rejected: "Not approved this time.",
  appealed: "Your appeal is in review.",
  expired: "This assignment expired.",
};

export default function Submission({ id }: { id: string }) {
  const mode = useMode((s) => s.mode);
  const {
    assignments,
    assignmentsLoaded,
    assignmentsError,
    refreshAssignments,
    refreshWallet,
  } = useFan();
  const a = assignments.find((x) => x.id === id);
  const bounty = useAsync(
    () => (a ? bountyApi().bounty(a.bountyId) : Promise.resolve(null)),
    [a?.bountyId, mode],
  );
  const [modal, setModal] = useState<"clarify" | "appeal" | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const notify = useToast();

  useEffect(() => {
    if (!assignmentsLoaded) void refreshAssignments();
  }, [assignmentsLoaded, refreshAssignments]);
  const waiting =
    a?.status === "pending" ||
    a?.status === "appealed" ||
    a?.status === "submitted";
  // Poll while a decision is outstanding.
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => void refreshAssignments(), 5000);
    return () => clearInterval(t);
  }, [waiting, refreshAssignments]);
  useEffect(() => {
    if (a?.status === "approved" || a?.status === "rejected")
      void refreshWallet();
  }, [a?.status, refreshWallet]);

  if (assignmentsError)
    return (
      <ErrorState
        title="Couldn't load your submission"
        message={assignmentsError}
        onRetry={refreshAssignments}
      />
    );
  if (!assignmentsLoaded) return <Loading label="Loading submission" />;
  if (!a)
    return (
      <div className="hl-empty">
        <strong>Submission not found.</strong>
        <Button onClick={() => go("fan/activity")}>My activity</Button>
      </div>
    );
  const points = bounty.data?.pointsPerReview;
  const steps: { label: string; done: boolean; at?: string }[] = [
    { label: "Claimed", done: true, at: a.claimedAt },
    { label: "Submitted", done: !!a.submittedAt, at: a.submittedAt },
    {
      label: a.status === "appealed" ? "Appeal in review" : "In review",
      done: !["claimed"].includes(a.status),
    },
    {
      label:
        a.status === "approved"
          ? "Approved"
          : a.status === "rejected"
            ? "Not approved"
            : a.status === "clarification"
              ? "Clarification requested"
              : "Decision",
      done: ["approved", "rejected", "clarification"].includes(a.status),
      at: a.decision?.at,
    },
  ];

  async function send() {
    if (!a || !modal) return;
    setBusy(true);
    setActionError(null);
    try {
      const next =
        modal === "clarify"
          ? await bountyApi().clarify(a.id, text)
          : await bountyApi().appeal(a.id, text);
      useFan.getState().upsert(next);
      setModal(null);
      setText("");
      notify(modal === "clarify" ? "Clarification sent." : "Appeal sent.");
    } catch (e) {
      setActionError(describeError(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function simulate(d: HumanDecision) {
    try {
      await demoDecideForAssignment(a!.id, d);
      await refreshAssignments();
    } catch (e) {
      notify(describeError(e).message);
    }
  }

  return (
    <div className="hl-page hl-receipt">
      <button className="back-link" onClick={() => go("fan/activity")}>
        <ArrowLeft size={14} /> My activity
      </button>
      <div className="hl-receipt-card">
        <div className="hl-receipt-head">
          <span className="small muted">
            {bounty.data?.title ?? a.bountyTitle ?? "Bounty"}
          </span>
          <StatusPill status={a.status} />
        </div>
        <h1>{headline[a.status]}</h1>
        {a.decision && a.status !== "approved" && (
          <p className="hl-reason">{a.decision.reason}</p>
        )}
        {a.decision?.reasonCode && a.status === "rejected" && (
          <code className="hl-code">{a.decision.reasonCode}</code>
        )}

        <div className="hl-receipt-points">
          {a.status === "approved" && a.pointsAwarded ? (
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={spring}
              className="hl-earned"
            >
              <Check size={16} aria-hidden="true" />
              <Points value={a.pointsAwarded} state="confirmed" />
              <span className="small muted">added to your wallet</span>
            </motion.div>
          ) : points !== undefined &&
            (a.status === "pending" ||
              a.status === "appealed" ||
              a.status === "submitted") ? (
            <div className="hl-earned pending">
              <Clock size={15} aria-hidden="true" />
              <Points value={points} state="pending" />
              <span className="small muted">
                credited only after validation
              </span>
            </div>
          ) : null}
        </div>

        <ol className="hl-track" aria-label="Review progress">
          {steps.map((s) => (
            <li key={s.label} className={s.done ? "done" : ""}>
              <span aria-hidden="true">
                {s.done ? <Check size={11} /> : ""}
              </span>
              <strong>{s.label}</strong>
              {s.at && <small>{shortDate(s.at)}</small>}
            </li>
          ))}
        </ol>

        <div className="hl-cta">
          {a.status === "clarification" && (
            <Button
              variant="primary"
              onClick={() =>
                mode === "live" ? go(`fan/task/${a.id}`) : setModal("clarify")
              }
            >
              {mode === "live" ? "Revise my answers" : "Add clarification"}
            </Button>
          )}
          {a.status === "rejected" && mode === "live" && (
            <p className="small muted">
              Appeals aren't available in the live service yet.
            </p>
          )}
          {a.status === "rejected" && mode !== "live" && (
            <Button variant="primary" onClick={() => setModal("appeal")}>
              Appeal this decision
            </Button>
          )}
          {waiting && (
            <Button onClick={() => void refreshAssignments()}>
              <RotateCcw size={13} /> Check status
            </Button>
          )}
          <Button
            onClick={() =>
              go(a.status === "approved" ? "fan/rewards" : "fan/discover")
            }
          >
            {a.status === "approved" ? "Open wallet" : "More bounties"}{" "}
            <ArrowRight size={14} />
          </Button>
        </div>
        {a.history.length > 0 && (
          <details className="hl-history">
            <summary>History ({a.history.length})</summary>
            <ul>
              {a.history.map((h, i) => (
                <li key={i}>
                  <strong>{h.status}</strong> · {h.note}{" "}
                  <small>{shortDate(h.at)}</small>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      {mode === "demo" && waiting && (
        <div className="hl-demo-controls">
          <Info size={13} aria-hidden="true" />
          <span>Demo only: act as the creator reviewing this submission.</span>
          <div className="row">
            <Button onClick={() => simulate("accept")}>Approve</Button>
            <Button onClick={() => simulate("clarify")}>Ask to clarify</Button>
            <Button onClick={() => simulate("reject")}>Reject</Button>
          </div>
        </div>
      )}

      <Modal
        open={modal !== null}
        onClose={() => !busy && setModal(null)}
        title={
          modal === "clarify" ? "Add a clarification" : "Appeal this decision"
        }
        description={
          modal === "clarify"
            ? "Add a specific detail about the material. Your opinion can be positive or negative."
            : "Explain why your review should be reconsidered. A person will read it."
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label className="field-label">
            {modal === "clarify" ? "Clarification" : "Reason"}
            <textarea
              required
              minLength={10}
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          {actionError && (
            <ErrorState compact title="Couldn't send" message={actionError} />
          )}
          <div className="modal-actions">
            <Button
              type="button"
              onClick={() => setModal(null)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={busy}>
              {busy ? "Sending…" : "Send"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
