import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  Check,
  Copy,
  Link2,
  Plus,
  Search,
  Users,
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
const participants = [
  {
    id: "P-014",
    name: "Indie listener / 014",
    genres: "Indie · Alternative",
    market: "Romania",
    age: "18–24",
    status: "Validated",
  },
  {
    id: "P-028",
    name: "Music explorer / 028",
    genres: "Indie · Pop",
    market: "Romania",
    age: "25–34",
    status: "Pending validation",
  },
  {
    id: "P-036",
    name: "Live music fan / 036",
    genres: "Alternative · Rock",
    market: "Romania",
    age: "18–24",
    status: "Completed",
  },
  {
    id: "P-041",
    name: "Playlist explorer / 041",
    genres: "Indie · Electronic",
    market: "Romania",
    age: "25–34",
    status: "Started",
  },
  {
    id: "P-052",
    name: "First listener / 052",
    genres: "Pop · Indie",
    market: "Romania",
    age: "18–24",
    status: "Accepted",
  },
  {
    id: "P-067",
    name: "Indie listener / 067",
    genres: "Indie · Rock",
    market: "Romania",
    age: "25–34",
    status: "Invited",
  },
];
export default function Audience() {
  const experiments = useResearch((s) => s.experiments);
  const [experiment, setExperiment] = useState("after-hours");
  const [status, setStatus] = useState("All participation");
  const [selected, setSelected] = useState<string[]>([]);
  const [share, setShare] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [query, setQuery] = useState("");
  const notify = useToast();
  const current =
    experiments.find((e) => e.id === experiment) || experiments[0];
  const link = `${location.origin}/#invite/demo-${experiment}`;
  const visible = participants.filter(
    (p) =>
      (status === "All participation" || p.status === status) &&
      (p.name + " " + p.genres).toLowerCase().includes(query.toLowerCase()),
  );
  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      notify("Private demo invitation link copied.");
    } catch {
      notify("Select and copy the invitation link below.");
    }
  }
  // Fresh accounts have no experiments yet: nothing to recruit for.
  if (!current)
    return (
      <Empty
        title="No experiments yet."
        description="Create an experiment or a bounty first, then invite participants to it."
      >
        <Button variant="primary" onClick={() => go("artist/bounties/new")}>
          New bounty
        </Button>
      </Empty>
    );
  return (
    <>
      <PageHeader
        eyebrow="HITLAB / AUDIENCE & INVITATIONS"
        title="The people behind the perspective."
        subtitle="A considered audience. An honest conversation."
      >
        <Button variant="primary" onClick={() => setShare(true)}>
          <Link2 size={14} />
          Share invitation
        </Button>
      </PageHeader>
      <div className="audience-top">
        <div>
          <label className="field-label">
            Recruiting for
            <Select
              aria-label="Audience experiment"
              value={experiment}
              onChange={(e) => setExperiment(e.target.value)}
            >
              {experiments.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </Select>
          </label>
          <div className="audience-criteria">
            <span>{current.genres.join(" / ")}</span>
            <span>{current.age}</span>
            <span>{current.market}</span>
            <span>{current.language}</span>
          </div>
        </div>
        <div className="audience-availability">
          <Users size={20} strokeWidth={1.4} />
          <div>
            <strong>Availability not connected</strong>
            <span>
              Eligible live audience counts require the recruitment API.
            </span>
          </div>
        </div>
      </div>
      <div className="participation-pipeline">
        {[
          "Invited",
          "Accepted",
          "Started",
          "Completed",
          "Pending validation",
          "Validated",
        ].map((s, i) => (
          <button
            key={s}
            onClick={() => setStatus(status === s ? "All participation" : s)}
            className={status === s ? "active" : ""}
          >
            <span>0{i + 1}</span>
            <strong>{s}</strong>
            <small>1 fixture participant</small>
          </button>
        ))}
      </div>
      <div className="audience-toolbar">
        <div className="row">
          <h2>Registered tester samples</h2>
          <DemoLabel>Six illustrative profiles</DemoLabel>
        </div>
        <div className="row">
          <label className="search-field">
            <Search size={14} />
            <input
              aria-label="Search testers"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search preferences…"
            />
          </label>
          <Select
            aria-label="Participation status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option>All participation</option>
            {[
              "Invited",
              "Accepted",
              "Started",
              "Completed",
              "Pending validation",
              "Validated",
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </div>
      </div>
      <div className="tester-list">
        {visible.map((p) => (
          <label
            key={p.id}
            className={`tester-row ${selected.includes(p.id) ? "selected" : ""}`}
          >
            <input
              type="checkbox"
              checked={selected.includes(p.id)}
              onChange={(e) =>
                setSelected((s) =>
                  e.target.checked ? [...s, p.id] : s.filter((x) => x !== p.id),
                )
              }
            />
            <span className="tester-avatar">{p.id.slice(-2)}</span>
            <span className="tester-description">
              <strong>{p.name}</strong>
              <small>{p.genres}</small>
            </span>
            <span className="tester-demographic">
              {p.market}
              <small>{p.age} · Consented adult profile</small>
            </span>
            <span className="participation-status">{p.status}</span>
          </label>
        ))}
      </div>
      {!visible.length && (
        <Empty
          title="No participants in this view."
          description="Try another status or clear your search."
        />
      )}
      <AnimatePresence>
        {selected.length > 0 && (
          <motion.div
            layout
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className="recruitment-selection"
          >
            <span>
              <strong>{selected.length}</strong> fixture participants selected
            </span>
            <span>
              {saved
                ? "Invitation draft saved. No email was sent."
                : "Only consented, eligible adults can join live research."}
            </span>
            <Button
              variant="primary"
              onClick={() => {
                setSaved(true);
                notify(
                  "Invitation draft saved locally. Delivery requires the invitations API.",
                );
              }}
            >
              <Plus size={13} />
              Save invitation draft
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="invitation-methods">
        <div>
          <span className="eyebrow accent">
            A PRIVATE DOOR INTO THE RESEARCH
          </span>
          <h2>Invite your own audience.</h2>
          <p>
            Share a private research link. Eligibility and assignments are
            checked by the backend when connected.
          </p>
        </div>
        <Button onClick={() => setShare(true)}>
          <Link2 size={14} />
          View invitation link
          <ArrowRight size={14} />
        </Button>
      </div>
      <Modal
        open={share}
        onClose={() => setShare(false)}
        title="A first listen, by invitation."
        description="Development-only invitation preview. This link opens the HitLab welcome screen; no invitation is issued and no email is sent."
      >
        <div className="invite-preview">
          <span className="eyebrow accent">
            YOU’RE INVITED TO A PRIVATE RESEARCH TEST
          </span>
          <h3>{current.title}</h3>
          <p>
            Watch the assigned creative and share your honest opinion. Positive
            and negative feedback are equally eligible.
          </p>
        </div>
        <label className="field-label">
          Private demo link
          <input
            aria-label="Private invitation link"
            value={link}
            readOnly
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
        <div className="modal-actions">
          <Button onClick={() => void copy()}>
            <Copy size={14} />
            {copied ? "Copied" : "Copy link"}
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setShare(false);
              notify(
                "Invitation draft saved. No delivery service is connected.",
              );
            }}
          >
            Save draft
            <Check size={14} />
          </Button>
        </div>
      </Modal>
    </>
  );
}
