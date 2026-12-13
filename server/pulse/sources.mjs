// Internet Pulse evidence sources. Every fetcher only calls a fixed public
// host, returns observed records (never synthesized), and reports its own
// status so the UI can show which sources answered.
const UA = "BuzzInternetPulse/1.0 (+local preview)";
const DAY = 86_400_000;

async function get(url, { timeoutMs = 12_000, signal } = {}) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "*/*" },
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)])
      : AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => entities[n.toLowerCase()] ?? m)
    .trim();
const tag = (xml, name) => {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  return m ? decode(m[1]) : null;
};

/** Google News RSS search: real indexed articles with publisher and time.
 *  The feed returns at most ~100 items, ordered by relevance. */
export async function googleNews({ terms, context = [], exclude = [], locale, days = 60, signal }) {
  const quote = (t) => `"${t.replace(/"/g, "")}"`;
  const q = [
    terms.length > 1 ? `(${terms.map(quote).join(" OR ")})` : quote(terms[0]),
    context.length ? `(${context.map(quote).join(" OR ")})` : "",
    ...exclude.map((t) => `-${quote(t)}`),
    `when:${days}d`,
  ]
    .filter(Boolean)
    .join(" ");
  const { language, country } = locale;
  const hl = country === "US" && language === "en" ? "en-US" : language;
  const url =
    `https://news.google.com/rss/search?q=${encodeURIComponent(q)}` +
    `&hl=${hl}&gl=${country}&ceid=${country}:${language}`;
  const xml = await (await get(url, { signal })).text();
  const items = [];
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const link = tag(item, "link");
    const pub = tag(item, "pubDate");
    const publisher = tag(item, "source");
    let title = tag(item, "title") ?? "";
    if (publisher && title.endsWith(` - ${publisher}`))
      title = title.slice(0, -(publisher.length + 3));
    const at = pub ? Date.parse(pub) : NaN;
    if (!link || !title || !Number.isFinite(at)) continue;
    items.push({
      origin: "google_news",
      title,
      url: link,
      publisher: publisher ?? "Unknown publisher",
      publishedAt: new Date(at).toISOString(),
      locale: `${language}-${country}`,
    });
  }
  return { url: `https://news.google.com/search?q=${encodeURIComponent(q)}&hl=${hl}&gl=${country}`, items };
}

/** Resolves a Wikipedia article only when the exact title exists and is not
 *  a disambiguation page; the UI shows the article so a manager can verify. */
export async function resolveWikipedia({ lang, title, signal }) {
  const url =
    `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&redirects=1` +
    `&prop=pageprops|description&titles=${encodeURIComponent(title)}`;
  const data = await (await get(url, { signal })).json();
  const page = Object.values(data.query?.pages ?? {})[0];
  if (!page || page.missing !== undefined || page.pageprops?.disambiguation !== undefined)
    return null;
  return { lang, title: page.title, description: page.description ?? null };
}

const ymd = (t) => new Date(t).toISOString().slice(0, 10).replace(/-/g, "");

/** Wikimedia per-article daily pageviews (human traffic). */
export async function pageviews({ lang, title, days = 60, signal }) {
  const end = Date.now() - DAY;
  const url =
    `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${lang}.wikipedia/all-access/user/` +
    `${encodeURIComponent(title.replace(/ /g, "_"))}/daily/${ymd(end - days * DAY)}/${ymd(end)}`;
  const data = await (await get(url, { signal })).json();
  return {
    article: title,
    lang,
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
    points: (data.items ?? []).map((i) => ({
      date: `${i.timestamp.slice(0, 4)}-${i.timestamp.slice(4, 6)}-${i.timestamp.slice(6, 8)}`,
      views: i.views,
    })),
  };
}

// GDELT asks for at most one request every 5 seconds per client.
let gdeltNext = 0;
/** GDELT DOC 2.0 average tone of global online news coverage per day.
 *  Tone is GDELT's own measurement (roughly -10 negative … +10 positive). */
export async function gdeltTone({ terms, signal }) {
  const wait = gdeltNext - Date.now();
  // Never hold a scan hostage to GDELT's queue.
  if (wait > 8_000) throw new Error("Skipped: GDELT request queue is full");
  gdeltNext = Math.max(Date.now(), gdeltNext) + 5_500;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  const query = terms.length > 1 ? `(${terms.map((t) => `"${t}"`).join(" OR ")})` : `"${terms[0]}"`;
  const url =
    `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}` +
    `&mode=timelinetone&format=json&timespan=8w`;
  const text = await (await get(url, { signal, timeoutMs: 15_000 })).text();
  if (!text.trim().startsWith("{")) throw new Error(text.slice(0, 80) || "Rate limited");
  const data = JSON.parse(text);
  const series = data.timeline?.[0]?.data ?? [];
  return {
    url: `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=timelinetone&timespan=8w`,
    points: series
      .map((p) => ({
        date: `${p.date.slice(0, 4)}-${p.date.slice(4, 6)}-${p.date.slice(6, 8)}`,
        tone: Math.round(p.value * 100) / 100,
      }))
      .filter((p) => Number.isFinite(p.tone) && p.tone !== 0), // 0 = no coverage that day
  };
}
