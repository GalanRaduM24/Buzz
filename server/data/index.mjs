import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { LiveError } from "../errors.mjs";
import { YouTube, count, duration } from "./youtube.mjs";

const stable = (value) =>
  createHash("sha256").update(value).digest("hex").slice(0, 32);
const stamp = () => new Date().toISOString();
const profileText = (value, maxLength) =>
  typeof value === "string" && value.trim()
    ? value.trim().slice(0, maxLength)
    : undefined;
const profileList = (value, maxItems, maxLength) =>
  (Array.isArray(value) ? value : typeof value === "string" ? [value] : [])
    .map((item) => profileText(item, maxLength))
    .filter(Boolean)
    .filter((item, index, items) => items.indexOf(item) === index)
    .slice(0, maxItems);
function persistedProfile(raw = {}) {
  const nested =
    raw.profile && typeof raw.profile === "object" && !Array.isArray(raw.profile)
      ? raw.profile
      : {};
  const pick = (...keys) => {
    for (const key of keys) {
      if (nested[key] != null) return nested[key];
      if (raw[key] != null) return raw[key];
    }
    return undefined;
  };
  const rawLocale =
    pick("locale") ??
    (pick("language") && pick("country")
      ? { language: pick("language"), country: pick("country") }
      : undefined);
  const language =
    typeof rawLocale?.language === "string"
      ? rawLocale.language.toLowerCase()
      : "";
  const country =
    typeof rawLocale?.country === "string"
      ? rawLocale.country.toUpperCase()
      : "";
  const rawWikipedia = pick("wikipedia");
  const wikipedia = {
    lang:
      typeof rawWikipedia?.lang === "string"
        ? rawWikipedia.lang.toLowerCase()
        : "",
    title: profileText(rawWikipedia?.title, 200),
  };
  return {
    labelPage: profileText(pick("label_page", "labelPage"), 1000) ?? null,
    spotifyUrl: profileText(pick("spotify_url", "spotifyUrl"), 1000) ?? null,
    aliases: profileList(pick("aliases", "alternate_names"), 4, 120),
    kind: profileText(pick("kind", "artist_type"), 60),
    description: profileText(pick("description", "notes"), 600),
    keywords: profileList(pick("keywords", "genres", "genre"), 8, 60),
    excludeTerms: profileList(pick("excludeTerms", "exclude_terms"), 6, 60),
    locale:
      /^[a-z]{2,3}$/.test(language) && /^[A-Z]{2}$/.test(country)
        ? { language, country }
        : undefined,
    wikipedia:
      /^[a-z]{2,3}$/.test(wikipedia.lang) && wikipedia.title
        ? wikipedia
        : undefined,
  };
}
const schema = `
CREATE TABLE IF NOT EXISTS public_talents(id TEXT PRIMARY KEY, owner_id TEXT REFERENCES users, name TEXT NOT NULL, origin TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS public_accounts(id TEXT PRIMARY KEY, talent_id TEXT NOT NULL REFERENCES public_talents, platform TEXT NOT NULL, handle TEXT NOT NULL, url TEXT NOT NULL, external_id TEXT, uploads_id TEXT, payload TEXT, collected_at TEXT);
CREATE INDEX IF NOT EXISTS public_accounts_talent ON public_accounts(talent_id);
CREATE TABLE IF NOT EXISTS public_content(id TEXT NOT NULL, account_id TEXT NOT NULL REFERENCES public_accounts, published_at TEXT, payload TEXT NOT NULL, collected_at TEXT NOT NULL, PRIMARY KEY(account_id,id));
CREATE TABLE IF NOT EXISTS public_snapshots(id TEXT PRIMARY KEY, talent_id TEXT NOT NULL REFERENCES public_talents, account_id TEXT REFERENCES public_accounts, resource_id TEXT NOT NULL, source TEXT NOT NULL, collected_at TEXT, imported_at TEXT NOT NULL, payload TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS public_snapshots_resource ON public_snapshots(account_id,resource_id,collected_at);
CREATE TABLE IF NOT EXISTS public_sync(talent_id TEXT NOT NULL REFERENCES public_talents, period TEXT NOT NULL, status TEXT NOT NULL, last_attempt_at TEXT NOT NULL, last_success_at TEXT, payload TEXT NOT NULL, PRIMARY KEY(talent_id,period));
CREATE TABLE IF NOT EXISTS public_api_cache(key TEXT PRIMARY KEY,payload TEXT NOT NULL,collected_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS public_insights(talent_id TEXT PRIMARY KEY REFERENCES public_talents, generated_at TEXT NOT NULL, payload TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS account_insights(owner_id TEXT NOT NULL REFERENCES users, talent_id TEXT NOT NULL REFERENCES public_talents, generated_at TEXT NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(owner_id,talent_id));
`;

