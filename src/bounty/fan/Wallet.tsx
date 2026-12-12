import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { Coins, Copy, Ticket } from "lucide-react";
import { Button, Modal, useToast } from "../../components/ui";
import { ErrorState, Loading } from "../../components/states";
import { useAsync } from "../../lib/useAsync";
import { useMode } from "../../live/mode";
import { describeError } from "../../live/http";
import { spring } from "../../lib/motion";
import { bountyApi } from "../api";
import { useFan } from "../store";
import { shortDate } from "../ui";
import type { Redemption, Reward } from "../types";

/** Counts up only between two balances the API confirmed. */
function Balance({ value }: { value: number }) {
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => Math.round(v).toLocaleString("en"));
  const prev = useRef(value);
  useEffect(() => {
    if (value === prev.current) return;
    const c = animate(mv, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1] });
    prev.current = value;
    return () => c.stop();
  }, [value, mv]);
  return <motion.span>{text}</motion.span>;
}

export default function Wallet() {
  const mode = useMode((s) => s.mode);
  const { wallet, walletError, refreshWallet, setWallet } = useFan();
  const rewards = useAsync(() => bountyApi().rewards(), [mode]);
  const redemptions = useAsync(() => bountyApi().redemptions(), [mode]);
  const [tab, setTab] = useState<"tx" | "red">("tx");
  const [pick, setPick] = useState<Reward | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [voucher, setVoucher] = useState<Redemption | null>(null);
  // One idempotency key per confirmation, reused if the user retries it.
  const [attemptKey, setAttemptKey] = useState("");
  const notify = useToast();
  useEffect(() => void refreshWallet(), [refreshWallet]);

  async function redeem() {
    if (!pick) return;
    setBusy(true);
    setErr(null);
    try {
      const { redemption, wallet } = await bountyApi().redeem(
        pick.id,
        attemptKey,
      );
      setWallet(wallet);
      setPick(null);
      setVoucher(redemption);
      redemptions.reload();
    } catch (e) {
      setErr(describeError(e).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hl-page hl-wallet">
      <header className="hl-head">
        <div>
          <h1>Wallet</h1>
          <p className="muted">
            Points are added per validated review, after the creator's decision.
          </p>
        </div>
      </header>
      {walletError && !wallet ? (
        <ErrorState
          title="Couldn't load your wallet"
          message={walletError}
          onRetry={refreshWallet}
        />
      ) : !wallet ? (
        <Loading label="Loading wallet" />
      ) : (
        <section className="hl-balance" aria-label="Balance">
          <div>
            <span className="hl-balance-label">Available</span>
            <strong className="hl-balance-value">
              <Balance value={wallet.available} />
              <small> pts</small>
            </strong>
          </div>
          <dl>
            <div>
              <dt>Pending review</dt>
              <dd>{wallet.pending === null ? "—" : `${wallet.pending} pts`}</dd>
            </div>
            <div>
              <dt>Earned all time</dt>
              <dd>
                {wallet.lifetime === null ? "—" : `${wallet.lifetime} pts`}
              </dd>
            </div>
          </dl>
          {mode === "demo" && (
            <span className="hl-demo-chip">Demo balance · no cash value</span>
          )}
        </section>
      )}

      <section className="hl-section">
        <h2 className="hl-h2">Rewards</h2>
        {rewards.error ? (
          <ErrorState {...rewards.error} onRetry={rewards.reload} />
        ) : !rewards.data ? (
          <Loading label="Loading rewards" />
        ) : (
          <ul className="hl-vouchers">
            {rewards.data.map((r) => {
              const short = wallet ? Math.max(0, r.cost - wallet.available) : 0;
              return (
                <li
                  key={r.id}
                  className={`hl-voucher kind-${r.kind} ${!r.available ? "off" : ""}`}
                >
                  <div className="hl-voucher-face">
                    <span className="hl-voucher-kind">
                      <Ticket size={14} aria-hidden="true" /> {r.partner}
                    </span>
                    <strong>{r.value}</strong>
                    <span>{r.title}</span>
                  </div>
                  <div className="hl-voucher-stub">
                    <span className="hl-voucher-cost">
                      <Coins size={12} aria-hidden="true" /> {r.cost}
                    </span>
                    {r.demo && <em className="hl-demo-chip">Demo offer</em>}
                    {!r.available ? (
                      <small>{r.unavailableReason}</small>
                    ) : short > 0 ? (
                      <small>{short} more pts</small>
                    ) : (
                      <Button
                        variant="primary"
                        onClick={() => {
                          setPick(r);
                          setErr(null);
                          setAttemptKey(crypto.randomUUID());
                        }}
                      >
                        Redeem
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="hl-section">
        <div className="hl-tabs" role="tablist" aria-label="History">
          <button
            role="tab"
            aria-selected={tab === "tx"}
            className={tab === "tx" ? "on" : ""}
            onClick={() => setTab("tx")}
          >
            Transactions
          </button>
          <button
            role="tab"
            aria-selected={tab === "red"}
            className={tab === "red" ? "on" : ""}
            onClick={() => setTab("red")}
          >
            Redemptions
          </button>
        </div>
        {tab === "tx" ? (
          wallet?.transactions.length ? (
            <ul className="hl-ledger">
              {wallet.transactions.map((t) => (
                <motion.li
                  key={t.id}
                  layout
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                >
                  <span>
                    <strong>{t.label}</strong>
                    <small>
                      {shortDate(t.at)}
                      {t.status === "pending" ? " · pending" : ""}
                    </small>
                  </span>
                  <b className={t.points >= 0 ? "plus" : "minus"}>
                    {t.points >= 0 ? "+" : ""}
                    {t.points} pts
                  </b>
                </motion.li>
              ))}
            </ul>
          ) : (
            <p className="muted">No transactions yet.</p>
          )
        ) : redemptions.data?.length ? (
          <ul className="hl-ledger">
            {redemptions.data.map((r) => (
              <li key={r.id}>
                <span>
                  <strong>{r.title}</strong>
                  <small>
                    {shortDate(r.at)} · {r.status}
                    {r.demo ? " · demo" : ""}
                  </small>
                </span>
                <button className="text-link" onClick={() => setVoucher(r)}>
                  View voucher
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No redemptions yet.</p>
        )}
      </section>

      <Modal
        open={pick !== null}
        onClose={() => !busy && setPick(null)}
        title="Redeem this reward?"
        description={
          pick ? `${pick.cost} points will be deducted. ${pick.terms}` : ""
        }
      >
        {pick && wallet && (
          <div className="hl-claim-summary">
            <span>{pick.title}</span>
            <span>
              {wallet.available} → {wallet.available - pick.cost} pts
            </span>
          </div>
        )}
        {err && <ErrorState compact title="Couldn't redeem" message={err} />}
        <div className="modal-actions">
          <Button onClick={() => setPick(null)} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={redeem} disabled={busy}>
            {busy ? "Redeeming…" : "Confirm"}
          </Button>
        </div>
      </Modal>

      <Modal
        open={voucher !== null}
        onClose={() => setVoucher(null)}
        title="Your voucher"
      >
        {voucher && (
          <motion.div
            className="hl-ticket"
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            transition={spring}
          >
            <span className="hitlab-wordmark">
              buzz<span aria-hidden="true">✦</span>
            </span>
            <strong>{voucher.title}</strong>
            <div className="hl-ticket-perf" aria-hidden="true" />
            <code>{voucher.code ?? "Code pending"}</code>
            <small>
              {voucher.demo
                ? "Demonstration voucher · not redeemable"
                : `Issued ${shortDate(voucher.at)}`}
            </small>
          </motion.div>
        )}
        <div className="modal-actions">
          {voucher?.code && (
            <Button
              onClick={() =>
                navigator.clipboard
                  .writeText(voucher.code!)
                  .then(() => notify("Code copied."))
                  .catch(() => notify("Select the code to copy it."))
              }
            >
              <Copy size={13} /> Copy code
            </Button>
          )}
          <Button variant="primary" onClick={() => setVoucher(null)}>
            Done
          </Button>
        </div>
      </Modal>
    </div>
  );
}
