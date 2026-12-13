import { youTubeId } from "../components/media";
import { platformMeta } from "./mock";
import type { Post } from "./types";

export function postThumbnail(p: Post): string | undefined {
  if (p.offline) return undefined;
  if (p.thumbnail) return p.thumbnail;
  const yt = p.url ? youTubeId(p.url) : null;
  return yt ? `https://i.ytimg.com/vi/${yt}/mqdefault.jpg` : undefined;
}

export function PostThumb({ post }: { post: Post }) {
  const src = postThumbnail(post);
  const m = platformMeta(post.platform);
  const d = post.durationSec;
  return (
    <span
      className="hl-post-thumb"
      style={src ? undefined : { background: m.color }}
    >
      {src ? (
        <img src={src} alt="" loading="lazy" />
      ) : (
        <b aria-hidden="true">{m.short}</b>
      )}
      {d > 0 && (
        <em aria-hidden="true">
          {Math.floor(d / 60)}:{String(d % 60).padStart(2, "0")}
        </em>
      )}
    </span>
  );
}