export class PublicData {
  constructor(db, env = process.env, transport = fetch) {
    this.db = db;
    // openDatabase owns the SQLite connection; migrations use its existing API.
    for (const statement of schema
      .split(";")
      .map((x) => x.trim())
      .filter(Boolean))
      db.run(statement);
    this.youtube = new YouTube(db, env, transport);
    this.pending = new Map();
    this.rosterPath = resolve(
      env.ARTIST_ROSTER_PATH ||
        (existsSync("global-records-artists.json")
          ? "global-records-artists.json"
          : "data/global-records-artists.json"),
    );
    this.roster = this.importRoster();
  }
  importRoster() {
    if (!existsSync(this.rosterPath))
      return { status: "missing", imported: 0, expectedPath: this.rosterPath };
    let rows, root;
    try {
      root = JSON.parse(readFileSync(this.rosterPath, "utf8"));
      rows = Array.isArray(root)
        ? root
        : (root.artists ?? root.data?.artists ?? root.data);
      if (!Array.isArray(rows)) throw Error();
    } catch {
      return {
        status: "invalid",
        imported: 0,
        expectedPath: this.rosterPath,
        message: "Expected a JSON array or an artists array.",
      };
    }
    let imported = 0,
      skipped = 0;
    this.db.transaction(() => {
      for (const row of rows) {
        const name =
          row.name ?? row.artist ?? row.artist_name ?? row.artistName;
        if (typeof name !== "string" || !name.trim()) {
          skipped++;
          continue;
        }
        const id = stable(
          `global-records:${row.id ?? name.toLowerCase().trim()}`,
        );
        this.db.run(
          "INSERT OR IGNORE INTO public_talents VALUES (?,NULL,?,?,?)",
          id,
          name,
          "global-records",
          stamp(),
        );
        const collectedAt =
          row.collectedAt ??
          row.collected_at ??
          row.snapshotDate ??
          row.youtube?.collected_at ??
          root.meta?.collected_at ??
          root.collectedAt ??
          root.collected_at ??
          root.snapshotDate ??
          null;
        const validDate =
          collectedAt && Number.isFinite(Date.parse(collectedAt))
            ? new Date(collectedAt).toISOString()
            : null;
        this.snapshot(
          id,
          null,
          `roster:${id}`,
          "global-records snapshot",
          validDate,
          row,
        );
        for (const platform of ["youtube", "instagram", "tiktok"]) {
          const social =
            row[platform] ??
            row.socials?.[platform] ??
            row.socialAccounts?.[platform];
          const supplied = Array.isArray(row.accounts)
            ? row.accounts.filter((a) => a.platform === platform)
            : [social];
          for (const item of supplied) {
            let url =
              typeof item === "string"
                ? item
                : (item?.url ?? item?.channelUrl ?? item?.profileUrl);
            const handle =
              (typeof item === "object" &&
                (item?.handle ?? item?.username ?? item?.channelId)) ||
              row[`${platform}_handle`] ||
              row[`${platform}Handle`];
            if (!url && handle)
              url = `https://${platform === "youtube" ? "www.youtube.com" : platform === "instagram" ? "www.instagram.com" : "www.tiktok.com"}/${String(handle).match(/^UC[\w-]{22}$/) ? "channel/" : platform !== "instagram" ? "@" : ""}${String(handle).replace(/^@/, "")}`;
            if (!url && platform === "youtube")
              url = row.youtube_url ?? row.youtubeUrl;
            if (!url) continue;
            try {
              const account = this.account(id, {
                platform,
                url,
                handle: String(
                  handle ||
                    new URL(url).pathname.split("/").filter(Boolean).at(-1),
                ).replace(/^@/, ""),
              });
              if (platform === "youtube" && typeof item === "object") {
                // Snapshot metrics retain their exact provenance and collection date.
                const metrics = {
                  subscribers: count(
                    item.subscribers ?? item.subscriberCount ?? item.followers,
                  ),
                  views: count(
                    item.views ??
                      item.viewCount ??
                      item.totalViews ??
                      item.total_views,
                  ),
                  videos: count(
                    item.videoCount ?? item.videos ?? item.public_uploads,
                  ),
                  title: name,
                  source: "global-records snapshot",
                  sourceKind: "historical",
                  collectedAt: validDate,
                };
                this.db.run(
                  "UPDATE public_accounts SET payload=COALESCE(payload,?),collected_at=COALESCE(collected_at,?) WHERE id=?",
                  JSON.stringify(metrics),
                  validDate,
                  account.id,
                );
                this.snapshot(
                  id,
                  account.id,
                  String(item.url),
                  "global-records snapshot",
                  validDate,
                  item,
                );
                for (const post of item.latest_posts ?? []) {
                  const u = new URL(post.url);
                  const videoId =
                    u.searchParams.get("v") ??
                    u.pathname.split("/").filter(Boolean).at(-1);
                  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId))
                    continue;
                  const payload = {
                    id: videoId,
                    title: post.title,
                    url: post.url,
                    publishedAt: post.published_at
                      ? new Date(post.published_at).toISOString()
                      : null,
                    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                    views: count(post.views),
                    likes: count(post.likes),
                    comments: count(post.comments),
                    commentsApprox: count(post.comments_approx),
                    durationSec: null,
                    format: post.format === "short" ? "shorts" : "video",
                    formatNote: "Format from collected roster snapshot.",
                    platform: "youtube",
                    talentId: id,
                    source: "global-records snapshot",
                    sourceKind: "historical",
                    collectedAt: validDate,
                  };
                  this.db.run(
                    "INSERT OR IGNORE INTO public_content VALUES (?,?,?,?,?)",
                    videoId,
                    account.id,
                    payload.publishedAt,
                    JSON.stringify(payload),
                    validDate ?? stamp(),
                  );
                  this.snapshot(
                    id,
                    account.id,
                    videoId,
                    "global-records snapshot",
                    validDate,
                    post,
                  );
                }
              }
            } catch {
              skipped++;
            }
          }
        }
        imported++;
      }
    });
    return {
      status: skipped ? "partial" : "imported",
      imported,
      skipped,
      expectedPath: this.rosterPath,
    };
  }
  snapshot(talentId, accountId, resource, source, collectedAt, payload) {
    this.db.run(
      "INSERT OR IGNORE INTO public_snapshots VALUES (?,?,?,?,?,?,?,?)",
      stable(
        `${talentId}:${accountId}:${resource}:${source}:${collectedAt}:${JSON.stringify(payload)}`,
      ),
      talentId,
      accountId,
      resource,
      source,
      collectedAt,
      stamp(),
      JSON.stringify(payload),
    );
  }
  account(talentId, c) {
    const u = new URL(c.url);
    const domain =
      c.platform === "youtube"
        ? /(^|\.)youtube\.com$/
        : c.platform === "instagram"
          ? /(^|\.)instagram\.com$/
          : c.platform === "tiktok"
            ? /(^|\.)tiktok\.com$/
            : null;
    if (u.protocol !== "https:" || !domain?.test(u.hostname))
      throw new LiveError(
        422,
        "ACCOUNT_URL",
        "Use an official HTTPS YouTube, Instagram or TikTok account URL.",
      );
    const canonical = `https://${u.hostname.toLowerCase().replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}`;
    const id = stable(`${talentId}:${c.platform}:${canonical.toLowerCase()}`);
    this.db.run(
      "INSERT OR IGNORE INTO public_accounts(id,talent_id,platform,handle,url) VALUES (?,?,?,?,?)",
      id,
      talentId,
      c.platform,
      c.handle.replace(/^@/, ""),
      canonical,
    );
    return this.db.one("SELECT * FROM public_accounts WHERE id=?", id);
  }
  connect(user, channels) {
    // Existing accounts resolve back to their persisted talent, including imported aliases.
    const signature = channels
      .map(
        (c) =>
          `${c.platform}:${c.url.toLowerCase().replace(/\/$/, "").replace("www.", "")}`,
      )
      .sort()
      .join("|");
    const id = stable(`${user.id}:${signature}`);
    const matched = this.list(user).find(
      (t) =>
        channels.length === t.channels.length &&
        channels.every((c) =>
          t.channels.some(
            (a) =>
              a.platform === c.platform &&
              (a.url.toLowerCase().replace(/\/$/, "").replace("www.", "") ===
                c.url.toLowerCase().replace(/\/$/, "").replace("www.", "") ||
                a.handle.toLowerCase() ===
                  c.handle.replace(/^@/, "").toLowerCase()),
          ),
        ),
    );
    if (matched) return matched.id;
    this.db.transaction(() => {
      this.db.run(
        "INSERT OR IGNORE INTO public_talents VALUES (?,?,?,?,?)",
        id,
        user.id,
        channels[0]?.handle || "Creator",
        "connected",
        stamp(),
      );
      for (const c of channels.filter((c) =>
        ["youtube", "instagram", "tiktok"].includes(c.platform),
      ))
        this.account(id, c);
    });
    return id;
  }
  list(user) {
    return this.db
      .all(
        "SELECT * FROM public_talents WHERE owner_id=? OR owner_id IS NULL ORDER BY name",
        user.id,
      )
      .map((t) => ({
        ...t,
        channels: this.db
          .all(
            "SELECT id,platform,handle,url FROM public_accounts WHERE talent_id=?",
            t.id,
          )
          .map((c) => ({ ...c, followers: 0 })),
      }));
  }
  talent(user, id) {
    const talent = this.db.one(
      "SELECT * FROM public_talents WHERE id=? AND (owner_id=? OR owner_id IS NULL)",
      id,
      user.id,
    );
    if (!talent)
      throw new LiveError(
        404,
        "TALENT_NOT_FOUND",
        "This talent is unavailable to this account.",
      );
    return talent;
  }
  async retrieve(user, id, { days = 30, refresh = false, cursors } = {}) {
    this.talent(user, id);
    const period = String(days ?? "all");
    const key = `${id}:${period}`;
    if (this.pending.has(key)) return this.pending.get(key);
    const work = this.sync(user, id, {
      days,
      period,
      refresh,
      cursors,
    }).finally(() => this.pending.delete(key));
    this.pending.set(key, work);
    return work;
  }
  async sync(user, id, { days, period, refresh, cursors }) {
    const previous = this.db.one(
      "SELECT * FROM public_sync WHERE talent_id=? AND period=?",
      id,
      period,
    );
    if (
      !refresh &&
      !cursors &&
      previous &&
      Date.now() - Date.parse(previous.last_attempt_at) < this.youtube.ttl
    )
      return this.view(user, id, days, previous);
    const accounts = this.db.all(
      "SELECT * FROM public_accounts WHERE talent_id=?",
      id,
    );
    const errors = [],
      next = {},
      cutoff = days === null ? null : Date.now() - days * 86400000;
    const started = stamp();
    let succeeded = 0,
      pages = 0,
      unavailable = 0;
    for (const a of accounts) {
      if (a.platform !== "youtube") {
        errors.push(
          `${a.platform}: account identifier only; analytics access is not configured.`,
        );
        continue;
      }
      if (cursors && !(a.id in cursors)) continue;
      try {
        const { channel, collectedAt } = await this.youtube.channel(a, refresh);
        const payload = {
          title: channel.snippet.title,
          description: channel.snippet.description,
          thumbnail: channel.snippet.thumbnails?.default?.url,
          subscribers: channel.statistics.hiddenSubscriberCount
            ? null
            : count(channel.statistics.subscriberCount),
          views: count(channel.statistics.viewCount),
          videos: count(channel.statistics.videoCount),
          source: "YouTube Data API v3",
          sourceKind: "live",
          collectedAt,
        };
        const uploads = channel.contentDetails.relatedPlaylists?.uploads;
        this.db.run(
          "UPDATE public_accounts SET external_id=?,uploads_id=?,payload=?,collected_at=? WHERE id=?",
          channel.id,
          uploads,
          JSON.stringify(payload),
          collectedAt,
          a.id,
        );
        this.snapshot(
          id,
          a.id,
          channel.id,
          "YouTube Data API v3",
          collectedAt,
          payload,
        );
        if (
          accounts.length === 1 &&
          this.db.one("SELECT origin FROM public_talents WHERE id=?", id)
            .origin === "connected"
        )
          this.db.run(
            "UPDATE public_talents SET name=? WHERE id=?",
            channel.snippet.title,
            id,
          );
        if (!uploads)
          throw new LiveError(
            502,
            "YOUTUBE_UPLOADS",
            "YouTube did not supply an uploads playlist.",
          );
        let token = cursors?.[a.id];
        for (let page = 0; page < this.youtube.maxPages; page++) {
          if (Date.now() - Date.parse(started) > 90000)
            throw new LiveError(
              504,
              "YOUTUBE_SYNC_TIMEOUT",
              "Synchronization reached its time budget. Collected pages are preserved; refresh or load more to continue.",
            );
          const result = await this.youtube.get(
            "playlistItems",
            {
              part: "contentDetails,snippet",
              playlistId: uploads,
              maxResults: "50",
              ...(token ? { pageToken: token } : {}),
            },
            refresh,
          );
          pages++;
          const ids = result.data.items
            .map((i) => i.contentDetails?.videoId)
            .filter(Boolean);
          const videos = await this.youtube.videos([...new Set(ids)], refresh);
          unavailable += ids.length - videos.length;
          this.db.transaction(() => {
            for (const { video: v, collectedAt: at } of videos) {
              if (v.snippet.channelId !== channel.id) continue;
              const p = {
                id: v.id,
                title: v.snippet.title,
                description: v.snippet.description,
                publishedAt: v.snippet.publishedAt,
                url: `https://www.youtube.com/watch?v=${v.id}`,
                thumbnail:
                  (
                    v.snippet.thumbnails?.high ??
                    v.snippet.thumbnails?.medium ??
                    v.snippet.thumbnails?.default
                  )?.url ?? null,
                views: count(v.statistics?.viewCount),
                likes: count(v.statistics?.likeCount),
                comments: count(v.statistics?.commentCount),
                durationSec: duration(v.contentDetails?.duration),
                format: v.liveStreamingDetails
                  ? "live"
                  : this.db
                        .one(
                          "SELECT payload FROM public_content WHERE account_id=? AND id=?",
                          a.id,
                          v.id,
                        )
                        ?.payload?.includes('"format":"shorts"')
                    ? "shorts"
                    : "video",
                formatNote:
                  "Public Data API does not reliably distinguish Shorts from other uploads.",
                platform: "youtube",
                talentId: id,
                channelId: channel.id,
                source: "YouTube Data API v3",
                collectedAt: at,
                sourceKind: "live",
              };
              this.db.run(
                "INSERT INTO public_content VALUES (?,?,?,?,?) ON CONFLICT(account_id,id) DO UPDATE SET published_at=excluded.published_at,payload=excluded.payload,collected_at=excluded.collected_at",
                v.id,
                a.id,
                p.publishedAt,
                JSON.stringify(p),
                at,
              );
              this.snapshot(id, a.id, v.id, "YouTube Data API v3", at, {
                views: p.views,
                likes: p.likes,
                comments: p.comments,
              });
            }
          });
          const reached =
            cutoff !== null &&
            result.data.items.some(
              (i) =>
                Date.parse(
                  i.contentDetails?.videoPublishedAt ?? i.snippet?.publishedAt,
                ) < cutoff,
            );
          token = result.data.nextPageToken;
          if (reached || !token) {
            token = null;
            break;
          }
        }
        if (token) next[a.id] = token;
        succeeded++;
      } catch (e) {
        errors.push(
          e instanceof LiveError
            ? e.message
            : "YouTube synchronization failed. Previously collected data is preserved.",
        );
        next[a.id] = cursors?.[a.id] ?? null;
      }
    }
    const status =
      errors.length || Object.keys(next).length || unavailable
        ? "partial"
        : "complete";
    const success = succeeded ? stamp() : (previous?.last_success_at ?? null);
    const info = {
      errors,
      cursors: next,
      pages,
      unavailable,
      complete:
        Object.keys(next).length === 0 &&
        !errors.some((e) => !e.includes("identifier only")),
      youtubeConfigured: this.youtube.ready(),
    };
    this.db.run(
      "INSERT INTO public_sync VALUES (?,?,?,?,?,?) ON CONFLICT(talent_id,period) DO UPDATE SET status=excluded.status,last_attempt_at=excluded.last_attempt_at,last_success_at=excluded.last_success_at,payload=excluded.payload",
      id,
      period,
      succeeded ? status : "error",
      started,
      success,
      JSON.stringify(info),
    );
    return this.view(
      user,
      id,
      days,
      this.db.one(
        "SELECT * FROM public_sync WHERE talent_id=? AND period=?",
        id,
        period,
      ),
    );
  }
  view(user, id, days, sync) {
    const talent = this.talent(user, id);
    const accounts = this.db
      .all("SELECT * FROM public_accounts WHERE talent_id=?", id)
      .map((a) => ({
        ...a,
        metrics: a.payload ? JSON.parse(a.payload) : null,
        payload: undefined,
      }));
    const rows = this.db.all(
      "SELECT c.payload FROM public_content c JOIN public_accounts a ON c.account_id=a.id WHERE a.talent_id=? AND (? IS NULL OR c.published_at>=?) ORDER BY c.published_at DESC",
      id,
      days === null ? null : days,
      days === null
        ? null
        : new Date(Date.now() - days * 86400000).toISOString(),
    );
    const posts = [
      ...new Map(
        rows.map((r) => {
          const p = JSON.parse(r.payload);
          return [p.id, p];
        }),
      ).values(),
    ];
    const insights = this.db.one(
      "SELECT payload FROM account_insights WHERE owner_id=? AND talent_id=?",
      user.id, id,
    );
    const histories = this.db
      .all(
        "SELECT account_id,resource_id,source,collected_at,payload FROM public_snapshots WHERE talent_id=? AND account_id IS NOT NULL ORDER BY collected_at",
        id,
      )
      .filter(
        (r) =>
          accounts.some((a) => a.external_id === r.resource_id) ||
          (r.source === "global-records snapshot" &&
            JSON.parse(r.payload).subscribers != null),
      )
      .map((r) => ({
        ...r,
        metrics: {
          ...JSON.parse(r.payload),
          views: count(
            JSON.parse(r.payload).views ?? JSON.parse(r.payload).total_views,
          ),
        },
        payload: undefined,
      }));
    return {
      talent: {
        ...talent,
        profile: (() => {
          const r = this.db.one(
            "SELECT payload FROM public_snapshots WHERE talent_id=? AND account_id IS NULL ORDER BY imported_at DESC LIMIT 1",
            id,
          );
          const p = r ? JSON.parse(r.payload) : {};
          return persistedProfile(p);
        })(),
      },
      period: days,
      accounts,
      posts,
      history: histories,
      sync: sync
        ? {
            status: sync.status,
            lastAttemptAt: sync.last_attempt_at,
            lastSuccessAt: sync.last_success_at,
            ...JSON.parse(sync.payload),
          }
        : null,
      insights: insights ? JSON.parse(insights.payload) : null,
      roster: this.roster,
    };
  }
  context(user, channels) {
    if (!channels?.length) return null;
    const id = this.connect(user, channels);
    // Every persisted post (newest first, capped at 100 below), not one year.
    const view = this.view(user, id, null, null);
    return {
      talent: view.talent,
      accounts: view.accounts,
      posts: view.posts
        .slice(0, 100)
        .map(
          ({
            id,
            title,
            publishedAt,
            url,
            views,
            likes,
            comments,
            durationSec,
            format,
            source,
            sourceKind,
            collectedAt,
          }) => ({
            id,
            title,
            publishedAt,
            url,
            views,
            likes,
            comments,
            durationSec,
            format,
            source,
            sourceKind,
            collectedAt,
          }),
        ),
      retrieval: {
        returned: view.posts.length,
        included: Math.min(100, view.posts.length),
        note: "AI context is limited to 100 newest collected posts; metric inventory is not limited.",
      },
      history: view.history.slice(-30),
    };
  }
}
