import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, unlink } from "node:fs/promises";
import { createHmac, timingSafeEqual } from "node:crypto";
import { extname, join, resolve } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { newId, secret } from "./database.mjs";
import { LiveError, requireCondition as require } from "./errors.mjs";
import { assetView } from "./workflow.mjs";

const probe = promisify(execFile);
const formats = {
  "video/mp4": { extension: ".mp4", demuxer: "mov", codecs: ["h264", "hevc", "av1", "mpeg4"] },
  "video/webm": { extension: ".webm", demuxer: "matroska", codecs: ["vp8", "vp9", "av1"] },
};
const maxBytes = 250 * 1024 * 1024;

export function youtubeLink(value) {
  const url = new URL(value);
  let id;
  if (!url.username && !url.password && !url.port) {
    if (url.hostname === "youtu.be") id = /^\/([\w-]{11})\/?$/.exec(url.pathname)?.[1];
    if (["www.youtube.com", "youtube.com", "m.youtube.com"].includes(url.hostname)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else id = /^\/(?:shorts|embed|live)\/([\w-]{11})\/?$/.exec(url.pathname)?.[1];
    }
  }
  require(id && /^[\w-]{11}$/.test(id), 422, "UNSUPPORTED_VIDEO_LINK", "Use a public YouTube URL or upload an authorized MP4 or WebM.");
  return `https://www.youtube.com/watch?v=${id}`;
}

export class Media {
  constructor(db, directory = process.env.LIVE_MEDIA_DIR || "var/live/media") {
    this.db = db;
    this.directory = resolve(directory);
    db.run("INSERT OR IGNORE INTO live_settings VALUES ('media_signing_key', ?)", secret());
    this.signer = db.one("SELECT value FROM live_settings WHERE key = 'media_signing_key'").value;
  }

  mimeFor(path) {
    return Object.entries(formats).find(([, format]) => format.extension === extname(path).toLowerCase())?.[0];
  }

  async ingest(ownerId, stream, { name, mimeType, length, seeded = false }) {
    const format = Object.hasOwn(formats, mimeType) && formats[mimeType];
    require(format, 415, "UNSUPPORTED_MEDIA", "Upload an MP4 or WebM video.");
    require(length === undefined || /^\d+$/.test(length), 400, "INVALID_LENGTH", "Content-Length must be a whole number.");
    require(length === undefined || Number(length) <= maxBytes, 413, "MEDIA_TOO_LARGE", "The video exceeds 250 MiB.");
    require(await this.available(), 503, "MEDIA_PROBE_UNAVAILABLE", "The server needs ffprobe to validate video uploads.");
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    const id = newId();
    const path = join(this.directory, id + format.extension);
    let bytes = 0;
    const byteLimit = new Transform({
      transform(chunk, _encoding, callback) {
        bytes += chunk.length;
        if (bytes > maxBytes) callback(new LiveError(413, "MEDIA_TOO_LARGE", "The video exceeds 250 MiB."));
        else callback(null, chunk);
      },
    });
    try {
      // Keep the HTTP request out of the pipeline so a size error can return a JSON 413.
      stream.on("error", error => byteLimit.destroy(error));
      stream.pipe(byteLimit);
      await pipeline(byteLimit, createWriteStream(path, { mode: 0o600, flags: "wx" }));
      require(bytes > 0, 422, "INVALID_MEDIA", "The uploaded file is empty.");
      const duration = await this.inspect(path, format);
      const row = this.db.one("INSERT INTO assets VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *", id, ownerId,
        name?.trim().slice(0, 280) || `Video${format.extension}`, path, mimeType, bytes, duration, Number(seeded));
      return assetView(row);
    } catch (error) {
      stream.unpipe(byteLimit);
      stream.resume();
      await unlink(path).catch(() => {});
      throw error;
    }
  }

  async available() {
    this.probeAvailable ??= probe(process.env.FFPROBE_PATH || "ffprobe", ["-version"], { timeout: 5000 }).then(() => true, () => false);
    return this.probeAvailable;
  }

  async inspect(path, format) {
    try {
      const flags = format.demuxer === "mov" ? ["-enable_drefs", "0"] : [];
      const { stdout } = await probe(process.env.FFPROBE_PATH || "ffprobe", [
        "-v", "error", "-protocol_whitelist", "file", "-f", format.demuxer, ...flags,
        "-show_entries", "stream=codec_type,codec_name:format=duration", "-of", "json", path,
      ], { timeout: 15_000, maxBuffer: 64_000 });
      const metadata = JSON.parse(stdout);
      const duration = Number(metadata.format?.duration);
      if (duration > 0 && duration <= 86_400 &&
        metadata.streams?.some(stream => stream.codec_type === "video" && format.codecs.includes(stream.codec_name))) return duration;
    } catch {
      // The decoder's input and stderr may contain untrusted media data.
    }
    throw new LiveError(422, "INVALID_MEDIA", "The file must contain a supported video stream and valid duration.");
  }

  sign(id, expires) {
    return createHmac("sha256", this.signer).update(`${id}:${expires}`).digest("base64url");
  }

  access(asset) {
    const expires = Date.now() + 15 * 60 * 1000;
    return { path: `/api/live/media/${asset.id}?access=${expires}.${this.sign(asset.id, expires)}`, expiresAt: new Date(expires).toISOString() };
  }

  async stream(id, token, request, response) {
    const [expires, signature] = (token ?? "").split(".");
    const expected = this.sign(id, expires);
    const valid = /^\d{13}$/.test(expires ?? "") && Number(expires) > Date.now() && /^[\w-]{43}$/.test(signature ?? "") &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    require(valid, 403, "MEDIA_ACCESS_EXPIRED", "Request a new signed media URL.");
    const asset = this.db.one("SELECT * FROM assets WHERE id = ?", id);
    require(asset, 404, "NOT_FOUND", "Media was not found.");
    const last = asset.size_bytes - 1;
    let start = 0;
    let end = last;
    const range = request.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match?.[1]) {
        start = Number(match[1]);
        end = match[2] ? Math.min(last, Number(match[2])) : last;
      } else if (match?.[2]) {
        start = Math.max(0, asset.size_bytes - Number(match[2]));
      } else {
        start = asset.size_bytes;
      }
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start > last) {
        response.setHeader("Content-Range", `bytes */${asset.size_bytes}`);
        throw new LiveError(416, "INVALID_RANGE", "The requested byte range is unavailable.");
      }
    }
    response.writeHead(range ? 206 : 200, {
      "Content-Type": asset.mime_type, "Content-Length": end - start + 1,
      "Accept-Ranges": "bytes", "Referrer-Policy": "no-referrer",
      ...(range ? { "Content-Range": `bytes ${start}-${end}/${asset.size_bytes}` } : {}),
    });
    await pipeline(createReadStream(asset.path, { start, end }), response);
  }
}
