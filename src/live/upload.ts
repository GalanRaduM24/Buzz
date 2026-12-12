import { request } from "./http";
import type { LiveAsset } from "./contract";

/** POST /assets with the binary body; the creator attests authorization. */
export function uploadAsset(file: File, signal?: AbortSignal) {
  if (file.type !== "video/mp4" && file.type !== "video/webm")
    throw new Error("LIVE accepts MP4 or WebM video uploads.");
  return request<LiveAsset>("/assets", {
    method: "POST",
    raw: file,
    signal,
    headers: {
      "Content-Type": file.type,
      "X-Content-Authorized": "true",
      "X-Asset-Name": encodeURIComponent(file.name),
    },
  });
}
