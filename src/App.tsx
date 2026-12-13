import { lazy, Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  ChevronDown,
  FlaskConical,
  LayoutDashboard,
  ListVideo,
  LogOut,
  Search,
  Settings,
} from "lucide-react";
import { Button, IconButton, Modal } from "./components/ui";
import Auth from "./auth/Auth";
import Onboarding from "./auth/Onboarding";
import { useResearch, go } from "./research/state";
import { pageMotion } from "./lib/motion";
import { useCreator } from "./creator/store";
import ChannelSetup from "./creator/ChannelSetup";
import { useMode } from "./live/mode";
import { hasToken } from "./live/http";
import { OverviewSidebar, TalentBar } from "./creator/NightShell";
import {
  sections,
  workspaceHref,
  useWorkspaceFilters,
  rangeDays,
} from "./creator/workspace";
import ModeSwitch, { LiveBanner, useLiveHealth } from "./live/ModeSwitch";
const Overview = lazy(() => import("./creator/Overview"));
const Posts = lazy(() => import("./creator/Posts"));
const PostDetail = lazy(() => import("./creator/PostDetail"));
const Buzz = lazy(() => import("./creator/Buzz"));
const Profile = lazy(() => import("./research/Profile"));
const nav = [
  { label: "Overview", path: "artist/overview", Icon: LayoutDashboard },
  { label: "Content", path: "artist/content", Icon: ListVideo },
  { label: "Studio", path: "artist/studio", Icon: FlaskConical },
];
function pathNow() {
  return (location.hash.slice(1).replace(/^\//, "") || "").split("?")[0];
}
export default function App() {
  const reduceMotion = useReducedMotion();
  const [path, setPath] = useState(pathNow);
  const [, updateNavigationQuery] = useState(location.hash);
  const { session, profile, logout } = useResearch();
  const mode = useMode((s) => s.mode);
  const [command, setCommand] = useState(false);
  const [query, setQuery] = useState("");
  const [logoutOpen, setLogout] = useState(false);
  const [menu, setMenu] = useState(false);
  const [help, setHelp] = useState(false);
  const { range } = useWorkspaceFilters();
  const channels = useCreator((s) => s.channels);
  const data = useCreator((s) => s.data);
  const collecting = useCreator((s) => s.analyzing);
  const syncData = useCreator((s) => s.syncData);
  const creatorKey = useCreator((s) => s.key);
  const hydrate = useCreator((s) => s.hydrate);
  const postsLoaded = useCreator((s) => s.postsLoaded);
  const postsCount = useCreator((s) => s.posts.length);
  const live = useCreator((s) => s.live);
  const loadPosts = useCreator((s) => s.loadPosts);
  const tick = useCreator((s) => s.tick);
  useLiveHealth();
  useEffect(() => hydrate(session?.id ?? null), [session?.id, mode, hydrate]);
  const creatorReady =
    session?.role === "artist" &&
    creatorKey === `${mode}:${session.id}` &&
    (mode === "demo" || (!session.demo && hasToken()));
  useEffect(() => {
    if (
      creatorReady &&
      !path.startsWith("auth") &&
      channels.length &&
      !postsLoaded
    )
      void loadPosts();
  }, [creatorReady, channels, postsLoaded, loadPosts, path]);
  useEffect(() => {
    if (
      creatorReady &&
      mode === "live" &&
      channels.length &&
      data &&
      !collecting &&
      data.period !== rangeDays(range)
    )
      void syncData();
  }, [range, creatorReady, mode, channels, syncData, data?.period, collecting]);
  useEffect(() => {
    if (!creatorReady || !postsCount || !live || mode !== "demo") return;
    const id = setInterval(tick, 4000);
    return () => clearInterval(id);
  }, [creatorReady, postsCount, live, tick, mode]);
  useEffect(() => {
    const update = () => {
      setPath(pathNow());
      updateNavigationQuery(location.hash);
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
    // Buzz is creator-only: drop sessions left over from the old fan side.
    if (session.role !== "artist") {
      logout();
      go("");
      return;
    }
    if (
      creatorReady &&
      profile.onboarded &&
      path.startsWith("artist") &&
      !channels.length &&
      path !== "artist/channels"
    )
      go("artist/channels");
    if (!profile.onboarded && !path.startsWith("auth")) go("onboarding");
  }, [path, session, profile.onboarded, creatorReady, channels.length, logout]);
  useEffect(() => {
    const canonical = path
      .replace("artist/posts", "artist/content")
      .replace("artist/buzz", "artist/studio");
    const label = nav.find((n) => canonical.startsWith(n.path))?.label;
    document.title = label ? `${label} — Buzz` : "Buzz — Make some noise.";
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
  const isAuth =
    !session ||
    (mode === "live" && (session.demo || !hasToken())) ||
    path.startsWith("auth") ||
    path === "" ||
    path.startsWith("invite");
  if (isAuth)
    return (
      <Auth mode={path.startsWith("auth/") ? path.split("/")[1] : "welcome"} />
    );
  if (path === "onboarding" || !profile.onboarded) return <Onboarding />;
  const [, rawSection = "", sub] = path.split("/");
  const section =
    rawSection === "posts"
      ? "content"
      : rawSection === "buzz"
        ? "studio"
        : rawSection;
  const overviewSection = sections.some((s) => s.id === sub) ? sub! : "summary";
  const isOverview = !["content", "studio", "profile"].includes(section);
  if (section === "channels") return <ChannelSetup />;
  const activePath = `artist/${section || "overview"}`;
  const content =
    section === "content" && sub && rawSection === "posts" ? (
      <PostDetail id={sub} />
    ) : section === "content" ? (
      <Posts selectedId={sub} />
    ) : section === "studio" ? (
      <Buzz />
    ) : section === "profile" ? (
      <Profile />
    ) : (
      <Overview section={overviewSection} />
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
      <header className="hitlab-header hl-header">
        <a
          className="hitlab-wordmark"
          href="#artist/overview"
          aria-label="Buzz home"
        >
          buzz<span aria-hidden="true">•</span>
        </a>
        <nav aria-label="Primary navigation" className="hl-primary-nav">
          {nav.map((n) => {
            const active = activePath === n.path;
            return (
              <a
                href={workspaceHref(n.path)}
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
                  <button onClick={() => go("artist/profile")}>
                    <Settings size={14} />
                    Profile & settings
                  </button>
                  <button onClick={() => go("artist/channels")}>
                    <ListVideo size={14} />
                    Channels
                  </button>
                  <button
                    onClick={() => {
                      setHelp(true);
                      setMenu(false);
                    }}
                  >
                    About DEMO and LIVE
                  </button>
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
      <TalentBar />
      <div className={`ns-app-body ${isOverview ? "with-sidebar" : ""}`}>
        {isOverview && <OverviewSidebar section={overviewSection} />}
        <main id="main" tabIndex={-1} className="main hitlab-main">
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
              <motion.div
                key={`${mode}:${activePath}:${isOverview ? overviewSection : (sub ?? "")}:${channels.map((c) => c.id).join(",")}`}
                {...(reduceMotion
                  ? {
                      initial: false,
                      animate: { opacity: 1 },
                      exit: { opacity: 1 },
                      transition: { duration: 0 },
                    }
                  : pageMotion)}
              >
                {content}
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
      </div>
      <footer className="hitlab-footer hl-footer">
        <span>
          {mode === "live"
            ? "LIVE · data from the Buzz service"
            : "DEMO workspace · source labels distinguish samples and research"}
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
            ...sections.map((s) => ({
              label: s.label,
              path: `artist/overview/${s.id}`,
            })),
            { label: "Channels", path: "artist/channels" },
            { label: "Profile", path: "artist/profile" },
          ]
            .filter((n) => n.label.toLowerCase().includes(query.toLowerCase()))
            .map((n) => (
              <button
                key={n.path}
                onClick={() => {
                  location.hash = workspaceHref(n.path).slice(1);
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
        title="Sign out of Buzz?"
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
        description="DEMO uses labelled sample data in this browser. LIVE talks to the Buzz service, including Gemini analysis; if it fails you see the error, never sample data."
      >
        <div className="modal-actions">
          <Button onClick={() => setHelp(false)}>Got it</Button>
        </div>
      </Modal>
    </>
  );
}
