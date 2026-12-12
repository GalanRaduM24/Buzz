import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Gift,
  Headphones,
  Ticket,
} from "lucide-react";
import {
  Button,
  DemoLabel,
  Modal,
  PageHeader,
  useToast,
} from "../components/ui";
import { useResearch } from "./state";
import { spring } from "../lib/motion";
export function RewardProgress() {
  const rewards = useResearch((s) => s.rewards);
  return (
    <div className="reward-progress">
      <div className="row between">
        <span>
          {rewards.progress} of {rewards.threshold} validated reviews
        </span>
        <span>100 pts / milestone</span>
      </div>
      <div className="reward-segments">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i}>
            <motion.i
              initial={{ scaleX: 0 }}
              animate={{ scaleX: i < rewards.progress ? 1 : 0 }}
              transition={{ ...spring, delay: i * 0.04 }}
            />
          </span>
        ))}
      </div>
      <p>
        {rewards.progress >= 5
          ? "Confirmed demo milestone snapshot. 100 points added by the supplied state."
          : `${rewards.pending} pending review${rewards.pending === 1 ? "" : "s"} · Honest feedback counts, regardless of sentiment.`}
      </p>
    </div>
  );
}
export default function Rewards() {
  const { rewards, voucher, previewVoucher } = useResearch();
  const [ticket, setTicket] = useState(false);
  const [details, setDetails] = useState(false);
  const notify = useToast();
  return (
    <>
      <PageHeader
        eyebrow="YOUR BUZZ / A FAIR EXCHANGE"
        title="Good opinions deserve good things."
        subtitle="For showing up, listening closely, and being honest."
      >
        <DemoLabel>Illustrative rewards · no partner agreements</DemoLabel>
      </PageHeader>
      <div className="rewards-balance-layout">
        <section className="points-balance">
          <div className="row between">
            <span className="eyebrow">YOUR AVAILABLE POINTS</span>
            <Gift size={19} strokeWidth={1.5} />
          </div>
          <motion.strong
            key={rewards.balance}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={spring}
          >
            {rewards.balance}
            <span> pts</span>
          </motion.strong>
          <span>Confirmed demonstration balance · no cash value</span>
          <RewardProgress />
        </section>
        <div className="reward-editorial">
          <Ticket size={32} strokeWidth={1} />
          <h2>
            A little closer
            <br />
            to the music.
          </h2>
          <p>
            Tickets, independent merch, and a first listen to what’s next.
            Preview the possibilities below.
          </p>
          <span className="small muted">
            No real redemption or payment is available.
          </span>
        </div>
      </div>
      <div className="section-heading">
        <h2>Something to look forward to.</h2>
        <DemoLabel>Example reward catalogue</DemoLabel>
      </div>
      <div className="reward-catalogue">
        <motion.article
          className="reward-ticket-card"
          whileHover={{ rotateX: 2, rotateY: -2, y: -3 }}
          transition={spring}
        >
          <div className="reward-ticket-art">
            <Ticket size={28} strokeWidth={1} />
            <span>LIVE / YOUR NEXT NIGHT OUT</span>
            <h3>
              One step closer
              <br />
              to the front row.
            </h3>
            <span className="reward-ticket-stub">
              ADMIT ONE / EXAMPLE REWARD
            </span>
          </div>
          <div className="reward-card-info">
            <div className="row between">
              <span className="eyebrow">CONCERT TICKET DISCOUNT</span>
              <strong>200 pts</strong>
            </div>
            <h3>A night worth remembering.</h3>
            <p>10% ticket discount · Example voucher</p>
            <Button variant="primary" onClick={() => setTicket(true)}>
              View demo voucher
              <ArrowUpRight size={14} />
            </Button>
          </div>
        </motion.article>
        <article className="merch-reward">
          <div className="merch-art">
            <span className="merch-tshirt">
              <span>
                buzz<span aria-hidden="true">✦</span>
                <small>LISTEN FIRST.</small>
              </span>
            </span>
            <span className="eyebrow">INDEPENDENT BY NATURE</span>
          </div>
          <div className="reward-card-info">
            <div className="row between">
              <span className="eyebrow">MERCHANDISE VOUCHER</span>
              <strong>500 pts</strong>
            </div>
            <h3>Wear your world.</h3>
            <p>
              {Math.max(0, 500 - rewards.balance)} more points needed ·
              Illustrative reward
            </p>
            <Button disabled>Not enough demo points</Button>
          </div>
        </article>
        <article className="exclusive-reward">
          <Headphones size={35} strokeWidth={1} />
          <span className="eyebrow">EXCLUSIVE CONTENT ACCESS</span>
          <h3>
            The music
            <br />
            behind the music.
          </h3>
          <p>A private session, before the release.</p>
          <span className="reward-unavailable">
            Not available · No partner offer connected
          </span>
        </article>
      </div>
      <section className="reward-ledger">
        <h2>The little milestones.</h2>
        <div>
          <span className="ledger-icon">
            <Check size={14} />
          </span>
          <span>
            <strong>Participation milestone</strong>
            <small>Historical confirmed fixture · Dec 10, 2026</small>
          </span>
          <b>+100 pts</b>
        </div>
        <div>
          <span className="ledger-icon">
            <Check size={14} />
          </span>
          <span>
            <strong>Previous review milestone</strong>
            <small>Historical confirmed fixture · Dec 3, 2026</small>
          </span>
          <b>+100 pts</b>
        </div>
        <div>
          <span className="ledger-icon">
            <Gift size={14} />
          </span>
          <span>
            <strong>Opening balance adjustment</strong>
            <small>Imported demonstration ledger</small>
          </span>
          <b>+40 pts</b>
        </div>
        {rewards.balance === 340 && (
          <motion.div
            initial={{ clipPath: "inset(0 100% 0 0)" }}
            animate={{ clipPath: "inset(0 0% 0 0)" }}
          >
            <span className="ledger-icon">
              <Check size={14} />
            </span>
            <span>
              <strong>Confirmed recorded milestone</strong>
              <small>Loaded fixture includes two newly validated reviews</small>
            </span>
            <b>+100 pts</b>
          </motion.div>
        )}
        {voucher && (
          <div>
            <span className="ledger-icon">
              <Ticket size={14} />
            </span>
            <span>
              <strong>Concert voucher previewed</strong>
              <small>No points debited · No redemption transaction</small>
            </span>
            <b>Preview only</b>
          </div>
        )}
      </section>
      <Modal
        open={ticket}
        onClose={() => setTicket(false)}
        title="A night on the horizon."
        description="Example voucher preview. Not redeemable, with no real venue, artist, or partner agreement."
      >
        <motion.div
          className="voucher"
          initial={{ clipPath: "inset(0 0 100% 0)", rotateX: 8 }}
          animate={{ clipPath: "inset(0 0 0% 0)", rotateX: 0 }}
          transition={spring}
        >
          <div className="voucher-header">
            <span className="hitlab-wordmark">buzz</span>
            <Ticket size={25} strokeWidth={1.3} />
          </div>
          <span className="eyebrow">LIVE MUSIC / DEMO VOUCHER</span>
          <h2>
            The next great
            <br />
            night starts here.
          </h2>
          <div className="voucher-offer">
            10<span>% off</span>
          </div>
          <div className="voucher-perforation" />
          <div className="voucher-code">DEMO — NOT REDEEMABLE</div>
          <div className="voucher-barcode" aria-hidden="true" />
          <span className="small">
            200 point example · No points will be deducted
          </span>
        </motion.div>
        <button
          className="voucher-details-toggle"
          aria-expanded={details}
          onClick={() => setDetails(!details)}
        >
          Voucher details
          <ChevronDown size={14} />
        </button>
        <AnimatePresence>
          {details && (
            <motion.div
              className="voucher-details"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
            >
              <p>
                Illustrative concert-ticket discount. Real availability,
                eligibility, partner terms, and expiry must come from the
                rewards service.
              </p>
              <p>
                Demonstration balance: {rewards.balance} pts. Previewing changes
                neither balance nor eligibility.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="modal-actions">
          <Button onClick={() => setTicket(false)}>Keep exploring</Button>
          <Button
            variant="primary"
            onClick={() => {
              previewVoucher();
              notify(
                "Voucher preview saved. No redemption or points debit occurred.",
              );
              setTicket(false);
            }}
          >
            Save demo voucher
            <Check size={14} />
          </Button>
        </div>
      </Modal>
    </>
  );
}
