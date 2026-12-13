import { useEffect, useState } from "react";
import {
  motion,
  useReducedMotion,
  useMotionValue,
  useSpring,
} from "motion/react";
import {
  Activity,
  ArrowUpRight,
  AudioLines,
  ChartNoAxesCombined,
  ChevronDown,
  ChevronLeft,
  Compass,
  Layers3,
  LayoutGrid,
  Radio,
  Users,
} from "lucide-react";
import { Modal, Button, Select } from "../components/ui";
import { useCreator } from "./store";
import { useMode } from "../live/mode";
import { platformMeta } from "./mock";
import { sections, useWorkspaceFilters, workspaceHref } from "./workspace";
import { spring } from "../lib/motion";
import { request } from "../live/http";
import type { Channel } from "./types";
import { talents as rosterTalents } from "./globalRecords";
import { sellyChannels } from "./personas/selly";

const talentKey = (channels: Channel[]) =>
  channels
    .map((c) => `${c.platform}:${c.handle}`)
    .sort()
    .join("|");
/** DEMO: the Global Records roster plus the original Selly sample. */
const demoRoster: Talent[] = [
  ...rosterTalents().map((t) => ({
    id: talentKey(t.channels),
    name: t.name,
    channels: t.channels,
  })),
  {
    id: talentKey(sellyChannels as Channel[]),
    name: "Selly · sample persona",
    channels: sellyChannels.map((c, i) => ({ ...c, id: `selly-${i}` })),
  },
];

const icons = [
  LayoutGrid,
  ChartNoAxesCombined,
  Users,
  Layers3,
  Radio,
  Compass,
  ArrowUpRight,
];
export function OverviewSidebar({ section }: { section: string }) {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem("buzz-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  const [hover, setHover] = useState(false);
  const reduced = useReducedMotion();
  const mx = useMotionValue(0),
    my = useMotionValue(0);
  const x = useSpring(mx, spring),
    y = useSpring(my, spring);
  function toggle() {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem("buzz-sidebar-collapsed", String(!collapsed));
    } catch {
      /* Storage is optional. */
    }
  }
  return (
    <>
      <div className="ns-mobile-section">
        <label htmlFor="overview-section">Overview /</label>
        <Select
          id="overview-section"
          value={section}
          onChange={(e) => {
            location.hash = workspaceHref(
              `artist/overview/${e.target.value}`,
            ).slice(1);
          }}
        >
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>
      <motion.aside
        className={`ns-sidebar ${collapsed ? "is-collapsed" : ""}`}
        animate={{ width: collapsed ? 68 : 224 }}
        transition={reduced ? { duration: 0 } : spring}
        aria-label="Overview sections"
      >
        <div className="ns-sidebar-inner">
          <div className="ns-sidebar-label">
            <AudioLines size={17} />
            {!collapsed && <span>Talent intelligence</span>}
          </div>
          <nav aria-label="Analytical sections">
            {sections.map((s, i) => {
              const Icon = icons[i];
              const active = section === s.id;
              return (
                <a
                  key={s.id}
                  href={workspaceHref(`artist/overview/${s.id}`)}
                  title={collapsed ? s.label : undefined}
                  aria-label={s.label}
                  aria-current={active ? "page" : undefined}
                  className={active ? "active" : ""}
                >
                  <Icon size={17} />
                  {!collapsed && <span>{s.label}</span>}
                  {active && (
                    <motion.i layoutId="section-active" transition={spring} />
                  )}
                </a>
              );
            })}
          </nav>
          {!collapsed && (
            <div className="ns-sidebar-note">
              <span className="ns-status-dot" /> A clearer next move.
              <p>
                Signals, context and decisions.
                <br />
                Built around your talent.
              </p>
            </div>
          )}
        </div>
        <motion.button
          className="ns-sidebar-handle"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          onClick={toggle}
          onPointerEnter={() => setHover(true)}
          onPointerLeave={() => {
            setHover(false);
            mx.set(0);
            my.set(0);
          }}
          onPointerMove={(e) => {
            if (reduced || e.pointerType !== "mouse") return;
            const r = e.currentTarget.getBoundingClientRect();
            mx.set((e.clientX - r.left - r.width / 2) * 0.16);
            my.set((e.clientY - r.top - r.height / 2) * 0.12);
          }}
          style={{ x: reduced ? 0 : x, y: reduced ? 0 : y }}
        >
          <svg viewBox="0 0 42 100" aria-hidden="true">
            <motion.path
              d="M0 0 C0 25 8 25 8 50 C8 75 0 75 0 100 L42 100 L42 0 Z"
              animate={{ opacity: hover && !reduced ? 0 : 1 }}
              transition={spring}
            />
            <motion.path
              d="M0 0 C0 20 18 27 18 50 C18 73 0 80 0 100 L42 100 L42 0 Z"
              animate={{ opacity: hover && !reduced ? 1 : 0 }}
              transition={spring}
            />
          </svg>
          <motion.span
            animate={{ rotate: collapsed ? 180 : 0 }}
            transition={spring}
          >
            <ChevronLeft size={15} />
          </motion.span>
        </motion.button>
      </motion.aside>
    </>
  );
}

