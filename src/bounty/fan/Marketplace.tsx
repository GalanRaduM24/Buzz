import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Clock, Search, Users } from "lucide-react";
import { Select } from "../../components/ui";
import { Disclosure, ErrorState } from "../../components/states";
import { Button } from "../../components/ui";
import { describeError } from "../../live/http";
import { useAsync } from "../../lib/useAsync";
import { useMode } from "../../live/mode";
import { useResearch, go } from "../../research/state";
import { spring } from "../../lib/motion";
import { bountyApi } from "../api";
import { useFan } from "../store";
import { MediaThumb, Points, availability, timeLeft } from "../ui";
import type { Bounty } from "../types";

const sorts = {
  reward: (a: Bounty, b: Bounty) => b.pointsPerReview - a.pointsPerReview,
  ending: (a: Bounty, b: Bounty) =>
    +new Date(a.deadline) - +new Date(b.deadline),
  quick: (a: Bounty, b: Bounty) => a.estMinutes - b.estMinutes,
};

export default function Marketplace() {
  const mode = useMode((s) => s.mode);
  const session = useResearch((s) => s.session?.id);
  const list = useAsync(() => bountyApi().marketplace(), [mode, session]);
  const { assignments, refreshAssignments } = useFan();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const [sort, setSort] = useState<keyof typeof sorts>("reward");
  const [showUnavailable, setShowUnavailable] = useState(true);
  useEffect(() => void refreshAssignments(), [refreshAssignments, mode]);

  const bounties = list.data ?? [];
  const categories = ["All", ...new Set(bounties.map((b) => b.category))];
  const visible = useMemo(
    () =>
      bounties
        .filter((b) => cat === "All" || b.category === cat)
        .filter((b) =>
          `${b.title} ${b.task} ${b.creator.visible ? b.creator.name : ""}`
            .toLowerCase()
            .includes(q.trim().toLowerCase()),
        )
        .filter((b) => showUnavailable || availability(b).ok)
        .sort((a, b) => {
          const av = availability(a).ok,
            bv = availability(b).ok;
          return av === bv ? sorts[sort](a, b) : av ? -1 : 1;
        }),
    [bounties, cat, q, sort, showUnavailable],
  );
  const active = assignments.filter((a) => a.status === "claimed");
  const openCount = bounties.filter((b) => availability(b).ok).length;

  return (
    <div className="hl-page">
      <header className="hl-head">
        <div>
          <h1>Bounties</h1>
          <p className="muted">
            {list.data
              ? `${openCount} open · points for every validated review, whatever your opinion.`
              : "Points for every validated review, whatever your opinion."}
          </p>
        </div>
      </header>

      {mode === "live" && <InvitationBox onAccepted={list.reload} />}

      {active.length > 0 && (
        <div
          className="hl-continue"
          role="region"
          aria-label="Active assignments"
        >
          {active.map((a) => {
            const b = bounties.find((x) => x.id === a.bountyId);
            return (
              <button key={a.id} onClick={() => go(`fan/task/${a.id}`)}>
                <span className="hl-dot" aria-hidden="true" />
                <span>
                  <strong>Continue: {b?.title ?? "your assignment"}</strong>
                  <small>{timeLeft(a.expiresAt)} to submit</small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      )}

      <div className="hl-filterbar">
        <label className="hl-search">
          <Search size={15} aria-hidden="true" />
          <input
            aria-label="Search bounties"
            placeholder="Search bounties or creators"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="hl-chips" role="group" aria-label="Category">
          {categories.map((c) => (
            <button
              key={c}
              aria-pressed={cat === c}
              className={cat === c ? "on" : ""}
              onClick={() => setCat(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <Select
          aria-label="Sort bounties"
          value={sort}
          onChange={(e) => setSort(e.target.value as keyof typeof sorts)}
        >
          <option value="reward">Highest reward</option>
          <option value="ending">Ending soon</option>
          <option value="quick">Quickest</option>
        </Select>
        <label className="hl-toggle">
          <input
            type="checkbox"
            checked={showUnavailable}
            onChange={(e) => setShowUnavailable(e.target.checked)}
          />
          Show unavailable
        </label>
      </div>

      {list.error ? (
        <ErrorState {...list.error} onRetry={list.reload} />
      ) : list.loading && !list.data ? (
        <div
          className="hl-bounty-grid"
          aria-busy="true"
          aria-label="Loading bounties"
        >
          {[0, 1, 2].map((i) => (
            <div key={i} className="hl-bounty-card skeleton-card" />
          ))}
        </div>
      ) : visible.length ? (
        <motion.ul className="hl-bounty-grid" layout>
          <AnimatePresence initial={false}>
            {visible.map((b) => (
              <BountyCard
                key={b.id}
                b={b}
                claimed={assignments.some(
                  (a) => a.bountyId === b.id && a.status === "claimed",
                )}
              />
            ))}
          </AnimatePresence>
        </motion.ul>
      ) : (
        <div className="hl-empty">
          <strong>
            {bounties.length ? "No bounties match." : "No bounties right now."}
          </strong>
          <p className="muted">
            {bounties.length
              ? "Try another search or category."
              : "New research opportunities appear here as creators publish them."}
          </p>
        </div>
      )}
    </div>
  );
}

function BountyCard({ b, claimed }: { b: Bounty; claimed: boolean }) {
  const av = availability(b);
  const used = b.slotsTotal - b.slotsRemaining;
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={spring}
      className={`hl-bounty-card ${av.ok ? "" : "unavailable"}`}
    >
      <button
        onClick={() => go(`fan/bounty/${b.id}`)}
        aria-label={`${b.title}, ${b.pointsPerReview} points per validated review${av.ok ? "" : `, unavailable: ${av.reason}`}`}
      >
        <motion.span
          layoutId={`bounty-media-${b.id}`}
          className="hl-bounty-media"
        >
          <MediaThumb media={b.media} alt="" />
          <span className="hl-bounty-reward">
            <Points value={b.pointsPerReview} />
          </span>
        </motion.span>
        <span className="hl-bounty-body">
          <span className="hl-bounty-creator">
            {b.creator.visible
              ? b.creator.name
              : "Creator hidden until you submit"}
            {b.demo && <em className="hl-demo-chip">Demo</em>}
          </span>
          <strong>{b.title}</strong>
          <span className="hl-bounty-task">{b.task}</span>
          <span className="hl-bounty-meta">
            <span>
              <Clock size={12} aria-hidden="true" /> {b.estMinutes} min
            </span>
            <span>
              <Users size={12} aria-hidden="true" /> {b.slotsRemaining} of{" "}
              {b.slotsTotal} left
            </span>
            <span>{timeLeft(b.deadline)}</span>
          </span>
          <span className="hl-slots" aria-hidden="true">
            <i style={{ width: `${(used / b.slotsTotal) * 100}%` }} />
          </span>
          {claimed ? (
            <span className="hl-bounty-state ok">Claimed · continue</span>
          ) : !av.ok ? (
            <span className="hl-bounty-state">{av.reason}</span>
          ) : null}
        </span>
      </button>
    </motion.li>
  );
}

export function InvitationBox({
  onAccepted,
  initial = "",
}: {
  onAccepted?: () => void;
  initial?: string;
}) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function accept(e?: React.FormEvent) {
    e?.preventDefault();
    if (!value.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const b = await bountyApi().acceptInvitation(value);
      onAccepted?.();
      go(`fan/bounty/${b.id}`);
    } catch (err) {
      setError(describeError(err).message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (initial) void accept();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);
  return (
    <Disclosure
      summary="Have a private invitation?"
      defaultOpen={Boolean(initial)}
    >
      <form className="hl-pulse-query" onSubmit={accept}>
        <label className="hl-search">
          <input
            aria-label="Invitation link or code"
            placeholder="Paste the invitation link or code"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        <Button
          type="submit"
          variant="primary"
          disabled={busy || !value.trim()}
        >
          {busy ? "Accepting…" : "Accept invitation"}
        </Button>
      </form>
      {error && (
        <ErrorState
          compact
          title="Couldn't accept the invitation"
          message={error}
        />
      )}
    </Disclosure>
  );
}
