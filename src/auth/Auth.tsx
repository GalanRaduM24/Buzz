import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Headphones,
  Mail,
  Mic2,
  ShieldCheck,
} from "lucide-react";
import { Button, IconButton, useToast } from "../components/ui";
import { useResearch, go } from "../research/state";
import type { Role } from "../research/types";
import { spring } from "../lib/motion";
import { useMode } from "../live/mode";
import { describeError, request, setToken } from "../live/http";
import type { LiveSession } from "../live/contract";
import ModeSwitch from "../live/ModeSwitch";
export default function Auth({ mode = "welcome" }: { mode?: string }) {
  const [role, setRole] = useState<Role>("artist");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const startDemo = useResearch((s) => s.startDemo);
  const startLive = useResearch((s) => s.startLive);
  const dataMode = useMode((s) => s.mode);
  const [name, setName] = useState("");
  const [liveToken, setLiveToken] = useState("");
  async function liveSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    setToken(liveToken.trim());
    try {
      const me = await request<LiveSession>("/session");
      // Testers complete onboarding (preferences and research consent) once
      // per browser; creators go straight to channel setup.
      let done = me.role === "creator";
      try {
        done ||=
          localStorage.getItem(`hitlab-live-onboarded-${me.id}`) === "true";
      } catch {
        /* storage unavailable: onboard again */
      }
      startLive({
        id: me.id,
        email: "",
        name: me.displayName,
        role: me.role === "creator" ? "artist" : "fan",
        onboarded: done,
      });
      go(
        !done
          ? "onboarding"
          : me.role === "creator"
            ? "artist/overview"
            : "fan/discover",
      );
    } catch (err) {
      setToken(null);
      setError(describeError(err).message);
    } finally {
      setBusy(false);
    }
  }
  const notify = useToast();
  const isDev = import.meta.env.DEV;
  const title =
    (
      {
        welcome: "Good things start with a first listen.",
        signin: "Welcome back.",
        signup: "Make room for what’s next.",
        verify: "Check your inbox.",
        forgot: "Let’s get you back in.",
        reset: "A fresh start.",
        expired: "Your session has ended.",
      } as Record<string, string>
    )[mode] || "Welcome back.";
  function demo(r: Role, onboarded = true) {
    startDemo(r, onboarded, email || undefined);
    go(
      onboarded
        ? `${r}/${r === "artist" ? "experiments" : "discover"}`
        : "onboarding",
    );
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    await new Promise((r) => setTimeout(r, 450));
    setBusy(false);
    if (!isDev) {
      setError(
        dataMode === "live"
          ? "Password recovery isn't available yet."
          : "Switch to LIVE to sign in with your account.",
      );
      return;
    }
    if (mode === "signin") {
      if (email !== "demo@hitlab.local" || password !== "hitlab-demo123") {
        setError(
          "Demo credentials: demo@hitlab.local / hitlab-demo123. Or choose a demo below.",
        );
        return;
      }
      demo(role);
    } else if (mode === "signup") {
      go("auth/verify");
    } else if (mode === "forgot") {
      setSent(true);
    } else if (mode === "reset") {
      notify("Demo password form complete. No account password was changed.");
      go("auth/signin");
    }
  }
  return (
    <div className="auth-page">
      <section className="auth-art">
        <a className="hitlab-wordmark" href="#">
          buzz<span aria-hidden="true">✦</span>
        </a>
        <div className="auth-statement">
          <div className="eyebrow">A FIRST LISTEN. A REAL CONNECTION.</div>
          <h1>
            Before the
            <br />
            world hears it.
          </h1>
          <p>
            Discover what resonates.
            <br />
            With the people it’s made for.
          </p>
        </div>
        <div className="record-composition" aria-hidden="true">
          <motion.div
            className="album-art"
            initial={{ rotate: -8, y: 25 }}
            animate={{ rotate: -5, y: 0 }}
            transition={spring}
          >
            <img src="/media/artist.jpg" alt="" />
            <span>
              AFTER
              <br />
              HOURS
            </span>
            <small>A FIRST LISTEN / 001</small>
          </motion.div>
          <motion.div
            className="vinyl-record"
            initial={{ x: -40, rotate: -25 }}
            animate={{ x: 0, rotate: 0 }}
            transition={{ ...spring, delay: 0.1 }}
          >
            <div>
              buzz<span>SIDE A / YOUR FIRST IMPRESSION</span>
            </div>
          </motion.div>
        </div>
        <div className="auth-art-footer">
          <ShieldCheck size={14} />
          <span>PRIVATE RESEARCH. HONEST FEEDBACK.</span>
          <span>EST. 2026</span>
        </div>
      </section>
      <section className="auth-form-side">
        <div className="auth-top">
          <span>Music deserves a real first impression.</span>
          <ModeSwitch />
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            className="auth-form-content"
            key={mode}
            initial={{ opacity: 0, x: 24, filter: "blur(3px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, x: -18 }}
            transition={spring}
          >
            <div className="eyebrow accent">WELCOME TO BUZZ</div>
            <h2>{title}</h2>
            <p className="muted auth-subtitle">
              {mode === "welcome"
                ? "A private space for artists to learn, and music lovers to be heard."
                : mode === "signin"
                  ? "Sign in to your research workspace."
                  : mode === "signup"
                    ? "Choose your role. Find your people."
                    : mode === "verify"
                      ? "Verify your email to protect your research and participation."
                      : mode === "expired"
                        ? "Sign in again to continue your research."
                        : "A secure link will help you regain access."}
            </p>
            {dataMode !== "live" &&
              ["welcome", "signup", "signin"].includes(mode) && (
                <div className="role-options">
                  {(
                    [
                      {
                        id: "artist",
                        title: "Artist or label",
                        text: "Test your creative. Understand your audience.",
                        Icon: Mic2,
                      },
                      {
                        id: "fan",
                        title: "Fan or tester",
                        text: "Discover unreleased music. Share your honest take.",
                        Icon: Headphones,
                      },
                    ] as const
                  ).map(({ id, title, text, Icon }) => (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setRole(id)}
                      key={id}
                      className={`role-option ${role === id ? "selected" : ""}`}
                      aria-pressed={role === id}
                    >
                      {role === id && (
                        <motion.span
                          layoutId="role-selection"
                          className="role-selection"
                          transition={spring}
                        />
                      )}
                      <Icon size={20} strokeWidth={1.5} />
                      <span>
                        <strong>{title}</strong>
                        <small>{text}</small>
                      </span>
                      <span className="role-radio">
                        {role === id && <Check size={11} />}
                      </span>
                    </motion.button>
                  ))}
                </div>
              )}
            {dataMode === "live" &&
            ["welcome", "signup", "signin"].includes(mode) ? (
              <form onSubmit={liveSignIn}>
                <p className="muted small">
                  LIVE accounts are issued by the Buzz team. Paste the access
                  token you received. It stays in this browser tab only.
                </p>
                <label className="field-label">
                  Access token
                  <input
                    required
                    type="password"
                    autoComplete="off"
                    value={liveToken}
                    onChange={(e) => setLiveToken(e.target.value)}
                  />
                </label>
                {error && (
                  <p role="alert" className="form-error">
                    {error}
                  </p>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  className="auth-submit"
                  disabled={busy || !liveToken.trim()}
                >
                  {busy ? "Checking…" : "Sign in to LIVE"}
                  <ArrowRight size={15} />
                </Button>
              </form>
            ) : mode === "welcome" ? (
              <>
                <Button
                  variant="primary"
                  className="auth-submit"
                  onClick={() => go("auth/signup")}
                >
                  Create an account
                  <ArrowRight size={15} />
                </Button>
                <p className="auth-switch">
                  Already part of the conversation?{" "}
                  <button onClick={() => go("auth/signin")}>Sign in</button>
                </p>
              </>
            ) : mode === "verify" ? (
              <div className="verify-state">
                <Mail size={34} strokeWidth={1.3} />
                <p>
                  {isDev
                    ? "Development verification preview. No verification email was sent."
                    : "Email verification requires the authentication service."}
                </p>
                <Button
                  variant="primary"
                  disabled={!isDev}
                  onClick={() => demo(role, false)}
                >
                  Continue demo onboarding
                  <ArrowRight size={15} />
                </Button>
                <button
                  className="text-link"
                  onClick={() =>
                    notify(
                      "No email sent. Authentication API is not connected.",
                    )
                  }
                >
                  Resend verification link
                </button>
              </div>
            ) : mode === "expired" ? (
              <Button variant="primary" onClick={() => go("auth/signin")}>
                Sign in again
                <ArrowRight size={15} />
              </Button>
            ) : (
              <form onSubmit={submit}>
                {mode === "signup" && (
                  <label className="field-label">
                    Your name
                    <input
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="How should we call you?"
                    />
                  </label>
                )}
                {mode !== "reset" && (
                  <label className="field-label">
                    Email address
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                    />
                  </label>
                )}
                {mode !== "forgot" && (
                  <label className="field-label">
                    {mode === "reset" ? "New password" : "Password"}
                    <span className="password-field">
                      <input
                        required
                        minLength={8}
                        type={show ? "text" : "password"}
                        autoComplete={
                          mode === "signin"
                            ? "current-password"
                            : "new-password"
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 8 characters"
                      />
                      <IconButton
                        type="button"
                        aria-label={show ? "Hide password" : "Show password"}
                        onClick={() => setShow(!show)}
                      >
                        {show ? <EyeOff size={16} /> : <Eye size={16} />}
                      </IconButton>
                    </span>
                  </label>
                )}
                {mode === "reset" && (
                  <label className="field-label">
                    Reset token
                    <input
                      required
                      placeholder="Token from your recovery email"
                    />
                  </label>
                )}
                {mode === "signin" && (
                  <button
                    type="button"
                    className="forgot-link"
                    onClick={() => go("auth/forgot")}
                  >
                    Forgot password?
                  </button>
                )}
                {mode === "signup" && (
                  <label className="checkbox-row auth-consent">
                    <input type="checkbox" required />I agree to participate
                    under the research and privacy terms.
                  </label>
                )}
                <AnimatePresence>
                  {error && (
                    <motion.p
                      role="alert"
                      className="form-error"
                      initial={{ height: 0, x: -8 }}
                      animate={{ height: "auto", x: 0 }}
                    >
                      {error}
                    </motion.p>
                  )}
                </AnimatePresence>
                {sent && (
                  <p role="status" className="form-notice">
                    Recovery request previewed. No email was sent; the
                    authentication API is unavailable.
                  </p>
                )}
                <Button
                  type="submit"
                  variant="primary"
                  className="auth-submit"
                  disabled={busy}
                >
                  {busy
                    ? "Please wait…"
                    : mode === "signin"
                      ? "Sign in"
                      : mode === "signup"
                        ? "Create account"
                        : mode === "forgot"
                          ? "Request recovery link"
                          : "Reset password"}
                  <ArrowRight size={15} />
                </Button>
                <p className="auth-switch">
                  {mode === "signin" ? (
                    <>
                      New here?{" "}
                      <button type="button" onClick={() => go("auth/signup")}>
                        Create an account
                      </button>
                    </>
                  ) : (
                    <button type="button" onClick={() => go("auth/signin")}>
                      <ArrowLeft size={12} />
                      Back to sign in
                    </button>
                  )}
                </p>
              </form>
            )}
            {isDev && (
              <div className="demo-entries">
                <div className="eyebrow">
                  DEVELOPMENT ONLY / NO REAL AUTHENTICATION
                </div>
                <div className="row">
                  <Button onClick={() => demo("artist")}>
                    Explore Artist demo
                    <ArrowRight size={13} />
                  </Button>
                  <Button onClick={() => demo("fan")}>
                    Explore Fan demo
                    <ArrowRight size={13} />
                  </Button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="auth-legal">
          <span>Your honest opinion matters. Positive or otherwise.</span>
          <span>BIT PLEASE! / BUZZ</span>
        </div>
      </section>
    </div>
  );
}
