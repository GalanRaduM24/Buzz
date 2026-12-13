import { useId, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ChevronDown, RotateCcw } from "lucide-react";
import { Button } from "./ui";
import type { Provenance } from "../creator/types";

export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel = "Try again",
  compact = false,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
}) {
  return (
    <div className={`hl-error ${compact ? "compact" : ""}`} role="alert">
      <AlertTriangle size={16} aria-hidden="true" />
      <div>
        <strong>{title}</strong>
        <p>{message}</p>
      </div>
      {onRetry && (
        <Button onClick={onRetry}>
          <RotateCcw size={13} /> {retryLabel}
        </Button>
      )}
    </div>
  );
}

export function Loading({
  label,
  lines = 2,
}: {
  label: string;
  lines?: number;
}) {
  return (
    <div className="skeleton" role="status" aria-busy="true" aria-label={label}>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} />
      ))}
    </div>
  );
}

const provenanceText: Record<Provenance, string> = {
  observed: "Observed",
  estimate: "AI estimate",
  missing: "Not available",
  demo: "Demo data",
  prewritten: "Prewritten AI briefing",
};

export function ProvenanceTag({
  p,
  title,
}: {
  p?: Provenance;
  title?: string;
}) {
  const v = p ?? "missing";
  return (
    <span className={`hl-prov ${v}`} title={title}>
      {provenanceText[v]}
    </span>
  );
}

export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  className = "",
}: {
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className={`hl-disclosure ${open ? "open" : ""} ${className}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
      >
        <span className="hl-disclosure-summary">{summary}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            className="hl-disclosure-body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <div>{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const mmss = (s: number) => {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

/** "1:05", "0:00–0:03" or "65" → seconds of the first timestamp. */
export function parseTime(v: string): number | null {
  const m = v.match(/(\d+):(\d{1,2})(?::(\d{1,2}))?/);
  if (m) {
    return m[3] !== undefined
      ? +m[1] * 3600 + +m[2] * 60 + +m[3]
      : +m[1] * 60 + +m[2];
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