type Talent = { id: string; name: string; channels: Channel[] };
export function TalentBar() {
  const { overview, channels, setChannels, sessionId, data } = useCreator();
  const mode = useMode((s) => s.mode);
  const filters = useWorkspaceFilters();
  const [open, setOpen] = useState(false);
  const [talents, setTalents] = useState<Talent[]>([]);
  const registryKey = `buzz-talents-${mode}-${sessionId}`;
  const id = talentKey(channels);
  const activeId = mode === "live" ? (data?.talent.id ?? id) : id;
  useEffect(() => {
    if (mode !== "live") return;
    let cancelled = false;
    void request<{ talents: Talent[] }>("/talents")
      .then((r) => {
        if (!cancelled) setTalents(r.talents.filter((t) => t.channels.length));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [mode, sessionId, data?.talent.id]);
  useEffect(() => {
    if (mode === "live") return;
    try {
      setTalents(JSON.parse(sessionStorage.getItem(registryKey) ?? "[]"));
    } catch {
      setTalents([]);
    }
  }, [registryKey]);
  useEffect(() => {
    if (mode === "live") return;
    if (!overview || !id) return;
    setTalents((prev) => {
      const next = [
        ...prev.filter((t) => t.id !== activeId),
        { id, name: overview.name, channels },
      ];
      try {
        sessionStorage.setItem(registryKey, JSON.stringify(next));
      } catch {
        /* Optional session cache. */
      }
      return next;
    });
  }, [overview, id, registryKey]);
  useEffect(() => {
    const requested = new URLSearchParams(location.hash.split("?")[1]).get(
      "talent",
    );
    const found = talents.find((t) => t.id === requested);
    if (
      found &&
      !found.channels.every((c) => channels.some((a) => a.id === c.id))
    )
      setChannels(found.channels);
  }, [talents, activeId, setChannels]);
  if (!channels.length) return null;
  const name = overview?.name ?? channels[0].handle;
  return (
    <div className="ns-talentbar">
      <button
        className="ns-talent-trigger"
        onClick={() => setOpen(true)}
        aria-label="Switch talent"
        aria-haspopup="dialog"
      >
        <span className="ns-talent-avatar">{name[0]?.toUpperCase()}</span>
        <span>
          <strong>{name}</strong>
          <small>
            {overview?.role ?? "Connected talent"} ·{" "}
            {channels.map((c) => platformMeta(c.platform).label).join(" · ")}
          </small>
        </span>
        <ChevronDown size={15} />
      </button>
      <div className="ns-global-filters">
        <Select
          aria-label="Global platform"
          value={filters.platform}
          onChange={(e) =>
            filters.update({
              platform: e.target.value as typeof filters.platform,
            })
          }
        >
          <option value="all">All platforms</option>
          {[...new Set(channels.map((c) => c.platform))].map((p) => (
            <option key={p} value={p}>
              {platformMeta(p).label}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Global date range"
          value={filters.range}
          onChange={(e) =>
            filters.update({ range: e.target.value as typeof filters.range })
          }
        >
          <option value="all">All available history</option>
          <option value="7d">Last 7 days</option>
          <option value="1m">Last 30 days</option>
          <option value="3m">Last 90 days</option>
          <option value="365d">Last 365 days</option>
        </Select>
      </div>
      <span className="ns-freshness">
        {overview?.asOf
          ? `Collected ${overview.asOf}`
          : "Source dates shown in analysis"}
      </span>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Your talent"
        className="ns-talent-sheet"
        description="Switch between saved talents and the Global Records roster. Each talent keeps its own filters."
      >
        <motion.div
          className="ns-talent-list"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
        >
          {(mode === "live"
            ? talents
            : [
                ...demoRoster,
                ...talents.filter(
                  (t) => !demoRoster.some((r) => r.id === t.id),
                ),
              ]
          ).map((t) => (
            <button
              key={t.id}
              aria-current={t.id === activeId ? "true" : undefined}
              onClick={() => {
                if (t.id !== activeId) {
                  try {
                    sessionStorage.setItem(
                      `buzz-filters-${activeId}`,
                      JSON.stringify({
                        platform: filters.platform,
                        range: filters.range,
                      }),
                    );
                    const saved = JSON.parse(
                      sessionStorage.getItem(`buzz-filters-${t.id}`) ??
                        JSON.stringify({
                          platform: "all",
                          range: filters.range,
                        }),
                    );
                    setChannels(t.channels);
                    const q = new URLSearchParams(saved);
                    q.set("talent", t.id);
                    location.hash = `artist/overview/summary?${q}`;
                  } catch {
                    setChannels(t.channels);
                    location.hash = "artist/overview/summary";
                  }
                }
                setOpen(false);
              }}
            >
              <span className="ns-talent-avatar">{t.name[0]}</span>
              <span>
                <strong>{t.name}</strong>
                <small>{t.channels.length} connected channels</small>
              </span>
              {t.id === activeId && <span className="ns-tag">Current</span>}
            </button>
          ))}
        </motion.div>
        <Button
          onClick={() => {
            setOpen(false);
            location.hash = "artist/channels?new=1";
          }}
        >
          Connect another talent <ArrowUpRight size={14} />
        </Button>
      </Modal>
    </div>
  );
}
export function Unavailable({
  title,
  reason,
  planned = false,
}: {
  title: string;
  reason: string;
  planned?: boolean;
}) {
  return (
    <div className="ns-unavailable">
      <Activity size={20} />
      <span className="ns-tag">{planned ? "Planned" : "Unavailable"}</span>
      <h3>{title}</h3>
      <p>{reason}</p>
    </div>
  );
}
