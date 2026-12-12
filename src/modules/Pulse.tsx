import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Bookmark,
  Check,
  Globe2,
  Plus,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Zap,
  ArrowRight,
} from "lucide-react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  CartesianGrid,
} from "recharts";
import { stories, momentumData } from "../data/fixtures";
import type { Story } from "../data/fixtures";
import { useStore, navigate } from "../lib/store";
import {
  Button,
  DemoLabel,
  Empty,
  IconButton,
  Modal,
  PageHeader,
  SectionHeading,
  Select,
  useToast,
} from "../components/ui";
import StoryDetails from "./StoryDetails";
export default function Pulse() {
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("All platforms");
  const [topic, setTopic] = useState("All topics");
  const [range, setRange] = useState("7 days");
  const [sort, setSort] = useState("Momentum");
  const [tab, setTab] = useState("For you");
  const [story, setStory] = useState<Story | null>(null);
  const [monitor, setMonitor] = useState(false);
  const [monitorName, setMonitorName] = useState("");
  const [monitors, setMonitors] = useState<string[]>([]);
  const notify = useToast();
  const { saved, toggleSave, setContext } = useStore();
  const filtered = useMemo(
    () =>
      stories
        .filter(
          (s) =>
            (s.title + " " + s.description)
              .toLowerCase()
              .includes(query.toLowerCase()) &&
            (platform === "All platforms" || s.platform === platform) &&
            (topic === "All topics" || s.topic === topic) &&
            (range !== "24 hours" || s.age <= 24) &&
            (tab !== "Saved" || saved.includes(s.id)),
        )
        .sort((a, b) =>
          sort === "Sources" ? b.sources - a.sources : b.momentum - a.momentum,
        ),
    [query, platform, topic, range, sort, tab, saved],
  );
  if (story)
    return <StoryDetails story={story} onBack={() => setStory(null)} />;
  const lead = filtered[0];
  return (
    <>
      <PageHeader
        eyebrow="01 / DISCOVER"
        title="Internet Pulse"
        subtitle="Find the conversation. Feel what’s next."
      >
        <div className="updated">
          <span className="status-dot" />
          Sample intelligence<DemoLabel>Fixture data</DemoLabel>
        </div>
        <Button variant="primary" onClick={() => setMonitor(true)}>
          <Plus size={15} />
          New monitor
        </Button>
      </PageHeader>
      <div className="pulse-toolbar">
        <div className="filter-group">
          <Select
            aria-label="Platform filter"
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
          >
            {["All platforms", "TikTok", "Instagram", "YouTube"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
          <Select
            aria-label="Topic filter"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
          >
            {[
              "All topics",
              "Music & culture",
              "Live music",
              "Creator culture",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
          <Select
            aria-label="Date range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
          >
            <option>7 days</option>
            <option>24 hours</option>
          </Select>
        </div>
        <label className="search-field">
          <Search size={15} />
          <input
            aria-label="Search stories"
            placeholder="Search the conversation…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <kbd>/</kbd>
        </label>
      </div>
      <div className="pulse-brief">
        <div className="eyebrow">
          <Zap size={13} /> THE WEEK IN SIGNALS
        </div>
        <div>
          <strong>24</strong>
          <span>stories tracked</span>
        </div>
        <div>
          <strong>18.4k</strong>
          <span>
            mentions <em>↗ 32%</em>
          </span>
        </div>
        <div>
          <strong>12</strong>
          <span>emerging narratives</span>
        </div>
        <div>
          <strong>8</strong>
          <span>gaining momentum</span>
          <span className="tiny-spark">▁▂▂▃▂▄▅▆█</span>
        </div>
      </div>
      <div className="feed-heading">
        <div className="tabs" role="tablist" aria-label="Story views">
          {["For you", "Trending", "Saved"].map((t) => (
            <button
              role="tab"
              aria-selected={tab === t}
              className={tab === t ? "selected" : ""}
              key={t}
              onClick={() => setTab(t)}
            >
              {t}
              {t === "Saved" && saved.length > 0 && (
                <span className="count">{saved.length}</span>
              )}
            </button>
          ))}
        </div>
        <div className="row muted">
          <SlidersHorizontal size={13} />
          <Select
            aria-label="Sort stories"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option>Momentum</option>
            <option>Sources</option>
          </Select>
        </div>
      </div>
      {lead ? (
        <>
          <div className="pulse-feature-grid">
            <article className="lead-story">
              <button
                className="lead-image image-button"
                onClick={() => setStory(lead)}
                aria-label={`Read ${lead.title}`}
              >
                <img
                  src={lead.image}
                  alt={`Editorial photograph for ${lead.topic}`}
                />
                <span className="image-label">
                  <span />
                  THE BIG PICTURE
                </span>
                <span className="image-index">01 — 05</span>
              </button>
              <div className="lead-copy">
                <div className="row between">
                  <span className="eyebrow accent">{lead.topic}</span>
                  <IconButton
                    aria-label={
                      saved.includes(lead.id)
                        ? "Unsave lead story"
                        : "Save lead story"
                    }
                    onClick={() => toggleSave(lead.id)}
                  >
                    <Bookmark
                      size={18}
                      fill={saved.includes(lead.id) ? "currentColor" : "none"}
                    />
                  </IconButton>
                </div>
                <button
                  className="headline-button"
                  onClick={() => setStory(lead)}
                >
                  <h2>{lead.title}</h2>
                </button>
                <p>{lead.description}</p>
                <div className="story-meta">
                  <span className="positive">
                    <TrendingUp size={13} /> {lead.momentum}% momentum
                  </span>
                  <span>{lead.sources} sources</span>
                  <span>{lead.platform}</span>
                </div>
                <button className="read-story" onClick={() => setStory(lead)}>
                  Explore the story <ArrowUpRight size={18} />
                </button>
              </div>
            </article>
            <aside className="momentum-panel">
              <div className="row between">
                <div className="eyebrow">CONVERSATION MOMENTUM</div>
                <TrendingUp size={16} className="positive" />
              </div>
              <div className="momentum-value">
                18,420 <span>mentions</span>
              </div>
              <p className="positive small">
                ↗ 32.4% <span className="muted">vs. previous week</span>
              </p>
              <div className="momentum-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={momentumData}
                    margin={{ top: 15, right: 6, left: 6, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient
                        id="momentum-fill"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#b74a2d"
                          stopOpacity={0.18}
                        />
                        <stop
                          offset="100%"
                          stopColor="#b74a2d"
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#e7e2d9" vertical={false} />
                    <XAxis
                      dataKey="day"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: "#74716B" }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#fffdf9",
                        border: "1px solid #e7e2d9",
                        borderRadius: 5,
                        fontSize: 11,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="previous"
                      stroke="#b6b0a5"
                      fill="none"
                      strokeDasharray="4 4"
                    />
                    <Area
                      type="monotone"
                      dataKey="mentions"
                      stroke="#b74a2d"
                      strokeWidth={2}
                      fill="url(#momentum-fill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="chart-legend">
                <span>
                  <i className="terracotta-dot" />
                  This week
                </span>
                <span>
                  <i className="stone-dot" />
                  Previous week
                </span>
              </div>
              <div className="momentum-footer">
                <Globe2 size={13} />
                <span>Across TikTok, Instagram & YouTube</span>
              </div>
            </aside>
          </div>
          <SectionHeading title="On the rise">
            <span className="small muted">
              The stories worth your attention
            </span>
            <ArrowDown size={14} />
          </SectionHeading>
          <div className="story-grid">
            {filtered.slice(1, 4).map((s, i) => (
              <article className="story-card" key={s.id}>
                <button
                  className="story-card-image image-button"
                  onClick={() => setStory(s)}
                  aria-label={`Read ${s.title}`}
                >
                  <img
                    src={s.image}
                    alt={`${s.topic} editorial photograph`}
                    loading="lazy"
                  />
                  <span className="story-image-platform">{s.platform}</span>
                  <span className="story-index">0{i + 2}</span>
                </button>
                <div className="row between">
                  <span className="eyebrow">{s.topic}</span>
                  <IconButton
                    aria-label={`${saved.includes(s.id) ? "Unsave" : "Save"} ${s.title}`}
                    onClick={() => toggleSave(s.id)}
                  >
                    <Bookmark
                      size={16}
                      fill={saved.includes(s.id) ? "currentColor" : "none"}
                    />
                  </IconButton>
                </div>
                <button className="headline-button" onClick={() => setStory(s)}>
                  <h3>{s.title}</h3>
                </button>
                <p>{s.description}</p>
                <div className="row between story-card-meta">
                  <span className="positive">
                    <TrendingUp size={12} />
                    {s.momentum}%
                  </span>
                  <span>{s.sources} sources</span>
                  <span className="sentiment">
                    <i
                      className={
                        s.sentiment === "Mixed" ? "mixed-dot" : "status-dot"
                      }
                    />
                    {s.sentiment}
                  </span>
                  <button
                    aria-label={`Open ${s.title}`}
                    className="arrow-link"
                    onClick={() => setStory(s)}
                  >
                    <ArrowUpRight size={17} />
                  </button>
                </div>
              </article>
            ))}
          </div>
          <div className="opportunity">
            <div className="opportunity-icon">
              <Zap size={22} strokeWidth={1.5} />
            </div>
            <div>
              <div className="eyebrow accent">A RESEARCH OPPORTUNITY</div>
              <h3>Test the connection behind a shared memory.</h3>
              <p className="muted">
                Explore whether familiar music increases listening intent in
                your audience.
              </p>
            </div>
            <Button
              onClick={() => {
                setContext(lead);
                navigate("hitlab");
              }}
            >
              Test this insight
              <ArrowRight size={15} />
            </Button>
          </div>
        </>
      ) : (
        <Empty
          title={
            tab === "Saved"
              ? "Your next idea starts here."
              : "No signals in this view."
          }
          description={
            tab === "Saved"
              ? "Save a story to keep it close."
              : "Try another topic or clear your search."
          }
        >
          <Button
            onClick={() => {
              setQuery("");
              setTopic("All topics");
              setPlatform("All platforms");
              setRange("7 days");
              setTab("For you");
            }}
          >
            Explore stories
          </Button>
        </Empty>
      )}
      {monitors.length > 0 && (
        <section className="monitor-list">
          <SectionHeading title="Your monitors" />
          {monitors.map((m) => (
            <div className="row" key={m}>
              <Check size={15} />
              {m}
              <DemoLabel>Saved locally</DemoLabel>
            </div>
          ))}
        </section>
      )}
      <Modal
        open={monitor}
        onClose={() => setMonitor(false)}
        title="Follow a new conversation"
        description="Save a monitor in this browser. Live source collection requires the intelligence API."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setMonitors((s) => [...s, monitorName]);
            setMonitor(false);
            setMonitorName("");
            notify("Monitor saved to your local workspace.");
          }}
        >
          <label className="field-label">
            Artist, topic, or keyword
            <input
              required
              value={monitorName}
              onChange={(e) => setMonitorName(e.target.value)}
              placeholder="e.g. Romanian alternative music"
            />
          </label>
          <label className="field-label">
            Sources
            <Select aria-label="Monitor sources">
              <option>All platforms</option>
              <option>TikTok</option>
              <option>Instagram</option>
              <option>YouTube</option>
            </Select>
          </label>
          <div className="modal-actions">
            <Button type="button" onClick={() => setMonitor(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              <Plus size={15} />
              Save monitor
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
