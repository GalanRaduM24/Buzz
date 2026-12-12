import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { useResearch, go } from "./state";
import {
  Button,
  DemoLabel,
  Empty,
  PageHeader,
  SectionHeading,
} from "../components/ui";
import { spring, stagger } from "../lib/motion";
export default function ArtistHome() {
  const { experiments, profile } = useResearch();
  const [filter, setFilter] = useState("All experiments");
  const [query, setQuery] = useState("");
  const visible = experiments.filter(
    (e) =>
      (filter === "All experiments" || e.status === filter) &&
      e.title.toLowerCase().includes(query.toLowerCase()),
  );
  const active = experiments.filter((e) => e.status === "Collecting");
  const valid = active.reduce((sum, e) => sum + e.valid, 0);
  const pending = active.reduce((sum, e) => sum + e.pending, 0);
  const budget = active.reduce((sum, e) => sum + e.budget, 0);
  const hasFixture = experiments.some((e) => e.id === "after-hours");
  const featured = active.find((e) => e.valid > 0);
  return (
    <>
      <PageHeader
        eyebrow="HITLAB / YOUR RESEARCH WORKSPACE"
        title="Good questions. Clearer answers."
        subtitle={`Welcome back, ${profile.name}. Here’s what your audience is telling you.`}
      >
        <Button variant="primary" onClick={() => go("artist/new")}>
          <Plus size={15} />
          New experiment
        </Button>
      </PageHeader>
      <div className="research-brief">
        <span className="eyebrow">THE WORK IN PROGRESS</span>
        <div>
          <strong>
            {experiments.filter((e) => e.status === "Collecting").length}
          </strong>
          <span>collecting responses</span>
        </div>
        <div>
          <strong>{valid}</strong>
          <span>
            validated / {valid + pending + (hasFixture ? 4 : 0)} submitted
          </span>
        </div>
        <button onClick={() => go("artist/quality")}>
          <strong>{pending}</strong>
          <span>
            awaiting review
            <ArrowUpRight size={12} />
          </span>
        </button>
        <div>
          <strong className="gold-text">
            {budget.toLocaleString()}
            <span> pts</span>
          </strong>
          <span>demo points budget</span>
        </div>
      </div>
      {featured && (
        <section className="featured-experiment">
          <motion.button
            layoutId={`experiment-art-${featured.id}`}
            className="experiment-art"
            onClick={() => go(`artist/results/${featured.id}`)}
          >
            <img
              src="/media/artist.jpg"
              alt="After Hours demo research artwork"
            />
            <span className="eyebrow">PRIVATE RESEARCH / 001</span>
            <span className="art-title">
              After
              <br />
              Hours
            </span>
            <span className="art-bottom">A FIRST IMPRESSION, REIMAGINED.</span>
          </motion.button>
          <div className="featured-experiment-copy">
            <div className="row between">
              <span className="research-status">
                <span className="status-dot" />
                Collecting responses
              </span>
              <DemoLabel>Synthetic observations</DemoLabel>
            </div>
            <h2>{featured.title}</h2>
            <p>
              Three ways into the same song. Which one makes your audience stay?
            </p>
            <div className="featured-experiment-meta">
              <span>
                <Users size={13} />
                Indie & alternative listeners
              </span>
              <span>18–30 · Romania</span>
              <span>
                <Clock size={12} />4 days remaining · Demo
              </span>
            </div>
            <div className="research-progress-label">
              <strong>
                {featured.valid}{" "}
                <span>/ {featured.target} validated responses</span>
              </strong>
              <span>
                {Math.round((featured.valid / featured.target) * 100)}%
              </span>
            </div>
            <div className="research-progress">
              <motion.span
                initial={{ width: 0 }}
                animate={{
                  width: `${(featured.valid / featured.target) * 100}%`,
                }}
                transition={spring}
              />
            </div>
            <div className="featured-experiment-bottom">
              <div className="variant-miniatures">
                {featured.variants.map((v, i) => (
                  <span key={v.id}>
                    <img src={v.image} alt="" />
                    <b>{String.fromCharCode(65 + i)}</b>
                  </span>
                ))}
                <span>{featured.variants.length} creative variants</span>
              </div>
              <Button onClick={() => go(`artist/results/${featured.id}`)}>
                Open research
                <ArrowUpRight size={15} />
              </Button>
            </div>
          </div>
        </section>
      )}
      <div className="experiment-feed-toolbar">
        <div className="tabs" role="tablist" aria-label="Experiment status">
          {["All experiments", "Collecting", "Draft", "Completed"].map((x) => (
            <button
              key={x}
              className={filter === x ? "selected" : ""}
              role="tab"
              aria-selected={filter === x}
              onClick={() => setFilter(x)}
            >
              {x}
              {x === "All experiments" && (
                <span className="count">{experiments.length}</span>
              )}
            </button>
          ))}
        </div>
        <label className="search-field">
          <Search size={14} />
          <input
            aria-label="Search experiments"
            placeholder="Find an experiment…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {visible.length ? (
        <motion.div
          variants={stagger}
          initial="initial"
          animate="animate"
          className="experiment-list"
        >
          {visible.map((e, i) => (
            <motion.button
              key={e.id}
              layout
              className="experiment-list-row"
              whileHover={{ x: 3 }}
              transition={spring}
              onClick={() =>
                go(
                  `artist/${e.status === "Draft" ? "edit" : "results"}/${e.id}`,
                )
              }
            >
              <span className="experiment-list-index">0{i + 1}</span>
              <img src={e.variants[0]?.image || "/media/vinyl.jpg"} alt="" />
              <div>
                <strong>{e.title}</strong>
                <span>
                  {e.variants.length} variants · {e.genres.join(" / ")}
                </span>
              </div>
              <span className={`research-status ${e.status.toLowerCase()}`}>
                <i />
                {e.status}
              </span>
              <span className="experiment-list-count">
                <strong>{e.valid}</strong> / {e.target}
                <small>validated responses</small>
              </span>
              <ArrowUpRight size={18} />
            </motion.button>
          ))}
        </motion.div>
      ) : (
        <Empty
          title="A new question starts here."
          description="Try another filter, or create your first experiment."
        >
          <Button variant="primary" onClick={() => go("artist/new")}>
            New experiment
            <Plus size={14} />
          </Button>
        </Empty>
      )}
      <div className="research-home-bottom">
        <section>
          <SectionHeading title="The latest in your lab." />
          {hasFixture && (
            <>
              <div className="recent-event">
                <span className="event-symbol">
                  <Check size={14} />
                </span>
                <p>
                  <strong>12 responses validated</strong>
                  <span>After Hours / teaser test · Fixture activity</span>
                </p>
                <span>2h ago</span>
              </div>
              <div className="recent-event">
                <span className="event-symbol">
                  <Users size={14} />
                </span>
                <p>
                  <strong>8 responses need a closer look</strong>
                  <span>Quality suggestions are ready for human review</span>
                </p>
                <button
                  className="text-link"
                  onClick={() => go("artist/quality")}
                >
                  Review
                  <ArrowRight size={13} />
                </button>
              </div>
            </>
          )}
          {!hasFixture && (
            <p className="muted small">
              Activity will appear when your research receives observations.
            </p>
          )}
        </section>
        <aside>
          <span className="eyebrow accent">
            BETTER QUESTIONS START WITH CONTEXT
          </span>
          <h3>
            Listen to the conversation.
            <br />
            Then test your intuition.
          </h3>
          <button className="text-link" onClick={() => go("artist/overview")}>
            See what people say about you
            <ArrowUpRight size={14} />
          </button>
        </aside>
      </div>
    </>
  );
}
