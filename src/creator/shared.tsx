import { AlertTriangle, CheckCircle2, Eye, TrendingUp } from "lucide-react";
import type {
  MonitorStatus,
  Platform,
  Post,
  PostStatus,
  Sentiment,
} from "./types";
import { adviseFor } from "./api";
import { platformMeta } from "./mock";

export function PlatformBadge({
  platform,
  withLabel = false,
}: {
  platform: Platform;
  withLabel?: boolean;
}) {
  const m = platformMeta(platform);
  return (
    <span className="cr-platform" title={m.label}>
      <i style={{ background: m.color }} aria-hidden="true">
        {m.short}
      </i>
      {withLabel ? m.label : <span className="sr-only">{m.label}</span>}
    </span>
  );
}

const statusIcons = {
  rising: TrendingUp,
  ok: CheckCircle2,
  watch: Eye,
  alert: AlertTriangle,
};
export function StatusBadge({
  status,
  label,
}: {
  status: PostStatus;
  label: string;
}) {
  const Icon = statusIcons[status];
  return (
    <span className={`cr-status ${status}`}>
      <Icon size={12} aria-hidden="true" />
      {label}
    </span>
  );
}

export function SentimentTag({ sentiment }: { sentiment: Sentiment }) {
  return <span className={`cr-sentiment ${sentiment}`}>{sentiment}</span>;
}

export function SentimentBar({
  positive,
  neutral,
  negative,
}: {
  positive: number;
  neutral: number;
  negative: number;
}) {
  return (
    <div
      className="cr-sentbar"
      role="img"
      aria-label={`${positive}% positive, ${neutral}% neutral, ${negative}% negative`}
    >
      <span style={{ width: `${positive}%` }} className="pos" />
      <span style={{ width: `${neutral}%` }} className="neu" />
      <span style={{ width: `${negative}%` }} className="neg" />
    </div>
  );
}

export const compact = (n: number) =>
  !Number.isFinite(n)
    ? "Unavailable"
    : new Intl.NumberFormat("en", {
        notation: "compact",
        maximumFractionDigits: 1,
      }).format(n);

export function ago(ts: number) {
  if (!Number.isFinite(ts) || ts <= 0) return "date unavailable";
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}

export function Steps({
  steps,
  current,
}: {
  steps: string[];
  current: number;
}) {
  return (
    <ol className="cr-steps" aria-live="polite">
      {steps.map((s, i) => (
        <li
          key={s}
          className={i < current ? "done" : i === current ? "active" : ""}
        >
          <span aria-hidden="true">{i < current ? "✓" : i + 1}</span>
          {s}
        </li>
      ))}
    </ol>
  );
}

// ---- Monitor status (Content Monitor) --------------------------------------

export const monitorLabel: Record<MonitorStatus, string> = {
  healthy: "Healthy",
  opportunity: "Opportunity",
  warning: "Warning",
  critical: "Critical",
  collecting: "Collecting",
};

/** Server-supplied monitor state when present, otherwise the demo rules. */
export function monitorOf(p: Post): {
  status: MonitorStatus;
  headline: string;
  action: string;
  detail: string;
} {
  if (p.monitor)
    return {
      status: p.monitor.status,
      headline: p.monitor.headline,
      action: "live",
      detail: p.monitor.action,
    };
  const a = adviseFor(p);
  const status: MonitorStatus =
    a.label === "Collecting"
      ? "collecting"
      : a.status === "alert"
        ? "critical"
        : a.status === "watch"
          ? "warning"
          : a.status === "rising"
            ? "opportunity"
            : "healthy";
  return { status, headline: a.headline, action: a.action, detail: a.detail };
}

export function MonitorBadge({ status }: { status: MonitorStatus }) {
  return (
    <span className={`hl-monitor ${status}`}>
      <i aria-hidden="true" />
      {monitorLabel[status]}
    </span>
  );
}
