import { useEffect } from "react";
import { motion } from "motion/react";
import { useMode } from "./mode";
import type { DataMode } from "./mode";
import { request } from "./http";
import { updateStudioStatus } from "../creator/studio";
import { useResearch, go } from "../research/state";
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
        if (h.studio) updateStudioStatus(h.studio);
        if (h.status !== "ok")
          setHealth("down", "The live service reports a problem.");
        else if (!h.studio?.configured || h.gemini !== "configured")
          setHealth(
            "degraded",
            !h.studio?.configured
              ? "The reasoning provider is not configured. Talent intelligence and Pulse are unavailable."
              : "Gemini is not configured. Reasoning is available; video and image analysis are unavailable.",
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
          onClick={() => {
            if (mode === m) return;
            setMode(m);
            if (m === "live" && useResearch.getState().session?.demo)
              go("auth/signin");
          }}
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
