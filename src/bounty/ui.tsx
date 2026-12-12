import { Coins, Images, Lock, Play } from "lucide-react";
import type { AssignmentStatus, Bounty, BountyMedia } from "./types";
import { youTubeId } from "../components/media";

export function timeLeft(isoDate: string, now = Date.now()) {
  const ms = new Date(isoDate).getTime() - now;
  if (ms <= 0) return "Ended";
  const h = ms / 3_600_000;
  if (h < 1) return `${Math.max(1, Math.round(ms / 60_000))} min left`;
  if (h < 36) return `${Math.round(h)} h left`;
  return `${Math.round(h / 24)} days left`;
}

export const shortDate = (isoDate: string) =>
  new Date(isoDate).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Bucharest",
  });

export function Points({
  value,
  state = "offer",
}: {
  value: number;
  state?: "offer" | "pending" | "confirmed";
}) {
  return (
    <span className={`hl-points ${state}`}>
      <Coins size={12} aria-hidden="true" />
      {state === "confirmed" ? "+" : ""}
      {value} pts
      {state === "pending" && <em> pending</em>}
    </span>
  );
}

export function MediaThumb({
  media,
  alt,
}: {
  media: BountyMedia;
  alt: string;
}) {
  const yt = media.type === "youtube" ? youTubeId(media.src) : null;
  const src =
    media.poster ||
    media.images?.[0] ||
    (media.type === "image" ? media.src : undefined) ||
    (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : undefined);
  return (
    <span className="hl-thumb">
      {media.locked && !src ? (
        <span className="hl-thumb-blank hl-thumb-locked">
          <Lock size={16} aria-hidden="true" />
          <small>Material unlocks after you claim</small>
        </span>
      ) : src ? (
        <img src={src} alt={alt} loading="lazy" />
      ) : media.type === "video" && media.src ? (
        <video
          src={media.src}
          muted
          playsInline
          preload="metadata"
          aria-label={alt || undefined}
        />
      ) : (
        <span className="hl-thumb-blank" />
      )}
      {!media.locked &&
        (media.type === "video" || media.type === "youtube") && (
          <span className="hl-thumb-icon" aria-hidden="true">
            <Play size={12} fill="currentColor" />
            {media.durationSec ? `${Math.round(media.durationSec)}s` : ""}
          </span>
        )}
      {media.type === "carousel" && (
        <span className="hl-thumb-icon" aria-hidden="true">
          <Images size={12} /> {media.images?.length}
        </span>
      )}
    </span>
  );
}

export const statusText: Record<AssignmentStatus, string> = {
  claimed: "In progress",
  submitted: "Submitted",
  pending: "In review",
  approved: "Approved",
  clarification: "Clarification requested",
  rejected: "Not approved",
  appealed: "Appeal in review",
  expired: "Expired",
};

export function StatusPill({ status }: { status: AssignmentStatus }) {
  return <span className={`hl-astatus ${status}`}>{statusText[status]}</span>;
}

export function availability(b: Bounty, now = Date.now()) {
  if (b.status === "closed" || new Date(b.deadline).getTime() <= now)
    return { ok: false, reason: "This bounty has ended." };
  if (b.status === "full" || b.slotsRemaining <= 0)
    return { ok: false, reason: "All slots have been claimed." };
  if (!b.eligibility.eligible)
    return {
      ok: false,
      reason: b.eligibility.reason || "You're not eligible for this bounty.",
    };
  return { ok: true, reason: "" };
}
