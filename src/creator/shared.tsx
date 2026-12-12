import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Eye, TrendingUp } from "lucide-react";
import type { Platform, PostStatus } from "./types";
import { platformMeta } from "./mock";
import { PlatformIcon } from "./PlatformIcon";
import { Button, Empty } from "../components/ui";

export function PlatformBadge({
  platform,
  withLabel = false,
}: {
  platform: Platform;
  withLabel?: boolean;
}) {
  const { label } = platformMeta(platform);
  return (
    <span className="cr-platform" title={label}>
      <PlatformIcon platform={platform} />
      {withLabel ? label : <span className="sr-only">{label}</span>}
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

export const versionName = (index: number) => "ABC"[index];

export function Score({ value }: { value: number }) {
  const level = value >= 75 ? "high" : value >= 50 ? "middle" : "low";
  return (
    <div
      className={`cr-score ${level}`}
      role="img"
      aria-label={`Score ${value} out of 100`}
    >
      <strong>{value}</strong>
      <span>/100</span>
    </div>
  );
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
  new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);

export function ago(ts: number) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="skeleton" role="status" aria-busy="true" aria-label={label}>
      <div />
      <div />
    </div>
  );
}

export function LoadError({
  title,
  description,
  onRetry,
  children,
}: {
  title: string;
  description: string;
  onRetry: () => void;
  children?: ReactNode;
}) {
  return (
    <div role="alert">
      <Empty title={title} description={description}>
        <Button variant="primary" onClick={onRetry}>
          Try again
        </Button>{" "}
        {children}
      </Empty>
    </div>
  );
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
