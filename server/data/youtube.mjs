import { LiveError } from "../errors.mjs";

export class YouTube {
  constructor(db, env = process.env, transport = fetch) {
    this.db = db;
    this.key = env.YOUTUBE_API_KEY?.trim();
    this.fetch = transport;
    this.ttl = Math.max(60, Number(env.YOUTUBE_CACHE_SECONDS) || 600) * 1000;
    this.maxPages = Math.min(
      10,
      Math.max(1, Number(env.YOUTUBE_PAGES_PER_SYNC) || 3),
    );
    this.calls = 0;
  }
  ready() {
    return Boolean(
      this.key && !/placeholder|your_key|replace_me/i.test(this.key),
    );
  }
  async get(endpoint, params, force = false) {
    if (!this.ready())
      throw new LiveError(
        503,
        "YOUTUBE_UNCONFIGURED",
        "Configure YOUTUBE_API_KEY on the backend.",
      );
    const query = new URLSearchParams(params).toString();
    const cacheKey = `${endpoint}?${query}`;
    const cached = this.db.one(
      "SELECT * FROM public_api_cache WHERE key=?",
      cacheKey,
    );
    if (
      cached &&
      !force &&
      Date.now() - Date.parse(cached.collected_at) < this.ttl
    )
      return {
        data: JSON.parse(cached.payload),
        collectedAt: cached.collected_at,
        cached: true,
      };
    let response;
    try {
      this.calls++;
      response = await this.fetch(
        `https://www.googleapis.com/youtube/v3/${endpoint}?${query}`,
        {
          headers: { "X-Goog-Api-Key": this.key, Accept: "application/json" },
          signal: AbortSignal.timeout(15000),
        },
      );
    } catch {
      throw new LiveError(
        504,
        "YOUTUBE_TIMEOUT",
        "YouTube did not respond within 15 seconds. Previously collected data is preserved.",
      );
    }
    let data;
    try {
      data = await response.json();
    } catch {
      throw new LiveError(
        502,
        "YOUTUBE_RESPONSE",
        "YouTube returned an invalid response.",
      );
    }
    if (!response.ok) {
      const reason = data.error?.errors?.[0]?.reason;
      if (reason === "invalidPageToken")
        throw new LiveError(
          409,
          "YOUTUBE_PAGE_EXPIRED",
          "The saved YouTube page cursor expired. Use Refresh Data to restart pagination; saved content is preserved.",
        );
      const quota =
        response.status === 429 ||
        ["quotaExceeded", "dailyLimitExceeded", "rateLimitExceeded"].includes(
          reason,
        );
      throw new LiveError(
        quota
          ? 429
          : response.status === 400 || response.status === 403
            ? 503
            : 502,
        quota ? "YOUTUBE_QUOTA" : "YOUTUBE_ACCESS",
        quota
          ? "YouTube quota or rate limit reached. Retry later; saved data is preserved."
          : "YouTube rejected the request. Check that Data API v3 is enabled and the backend key restrictions allow it.",
        quota ? { retryAfterSeconds: 300 } : undefined,
      );
    }
    if (!Array.isArray(data.items))
      throw new LiveError(
        502,
        "YOUTUBE_RESPONSE",
        "YouTube response is missing its items array.",
      );
    const collectedAt = new Date().toISOString();
    this.db.run(
      "INSERT INTO public_api_cache VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload,collected_at=excluded.collected_at",
      cacheKey,
      JSON.stringify(data),
      collectedAt,
    );
    return { data, collectedAt, cached: false };
  }
  async channel(account, force) {
    const url = new URL(account.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const ident =
      account.external_id || (parts[0] === "channel" ? parts[1] : null);
    let filter;
    if (ident?.match(/^UC[\w-]{22}$/)) filter = { id: ident };
    else if (parts[0]?.startsWith("@")) filter = { forHandle: parts[0] };
    else if (parts[0] === "user") filter = { forUsername: parts[1] };
    else if (account.handle?.startsWith("@") || !parts.length)
      filter = { forHandle: account.handle };
    else
      throw new LiveError(
        422,
        "YOUTUBE_CHANNEL_ID",
        "Use a YouTube @handle, /channel/UC… URL or /user/ username. Legacy /c/ URLs require the canonical channel ID.",
      );
    const result = await this.get(
      "channels",
      { part: "snippet,statistics,contentDetails", ...filter },
      force,
    );
    if (!result.data.items[0])
      throw new LiveError(
        404,
        "YOUTUBE_CHANNEL_NOT_FOUND",
        "No public YouTube channel matches this identifier.",
      );
    return { ...result, channel: result.data.items[0] };
  }
  async videos(ids, force) {
    const results = [];
    for (let i = 0; i < ids.length; i += 50) {
      const batch = await this.get(
        "videos",
        {
          part: "snippet,statistics,contentDetails,liveStreamingDetails",
          id: ids.slice(i, i + 50).join(","),
        },
        force,
      );
      results.push(
        ...batch.data.items.map((video) => ({
          video,
          collectedAt: batch.collectedAt,
        })),
      );
    }
    return results;
  }
}

export function count(value) {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export function duration(value = "") {
  const m =
    /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(
      value,
    );
  return m
    ? Number(m[1] || 0) * 86400 +
        Number(m[2] || 0) * 3600 +
        Number(m[3] || 0) * 60 +
        Number(m[4] || 0)
    : null;
}
