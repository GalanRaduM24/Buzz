import { lazy, Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  Columns3,
  FlaskConical,
  Info,
  LogOut,
  Share2,
  Users,
} from "lucide-react";
import { Button, DemoLabel, Modal } from "./components/ui";
import Auth from "./auth/Auth";
import { useSession, go } from "./lib/session";
import { pageMotion } from "./lib/motion";
import { useCreator } from "./creator/store";
import ChannelSetup from "./creator/ChannelSetup";
const Audience = lazy(() => import("./creator/Audience"));
const Posts = lazy(() => import("./creator/Posts"));
const PostDetail = lazy(() => import("./creator/PostDetail"));
const TestIdea = lazy(() => import("./creator/TestIdea"));
const Compare = lazy(() => import("./creator/Compare"));
const tabs = [
  { label: "Audience", path: "artist/overview", Icon: Users },
  { label: "Test", path: "artist/hitlab", Icon: FlaskConical },
  { label: "Compare", path: "artist/compare", Icon: Columns3 },
];
const otherPages = [
  { label: "Your posts", path: "artist/posts" },
  { label: "Your channels", path: "artist/channels" },
];
function pathNow() {
  return location.hash.slice(1).replace(/^\//, "") || "";
}
export default function App() {
  const [path, setPath] = useState(pathNow);
  const { session, name, logout } = useSession();
  const [logoutOpen, setLogout] = useState(false);
  const [menu, setMenu] = useState(false);
  const [help, setHelp] = useState(false);
  const channels = useCreator((s) => s.channels);
  const creatorSession = useCreator((s) => s.sessionId);
  const hydrate = useCreator((s) => s.hydrate);
  const postsStatus = useCreator((s) => s.postsStatus);
  const loadPosts = useCreator((s) => s.loadPosts);
  useEffect(() => hydrate(session?.id ?? null), [session?.id, hydrate]);
  const creatorReady = !!session && creatorSession === session.id;
  useEffect(() => {
    if (creatorReady && channels.length && postsStatus === "idle") loadPosts();
  }, [creatorReady, channels, postsStatus, loadPosts]);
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
    if (path === "" || path.startsWith("auth")) return;
    // Old links, such as #artist/experiments, open the audience page.
    const known = [...tabs, ...otherPages].map((t) => t.path);
    if (!known.some((k) => path === k || path.startsWith(`${k}/`)))
      go("artist/overview");
    else if (creatorReady && !channels.length && path !== "artist/channels")
      go("artist/channels");
  }, [path, session, creatorReady, channels.length]);
  useEffect(() => {
    const page = [...tabs, ...otherPages].find((n) => path.startsWith(n.path));
    document.title = page
      ? `${page.label} · HitLab`
      : "HitLab: test it before the world sees it";
  }, [path]);
  const isAuth = !session || path.startsWith("auth") || path === "";
  if (isAuth) return <Auth page={path.split("/")[1] ?? ""} />;
  const section = path.split("/")[1];
  if (section === "channels") return <ChannelSetup />;
  const content =
    section === "posts" && path.split("/")[2] ? (
      <PostDetail id={path.split("/")[2]} />
    ) : section === "posts" ? (
      <Posts />
    ) : section === "hitlab" ? (
      <TestIdea />
    ) : section === "compare" ? (
      <Compare />
    ) : (
      <Audience />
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
      <header className="hitlab-header">
        <a className="hitlab-wordmark" href="#artist/overview">
          hitlab<span>.</span>
        </a>
        <nav aria-label="Primary navigation">
          {tabs.map((n) => {
            // The posts belong to the audience page.
            const active =
              path.startsWith(n.path) ||
              (section === "posts" && n.path === "artist/overview");
            return (
              <a
                href={`#${n.path}`}
                key={n.path}
                className={active ? "active" : ""}
                aria-current={active ? "page" : undefined}
              >
                <n.Icon size={16} aria-hidden="true" />
                <span>{n.label}</span>
                {active && (
                  <motion.i layoutId="primary-nav" className="nav-line" />
                )}
              </a>
            );
          })}
        </nav>
        <div className="header-utility">
          <div className="profile-menu-wrap">
            <button
              className="profile-menu-trigger"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <span className="profile-avatar">{name.slice(0, 1)}</span>
              <span>{name}</span>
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
                  <button onClick={() => go("artist/channels")}>
                    <Share2 size={14} />
                    Your channels
                  </button>
                  <button
                    onClick={() => {
                      setHelp(true);
                      setMenu(false);
                    }}
                  >
                    <Info size={14} />
                    About this demo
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
            <motion.div key={path} {...pageMotion}>
              {content}
            </motion.div>
          </AnimatePresence>
        </Suspense>
      </main>
      <footer className="hitlab-footer">
        <DemoLabel>Demo, no live services</DemoLabel>
      </footer>
      <Modal
        open={logoutOpen}
        onClose={() => setLogout(false)}
        title="Sign out of HitLab?"
        description="The ideas you tested in this session will be cleared."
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
        title="About this demo"
        description="Audience, comments and predictions here are simulated. No live services are connected, and nothing is posted or sent."
      >
        <div className="modal-actions">
          <Button onClick={() => setHelp(false)}>Got it</Button>
        </div>
      </Modal>
    </>
  );
}
