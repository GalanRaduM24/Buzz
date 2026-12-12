import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  FlaskConical,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { experimentTrace } from "../data/experiment";
import { images } from "../data/fixtures";
import {
  variantColors,
  PosteriorChart,
  CredibleInterval,
} from "../components/ExperimentCharts";
import {
  Button,
  DemoLabel,
  IconButton,
  Modal,
  PageHeader,
  SectionHeading,
  Select,
  useToast,
} from "../components/ui";
const variants = [
  {
    name: "The emotional hook",
    label: "Lead with the feeling.",
    image: images.artist,
  },
  {
    name: "The curiosity gap",
    label: "Leave something unsaid.",
    image: images.studio,
  },
  {
    name: "The shared moment",
    label: "Let the room speak.",
    image: images.crowd,
  },
];
export default function HitLab() {
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [budget, setBudget] = useState(1200);
  const [selected, setSelected] = useState<number | null>(null);
  const [chart, setChart] = useState("Cumulative reward");
  const [experiment, setExperiment] = useState("Hook performance");
  const [experiments, setExperiments] = useState([
    "Hook performance",
    "Slide structure",
    "Caption styling",
  ]);
  const [create, setCreate] = useState(false);
  const [metric, setMetric] = useState("Engagement / impression");
  const [variantSelection, setVariantSelection] = useState([true, true, true]);
  const notify = useToast();
  const snapshot = experimentTrace[step];
  const limit = Math.min(12, Math.floor(budget / 100));
  useEffect(() => {
    if (!running) return;
    if (step >= limit) {
      setRunning(false);
      return;
    }
    const timer = setTimeout(
      () => setStep((s) => Math.min(limit, s + 1)),
      1200 / speed,
    );
    return () => clearTimeout(timer);
  }, [running, speed, limit, step]);
  function reset() {
    setRunning(false);
    setStep(0);
  }
  const complete = step >= limit;
  const uplift = snapshot.baseline
    ? ((snapshot.reward / snapshot.baseline - 1) * 100).toFixed(1)
    : "0.0";
  const missingMetric = metric !== "Engagement / impression";
  return (
    <>
      <PageHeader
        eyebrow="BUZZ / ADAPTIVE SIMULATION"
        title="Adaptive research"
        subtitle="Explore a supplied experiment trace. Synthetic observations, no live optimization."
      >
        <DemoLabel>Recorded fixture playback</DemoLabel>
        <Button variant="primary" onClick={() => setCreate(true)}>
          <Plus size={15} />
          New experiment
        </Button>
      </PageHeader>
      <div className="lab-experiment-header">
        <div className="row">
          <span className="lab-icon">
            <FlaskConical size={22} strokeWidth={1.5} />
          </span>
          <div>
            <div className="eyebrow accent">CREATIVE EXPERIMENT / 001</div>
            <Select
              aria-label="Experiment selection"
              className="experiment-select"
              value={experiment}
              onChange={(e) => {
                setExperiment(e.target.value);
                reset();
              }}
            >
              {experiments.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </div>
        </div>
        <div className="experiment-status">
          <span className={running ? "status-dot" : "stone-dot"} />
          <span role="status">
            {running
              ? "Playing trace"
              : complete
                ? "Playback complete"
                : "Ready to explore"}
          </span>
          <span className="small muted">
            Same illustrative trace for each demo
          </span>
        </div>
      </div>
      <div className="lab-controls">
        <div className="row">
          <Button
            variant="primary"
            disabled={missingMetric}
            onClick={() => {
              if (complete) reset();
              setRunning(!running);
            }}
          >
            {running ? <Pause size={14} /> : <Play size={14} />}{" "}
            {running
              ? "Pause"
              : step > 0 && !complete
                ? "Resume"
                : "Run simulation"}
          </Button>
          <IconButton aria-label="Reset experiment" onClick={reset}>
            <RotateCcw size={15} />
          </IconButton>
          <Select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          >
            <option value={0.5}>0.5× speed</option>
            <option value={1}>1× speed</option>
            <option value={2}>2× speed</option>
            <option value={4}>4× speed</option>
          </Select>
        </div>
        <div className="row wrap">
          <label className="inline-field">
            Budget
            <Select
              aria-label="Observation budget"
              value={budget}
              onChange={(e) => {
                setBudget(Number(e.target.value));
                reset();
              }}
            >
              {[300, 600, 900, 1200].map((n) => (
                <option key={n} value={n}>
                  {n.toLocaleString()} observations
                </option>
              ))}
            </Select>
          </label>
          <label className="inline-field">
            Reward
            <Select
              aria-label="Reward metric"
              value={metric}
              onChange={(e) => {
                setMetric(e.target.value);
                reset();
              }}
            >
              <option>Engagement / impression</option>
              <option>Completion rate</option>
            </Select>
          </label>
          <Select aria-label="Baseline strategy">
            <option>Uniform baseline</option>
            <option disabled>Custom baseline · requires trace</option>
          </Select>
        </div>
      </div>
      {missingMetric ? (
        <div className="empty">
          <h2>A new metric needs a new trace.</h2>
          <p className="muted">
            The supplied demo contains engagement rewards. Connect a
            completion-rate trace through the experiment adapter.
          </p>
          <Button onClick={() => setMetric("Engagement / impression")}>
            Explore the supplied trace
          </Button>
        </div>
      ) : (
        <>
          <div className="lab-progress">
            <motion.span animate={{ width: `${(step / limit) * 100}%` }} />
          </div>
          <div className="lab-metrics">
            <div>
              <span className="eyebrow">OBSERVATIONS</span>
              <strong>
                {snapshot.observations.toLocaleString()}
                <small> / {budget.toLocaleString()}</small>
              </strong>
            </div>
            <div>
              <span className="eyebrow">ADAPTIVE REWARD</span>
              <strong>
                {snapshot.reward}
                <small> engagements</small>
              </strong>
            </div>
            <div>
              <span className="eyebrow">UNIFORM BASELINE</span>
              <strong>
                {snapshot.baseline}
                <small> engagements</small>
              </strong>
            </div>
            <div>
              <span className="eyebrow">REWARD UPLIFT</span>
              <strong className="positive">
                +{uplift}%<ArrowUpRight size={22} />
              </strong>
            </div>
          </div>
          <div className="lab-main-grid">
            <section className="posterior-panel">
              <div className="row between">
                <div>
                  <h2>The shape of certainty.</h2>
                  <p className="small muted">
                    Posterior Beta distributions · Supplied experiment state
                  </p>
                </div>
                <DemoLabel>95% credible intervals</DemoLabel>
              </div>
              <PosteriorChart
                snapshot={snapshot}
                selected={selected}
                onSelect={setSelected}
              />
              <div className="variant-legend">
                {variants.map((v, i) => (
                  <button
                    key={v.name}
                    onClick={() => setSelected(selected === i ? null : i)}
                    aria-pressed={selected === i}
                  >
                    <i style={{ background: variantColors[i] }} />
                    {String.fromCharCode(65 + i)} · {v.name}
                  </button>
                ))}
              </div>
            </section>
            <aside className="next-action">
              <div className="eyebrow">
                <Sparkles size={13} /> THE NEXT MOVE
              </div>
              <span className="recommended-letter">
                {step < 2
                  ? "?"
                  : String.fromCharCode(65 + snapshot.recommendation)}
              </span>
              <h2>
                {step < 2
                  ? "Make room for discovery."
                  : "The feeling comes first."}
              </h2>
              <p>
                {step < 2
                  ? "Start the trace to watch uncertainty narrow as observations arrive."
                  : `Variant A leads in this fixture. Allocate ${snapshot.allocation[0]}% to A, while continuing to explore B and C.`}
              </p>
              <div className="exploration">
                <span>
                  Exploit A <strong>{snapshot.allocation[0]}%</strong>
                </span>
                <div>
                  <motion.i animate={{ width: `${snapshot.allocation[0]}%` }} />
                </div>
                <span>
                  Explore B + C <strong>{100 - snapshot.allocation[0]}%</strong>
                </span>
              </div>
              <span className="small muted">
                Recommendation from recorded state. No live optimization.
              </span>
            </aside>
          </div>
          <SectionHeading title="Three ideas. One fair experiment.">
            <span className="muted small">
              Allocation decisions from the recorded trace
            </span>
          </SectionHeading>
          <div className="lab-variants">
            {variants.map((v, i) => {
              const p = snapshot.posterior[i];
              const mean = p.alpha / (p.alpha + p.beta);
              return (
                <button
                  key={v.name}
                  className={`lab-variant ${selected === i ? "selected" : ""}`}
                  onClick={() => setSelected(selected === i ? null : i)}
                >
                  <div className="variant-visual">
                    <img src={v.image} alt="Representative creative variant" />
                    <span style={{ background: variantColors[i] }}>
                      {String.fromCharCode(65 + i)}
                    </span>
                    {step > 2 && i === snapshot.recommendation && (
                      <span className="variant-leader">
                        <Check size={11} />
                        Leading
                      </span>
                    )}
                  </div>
                  <div className="variant-content">
                    <h3>{v.name}</h3>
                    <p className="muted small">{v.label}</p>
                    <div className="row between small">
                      <span>Next allocation</span>
                      <strong>{snapshot.allocation[i]}%</strong>
                    </div>
                    <div className="allocation-bar">
                      <motion.div
                        animate={{ width: `${snapshot.allocation[i]}%` }}
                        style={{ background: variantColors[i] }}
                      />
                    </div>
                    <div className="row between small">
                      <span className="muted">Estimated reward rate</span>
                      <strong>{(mean * 100).toFixed(1)}%</strong>
                    </div>
                    <div className="row between">
                      <CredibleInterval
                        low={p.low}
                        high={p.high}
                        mean={mean}
                        color={variantColors[i]}
                      />
                      <span className="small muted">
                        {Math.round(p.low * 100)}–{Math.round(p.high * 100)}%
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="lab-bottom-grid">
            <section className="reward-panel">
              <div className="row between">
                <h2>
                  {chart === "Cumulative reward"
                    ? "Every observation counts."
                    : "The cost of learning."}
                </h2>
                <Select
                  aria-label="Experiment chart"
                  value={chart}
                  onChange={(e) => setChart(e.target.value)}
                >
                  <option>Cumulative reward</option>
                  <option>Regret</option>
                </Select>
              </div>
              <div className="reward-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={experimentTrace.slice(0, step + 1)}
                    margin={{ left: -18, right: 16, top: 15, bottom: 0 }}
                  >
                    <CartesianGrid stroke="var(--buzz-rule)" vertical={false} />
                    <XAxis
                      dataKey="observations"
                      tick={{ fontSize: 10, fill: "var(--buzz-muted)" }}
                      axisLine={false}
                      tickLine={false}
                      domain={[0, budget]}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: "var(--buzz-muted)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--buzz-paper)",
                        border: "1px solid var(--buzz-rule)",
                        fontSize: 11,
                      }}
                    />
                    {chart === "Cumulative reward" ? (
                      <>
                        <Line
                          name="Adaptive allocation"
                          type="monotone"
                          dataKey="reward"
                          stroke="var(--buzz-violet-text)"
                          strokeWidth={2}
                          dot={step < 2}
                          isAnimationActive={false}
                        />
                        <Line
                          name="Uniform baseline"
                          type="monotone"
                          dataKey="baseline"
                          stroke="var(--buzz-dark-muted)"
                          strokeDasharray="5 4"
                          dot={false}
                          isAnimationActive={false}
                        />
                      </>
                    ) : (
                      <Line
                        name="Supplied regret"
                        dataKey="regret"
                        stroke="var(--buzz-violet-text)"
                        strokeWidth={2}
                        dot={false}
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-legend">
                <span>
                  <i className="terracotta-dot" />
                  {chart === "Cumulative reward"
                    ? "Adaptive allocation"
                    : "Supplied regret"}
                </span>
                {chart === "Cumulative reward" && (
                  <span>
                    <i className="stone-dot" />
                    Uniform baseline
                  </span>
                )}
                <span className="muted">Equal observation budget</span>
              </div>
            </section>
            <section className="observation-history">
              <div className="row between">
                <h2>The observation log</h2>
                <span className="small muted">Click to inspect</span>
              </div>
              {step === 0 ? (
                <div className="log-empty">
                  <FlaskConical size={23} strokeWidth={1.3} />
                  <p className="muted">A little curiosity starts here.</p>
                  <span className="small muted">
                    Run the simulation to reveal recorded events.
                  </span>
                </div>
              ) : (
                experimentTrace
                  .slice(1, step + 1)
                  .reverse()
                  .slice(0, 5)
                  .map((s) => (
                    <button
                      key={s.step}
                      className="observation-row"
                      onClick={() => {
                        setRunning(false);
                        setStep(s.step);
                      }}
                    >
                      <span className="observation-step">
                        {String(s.step).padStart(2, "0")}
                      </span>
                      <div>
                        <strong>{s.observations} observations</strong>
                        <span>
                          +{s.reward - experimentTrace[s.step - 1].reward}{" "}
                          engagements · A allocated {s.allocation[0]}%
                        </span>
                      </div>
                      <ChevronRight size={13} />
                    </button>
                  ))
              )}
            </section>
          </div>
        </>
      )}
      <div className="inline-note">
        <FlaskConical size={14} />
        Simulation replays a hand-authored trace. Thompson Sampling, posterior
        updates, and experiment execution belong to the backend.
      </div>
      <Modal
        open={create}
        onClose={() => setCreate(false)}
        title="A question worth testing."
        description="Create an experiment draft. Playback uses the illustrative engagement trace until the experiment API is connected."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const name = String(f.get("name"));
            setExperiments((s) => [...s, name]);
            setExperiment(name);
            reset();
            setCreate(false);
            notify("Experiment draft created using the demo trace.");
          }}
        >
          <label className="field-label">
            Experiment name
            <input
              name="name"
              required
              placeholder="e.g. Which hook creates a connection?"
            />
          </label>
          <label className="field-label">
            Hypothesis
            <textarea
              name="hypothesis"
              rows={2}
              placeholder="A personal hook will earn more engagement…"
            />
          </label>
          <div className="field-label">
            Creative variants
            {variants.map((v, i) => (
              <label className="checkbox-row" key={v.name}>
                <input
                  type="checkbox"
                  checked={variantSelection[i]}
                  onChange={(e) =>
                    setVariantSelection((s) =>
                      s.map((b, j) => (j === i ? e.target.checked : b)),
                    )
                  }
                />
                {String.fromCharCode(65 + i)} · {v.name}
              </label>
            ))}
          </div>
          <div className="two-fields">
            <label className="field-label">
              Baseline
              <Select>
                <option>Uniform allocation</option>
              </Select>
            </label>
            <label className="field-label">
              Mode
              <Select>
                <option>Recorded simulation</option>
                <option disabled>Live · API unavailable</option>
              </Select>
            </label>
          </div>
          <div className="modal-actions">
            <Button
              variant="primary"
              type="submit"
              disabled={variantSelection.filter(Boolean).length < 2}
            >
              <Plus size={14} />
              Create demo experiment
            </Button>
          </div>
          <p className="small muted">
            The recorded trace includes all three variants. Variant selections
            are stored as draft preferences for future API integration.
          </p>
        </form>
      </Modal>
    </>
  );
}
