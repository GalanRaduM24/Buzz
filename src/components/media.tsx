// Seekable media for analysis timelines: local/object-URL video, YouTube
// embeds (seeked via the IFrame postMessage API, no SDK) and still images.
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Ref } from "react";
import { ImageOff } from "lucide-react";

export interface MediaHandle {
  seek: (seconds: number, play?: boolean) => void;
}

export function youTubeId(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www|m)\./, "");
    if (host === "youtu.be") return u.pathname.slice(1).split("/")[0] || null;
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      if (u.pathname === "/watch") return u.searchParams.get("v");
      const m = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]{6,})/);
      return m ? m[2] : null;
    }
  } catch {
    return null;
  }
  return null;
}

export type MediaSource =
  | { kind: "video"; src: string; poster?: string }
  | { kind: "youtube"; id: string }
  | { kind: "image"; src: string }
  | { kind: "none"; reason: string };

export function SeekableMedia({
  source,
  label,
  onTime,
  onDuration,
  ref,
}: {
  source: MediaSource;
  label: string;
  onTime?: (t: number) => void;
  onDuration?: (d: number) => void;
  ref?: Ref<MediaHandle>;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [source]);

  useImperativeHandle(
    ref,
    () => ({
      seek(t, play = true) {
        if (source.kind === "video" && video.current) {
          video.current.currentTime = t;
          onTime?.(t);
          if (play) void video.current.play().catch(() => {});
        } else if (source.kind === "youtube" && frame.current?.contentWindow) {
          const send = (func: string, args: unknown[] = []) =>
            frame.current!.contentWindow!.postMessage(
              JSON.stringify({ event: "command", func, args }),
              "*",
            );
          send("seekTo", [t, true]);
          if (play) send("playVideo");
          onTime?.(t);
        }
      },
    }),
    [source, onTime],
  );

  // YouTube reports its current time once we subscribe with "listening".
  useEffect(() => {
    if (source.kind !== "youtube") return;
    const onMsg = (e: MessageEvent) => {
      if (!/youtube(-nocookie)?\.com$/.test(new URL(e.origin).hostname)) return;
      try {
        const d = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (d?.info?.currentTime !== undefined) onTime?.(d.info.currentTime);
        if (d?.info?.duration) onDuration?.(d.info.duration);
      } catch {
        /* not a player message */
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [source, onTime, onDuration]);

  if (source.kind === "none" || failed)
    return (
      <div className="hl-media hl-media-missing" role="img" aria-label={label}>
        <ImageOff size={22} aria-hidden="true" />
        <span>
          {failed
            ? "The media could not be loaded."
            : source.kind === "none"
              ? source.reason
              : ""}
        </span>
      </div>
    );
  if (source.kind === "image")
    return (
      <div className="hl-media">
        <img src={source.src} alt={label} onError={() => setFailed(true)} />
      </div>
    );
  if (source.kind === "youtube")
    return (
      <div className="hl-media">
        <iframe
          ref={frame}
          title={label}
          src={`https://www.youtube-nocookie.com/embed/${source.id}?enablejsapi=1&rel=0&playsinline=1&origin=${encodeURIComponent(location.origin)}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          onLoad={() =>
            frame.current?.contentWindow?.postMessage(
              JSON.stringify({ event: "listening", id: 1 }),
              "*",
            )
          }
        />
      </div>
    );
  return (
    <div className="hl-media">
      <video
        ref={video}
        src={source.src}
        poster={source.poster}
        controls
        playsInline
        preload="metadata"
        aria-label={label}
        onTimeUpdate={(e) => onTime?.(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d)) onDuration?.(d);
        }}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
