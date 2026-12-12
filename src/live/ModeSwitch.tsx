import { useEffect } from "react";
import { motion } from "motion/react";
import { useMode } from "./mode";
import type { DataMode } from "./mode";
import { request } from "./http";
import type { LiveHealth } from "./contract";

export function useLiveHealth() {
  const mode = useMode((s) => s.mode);
  const setHealth = useMode((s) => s.setHealth);
  useEffect(() => {
    if (mode !== "live") return;
    let cancelled = false;
    const check = async () => {
      setHealth("checking");
      try {
        const h = await request<LiveHealth>("/health");
        if (cancelled) return;
        if (h.status !== "ok")
          setHealth("down", "The live service reports a problem.");
        else if (h.gemini !== "configured")
          setHealth(
            "degraded",
            "Connected, but Gemini isn't configured on the server. AI analysis will fail; bounties still work.",
          );
        else setHealth("ok", `Connected · ${h.models.join(", ")}`);
      } catch (e) {
        if (!cancelled) setHealth("down", (e as Error).message);
      }
    };
    void check();
    const id = setInterval(check, 60_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [mode, setHealth]);
}

export default function ModeSwitch() {
  const { mode, setMode, health, healthDetail } = useMode();
  const opts: DataMode[] = ["demo", "live"];
  return (
    <div
      className={`hl-mode ${mode} health-${health}`}
      role="radiogroup"
      aria-label="Data mode"
      title={
        mode === "live" ? healthDetail || "Live data" : "Demonstration data"
      }
    >
      {opts.map((m) => (
        <button
          key={m}
          role="radio"
          aria-checked={mode === m}
          onClick={() => mode !== m && setMode(m)}
        >
          {mode === m && (
            <motion.span layoutId="mode-pill" className="hl-mode-pill" />
          )}
          <span className="hl-mode-label">
            {m === "live" && <i aria-hidden="true" />}
            {m.toUpperCase()}
          </span>
        </button>
      ))}
    </div>
  );
}

export function LiveBanner() {
  const { mode, health, healthDetail } = useMode();
  if (mode !== "live" || (health !== "down" && health !== "degraded"))
    return null;
  return (
    <div className={`hl-live-banner ${health}`} role="status">
      <strong>
        {health === "down"
          ? "Live service unavailable."
          : "Live service degraded."}
      </strong>{" "}
      {healthDetail} Switch to DEMO to explore with sample data.
    </div>
  );
}
