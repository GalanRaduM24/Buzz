import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Button, IconButton } from "../components/ui";
import { Score } from "../creator/shared";
import { useSession, go } from "../lib/session";
import { spring } from "../lib/motion";

const texts = {
  welcome: [
    "Get started",
    "Connect your channels, understand your audience and test ideas before you post.",
  ],
  signin: ["Welcome back", "Sign in to your creator studio."],
  signup: [
    "Create your account",
    "Next, you connect the channels you post on.",
  ],
  expired: ["Your session has ended", "Sign in again to continue."],
};

export default function Auth({ page }: { page: string }) {
  const mode = page in texts ? (page as keyof typeof texts) : "welcome";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const startDemo = useSession((s) => s.startDemo);
  const isDev = import.meta.env.DEV;
  const [title, subtitle] = texts[mode];
  function demo(typedName = "") {
    startDemo(email || undefined, typedName);
    go("artist/overview");
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    await new Promise((r) => setTimeout(r, 450));
    setBusy(false);
    if (!isDev)
      setError(
        "Accounts are not connected yet. Please try again when the team enables sign-in.",
      );
    else if (mode === "signup") demo(name.trim());
    else if (email === "demo@hitlab.local" && password === "hitlab-demo123")
      demo();
    else
      setError(
        "Demo credentials: demo@hitlab.local / hitlab-demo123. Or try the demo below.",
      );
  }
  return (
    <div className="auth-page">
      <section className="auth-art">
        <a className="hitlab-wordmark" href="#">
          hitlab<span>.</span>
        </a>
        <div className="auth-statement">
          <h1>Test it before the world sees it.</h1>
          <motion.div
            className="auth-example"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring}
          >
            <div>
              <Score value={63} />
              <div>
                <span className="small muted">Example result</span>
                <h2>Day one, first scandal</h2>
              </div>
            </div>
            <dl>
              <dt>Who may object</dt>
              <dd>Viewers tired of staged drama</dd>
              <dt>One thing to improve</dt>
              <dd>Take “scandal” out of the title.</dd>
            </dl>
          </motion.div>
        </div>
      </section>
      <main className="auth-form-side">
        <AnimatePresence mode="wait">
          <motion.div
            className="auth-form-content"
            key={mode}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={spring}
          >
            <h2>{title}</h2>
            <p className="muted auth-subtitle">{subtitle}</p>
            {mode === "welcome" ? (
              <Button
                variant="primary"
                className="auth-submit"
                onClick={() => go("auth/signup")}
              >
                Create an account
                <ArrowRight size={15} />
              </Button>
            ) : mode === "expired" ? (
              <Button
                variant="primary"
                className="auth-submit"
                onClick={() => go("auth/signin")}
              >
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
                      placeholder="How should we call you?"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </label>
                )}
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
                <label className="field-label">
                  Password
                  <span className="password-field">
                    <input
                      required
                      minLength={8}
                      type={show ? "text" : "password"}
                      autoComplete={
                        mode === "signin" ? "current-password" : "new-password"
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
                {mode === "signup" && (
                  <label className="checkbox-row auth-consent">
                    <input type="checkbox" required />I agree to the terms and
                    privacy policy.
                  </label>
                )}
                {error && (
                  <p role="alert" className="form-error">
                    {error}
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
                      : "Create account"}
                  <ArrowRight size={15} />
                </Button>
              </form>
            )}
            {isDev && (
              <Button className="auth-submit" onClick={() => demo()}>
                Try the demo
                <ArrowRight size={15} />
              </Button>
            )}
            {mode === "signin" ? (
              <p className="auth-switch">
                New here?{" "}
                <button onClick={() => go("auth/signup")}>
                  Create an account
                </button>
              </p>
            ) : (
              mode !== "expired" && (
                <p className="auth-switch">
                  Already have an account?{" "}
                  <button onClick={() => go("auth/signin")}>Sign in</button>
                </p>
              )
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
