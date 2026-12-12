import { lazy, Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ArrowRight,
  AudioLines,
  ChevronDown,
  Compass,
  FlaskConical,
  Gift,
  LayoutDashboard,
  ListVideo,
  LogOut,
  Search,
  Settings,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { Button, DemoLabel, IconButton, Modal } from "./components/ui";
import Auth from "./auth/Auth";
import Onboarding from "./auth/Onboarding";
import { useResearch, go } from "./research/state";
import { pageMotion } from "./lib/motion";
import { useCreator } from "./creator/store";
import ChannelSetup from "./creator/ChannelSetup";
const Overview = lazy(() => import("./creator/Overview"));
const Posts = lazy(() => import("./creator/Posts"));
const PostDetail = lazy(() => import("./creator/PostDetail"));
const HitLabSandbox = lazy(() => import("./creator/HitLabSandbox"));
const Pulse = lazy(() => import("./modules/Pulse"));
const Simulation = lazy(() => import("./research/Simulation"));
const ArtistHome = lazy(() => import("./research/ArtistHome"));
const Builder = lazy(() => import("./research/Builder"));
const Retention = lazy(() => import("./research/Retention"));
const Quality = lazy(() => import("./research/Quality"));
const Audience = lazy(() => import("./research/Audience"));
const Profile = lazy(() => import("./research/Profile"));
const Fan = lazy(() => import("./research/Fan"));
const artistNav = [
  { label: "Overview", path: "artist/overview", Icon: LayoutDashboard },
  { label: "Posts", path: "artist/posts", Icon: ListVideo },
  { label: "HitLab", path: "artist/hitlab", Icon: FlaskConical },
  { label: "Internet Pulse", path: "artist/pulse", Icon: AudioLines },
];
const legacyResearch = [
  "experiments",
  "results",
  "new",
  "edit",
  "audience",
  "quality",
  "simulation",
];
const fanNav = [
  { label: "Discover", path: "fan/discover", Icon: Compass },
  { label: "Activity", path: "fan/activity", Icon: Activity },
  { label: "Rewards", path: "fan/rewards", Icon: Gift },
  { label: "Profile", path: "fan/profile", Icon: UserRound },
];
function pathNow() {
  return location.hash.slice(1).replace(/^\//, "") || "";
}
export default function App() {
  const [path, setPath] = useState(pathNow);
  const { session, profile, startDemo, logout, rewards } = useResearch();
  const [command, setCommand] = useState(false);
  const [query, setQuery] = useState("");
  const [logoutOpen, setLogout] = useState(false);
  const [menu, setMenu] = useState(false);
  const [help, setHelp] = useState(false);
  const channels = useCreator((s) => s.channels);
  const creatorSession = useCreator((s) => s.sessionId);
  const hydrate = useCreator((s) => s.hydrate);
  const postsLoaded = useCreator((s) => s.posts.length > 0);
  const live = useCreator((s) => s.live);
  const loadPosts = useCreator((s) => s.loadPosts);
  const tick = useCreator((s) => s.tick);
  useEffect(() => hydrate(session?.id ?? null), [session?.id, hydrate]);
  const creatorReady =
    session?.role === "artist" && creatorSession === session.id;
  useEffect(() => {
    if (creatorReady && channels.length && !postsLoaded) loadPosts();
  }, [creatorReady, channels, postsLoaded, loadPosts]);
  useEffect(() => {
    if (!creatorReady || !postsLoaded || !live) return;
    const id = setInterval(tick, 4000);
    return () => clearInterval(id);
  }, [creatorReady, postsLoaded, live, tick]);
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
    document.title = path.includes("pulse")
      ? "Internet Pulse — HitLab"
      : path.includes("fan")
        ? "Your first listen — HitLab"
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
  const section = path.split("/")[1];
  if (!fan && section === "channels") return <ChannelSetup />;
  const content = fan ? (
    <Fan section={section || "discover"} id={path.split("/")[2]} />
  ) : section === "pulse" ? (
    <Pulse />
  ) : section === "posts" && path.split("/")[2] ? (
    <PostDetail id={path.split("/")[2]} />
  ) : section === "posts" ? (
    <Posts />
  ) : section === "hitlab" ? (
    <HitLabSandbox />
  ) : section === "experiments" ? (
    <ArtistHome />
  ) : section === "new" || section === "edit" ? (
    <Builder id={path.split("/")[2]} />
  ) : section === "results" ? (
    <Retention id={path.split("/")[2]} />
  ) : section === "quality" ? (
    <Quality />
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
      <header className={`hitlab-header ${fan ? "fan-header" : ""}`}>
        <a
          className="hitlab-wordmark"
          href={`#${fan ? "fan/discover" : "artist/overview"}`}
        >
          hitlab<span>.</span>
        </a>
        <span className="role-pill">{fan ? "FAN" : "CREATOR STUDIO"}</span>
        <nav aria-label="Primary navigation">
          {nav.map((n) => (
            <a
              href={`#${n.path}`}
              key={n.path}
              className={
                path.startsWith(n.path) ||
                (n.path === "artist/overview" && !section)
                  ? "active"
                  : ""
              }
            >
              <n.Icon size={15} />
              <span>{n.label}</span>
              {(path.startsWith(n.path) ||
                (n.path === "artist/overview" && !section)) && (
                <motion.i layoutId="primary-nav" className="nav-line" />
              )}
            </a>
          ))}
        </nav>
        <div className="header-utility">
          {fan && (
            <button className="points-pill" onClick={() => go("fan/rewards")}>
              <Gift size={13} />
              <motion.span
                key={rewards.balance}
                initial={{ y: 5, opacity: 0.3 }}
                animate={{ y: 0, opacity: 1 }}
              >
                {rewards.balance}
              </motion.span>{" "}
              pts
            </button>
          )}
          <IconButton
            aria-label="Open command palette"
            onClick={() => setCommand(true)}
          >
            <Search size={17} />
          </IconButton>
          <div className="profile-menu-wrap">
            <button
              className="profile-menu-trigger"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <span className="profile-avatar">{profile.name.slice(0, 1)}</span>
              <span>{profile.name}</span>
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
                  <div className="eyebrow">YOUR WORKSPACE</div>
                  <button
                    onClick={() => go(`${fan ? "fan" : "artist"}/profile`)}
                  >
                    <Settings size={14} />
                    Profile & settings
                  </button>
                  <button
                    onClick={() => {
                      setHelp(true);
                      setMenu(false);
                    }}
                  >
                    About this preview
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
                      Switch to {fan ? "Artist" : "Fan"} demo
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
      {!fan && legacyResearch.includes(section) && (
        <div className="research-subnav">
          <nav aria-label="HitLab sections">
            {[
              { label: "Experiments", path: "experiments" },
              { label: "Audience & invitations", path: "audience" },
              { label: "Quality review", path: "quality" },
              { label: "Adaptive simulation", path: "simulation" },
            ].map((n) => (
              <a
                href={`#artist/${n.path}`}
                key={n.path}
                className={
                  (
                    n.path === "experiments"
                      ? ["experiments", "results", "new", "edit"].includes(
                          section,
                        )
                      : section === n.path
                  )
                    ? "active"
                    : ""
                }
              >
                {n.label}
              </a>
            ))}
          </nav>
          <DemoLabel>Synthetic demo workspace</DemoLabel>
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
              aria-label="Loading research workspace"
            >
              <div />
              <div />
            </div>
          }
        >
          <AnimatePresence mode="wait">
            <motion.div key={path} {...pageMotion}>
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
              className={path.startsWith(n.path) ? "active" : ""}
            >
              <n.Icon size={19} />
              <span>{n.label}</span>
              {path.startsWith(n.path) && (
                <motion.i layoutId="fan-bottom-indicator" />
              )}
            </a>
          ))}
        </nav>
      )}
      <footer className="hitlab-footer">
        <span className="row">
          <ShieldCheck size={12} />
          Private research. Honest feedback.
        </span>
        <DemoLabel>Frontend demo · no live services</DemoLabel>
        <span>BIT PLEASE! / 2026</span>
      </footer>
      <Modal
        open={command}
        onClose={() => setCommand(false)}
        title="A little direction."
      >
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
                  { label: "Your channels", path: "artist/channels" },
                  { label: "Panel experiments", path: "artist/experiments" },
                  { label: "Audience & invitations", path: "artist/audience" },
                  { label: "Quality review", path: "artist/quality" },
                  { label: "Adaptive simulation", path: "artist/simulation" },
                  { label: "Profile", path: "artist/profile" },
                ]
              : []),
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
        title="An honest preview."
        description="This frontend uses explicitly labeled synthetic research and demo sessions. No real emails, AI validation, reward payouts, or experiments run here."
      >
        <p className="muted">
          Artist tools help you research your existing creative. Fan feedback is
          rewarded for valid participation, regardless of sentiment. Your
          private responses stay in memory, and are cleared on sign out.
        </p>
        <div className="modal-actions">
          <Button onClick={() => setHelp(false)}>Got it</Button>
        </div>
      </Modal>
    </>
  );
}
