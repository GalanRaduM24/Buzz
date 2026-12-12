import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  ChevronRight,
  Clock,
  Info,
  MessageSquare,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  Button,
  DemoLabel,
  Empty,
  Modal,
  PageHeader,
  Select,
  useToast,
} from "../components/ui";
import { useResearch, go } from "./state";
import type { ValidationStatus } from "./types";
import { spring } from "../lib/motion";
const statuses: ValidationStatus[] = [
  "Pending",
  "Validated",
  "Needs clarification",
  "Needs human review",
  "Invalid",
  "Appealed",
];
export default function Quality() {
  const { quality, decide } = useResearch();
  const [filter, setFilter] = useState("All statuses");
  const [selected, setSelected] = useState("R-128");
  const [decision, setDecision] = useState<ValidationStatus | null>(null);
  const [reason, setReason] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const notify = useToast();
  const records = quality.filter(
    (r) => filter === "All statuses" || r.status === filter,
  );
  const record = quality.find((r) => r.id === selected) || records[0];
  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!decision || !record) return;
    decide(record.id, decision, reason);
    setDecision(null);
    setReason("");
    notify("Human decision saved to the demo review queue.");
  }
  return (
    <>
      <PageHeader
        eyebrow="HITLAB / AI QUALITY AGENT"
        title="Review the reviews."
        subtitle="Evidence first. Human judgment always."
      >
        <Button onClick={() => go("artist/results/after-hours")}>
          Research results
          <ArrowUpRight size={14} />
        </Button>
      </PageHeader>
      <div className="quality-summary">
        <span className="quality-summary-icon">
          <ShieldCheck size={25} strokeWidth={1.4} />
        </span>
        <p>
          <strong>A second look, with context.</strong>
          <span>
            AI suggestions support review. They do not determine honesty, and
            negative opinions are equally valid.
          </span>
        </p>
        <DemoLabel>Supplied assessment fixtures</DemoLabel>
      </div>
      <div className="quality-workspace">
        <section className="quality-queue">
          <div className="row between">
            <h2>The review queue</h2>
            <Select
              aria-label="Quality status filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option>All statuses</option>
              {statuses.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </div>
          <div className="quality-records">
            {records.map((r) => (
              <motion.button
                layout
                key={r.id}
                onClick={() => setSelected(r.id)}
                className={r.id === selected ? "selected" : ""}
              >
                <span className="quality-record-id">{r.id}</span>
                <span className="quality-record-title">
                  {r.reason.split(".")[0]}
                  <small
                    className={`validation-status status-${r.status.toLowerCase().replaceAll(" ", "-")}`}
                  >
                    {r.status}
                  </small>
                </span>
                <ChevronRight size={14} />
              </motion.button>
            ))}
          </div>
          {!records.length && (
            <Empty
              title="No responses in this view."
              description="Choose another status to inspect the queue."
            />
          )}
          <p className="quality-policy">
            <Info size={13} />
            Quality checks assess relevant evidence, never sentiment, accent,
            identity, or writing sophistication.
          </p>
        </section>
        {record && (
          <AnimatePresence mode="wait">
            <motion.section
              className="quality-inspector"
              key={record.id}
              initial={{ x: 18, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={spring}
            >
              <div className="row between">
                <span className="eyebrow accent">
                  RESPONSE INSPECTOR / {record.id}
                </span>
                <span
                  className={`validation-status status-${record.status.toLowerCase().replaceAll(" ", "-")}`}
                >
                  {record.status}
                </span>
              </div>
              <h2>An opinion in context.</h2>
              <span className="small muted">
                Question: What stood out in the creative?
              </span>
              <blockquote>{record.text}</blockquote>
              <div className="quality-assessment">
                <span className="eyebrow">AGENT ASSESSMENT / FIXTURE</span>
                <p>{record.reason}</p>
                <span className="reason-code">
                  {record.id === "R-128"
                    ? "SIMILARITY_UNCERTAIN"
                    : record.id === "R-126"
                      ? "PLAYBACK_EVIDENCE_INCOMPLETE"
                      : record.status === "Invalid"
                        ? "REQUIRED_ANSWER_MISSING"
                        : "RELEVANCE_CHECK"}{" "}
                  · Human review available
                </span>
              </div>
              <h3>The supporting evidence</h3>
              <div className="quality-signals">
                {record.signals.map((s) => (
                  <div key={s.label}>
                    <span className={`quality-signal-icon ${s.state}`}>
                      {s.state === "pass" ? (
                        <Check size={13} />
                      ) : s.state === "missing" ? (
                        <X size={13} />
                      ) : (
                        <AlertCircle size={13} />
                      )}
                    </span>
                    <span>
                      <strong>{s.label}</strong>
                      <small>{s.value}</small>
                    </span>
                    <span>
                      {s.state === "pass"
                        ? "Supported"
                        : s.state === "missing"
                          ? "Missing"
                          : "Uncertain"}
                    </span>
                  </div>
                ))}
              </div>
              <div className="quality-next-step">
                <span className="eyebrow">RECOMMENDED NEXT ACTION</span>
                <p>
                  {record.status === "Validated"
                    ? "Keep this response in the research sample."
                    : record.status === "Invalid"
                      ? "Explain the missing requirement. Offer clarification or an appeal."
                      : "Inspect the evidence, then accept the response or request clarification. Uncertain cases can remain in human review."}
                </p>
              </div>
              <div className="human-review-controls">
                <Button
                  variant="primary"
                  onClick={() => {
                    setDecision("Validated");
                    setReason(
                      "Reviewed the available evidence. Response accepted after human review.",
                    );
                  }}
                >
                  <Check size={14} />
                  Accept response
                </Button>
                <Button
                  onClick={() => {
                    setDecision("Needs clarification");
                    setReason("");
                  }}
                >
                  <MessageSquare size={13} />
                  Request clarification
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setDecision("Invalid");
                    setReason("");
                  }}
                >
                  <X size={13} />
                  Reject with reason
                </Button>
              </div>
              <button
                className="decision-history-toggle"
                aria-expanded={showHistory}
                onClick={() => setShowHistory(!showHistory)}
              >
                <Clock size={13} />
                Decision history <span>{record.history.length}</span>
                <ChevronRight size={13} />
              </button>
              <AnimatePresence>
                {showHistory && (
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: "auto" }}
                    exit={{ height: 0 }}
                    className="decision-history"
                  >
                    {record.history.length ? (
                      record.history.map((h, i) => (
                        <div key={i}>
                          <strong>{h.status}</strong>
                          <p>{h.note}</p>
                          <small>
                            {new Date(h.at).toLocaleString("en-GB", {
                              timeZone: "Europe/Bucharest",
                            })}{" "}
                            EET · Demo human decision
                          </small>
                        </div>
                      ))
                    ) : (
                      <p className="muted small">
                        No human decisions recorded yet.
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          </AnimatePresence>
        )}
      </div>
      <Modal
        open={decision !== null}
        onClose={() => setDecision(null)}
        title={
          decision === "Validated"
            ? "Accept this response?"
            : decision === "Invalid"
              ? "Explain the decision."
              : "A chance to clarify."
        }
        description="This updates the demonstration review record only. No notification or reward transaction is sent."
      >
        <form onSubmit={submit}>
          <label className="field-label">
            Decision reason
            <textarea
              required
              minLength={10}
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Describe the evidence and what the participant can clarify…"
            />
          </label>
          <div className="modal-actions">
            <Button type="button" onClick={() => setDecision(null)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Save review decision
              <Check size={13} />
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
