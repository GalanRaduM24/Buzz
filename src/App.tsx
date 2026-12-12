import { lazy, Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ArrowRight,
  ChevronDown,
  Coins,
  FlaskConical,
  LayoutDashboard,
  ListVideo,
  LogOut,
  Newspaper,
  Search,
  Settings,
  Target,
  UserRound,
  Wallet,
} from "lucide-react";
import { Button, IconButton, Modal } from "./components/ui";
import Auth from "./auth/Auth";
import Onboarding from "./auth/Onboarding";
import { useResearch, go } from "./research/state";
import { pageMotion } from "./lib/motion";
import { useCreator } from "./creator/store";
import ChannelSetup from "./creator/ChannelSetup";
import { useMode } from "./live/mode";
import ModeSwitch, { LiveBanner, useLiveHealth } from "./live/ModeSwitch";
import { useFan } from "./bounty/store";
const Overview = lazy(() => import("./creator/Overview"));
const Posts = lazy(() => import("./creator/Posts"));
const PostDetail = lazy(() => import("./creator/PostDetail"));
const HitLabSandbox = lazy(() => import("./creator/HitLabSandbox"));
const Pulse = lazy(() => import("./creator/Pulse"));
const CreatorBounties = lazy(() => import("./bounty/CreatorBounties"));
const ReviewQueue = lazy(() => import("./bounty/ReviewQueue"));
const Simulation = lazy(() => import("./research/Simulation"));
const ArtistHome = lazy(() => import("./research/ArtistHome"));
const Builder = lazy(() => import("./research/Builder"));
const Retention = lazy(() => import("./research/Retention"));
const Audience = lazy(() => import("./research/Audience"));
const Profile = lazy(() => import("./research/Profile"));
const Fan = lazy(() => import("./research/Fan"));
const artistNav = [
  { label: "Overview", path: "artist/overview", Icon: LayoutDashboard },
  { label: "Posts", path: "artist/posts", Icon: ListVideo },
  { label: "HitLab", path: "artist/hitlab", Icon: FlaskConical },
  { label: "Pulse", path: "artist/pulse", Icon: Newspaper },
  { label: "Bounties", path: "artist/bounties", Icon: Target },
];
// Audience research lives under Bounties as a secondary navigation.
const researchSections = [
  { label: "Bounties", path: "bounties", match: ["bounties"] },
  { label: "Reviews", path: "quality", match: ["quality"] },
  {
    label: "Experiments",
    path: "experiments",
    match: ["experiments", "results", "new", "edit"],
  },
  { label: "Audience", path: "audience", match: ["audience"] },
  { label: "Simulation", path: "simulation", match: ["simulation"] },
];
const fanNav = [
  { label: "Bounties", path: "fan/discover", Icon: Target },
  { label: "Activity", path: "fan/activity", Icon: Activity },
  { label: "Wallet", path: "fan/rewards", Icon: Wallet },
  { label: "Profile", path: "fan/profile", Icon: UserRound },
];
const fanAliases: Record<string, string> = {
  "fan/bounty": "fan/discover",
  "fan/task": "fan/activity",
  "fan/submission": "fan/activity",
  "fan/watch": "fan/discover",
  "fan/feedback": "fan/discover",
  "fan/receipt": "fan/activity",
};
function pathNow() {
  return location.hash.slice(1).replace(/^\//, "") || "";
}
export default function App() {
  const [path, setPath] = useState(pathNow);
  const { session, profile, startDemo, logout } = useResearch();
  const mode = useMode((s) => s.mode);
  const [command, setCommand] = useState(false);
  const [query, setQuery] = useState("");
  const [logoutOpen, setLogout] = useState(false);
  const [menu, setMenu] = useState(false);
  const [help, setHelp] = useState(false);
  const channels = useCreator((s) => s.channels);
  const creatorKey = useCreator((s) => s.key);
  const hydrate = useCreator((s) => s.hydrate);
  const postsLoaded = useCreator((s) => s.postsLoaded);
  const postsCount = useCreator((s) => s.posts.length);
  const live = useCreator((s) => s.live);
  const loadPosts = useCreator((s) => s.loadPosts);
  const tick = useCreator((s) => s.tick);
  const bindFan = useFan((s) => s.bind);
  const refreshWallet = useFan((s) => s.refreshWallet);
  const balance = useFan((s) => s.confirmedBalance);
  useLiveHealth();
  useEffect(() => hydrate(session?.id ?? null), [session?.id, mode, hydrate]);
  useEffect(() => {
    bindFan(session?.role === "fan" ? `${mode}:${session.id}` : null);
    if (session?.role === "fan") void refreshWallet();
  }, [session?.id, session?.role, mode, bindFan, refreshWallet]);
  const creatorReady =
    session?.role === "artist" && creatorKey === `${mode}:${session.id}`;
  useEffect(() => {
    if (creatorReady && channels.length && !postsLoaded) void loadPosts();
  }, [creatorReady, channels, postsLoaded, loadPosts]);
  useEffect(() => {
    if (!creatorReady || !postsCount || !live || mode !== "demo") return;
    const id = setInterval(tick, 4000);
    return () => clearInterval(id);
  }, [creatorReady, postsCount, live, tick, mode]);
  useEffect(() => {
    const update = () => {
      setPath(pathNow());
      window.scrollTo(0, 0);
      setMenu(false);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    if (!session) return;
    const check = () => {
      if (Date.now() > session.expiresAt) {
        logout();
        go("auth/expired");
      }
    };
    check();
    const id = setInterval(check, 30000);
    return () => clearInterval(id);
  }, [session, logout]);
  useEffect(() => {
    if (!session) return;
    if (path.startsWith("artist/") && session.role !== "artist")
      go("fan/discover");
    if (path.startsWith("fan/") && session.role !== "fan")
      go("artist/overview");
    if (
      creatorReady &&
      profile.onboarded &&
      path.startsWith("artist") &&
      !channels.length &&
      path !== "artist/channels"
    )
      go("artist/channels");
    if (!profile.onboarded && !path.startsWith("auth")) go("onboarding");
  }, [path, session, profile.onboarded, creatorReady, channels.length]);
  useEffect(() => {
    const label = [...artistNav, ...fanNav].find((n) =>
      path.startsWith(n.path),
    )?.label;
    document.title = label
      ? `${label} — HitLab`
      : "HitLab — Before the world hears it.";
  }, [path]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCommand((s) => !s);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const fan = session?.role === "fan";
  const nav = fan ? fanNav : artistNav;
  const isAuth =
    !session ||
    path.startsWith("auth") ||
    path === "" ||
    path.startsWith("invite");
  if (isAuth)
    return (
      <Auth mode={path.startsWith("auth/") ? path.split("/")[1] : "welcome"} />
    );
  if (path === "onboarding" || !profile.onboarded) return <Onboarding />;
  const [, section = "", sub] = path.split("/");
  if (!fan && section === "channels") return <ChannelSetup />;
  const activePath = fan
    ? (fanAliases[`fan/${section}`] ?? `fan/${section || "discover"}`)
    : researchSections.some((r) => r.match.includes(section))
      ? "artist/bounties"
      : `artist/${section || "overview"}`;
  const content = fan ? (
    <Fan section={section || "discover"} id={sub} />
  ) : section === "posts" && sub ? (
    <PostDetail id={sub} />
  ) : section === "posts" ? (
    <Posts />
  ) : section === "hitlab" ? (
    <HitLabSandbox />
  ) : section === "pulse" ? (
    <Pulse />
  ) : section === "bounties" ? (
    <CreatorBounties id={sub} />
  ) : section === "experiments" ? (
    <ArtistHome />
  ) : section === "new" || section === "edit" ? (
    <Builder id={sub} />
  ) : section === "results" ? (
    <Retention id={sub} />
  ) : section === "quality" ? (
    <ReviewQueue />
  ) : section === "audience" ? (
    <Audience />
  ) : section === "simulation" ? (
    <Simulation />
  ) : section === "profile" ? (
    <Profile />
  ) : (
    <Overview />
  );
  return (
    <>
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="skip-link"
      >
        Skip to content
      </a>
      <header className={`hitlab-header hl-header ${fan ? "fan-header" : ""}`}>
        <a
          className="hitlab-wordmark"
          href={`#${fan ? "fan/discover" : "artist/overview"}`}
          aria-label="HitLab home"
        >
          hitlab<span>.</span>
        </a>
        <nav aria-label="Primary navigation" className="hl-primary-nav">
          {nav.map((n) => {
            const active = activePath === n.path;
            return (
              <a
                href={`#${n.path}`}
                key={n.path}
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
              >
                <n.Icon size={15} aria-hidden="true" />
                <span>{n.label}</span>
                {active && (
                  <motion.i layoutId="primary-nav" className="nav-line" />
                )}
              </a>
            );
          })}
        </nav>
        <div className="header-utility">
          <ModeSwitch />
          {fan && (
            <button
              className="points-pill"
              onClick={() => go("fan/rewards")}
              aria-label={`Wallet: ${balance ?? "unknown"} points`}
            >
              <Coins size={13} aria-hidden="true" />
              <motion.span
                key={balance ?? "none"}
                initial={{ y: 5, opacity: 0.3 }}
                animate={{ y: 0, opacity: 1 }}
              >
                {balance ?? "—"}
              </motion.span>
            </button>
          )}
          <IconButton
            aria-label="Open command palette"
            onClick={() => setCommand(true)}
            className="hl-hide-sm"
          >
            <Search size={17} />
          </IconButton>
          <div className="profile-menu-wrap">
            <button
              className="profile-menu-trigger"
              aria-expanded={menu}
              aria-label="Account menu"
              onClick={() => setMenu(!menu)}
            >
              <span className="profile-avatar">{profile.name.slice(0, 1)}</span>
              <span className="hl-hide-md">{profile.name}</span>
              <ChevronDown size={12} />
            </button>
            {menu && (
              <>
                <button
                  className="dropdown-dismiss"
                  aria-label="Close profile menu"
                  onClick={() => setMenu(false)}
                />
                <div className="dropdown">
                  <button
                    onClick={() => go(`${fan ? "fan" : "artist"}/profile`)}
                  >
                    <Settings size={14} />
                    Profile & settings
                  </button>
                  {!fan && (
                    <button onClick={() => go("artist/channels")}>
                      <ListVideo size={14} />
                      Channels
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setHelp(true);
                      setMenu(false);
                    }}
                  >
                    About DEMO and LIVE
                  </button>
                  {import.meta.env.DEV && (
                    <button
                      onClick={() => {
                        const role = fan ? "artist" : "fan";
                        startDemo(role);
                        go(
                          role === "artist"
                            ? "artist/overview"
                            : "fan/discover",
                        );
                      }}
                    >
                      Switch to {fan ? "Creator" : "Fan"} demo
                      <ArrowRight size={13} />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setLogout(true);
                      setMenu(false);
                    }}
                  >
                    <LogOut size={14} />
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>
      <LiveBanner />
      {!fan && activePath === "artist/bounties" && (
        <div className="research-subnav hl-subnav">
          <nav aria-label="Audience research sections">
            {researchSections.map((n) => {
              const active = n.match.includes(section);
              return (
                <a
                  href={`#artist/${n.path}`}
                  key={n.path}
                  className={active ? "active" : ""}
                  aria-current={active ? "page" : undefined}
                >
                  {n.label}
                </a>
              );
            })}
          </nav>
        </div>
      )}
      <main
        id="main"
        tabIndex={-1}
        className={`main hitlab-main ${fan ? "fan-main" : ""}`}
      >
        <Suspense
          fallback={
            <div
              className="skeleton"
              role="status"
              aria-busy="true"
              aria-label="Loading"
            >
              <div />
              <div />
            </div>
          }
        >
          <AnimatePresence mode="wait">
            <motion.div key={`${mode}:${path}`} {...pageMotion}>
              {content}
            </motion.div>
          </AnimatePresence>
        </Suspense>
      </main>
      {fan && (
        <nav className="fan-bottom-nav" aria-label="Mobile navigation">
          {fanNav.map((n) => (
            <a
              href={`#${n.path}`}
              key={n.path}
              className={activePath === n.path ? "active" : ""}
              aria-current={activePath === n.path ? "page" : undefined}
            >
              <n.Icon size={19} />
              <span>{n.label}</span>
              {activePath === n.path && (
                <motion.i layoutId="fan-bottom-indicator" />
              )}
            </a>
          ))}
        </nav>
      )}
      <footer className="hitlab-footer hl-footer">
        <span>
          {mode === "live"
            ? "LIVE · data from the HitLab service"
            : "DEMO · sample data, no live services"}
        </span>
        <span>BIT PLEASE! / 2026</span>
      </footer>
      <Modal open={command} onClose={() => setCommand(false)} title="Go to">
        <label className="command-search">
          <Search size={17} />
          <input
            autoFocus
            aria-label="Search your workspace"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Where would you like to go?"
          />
          <kbd>esc</kbd>
        </label>
        <div className="command-list">
          {[
            ...nav,
            ...(!fan
              ? [
                  { label: "Channels", path: "artist/channels" },
                  { label: "New bounty", path: "artist/bounties/new" },
                  { label: "Review queue", path: "artist/quality" },
                  { label: "Panel experiments", path: "artist/experiments" },
                  { label: "Audience & invitations", path: "artist/audience" },
                  { label: "Adaptive simulation", path: "artist/simulation" },
                  { label: "Profile", path: "artist/profile" },
                ]
              : [
                  {
                    label: "Classic first-listen demo",
                    path: "fan/classic",
                  },
                ]),
          ]
            .filter((n) => n.label.toLowerCase().includes(query.toLowerCase()))
            .map((n) => (
              <button
                key={n.path}
                onClick={() => {
                  go(n.path);
                  setCommand(false);
                  setQuery("");
                }}
              >
                {n.label}
                <ArrowRight size={14} />
              </button>
            ))}
        </div>
      </Modal>
      <Modal
        open={logoutOpen}
        onClose={() => setLogout(false)}
        title="Sign out of HitLab?"
        description="Private media previews and unsaved session data will be cleared."
      >
        <div className="modal-actions">
          <Button onClick={() => setLogout(false)}>Stay here</Button>
          <Button
            variant="primary"
            onClick={() => {
              logout();
              setLogout(false);
              go("auth/signin");
            }}
          >
            Sign out
          </Button>
        </div>
      </Modal>
      <Modal
        open={help}
        onClose={() => setHelp(false)}
        title="DEMO and LIVE"
        description="DEMO uses labelled sample data in this browser. LIVE talks to the HitLab service, including Gemini analysis; if it fails you see the error, never sample data."
      >
        <p className="muted">
          Participants earn points per validated review, whether their opinion
          is positive or negative. Points appear only after the service confirms
          them.
        </p>
        <div className="modal-actions">
          <Button onClick={() => setHelp(false)}>Got it</Button>
        </div>
      </Modal>
    </>
  );
}
