import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import { Button } from "../../components/ui";
import { ErrorState, Loading } from "../../components/states";
import { useAsync } from "../../lib/useAsync";
import { useMode } from "../../live/mode";
import { useResearch, go } from "../../research/state";
import { opportunities } from "../../research/fixtures";
import { bountyApi } from "../api";
import { useFan } from "../store";
import { MediaThumb, Points, StatusPill, shortDate, timeLeft } from "../ui";
import type { AssignmentStatus } from "../types";

const groups: { label: string; match: AssignmentStatus[] }[] = [
  { label: "All", match: [] },
  { label: "Active", match: ["claimed"] },
  { label: "In review", match: ["pending", "submitted", "appealed"] },
  { label: "Needs you", match: ["clarification", "rejected"] },
  { label: "Approved", match: ["approved"] },
];

export default function Activity() {
  const mode = useMode((s) => s.mode);
  const {
    assignments,
    assignmentsLoaded,
    assignmentsError,
    refreshAssignments,
  } = useFan();
  const legacy = useResearch((s) => s.reviews);
  const market = useAsync(() => bountyApi().marketplace(), [mode]);
  const [group, setGroup] = useState(0);
  useEffect(() => void refreshAssignments(), [refreshAssignments]);

  const g = groups[group];
  const rows = assignments.filter(
    (a) => !g.match.length || g.match.includes(a.status),
  );
  const count = (m: AssignmentStatus[]) =>
    assignments.filter((a) => m.includes(a.status)).length;

  return (
    <div className="hl-page">
      <header className="hl-head">
        <div>
          <h1>Activity</h1>
          <p className="muted">Your assignments and review decisions.</p>
        </div>
      </header>
      <div className="hl-chips" role="group" aria-label="Filter activity">
        {groups.map((x, i) => (
          <button
            key={x.label}
            aria-pressed={group === i}
            className={group === i ? "on" : ""}
            onClick={() => setGroup(i)}
          >
            {x.label}
            {x.match.length > 0 && count(x.match) > 0 && (
              <b>{count(x.match)}</b>
            )}
          </button>
        ))}
      </div>
      {assignmentsError ? (
        <ErrorState
          title="Couldn't load activity"
          message={assignmentsError}
          onRetry={refreshAssignments}
        />
      ) : !assignmentsLoaded ? (
        <Loading label="Loading activity" />
      ) : rows.length ? (
        <ul className="hl-rows">
          {rows.map((a) => {
            const b = market.data?.find((x) => x.id === a.bountyId);
            return (
              <motion.li layout key={a.id}>
                <button
                  onClick={() =>
                    go(
                      a.status === "claimed"
                        ? `fan/task/${a.id}`
                        : `fan/submission/${a.id}`,
                    )
                  }
                >
                  {b ? (
                    <MediaThumb media={b.media} alt="" />
                  ) : (
                    <span className="hl-thumb" />
                  )}
                  <span className="hl-row-main">
                    <strong>{b?.title ?? a.bountyTitle ?? "Bounty"}</strong>
                    <small>
                      {a.status === "claimed"
                        ? `${timeLeft(a.expiresAt)} to submit`
                        : a.submittedAt
                          ? `Submitted ${shortDate(a.submittedAt)}`
                          : `Claimed ${shortDate(a.claimedAt)}`}
                    </small>
                  </span>
                  <StatusPill status={a.status} />
                  {a.status === "approved" && a.pointsAwarded ? (
                    <Points value={a.pointsAwarded} state="confirmed" />
                  ) : b && ["pending", "appealed"].includes(a.status) ? (
                    <Points value={b.pointsPerReview} state="pending" />
                  ) : (
                    <span />
                  )}
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </motion.li>
            );
          })}
        </ul>
      ) : (
        <div className="hl-empty">
          <strong>
            {assignments.length ? "Nothing here." : "No assignments yet."}
          </strong>
          <p className="muted">
            Claim a bounty to start. Your reviews and decisions show up here.
          </p>
          <Button variant="primary" onClick={() => go("fan/discover")}>
            Browse bounties
          </Button>
        </div>
      )}
      {legacy.length > 0 && (
        <section className="hl-section">
          <h2 className="hl-h3">Classic first-listen tests</h2>
          <ul className="hl-rows">
            {legacy.map((r) => (
              <li key={r.id}>
                <button onClick={() => go(`fan/receipt/${r.id}`)}>
                  <span className="hl-thumb" />
                  <span className="hl-row-main">
                    <strong>
                      {opportunities.find((o) => o.id === r.opportunity)
                        ?.title ?? "Private audience test"}
                    </strong>
                    <small>
                      {r.id} ·{" "}
                      {new Date(r.submittedAt).toLocaleDateString("en-GB")}
                    </small>
                  </span>
                  <span className="hl-astatus">{r.status}</span>
                  <span />
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
