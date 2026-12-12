import { useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  FlaskConical,
  TrendingUp,
  ChevronDown,
  Zap,
  Link2,
} from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { momentumData } from "../data/fixtures";
import type { Story } from "../data/fixtures";
import { Button, DemoLabel, SectionHeading, useToast } from "../components/ui";
import { navigate, useStore } from "../lib/store";
const narratives = [
  {
    label: "Shared memories",
    evidence: "“This was the soundtrack to every summer drive.”",
    share: 48,
  },
  {
    label: "Rediscovered music",
    evidence: "“How am I only hearing this song now?”",
    share: 32,
  },
  {
    label: "Personal growth",
    evidence: "“The lyrics hit differently ten years later.”",
    share: 20,
  },
];
export default function StoryDetails({
  story,
  onBack,
}: {
  story: Story;
  onBack: () => void;
}) {
  const [narrative, setNarrative] = useState(0);
  const { setContext, saved, toggleSave } = useStore();
  const notify = useToast();
  function create() {
    setContext(story);
    navigate("hitlab");
  }
  return (
    <>
      <button className="back-link" onClick={onBack}>
        <ArrowLeft size={14} />
        Back to Internet Pulse
      </button>
      <header className="story-detail-header">
        <div className="eyebrow accent">
          {story.topic} <span> / </span> STORY INTELLIGENCE
        </div>
        <h1>{story.title}</h1>
        <p className="muted">{story.description}</p>
        <div className="row wrap">
          <span className="positive">
            <TrendingUp size={14} />
            {story.momentum}% momentum
          </span>
          <span className="muted">
            {story.sources} sources · Updated 2 hours ago
          </span>
          <DemoLabel>Illustrative story & evidence</DemoLabel>
        </div>
      </header>
      <nav className="detail-tabs" aria-label="Story sections">
        {[
          "Story",
          "Reaction",
          "Narratives",
          "Momentum",
          "Signals",
          "Evidence",
        ].map((x) => (
          <a
            href={`#section-${x.toLowerCase()}`}
            key={x}
            onClick={(e) => {
              e.preventDefault();
              document
                .getElementById(`section-${x.toLowerCase()}`)
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            {x}
          </a>
        ))}
      </nav>
      <div className="detail-grid">
        <div>
          <section id="section-story" className="detail-section">
            <img
              className="detail-cover"
              src={story.image}
              alt="Story visual reference"
            />
            <SectionHeading title="The story" />
            <p className="editorial-summary">
              A familiar song can bring back an entire world. Creators are
              pairing personal memories with recognizable sounds — and audiences
              are making the stories their own.
            </p>
            <p className="muted">
              This fixture explores how {story.topic.toLowerCase()} can shape
              creative opportunities. Its relationships and source excerpts are
              illustrative, with no live collection implied.
            </p>
          </section>
          <section id="section-narratives" className="detail-section">
            <SectionHeading title="The narratives" />
            <p className="muted small">
              Select a thread to see the evidence behind it.
            </p>
            <svg
              className="narrative-network"
              viewBox="0 0 640 260"
              role="group"
              aria-label="Narrative relationships from illustrative evidence"
            >
              <path
                d="M320 65 Q100 65 110 190 M320 65 L320 190 M320 65 Q550 65 530 190"
                fill="none"
                stroke="#d8cfc0"
                strokeWidth="1.5"
              />
              <circle cx="320" cy="65" r="37" fill="#b74a2d" />
              <text
                x="320"
                y="61"
                textAnchor="middle"
                fill="white"
                fontSize="12"
              >
                Nostalgia
              </text>
              <text
                x="320"
                y="78"
                textAnchor="middle"
                fill="#f5d6c9"
                fontSize="10"
              >
                128 sources
              </text>
              {narratives.map((n, i) => (
                <g
                  key={n.label}
                  role="button"
                  tabIndex={0}
                  aria-label={`${n.label}, ${n.share}% of conversation`}
                  aria-pressed={narrative === i}
                  onClick={() => setNarrative(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setNarrative(i);
                    }
                  }}
                  className="network-node"
                >
                  <circle
                    cx={110 + i * 210}
                    cy="180"
                    r={narrative === i ? 29 : 23}
                    fill={narrative === i ? "#b74a2d" : "#e9dfd0"}
                    style={{ transition: "all .25s" }}
                  />
                  <text
                    x={110 + i * 210}
                    y="184"
                    textAnchor="middle"
                    fill={narrative === i ? "white" : "#5e5546"}
                    fontSize="12"
                  >
                    {n.share}%
                  </text>
                  <text
                    x={110 + i * 210}
                    y="232"
                    textAnchor="middle"
                    fontSize="13"
                    fill="#242422"
                  >
                    {n.label}
                  </text>
                  <title>{n.evidence}</title>
                </g>
              ))}
            </svg>
            <div className="narrative-evidence">
              <Link2 size={16} />
              <div>
                <strong>{narratives[narrative].label}</strong>
                <p>{narratives[narrative].evidence}</p>
                <span className="muted small">
                  Illustrative audience comment · {story.platform} · Dec 12,
                  2026
                </span>
              </div>
            </div>
          </section>
          <section id="section-evidence" className="detail-section">
            <SectionHeading title="Follow the evidence" />
            {narratives.map((n, i) => (
              <details key={n.label} className="source-record">
                <summary>
                  <span className="source-number">0{i + 1}</span>
                  <div>
                    <strong>{n.label}</strong>
                    <span className="small muted">
                      Example source cluster · Dec 12, 2026, 10:{15 + i * 12}{" "}
                      EET
                    </span>
                  </div>
                  <ChevronDown size={15} />
                </summary>
                <p>{n.evidence}</p>
                <p className="muted small">
                  Source: illustrative {story.platform} comment cluster. No
                  external post is associated with this fixture.
                </p>
              </details>
            ))}
          </section>
        </div>
        <aside className="detail-aside">
          <section id="section-reaction" className="detail-section">
            <SectionHeading title="Public reaction" />
            <div className="sentiment-bar">
              <span style={{ width: "72%" }} />
              <span style={{ width: "20%" }} />
              <span style={{ width: "8%" }} />
            </div>
            <div className="sentiment-key">
              <span>
                <i className="status-dot" />
                Positive <b>72%</b>
              </span>
              <span>
                <i className="stone-dot" />
                Neutral <b>20%</b>
              </span>
              <span>
                <i className="terracotta-dot" />
                Mixed <b>8%</b>
              </span>
            </div>
          </section>
          <section id="section-momentum" className="detail-section">
            <SectionHeading title="Gathering momentum" />
            <div className="detail-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={momentumData}>
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip />
                  <Area
                    dataKey="mentions"
                    type="monotone"
                    stroke="#b74a2d"
                    fill="#f0ded0"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <DemoLabel>7-day fixture</DemoLabel>
          </section>
          <section id="section-signals" className="creative-signals">
            <Zap size={22} className="accent" />
            <h2>Your research opportunity</h2>
            <p>
              Does a familiar chorus increase listening intent? Test the
              hypothesis.
            </p>
            <div className="signal-format">
              Hypothesis · Audience research · Existing creative
            </div>
            <Button variant="primary" onClick={create}>
              <FlaskConical size={15} />
              Create research experiment
              <ArrowUpRight size={15} />
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                toggleSave(story.id);
                notify(
                  saved.includes(story.id)
                    ? "Opportunity removed from saved."
                    : "Research opportunity saved.",
                );
              }}
            >
              <Bookmark
                size={14}
                fill={saved.includes(story.id) ? "currentColor" : "none"}
              />
              {saved.includes(story.id)
                ? "Saved opportunity"
                : "Save research opportunity"}
            </Button>
          </section>
        </aside>
      </div>
    </>
  );
}
