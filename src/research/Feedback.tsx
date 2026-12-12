import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from "lucide-react";
import { AnimatedStepForm, Button, DemoLabel } from "../components/ui";
import { useResearch, go } from "./state";
import { spring } from "../lib/motion";
const questions = [
  {
    id: "listen",
    title: "Would you listen to the full song?",
    sub: "Go with your own first impression.",
    type: "single",
    choices: ["Yes, I would", "Maybe", "No, not for me"],
  },
  {
    id: "emotion",
    title: "How did it leave you feeling?",
    sub: "Choose the feelings that fit. More than one is welcome.",
    type: "multi",
    choices: [
      "Curious",
      "Moved",
      "Energized",
      "Calm",
      "Neutral",
      "Disconnected",
    ],
  },
  {
    id: "share",
    title: "Would you share this with someone?",
    sub: "From very unlikely to very likely.",
    type: "rating",
    choices: ["1", "2", "3", "4", "5"],
  },
  {
    id: "thought",
    title: "What stood out? What would you change?",
    sub: "Specific details help the artist. Your honest take is what matters.",
    type: "text",
    choices: [],
  },
];
export default function Feedback({ id = "after-hours" }: { id?: string }) {
  const { feedback, answer, submit, assignment } = useResearch();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const q = questions[step];
  const value = feedback[q.id];
  async function next(e: React.FormEvent) {
    e.preventDefault();
    if (
      !value ||
      (Array.isArray(value) && value.length === 0) ||
      (q.type === "text" && String(value).trim().length < 10)
    ) {
      setError(
        q.type === "text"
          ? "Add a specific thought of at least 10 characters."
          : "Choose an answer before continuing.",
      );
      return;
    }
    setError("");
    if (step < questions.length - 1) setStep(step + 1);
    else {
      setBusy(true);
      await new Promise((r) => setTimeout(r, 400));
      const receipt = submit();
      go(`fan/receipt/${receipt}`);
    }
  }
  if (!assignment)
    return (
      <div className="empty">
        <h1>Start with the creative.</h1>
        <p className="muted">
          Open your assigned material before submitting feedback.
        </p>
        <Button onClick={() => go(`fan/watch/${id}`)}>Open private test</Button>
      </div>
    );
  return (
    <div className="feedback-page">
      <button
        className="back-link"
        onClick={() => (step > 0 ? setStep(step - 1) : go(`fan/watch/${id}`))}
      >
        <ArrowLeft size={14} />
        {step > 0 ? "Previous question" : "Back to the creative"}
      </button>
      <div className="feedback-topline">
        <span className="eyebrow accent">YOUR HONEST FIRST IMPRESSION</span>
        <span>{String(step + 1).padStart(2, "0")} / 04</span>
      </div>
      <div className="question-progress">
        {questions.map((q, i) => (
          <span key={q.id}>
            <motion.i
              animate={{ scaleX: i <= step ? 1 : 0 }}
              transition={spring}
            />
          </span>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <AnimatedStepForm
          key={q.id}
          onSubmit={next}
          initial={{ x: 30, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -20, opacity: 0 }}
          transition={spring}
        >
          <span className="question-index">0{step + 1}</span>
          <h1>{q.title}</h1>
          <p className="muted">{q.sub}</p>
          {q.type === "text" ? (
            <label className="field-label">
              <span className="sr-only">Your feedback</span>
              <textarea
                autoFocus
                aria-label="Your feedback"
                value={typeof value === "string" ? value : ""}
                onChange={(e) => answer(q.id, e.target.value)}
                minLength={10}
                maxLength={2000}
                rows={6}
                placeholder="The opening caught my attention because…"
              />
              <span className="feedback-length">
                {typeof value === "string" ? value.length : 0} / 2000
              </span>
            </label>
          ) : (
            <div
              className={`question-options ${q.type === "rating" ? "rating-options" : ""}`}
              role="group"
              aria-label={q.title}
            >
              {q.choices.map((c, i) => {
                const selected = Array.isArray(value)
                  ? value.includes(c)
                  : value === c;
                return (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    transition={spring}
                    key={c}
                    aria-pressed={selected}
                    className={selected ? "selected" : ""}
                    onClick={() => {
                      answer(
                        q.id,
                        q.type === "multi"
                          ? Array.isArray(value)
                            ? selected
                              ? value.filter((x) => x !== c)
                              : [...value, c]
                            : [c]
                          : c,
                      );
                      setError("");
                    }}
                  >
                    <span>
                      {q.type === "rating" ? c : String.fromCharCode(65 + i)}
                    </span>
                    {q.type !== "rating" && <strong>{c}</strong>}
                    {q.type !== "rating" && (
                      <i>{selected && <Check size={12} />}</i>
                    )}
                  </motion.button>
                );
              })}
            </div>
          )}
          {q.type === "rating" && (
            <div className="rating-anchors">
              <span>Very unlikely</span>
              <span>Very likely</span>
            </div>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="feedback-form-bottom">
            <span>
              <ShieldCheck size={13} />
              Positive or negative. Equally valuable.
            </span>
            <Button variant="primary" type="submit" disabled={busy}>
              {busy
                ? "Submitting demo response…"
                : step === 3
                  ? "Submit feedback"
                  : "Continue"}
              <ArrowRight size={14} />
            </Button>
          </div>
          <DemoLabel>No live submission · response stays in memory</DemoLabel>
        </AnimatedStepForm>
      </AnimatePresence>
    </div>
  );
}
