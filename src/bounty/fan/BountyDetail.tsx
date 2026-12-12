import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Button, Modal } from "../../components/ui";
import { ErrorState, Loading } from "../../components/states";
import { useAsync } from "../../lib/useAsync";
import { useMode } from "../../live/mode";
import { describeError } from "../../live/http";
import { useResearch, go } from "../../research/state";
import { bountyApi } from "../api";
import { useFan } from "../store";
import { MediaThumb, Points, availability, shortDate, timeLeft } from "../ui";

export default function BountyDetail({ id }: { id: string }) {
  const mode = useMode((s) => s.mode);
  const consent = useResearch((s) => s.profile.consent);
  const res = useAsync(() => bountyApi().bounty(id), [id, mode]);
  const { assignments, refreshAssignments, upsert } = useFan();
  const [confirm, setConfirm] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [attest, setAttest] = useState(false);
  useEffect(() => void refreshAssignments(), [refreshAssignments]);

  if (res.error)
    return (
      <div className="hl-page">
        <BackLink />
        <ErrorState {...res.error} onRetry={res.reload} />
      </div>
    );
  if (!res.data) return <Loading label="Loading bounty" />;
  const b = res.data;
  const av = availability(b);
  const mine = assignments.find(
    (a) =>
      a.bountyId === b.id &&
      ["claimed", "pending", "clarification", "appealed"].includes(a.status),
  );

  async function claim() {
    setClaiming(true);
    setClaimError(null);
    try {
      const a = await bountyApi().claim(b.id);
      upsert(a);
      setConfirm(false);
      go(`fan/task/${a.id}`);
    } catch (e) {
      setClaimError(describeError(e).message);
      res.reload();
    } finally {
      setClaiming(false);
    }
  }

  return (
    <div className="hl-page hl-bounty-detail">
      <BackLink />
      <div className="hl-detail-grid">
        <motion.div
          layoutId={`bounty-media-${b.id}`}
          className="hl-detail-media"
        >
          <MediaThumb media={b.media} alt={`Preview of ${b.title}`} />
        </motion.div>
        <section className="hl-detail-main">
          <span className="hl-bounty-creator">
            {b.creator.visible
              ? b.creator.name
              : "Creator hidden until you submit"}
            {b.demo && <em className="hl-demo-chip">Demo</em>}
          </span>
          <h1>{b.title}</h1>
          <p className="hl-lead">{b.task}</p>

          <dl className="hl-facts">
            <div>
              <dt>Reward</dt>
              <dd>
                <Points value={b.pointsPerReview} />{" "}
                <small>per validated review</small>
              </dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>
                <Clock size={13} aria-hidden="true" /> about {b.estMinutes} min
              </dd>
            </div>
            <div>
              <dt>Slots</dt>
              <dd>
                <Users size={13} aria-hidden="true" /> {b.slotsRemaining} of{" "}
                {b.slotsTotal} left
              </dd>
            </div>
            <div>
              <dt>Deadline</dt>
              <dd>
                {shortDate(b.deadline)} <small>· {timeLeft(b.deadline)}</small>
              </dd>
            </div>
          </dl>

          <h2 className="hl-h3">What you'll do</h2>
          <ol className="hl-steps-list">
            {b.actions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ol>

          <h2 className="hl-h3">Eligibility</h2>
          <ul className="hl-criteria">
            {b.eligibility.criteria.map((c) => (
              <li key={c} className={b.eligibility.eligible ? "ok" : ""}>
                {b.eligibility.eligible ? (
                  <Check size={13} />
                ) : (
                  <span aria-hidden="true">·</span>
                )}{" "}
                {c}
              </li>
            ))}
          </ul>
          {!b.eligibility.eligible && (
            <p className="hl-note warn">
              <X size={13} aria-hidden="true" /> {b.eligibility.reason}
            </p>
          )}

          <div className="hl-cta">
            {mine ? (
              <Button
                variant="primary"
                onClick={() =>
                  go(
                    mine.status === "claimed"
                      ? `fan/task/${mine.id}`
                      : `fan/submission/${mine.id}`,
                  )
                }
              >
                {mine.status === "claimed"
                  ? "Continue task"
                  : "View submission"}
                <ArrowRight size={14} />
              </Button>
            ) : !consent ? (
              <Button onClick={() => go("fan/profile")}>
                Turn on research consent to claim
              </Button>
            ) : (
              <Button
                variant="primary"
                disabled={!av.ok}
                onClick={() => setConfirm(true)}
              >
                {av.ok ? "Claim this bounty" : av.reason}
                {av.ok && <ArrowRight size={14} />}
              </Button>
            )}
            <span className="hl-fine">
              <ShieldCheck size={13} aria-hidden="true" /> Points depend on a
              complete, genuine review, not on a positive one.
            </span>
          </div>
          {claimError && (
            <ErrorState compact title="Couldn't claim" message={claimError} />
          )}
        </section>
      </div>

      <Modal
        open={confirm}
        onClose={() => !claiming && setConfirm(false)}
        title="Claim this bounty?"
        description={`A slot is reserved for you. Submit before ${shortDate(
          new Date(
            Math.min(+new Date(b.deadline), Date.now() + 2 * 3_600_000),
          ).toISOString(),
        )} to keep it.`}
      >
        <div className="hl-claim-summary">
          <span>{b.title}</span>
          <Points value={b.pointsPerReview} />
        </div>
        <p className="muted small">
          You'll earn {b.pointsPerReview} points once your review is validated.
          Other participants' answers stay hidden.
        </p>
        {b.eligibility.criteria.length > 0 && (
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={attest}
              onChange={(e) => setAttest(e.target.checked)}
            />
            I confirm I meet the eligibility criteria:{" "}
            {b.eligibility.criteria.join(", ")}.
          </label>
        )}
        {claimError && (
          <ErrorState compact title="Couldn't claim" message={claimError} />
        )}
        <div className="modal-actions">
          <Button onClick={() => setConfirm(false)} disabled={claiming}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={claim}
            disabled={
              claiming || (b.eligibility.criteria.length > 0 && !attest)
            }
          >
            {claiming ? "Claiming…" : "Claim and start"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function BackLink() {
  return (
    <button className="back-link" onClick={() => go("fan/discover")}>
      <ArrowLeft size={14} /> All bounties
    </button>
  );
}
