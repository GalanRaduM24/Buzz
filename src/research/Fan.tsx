import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Clock,
  Gift,
  Headphones,
  Info,
  Mail,
  MessageSquare,
  Play,
  ShieldCheck,
} from "lucide-react";
import {
  Button,
  Empty,
  Modal,
  PageHeader,
  Select,
  useToast,
} from "../components/ui";
import { useResearch, go } from "./state";
import { opportunities } from "./fixtures";
import type { ValidationStatus } from "./types";
import MediaSandbox from "./MediaSandbox";
import Feedback from "./Feedback";
import Profile from "./Profile";
import Rewards, { RewardProgress } from "./Rewards";
import { spring } from "../lib/motion";
export default function Fan({
  section = "discover",
  id,
}: {
  section?: string;
  id?: string;
}) {
  if (section === "watch") return <MediaSandbox id={id} />;
  if (section === "feedback") return <Feedback id={id} />;
  if (section === "receipt") return <Receipt id={id} />;
  if (section === "rewards") return <Rewards />;
  if (section === "profile") return <Profile />;
  if (section === "activity") return <Activity />;
  return <Discover />;
}
function Discover() {
  const { profile } = useResearch();
  const [genre, setGenre] = useState("For you");
  const [terms, setTerms] = useState<string | null>(null);
  const visible = opportunities.filter(
    (o) => genre === "For you" || o.genre === genre,
  );
  function start(id: string) {
    go(`fan/watch/${id}`);
  }
  return (
    <>
      <PageHeader
        eyebrow="YOUR HITLAB / A FIRST LISTEN"
        title="Your next discovery starts here."
        subtitle={`A little ahead of the crowd. A little closer to the music, ${profile.name.split(" ")[0]}.`}
      >
        <span className="fan-greeting">
          <Headphones size={17} strokeWidth={1.4} />
          Made for curious ears.
        </span>
      </PageHeader>
      <div className="fan-discover-top">
        <div className="discovery-intro">
          <span className="eyebrow">PRIVATE RESEARCH. REAL PERSPECTIVE.</span>
          <h2>
            Listen before
            <br />
            the world does.
          </h2>
          <p>
            Unreleased ideas, independent artists, and a chance to help shape
            what comes next.
          </p>
        </div>
        <div className="fan-milestone">
          <div className="row between">
            <span className="eyebrow">YOUR NEXT LITTLE MILESTONE</span>
            <Gift size={18} />
          </div>
          <RewardProgress />
          <button onClick={() => go("fan/rewards")}>
            Explore the rewards
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
      <div className="discover-filters">
        <div className="tabs" role="tablist" aria-label="Research genres">
          {["For you", "Indie", "Alternative", "Pop"].map((g) => (
            <button
              key={g}
              role="tab"
              aria-selected={genre === g}
              className={genre === g ? "selected" : ""}
              onClick={() => setGenre(g)}
            >
              {g}
            </button>
          ))}
        </div>
        <span className="small muted">
          Eligible opportunities · Demo catalogue
        </span>
      </div>
      <div className="opportunities-grid">
        {visible.map((o, i) => (
          <motion.article
            layout
            key={o.id}
            className={`research-opportunity ${i === 0 ? "featured-opportunity" : ""}`}
            transition={spring}
          >
            <motion.button
              layoutId={`opportunity-${o.id}`}
              className="opportunity-art"
              onClick={() => start(o.id)}
            >
              <img src={o.image} alt="Representative music research artwork" />
              <span className="opportunity-private">
                <ShieldCheck size={10} />
                PRIVATE FIRST LOOK
              </span>
              <span className="opportunity-art-title">
                {o.id === "after-hours" ? (
                  <>
                    After
                    <br />
                    <em>Hours.</em>
                  </>
                ) : o.id === "cover-art" ? (
                  <>
                    The art.
                    <br />
                    The feeling.
                  </>
                ) : o.id === "visual-story" ? (
                  <>
                    Three frames.
                    <br />
                    One feeling.
                  </>
                ) : (
                  <>
                    In the
                    <br />
                    moment.
                  </>
                )}
              </span>
              <span className="opportunity-art-bottom">
                YOUR FIRST IMPRESSION / {String(i + 1).padStart(2, "0")}
              </span>
              <span className="opportunity-play">
                <Play size={18} fill="currentColor" />
              </span>
            </motion.button>
            <div className="opportunity-copy">
              <div className="row between">
                <span className="eyebrow accent">
                  {o.genre} / {o.type}
                </span>
                <span className="small muted">{o.time}</span>
              </div>
              <h3>{o.title}</h3>
              <p>{o.subtitle}</p>
              <div className="opportunity-requirements">
                <span>
                  <Clock size={12} />
                  {o.duration}
                </span>
                <span>
                  <MessageSquare size={12} />
                  {o.questions} questions
                </span>
                <span>Adult participants</span>
              </div>
              <div className="opportunity-reward-rule">
                <Gift size={12} />
                <span>Counts toward 100 pts / 5 validated reviews</span>
                <button
                  aria-label={`View reward terms for ${o.title}`}
                  onClick={() => setTerms(o.id)}
                >
                  <Info size={12} />
                </button>
              </div>
              <Button
                variant={i === 0 ? "primary" : "secondary"}
                onClick={() => start(o.id)}
              >
                Start private test
                <ArrowUpRight size={14} />
              </Button>
            </div>
          </motion.article>
        ))}
      </div>
      {!visible.length && (
        <Empty
          title="More music is on the way."
          description="Choose another genre to explore the demo catalogue."
        />
      )}
      <section className="fan-invitation">
        <span className="fan-invitation-icon">
          <Mail size={23} strokeWidth={1.4} />
        </span>
        <div>
          <span className="eyebrow accent">A PRIVATE INVITATION</span>
          <h3>A first look at After Hours.</h3>
          <p>Matched to your indie preferences · Illustrative invitation</p>
        </div>
        <Button onClick={() => start("after-hours")}>
          View test
          <ArrowRight size={13} />
        </Button>
      </section>
      <div className="fan-trust">
        <ShieldCheck size={15} />
        <p>
          Your perspective is the point. Honest negative feedback is equally
          eligible.{" "}
          <span>All opportunities and rewards are demonstrations.</span>
        </p>
      </div>
      <Modal
        open={terms !== null}
        onClose={() => setTerms(null)}
        title="A fair exchange."
        description="Five validated reviews unlock 100 points in this demonstration model. Rewards depend on valid participation, never positive answers."
      >
        <p className="muted small">
          This opportunity counts as one review. Validation is pending until
          supplied by the quality service or an explicitly loaded fixture. Demo
          points have no cash value. No reward partner is connected.
        </p>
        <div className="modal-actions">
          <Button onClick={() => setTerms(null)}>Got it</Button>
        </div>
      </Modal>
    </>
  );
}
function Receipt({ id }: { id?: string }) {
  const { reviews, setReviewStatus, loadValidatedSnapshot } = useResearch();
  const review = reviews.find((r) => r.id === id);
  const [appeal, setAppeal] = useState(false);
  const [text, setText] = useState("");
  const [clarify, setClarify] = useState(false);
  const notify = useToast();
  if (!review)
    return (
      <Empty
        title="No response to inspect yet."
        description="Complete a private test to receive a participation receipt."
      >
        <Button onClick={() => go("fan/discover")}>
          Find your next listen
        </Button>
      </Empty>
    );
  const validated = review.status === "Validated";
  const invalid = review.status === "Invalid";
  const pending = review.status === "Pending";
  const needsClarification = review.status === "Needs clarification";
  const labels = {
    Pending: "A little patience. Your opinion is in.",
    Validated: "Your perspective counts.",
    Invalid: "Let’s take another look.",
    "Needs clarification": "A little more context would help.",
    "Needs human review": "A human will take a closer look.",
    Appealed: "Your appeal has been recorded.",
  };
  function fixture(status: ValidationStatus) {
    const reason =
      status === "Validated"
        ? "Confirmed demonstration validation. A recorded milestone snapshot includes two newly validated reviews."
        : status === "Invalid"
          ? "Demonstration assessment: a required answer is marked missing. You can request clarification or appeal this fixture decision."
          : status === "Needs clarification"
            ? "Please add a specific detail about the tested creative. Your opinion can be positive or negative."
            : status === "Needs human review"
              ? "The quality signals are uncertain. A human reviewer should inspect the available evidence."
              : "Your response is awaiting validation. No points have been issued.";
    setReviewStatus(review!.id, status, reason);
    if (status === "Validated") loadValidatedSnapshot();
    notify(`Loaded ${status.toLowerCase()} demonstration state.`);
  }
  return (
    <div className="receipt-page">
      <button className="back-link" onClick={() => go("fan/activity")}>
        <ArrowLeft size={13} />
        Your research activity
      </button>
      <motion.div
        className={`receipt-icon ${validated ? "validated" : ""}`}
        initial={{ scale: 0.8, rotate: -8 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={spring}
      >
        {validated ? (
          <Check size={30} />
        ) : invalid ? (
          <Info size={28} />
        ) : (
          <ShieldCheck size={28} strokeWidth={1.4} />
        )}
      </motion.div>
      <span className="eyebrow accent">
        PARTICIPATION RECEIPT / {review.id}
      </span>
      <h1>{labels[review.status]}</h1>
      <p className="receipt-description">{review.reason}</p>
      <div
        className={`receipt-status validation-status status-${review.status.toLowerCase().replaceAll(" ", "-")}`}
      >
        <span />
        {review.status}
      </div>
      <div className="receipt-evidence">
        <div>
          <span>Research</span>
          <strong>Private audience test</strong>
        </div>
        <div>
          <span>Submission</span>
          <strong>
            {new Date(review.submittedAt).toLocaleString("en-GB", {
              timeZone: "Europe/Bucharest",
            })}{" "}
            EET
          </strong>
        </div>
        <div>
          <span>Reward eligibility</span>
          <strong>
            {validated
              ? "Validated milestone fixture loaded"
              : pending
                ? "Pending quality validation"
                : "Awaiting review outcome"}
          </strong>
        </div>
        <div>
          <span>Privacy</span>
          <strong>Response in memory · no live submission</strong>
        </div>
      </div>
      <div className={`receipt-reward ${validated ? "confirmed" : ""}`}>
        <Gift size={20} />
        <div>
          <strong>
            {validated
              ? "A confirmed demo milestone."
              : "One honest opinion, one step closer."}
          </strong>
          <p>
            {validated
              ? "The supplied reward snapshot confirms 340 points. No payout occurred."
              : "Points remain unchanged while validation is pending."}
          </p>
        </div>
      </div>
      <RewardProgress />
      <div className="receipt-actions">
        <Button
          variant="primary"
          onClick={() => go(validated ? "fan/rewards" : "fan/discover")}
        >
          {validated ? "View my rewards" : "Discover another test"}
          <ArrowRight size={14} />
        </Button>
        {(invalid || needsClarification) && (
          <Button onClick={() => setClarify(true)}>Add clarification</Button>
        )}
        {!validated && (
          <Button onClick={() => setAppeal(true)}>
            {invalid ? "Appeal this decision" : "Request human review"}
          </Button>
        )}
      </div>
      {import.meta.env.DEV && (
        <div className="receipt-demo-controls">
          <span className="eyebrow">
            DEVELOPMENT ONLY / LOAD A SUPPLIED STATUS FIXTURE
          </span>
          <Select
            aria-label="Receipt demo status"
            value={review.status}
            onChange={(e) => fixture(e.target.value as ValidationStatus)}
          >
            {[
              "Pending",
              "Validated",
              "Needs clarification",
              "Needs human review",
              "Invalid",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
          <p>
            No live AI checks run here. Confirmed points appear only when the
            validated fixture is loaded.
          </p>
        </div>
      )}
      <Modal
        open={appeal || clarify}
        onClose={() => {
          setAppeal(false);
          setClarify(false);
        }}
        title={
          clarify
            ? "A little more context."
            : "Your perspective deserves a review."
        }
        description="Saved to this demonstration record only. No external review request is sent."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setReviewStatus(review.id, clarify ? "Pending" : "Appealed", text);
            setAppeal(false);
            setClarify(false);
            setText("");
            notify("Your note is saved in this demo session.");
          }}
        >
          <label className="field-label">
            {clarify ? "Clarification" : "Why would you like a human review?"}
            <textarea
              required
              minLength={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={4}
            />
          </label>
          <div className="modal-actions">
            <Button variant="primary" type="submit">
              Save {clarify ? "clarification" : "appeal"}
              <ArrowRight size={13} />
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
function Activity() {
  const reviews = useResearch((s) => s.reviews);
  const [filter, setFilter] = useState("All activity");
  return (
    <>
      <PageHeader
        eyebrow="YOUR HITLAB / RESEARCH ACTIVITY"
        title="Every first impression."
        subtitle="Your participation, review decisions, and the next step."
      >
        <Select
          aria-label="Activity status filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option>All activity</option>
          {[
            "Pending",
            "Validated",
            "Needs clarification",
            "Needs human review",
            "Invalid",
            "Appealed",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
      </PageHeader>
      {reviews.filter((r) => filter === "All activity" || r.status === filter)
        .length ? (
        <div className="fan-activity-list">
          {reviews
            .filter((r) => filter === "All activity" || r.status === filter)
            .map((r) => (
              <motion.button
                layout
                key={r.id}
                onClick={() => go(`fan/receipt/${r.id}`)}
              >
                <span className="activity-record-icon">
                  <MessageSquare size={20} />
                </span>
                <div>
                  <strong>
                    {opportunities.find((o) => o.id === r.opportunity)?.title ||
                      "Private audience test"}
                  </strong>
                  <span>
                    {r.id} · Submitted{" "}
                    {new Date(r.submittedAt).toLocaleDateString("en-GB")}
                  </span>
                </div>
                <span
                  className={`validation-status status-${r.status.toLowerCase().replaceAll(" ", "-")}`}
                >
                  {r.status}
                </span>
                <ChevronRight size={17} />
              </motion.button>
            ))}
        </div>
      ) : (
        <Empty
          title="The first one is always a discovery."
          description="Your review receipts will appear here after you complete a test."
        >
          <Button variant="primary" onClick={() => go("fan/discover")}>
            Find a private test
            <ArrowRight size={14} />
          </Button>
        </Empty>
      )}
      <div className="activity-policy">
        <ShieldCheck size={18} />
        <div>
          <h3>Your opinion belongs to you.</h3>
          <p>
            Every decision has an explanation. You can add context, ask for
            human review, or appeal from your receipt.
          </p>
        </div>
      </div>
    </>
  );
}
