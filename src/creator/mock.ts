// Synthetic data for the creator studio. Values are seeded from the
// channel handles / link so the same input always gives the same mock.
import type {
  Channel,
  CreatorOverview,
  FollowerFeedback,
  Platform,
  Post,
  PostComment,
  ConceptInput,
  SandboxResult,
  TopFollower,
} from "./types";
import {
  isSellyChannels,
  sellyChannels,
  sellyComments,
  sellyFeedback,
  sellyFollowers,
  sellyHandles,
  sellyIncoming,
  sellyOverview,
  sellyPilotPrediction,
  sellyPilotVideoId,
  sellyPosts,
  sellySandboxAudience,
  sellyTopFollowers,
} from "./personas/selly";

export const platforms: {
  id: Platform;
  label: string;
  color: string;
  short: string;
  host: string;
}[] = [
  {
    id: "tiktok",
    label: "TikTok",
    color: "#111111",
    short: "TT",
    host: "tiktok.com",
  },
  {
    id: "instagram",
    label: "Instagram",
    color: "#c13584",
    short: "IG",
    host: "instagram.com",
  },
  {
    id: "youtube",
    label: "YouTube",
    color: "#d93025",
    short: "YT",
    host: "youtube.com",
  },
  { id: "x", label: "X", color: "#3b3b3b", short: "X", host: "x.com" },
  {
    id: "twitch",
    label: "Twitch",
    color: "#7b4ae2",
    short: "TW",
    host: "twitch.tv",
  },
  {
    id: "facebook",
    label: "Facebook",
    color: "#1d63d6",
    short: "FB",
    host: "facebook.com",
  },
];
export const platformMeta = (p: Platform) => platforms.find((x) => x.id === p)!;

export function hash(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function seeded(seed: number) {
  let s = seed || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Guess the platform and handle from a pasted URL or "@handle". */
const hostAliases: Record<string, Platform> = {
  "youtu.be": "youtube",
  "twitter.com": "x",
  "fb.com": "facebook",
  "vm.tiktok.com": "tiktok",
};

/** Exact host (or subdomain) match, so "netflix.com" is not X and
 *  "youtube.com.example.io" is not YouTube. */
export function platformForHost(hostname: string): Platform | null {
  const h = hostname.toLowerCase().replace(/^(www|m|mobile)\./, "");
  if (hostAliases[h]) return hostAliases[h];
  const p = platforms.find((x) => h === x.host || h.endsWith("." + x.host));
  return p?.id ?? null;
}

export function parseChannel(
  input: string,
  fallback: Platform,
): { platform: Platform; handle: string; url: string } | null {
  const raw = input.trim();
  if (!raw) return null;
  const looksLikeUrl = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/|$)/i.test(raw);
  if (looksLikeUrl) {
    let u: URL;
    try {
      u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    } catch {
      return null;
    }
    const platform = platformForHost(u.hostname);
    if (!platform) return null;
    const handle =
      u.pathname
        .split("/")
        .filter(Boolean)
        .map((seg) => decodeURIComponent(seg).replace(/^@/, ""))
        .filter((seg) => !["channel", "c", "user", "in"].includes(seg))[0] ??
      "";
    if (!/^[\w.-]{2,40}$/.test(handle)) return null;
    return {
      platform,
      handle,
      url: `https://${u.hostname}${u.pathname}`.replace(/\/$/, ""),
    };
  }
  const handle = raw.replace(/^@/, "");
  if (!/^[\w.-]{2,40}$/.test(handle)) return null;
  const host = platformMeta(fallback).host;
  const url = `https://${host}/${fallback === "youtube" || fallback === "tiktok" ? "@" : ""}${handle}`;
  return { platform: fallback, handle, url };
}

export function followersFor(platform: Platform, handle: string) {
  if (sellyHandles.test(handle) && sellyFollowers[platform])
    return sellyFollowers[platform];
  // Real creators: the count comes from the LLM research, never invented.
  return 0;
}

export const demoChannels: Omit<Channel, "id">[] = sellyChannels;

function displayName(handle: string) {
  const clean = handle
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[._-]+/g, " ")
    .replace(/\d+/g, "")
    .trim();
  const words = clean
    .split(" ")
    .filter(
      (w) =>
        !["official", "daily", "tv", "real", "the"].includes(w.toLowerCase()),
    );
  const name = (words.length ? words : clean.split(" "))
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return name || handle;
}

const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function mockOverview(channels: Channel[]): CreatorOverview {
  if (isSellyChannels(channels)) return sellyOverview(channels);
  const r = seeded(hash(channels.map((c) => c.platform + c.handle).join("|")));
  const name = displayName(channels[0]?.handle ?? "Creator");
  const total = channels.reduce((s, c) => s + c.followers, 0);
  const ps = channels.map((c) => c.platform);
  const has = (p: Platform) => ps.includes(p);
  const lead = [...channels].sort((a, b) => b.followers - a.followers)[0];
  const views = months.map((month, i) => {
    const point: CreatorOverview["views"][number] = { month };
    channels.forEach((c, k) => {
      const trend =
        c.platform === "tiktok"
          ? 1.22
          : c.platform === "youtube"
            ? 1.09
            : 1.04 - k * 0.02;
      const dip = i === 3 && c.platform === "instagram" ? 0.78 : 1;
      point[c.platform] = Math.round(
        c.followers * (1.6 + r() * 0.8) * Math.pow(trend, i) * dip,
      );
    });
    return point;
  });
  const reactions = months.map((month, i) => {
    const negative = i === 3 ? 21 : Math.round(8 + r() * 8);
    const mixed = Math.round(18 + r() * 8);
    return {
      month,
      positive: 100 - negative - mixed,
      mixed,
      negative,
      event: i === 3 ? "Complaints about too many sponsored posts" : undefined,
    };
  });
  return {
    name,
    role: "lifestyle and comedy creator",
    reactions,
    reactionsNote: "Tone of comments and mentions, AI estimate.",
    description: `${name} is a lifestyle and comedy creator best known for short, unscripted day-in-the-life clips and recurring characters. Most reach comes from ${platformMeta(lead.platform).label}${
      channels.length > 1
        ? `, with ${channels
            .filter((c) => c !== lead)
            .map((c) => platformMeta(c.platform).label)
            .join(" and ")} used for longer stories and community`
        : ""
    }. Coverage describes the tone as warm, self-ironic and fast-paced; brand work so far is mostly beauty, food delivery and mobile.`,
    tags: [
      "Lifestyle",
      "Comedy skits",
      "Day-in-the-life",
      "Romanian / English",
    ],
    totalFollowers: total,
    mainAudience: [
      {
        name: "Gen Z students",
        share: 38,
        growth: 6,
        detail:
          "18–24, urban, watch in the evening; comment a lot, mostly inside jokes and tags to friends.",
        platforms: ps.filter((p) => p !== "facebook").slice(0, 2),
      },
      {
        name: "Young professionals",
        share: 27,
        growth: 3,
        detail:
          "25–34, save and share relatable office and budget content; lowest comment rate, highest saves.",
        platforms: has("instagram") ? ["instagram"] : ps.slice(0, 1),
      },
      {
        name: "Beauty & routine fans",
        share: 16,
        growth: -2,
        detail:
          "Came for GRWM clips in early 2026; engagement softening as those formats got rarer.",
        platforms: has("instagram")
          ? ["instagram", ...(has("tiktok") ? ["tiktok" as Platform] : [])]
          : ps.slice(0, 1),
      },
    ],
    emergingAudience: [
      {
        name: "Diaspora (UK, DE, IT)",
        share: 7,
        growth: 41,
        detail:
          "Romanians abroad reacting to ‘home’ references; strong sharers, ask for more subtitled content.",
        platforms: ps.slice(0, 1),
      },
      {
        name: "Budget & side-hustle viewers",
        share: 5,
        growth: 33,
        detail:
          "Found you via the ‘one month on minimum wage’ series; follow for practical, money-related episodes.",
        platforms: has("youtube") ? ["youtube"] : ps.slice(0, 1),
      },
    ],
    discussions: [
      {
        title: "The minimum-wage series is the breakout",
        summary:
          "Widely shared and praised as honest; several outlets and threads quote it. Viewers ask for a part two.",
        sentiment: "positive",
        volume: 1840,
        sources: ["TikTok comments", "Reddit r/Romania", "YouTube"],
      },
      {
        title: "Too many sponsored posts lately",
        summary:
          "A recurring complaint since October: viewers count ads in a row and say the tone feels less personal.",
        sentiment: "negative",
        volume: 920,
        sources: ["Instagram comments", "X"],
      },
      {
        title: "Recurring character ‘Tanti Geta’",
        summary:
          "Fans love the character, quote lines and make duets; some ask for a separate series.",
        sentiment: "positive",
        volume: 760,
        sources: ["TikTok duets", "Instagram"],
      },
      {
        title: "Debate about a joke on regional accents",
        summary:
          "A September clip split viewers: most found it affectionate, a vocal minority felt mocked. Mostly settled.",
        sentiment: "mixed",
        volume: 430,
        sources: ["TikTok comments", "Facebook groups"],
      },
      {
        title: "Posting consistency",
        summary:
          "Fans notice gaps on YouTube; ‘where is the weekly vlog?’ appears under most recent posts.",
        sentiment: "mixed",
        volume: 310,
        sources: ["YouTube comments"],
      },
    ],
    views,
    conclusion: `${name} is growing, mostly through ${platformMeta(lead.platform).label}, with a young and loyal core audience. The biggest opportunity is honest, money-related stories; the biggest risk is trust, driven by complaints about too many sponsored posts.`,
    tips: [
      {
        title: "Ship part two of the minimum-wage series",
        detail:
          "It is the most-discussed topic and the source of both emerging audiences. Announce it in a pinned comment this week.",
        priority: "high",
      },
      {
        title: "Space out sponsored posts",
        detail:
          "Keep at least two organic posts between ads and say so openly; it answers the biggest complaint directly.",
        priority: "high",
      },
      {
        title: "Add English subtitles to top clips",
        detail:
          "The diaspora segment grows fastest and asks for them; it also opens non-Romanian reach.",
        priority: "medium",
      },
      {
        title: "Give Tanti Geta a recurring slot",
        detail:
          "A fixed day for the character turns duets and quotes into a habit.",
        priority: "medium",
      },
      {
        title: "Repurpose to YouTube weekly",
        detail:
          "Compile the week’s shorts into one vlog to close the consistency gap with little extra work.",
        priority: "low",
      },
    ],
    generatedAt: Date.now(),
  };
}

const commentPool: Record<string, Omit<PostComment, "id">[]> = {
  positive: [
    {
      author: "andreea.p",
      text: "this is literally me every monday 😭",
      sentiment: "positive",
      likes: 412,
    },
    {
      author: "vlad_m",
      text: "part 2 please, I need to know how it ends",
      sentiment: "positive",
      likes: 233,
    },
    {
      author: "irina.c",
      text: "sent this to my whole group chat",
      sentiment: "positive",
      likes: 187,
    },
    {
      author: "rares.d",
      text: "the editing on this one is next level",
      sentiment: "positive",
      likes: 96,
    },
  ],
  neutral: [
    {
      author: "bianca.t",
      text: "what song is this?",
      sentiment: "mixed",
      likes: 41,
    },
    {
      author: "cosmin88",
      text: "where was this filmed?",
      sentiment: "mixed",
      likes: 18,
    },
  ],
  negative: [
    {
      author: "ioana.r",
      text: "not funny for people who actually live there tbh",
      sentiment: "negative",
      likes: 301,
    },
    {
      author: "mihai_s",
      text: "another ad… unfollowing soon",
      sentiment: "negative",
      likes: 144,
    },
    {
      author: "elena.v",
      text: "this stereotype is getting old",
      sentiment: "negative",
      likes: 220,
    },
  ],
};
let commentSeq = 0;
export function makeComment(
  kind: "positive" | "neutral" | "negative",
  r = Math.random,
  selly = false,
): PostComment {
  const pool = (selly ? sellyComments : commentPool)[kind];
  return { ...pool[Math.floor(r() * pool.length)], id: `c${++commentSeq}` };
}

const hour = 3600_000;
export function mockPosts(channels: Channel[], now = Date.now()): Post[] {
  if (isSellyChannels(channels)) {
    const r = seeded(hash("selly"));
    const own = new Set(channels.map((c) => c.platform));
    return sellyPosts(now)
      .filter((p) => own.has(p.platform))
      .map((p) => ({
        ...p,
        recentComments: [
          makeComment(
            p.sentiment.negative > 30 ? "negative" : "positive",
            r,
            true,
          ),
          makeComment("positive", r, true),
          makeComment("neutral", r, true),
          makeComment(
            p.sentiment.negative > 20 ? "negative" : "positive",
            r,
            true,
          ),
        ],
      }));
  }
  const ps = channels.map((c) => c.platform);
  const pick = (i: number) => ps[i % ps.length];
  const r = seeded(hash(ps.join()));
  const timeline = (n: number, peak: number) =>
    Array.from({ length: n }, (_, i) =>
      Math.round(peak * Math.min(1, (i + 1) / 4) * (0.7 + r() * 0.5)),
    );
  const base: Omit<Post, "recentComments">[] = [
    {
      id: "p-wage2",
      platform: pick(0),
      title: "One month on minimum wage — week 3",
      publishedAt: now - 5 * hour,
      durationSec: 74,
      views: 412000,
      likes: 51000,
      comments: 3120,
      sentiment: { positive: 81, neutral: 12, negative: 7 },
      viewsTimeline: timeline(5, 90000),
      summary:
        "Performing well above your average. Viewers relate to the grocery-budget segment and are tagging friends; the main request is for the final episode.",
      keyMoments: [
        { time: "0:04", note: "Receipt reveal hook — retention spike" },
        { time: "0:31", note: "Grocery haul, most quoted line" },
        { time: "1:02", note: "Cliffhanger ending, drives ‘part 4?’ comments" },
      ],
      themes: [
        {
          label: "Asking for the next episode",
          share: 34,
          sentiment: "positive",
          example: "part 4 when??",
        },
        {
          label: "Relatable money struggles",
          share: 29,
          sentiment: "positive",
          example: "this is my exact budget",
        },
        {
          label: "Price comparisons abroad",
          share: 11,
          sentiment: "mixed",
          example: "in Germany this is 3x",
        },
      ],
    },
    {
      id: "p-accent",
      platform: pick(1),
      title: "Ordering coffee in every region of Romania",
      publishedAt: now - 9 * hour,
      durationSec: 48,
      views: 268000,
      likes: 19000,
      comments: 2410,
      sentiment: { positive: 46, neutral: 16, negative: 38 },
      viewsTimeline: timeline(9, 30000),
      summary:
        "High reach but comments are splitting. A growing group from Moldova and the north-east say the accent impression is mocking, and their comments get many likes.",
      keyMoments: [
        { time: "0:09", note: "Transylvania bit — well received" },
        {
          time: "0:22",
          note: "Moldova impression — most negative replies point here",
        },
        { time: "0:40", note: "Ending — neutral" },
      ],
      themes: [
        {
          label: "Feeling mocked (Moldova accent)",
          share: 31,
          sentiment: "negative",
          example: "not funny for people who actually live there",
        },
        {
          label: "Loving the impressions",
          share: 37,
          sentiment: "positive",
          example: "the Cluj one is spot on 😂",
        },
        {
          label: "Defending the creator",
          share: 12,
          sentiment: "mixed",
          example: "it’s a joke, relax",
        },
      ],
      escalateTo: 48,
      flag: "Offence pattern: 31% of comments from one region say they feel mocked; the top 3 most-liked comments are critical.",
    },
    {
      id: "p-sponsor",
      platform: pick(2),
      title: "My night routine (ad)",
      publishedAt: now - 26 * hour,
      durationSec: 62,
      views: 96000,
      likes: 4100,
      comments: 690,
      sentiment: { positive: 41, neutral: 27, negative: 32 },
      viewsTimeline: timeline(12, 4000),
      summary:
        "Below average. The product itself gets neutral reactions; the negative share comes from viewers tired of consecutive sponsored posts.",
      keyMoments: [
        { time: "0:03", note: "Product shown immediately — early drop-off" },
        { time: "0:35", note: "Personal story part — retention recovers" },
      ],
      themes: [
        {
          label: "Too many ads",
          share: 28,
          sentiment: "negative",
          example: "another ad… unfollowing soon",
        },
        {
          label: "Product questions",
          share: 22,
          sentiment: "mixed",
          example: "is it good for oily skin?",
        },
        {
          label: "Liked the personal part",
          share: 18,
          sentiment: "positive",
          example: "loved the story about your mom",
        },
      ],
    },
    {
      id: "p-geta",
      platform: pick(0),
      title: "Tanti Geta discovers ChatGPT",
      publishedAt: now - 50 * hour,
      durationSec: 55,
      views: 731000,
      likes: 98000,
      comments: 5400,
      sentiment: { positive: 88, neutral: 9, negative: 3 },
      viewsTimeline: timeline(16, 60000),
      summary:
        "One of your best posts this quarter. Duets and quotes keep it circulating two days later.",
      keyMoments: [
        { time: "0:06", note: "First prompt — big laugh moment" },
        { time: "0:44", note: "Punchline, most duetted segment" },
      ],
      themes: [
        {
          label: "Quoting Tanti Geta",
          share: 41,
          sentiment: "positive",
          example: "„dragă, e deștept ăsta”",
        },
        {
          label: "Asking for a series",
          share: 23,
          sentiment: "positive",
          example: "make this a weekly thing",
        },
      ],
    },
    {
      id: "p-vlog",
      platform: pick(3) ?? pick(1),
      title: "Weekly vlog: moving flats",
      publishedAt: now - 76 * hour,
      durationSec: 840,
      views: 54000,
      likes: 3900,
      comments: 410,
      sentiment: { positive: 70, neutral: 24, negative: 6 },
      viewsTimeline: timeline(20, 900),
      summary:
        "Steady. Long-form fans are happy it is back; reach is limited mostly to existing subscribers.",
      keyMoments: [
        { time: "2:10", note: "Apartment tour — highest retention" },
        { time: "9:40", note: "Drop-off during furniture shopping" },
      ],
      themes: [
        {
          label: "Glad the vlog is back",
          share: 36,
          sentiment: "positive",
          example: "missed these!",
        },
        {
          label: "Shorter please",
          share: 12,
          sentiment: "mixed",
          example: "could be 8 minutes",
        },
      ],
    },
  ];
  return base.map((p) => ({
    ...p,
    recentComments: [
      makeComment(p.sentiment.negative > 30 ? "negative" : "positive", r),
      makeComment("positive", r),
      makeComment("neutral", r),
      makeComment(p.sentiment.negative > 25 ? "negative" : "positive", r),
    ],
  }));
}

/** New posts that “arrive” while the Posts tab is open. */
export const incomingFor = (channels: Channel[]) =>
  isSellyChannels(channels) ? sellyIncoming : incomingPosts;
const incomingPosts: Omit<
  Post,
  "platform" | "publishedAt" | "recentComments"
>[] = [
  {
    id: "p-live-1",
    title: "Reacting to your comments about my accent video",
    durationSec: 39,
    views: 0,
    likes: 0,
    comments: 0,
    sentiment: { positive: 60, neutral: 30, negative: 10 },
    viewsTimeline: [0],
    summary: "Just published. Early signal is collecting.",
    keyMoments: [{ time: "0:05", note: "Direct address to viewers" }],
    themes: [
      {
        label: "Appreciate the response",
        share: 40,
        sentiment: "positive",
        example: "respect for addressing it",
      },
    ],
  },
  {
    id: "p-live-2",
    title: "Tanti Geta goes to the gym",
    durationSec: 51,
    views: 0,
    likes: 0,
    comments: 0,
    sentiment: { positive: 75, neutral: 20, negative: 5 },
    viewsTimeline: [0],
    summary: "Just published. Early signal is collecting.",
    keyMoments: [{ time: "0:12", note: "Treadmill gag" }],
    themes: [
      {
        label: "Quoting Tanti Geta",
        share: 45,
        sentiment: "positive",
        example: "Geta for president",
      },
    ],
  },
];

export const topFollowersFor = (channels: Channel[]) =>
  isSellyChannels(channels) ? sellyTopFollowers : topFollowers;
const topFollowers: TopFollower[] = [
  {
    id: "f1",
    name: "Andreea Pop",
    handle: "andreea.p",
    platform: "tiktok",
    segment: "Gen Z students",
    engagement: 96,
  },
  {
    id: "f2",
    name: "Vlad Marin",
    handle: "vlad_m",
    platform: "instagram",
    segment: "Young professionals",
    engagement: 91,
  },
  {
    id: "f3",
    name: "Irina Costea",
    handle: "irina.c",
    platform: "tiktok",
    segment: "Gen Z students",
    engagement: 88,
  },
  {
    id: "f4",
    name: "Radu Dinu",
    handle: "radu.london",
    platform: "instagram",
    segment: "Diaspora (UK, DE, IT)",
    engagement: 84,
  },
  {
    id: "f5",
    name: "Bianca Toma",
    handle: "bianca.t",
    platform: "youtube",
    segment: "Budget & side-hustle viewers",
    engagement: 80,
  },
  {
    id: "f6",
    name: "Elena Vasile",
    handle: "elena.v",
    platform: "instagram",
    segment: "Beauty & routine fans",
    engagement: 77,
  },
];

/** The three headline numbers. Mock heuristics: a real model would predict them. */
export function withKeyMetrics(
  r: SandboxResult,
  clarity?: "Clear" | "Okay" | "Vague",
): SandboxResult {
  const ctr = 2.5 + (r.score / 100) * 7;
  const attention = Math.round(38 + r.score * 0.42);
  const c =
    clarity ?? (r.score >= 80 ? "Clear" : r.score >= 65 ? "Okay" : "Vague");
  return {
    ...r,
    keyMetrics: [
      {
        label: "Est. CTR",
        value: `${(ctr - 0.8).toFixed(1)}–${(ctr + 0.8).toFixed(1)}%`,
        hint: "Clicks per impression",
      },
      {
        label: "Attention",
        value: `${attention}%`,
        hint:
          r.mode === "concept"
            ? "Would keep watching"
            : "Still watching at 30s",
      },
      { label: "Promise", value: c, hint: "Is it clear why to click?" },
    ],
  };
}

/** A video that is not filmed yet: thumbnail + title + what happens. */
export function mockConcept(input: ConceptInput): SandboxResult {
  const { title, description } = input;
  const r = seeded(hash(`${title}|${description}|${input.fileKey}`));
  const words = description.trim().split(/\s+/).filter(Boolean).length;
  const titleOk = title.length >= 20 && title.length <= 70;
  const hook = /\d|\?/.test(title);
  let score = 56 + r() * 14;
  if (titleOk) score += 7;
  if (hook) score += 4;
  if (words >= 20) score += 7;
  if (words >= 40) score += 3;
  score = Math.round(Math.max(40, Math.min(94, score)));
  const reach = Math.round(180 + r() * 400);
  const fixes: string[] = [];
  if (title.length > 70)
    fixes.push(
      "Shorten the title to under 70 characters; the first 40 carry the click.",
    );
  else if (!titleOk)
    fixes.push(
      "Make the title more specific: 20–70 characters with a clear stake.",
    );
  if (words < 30)
    fixes.push(
      "Say what happens in one concrete sentence: who, what, and what is at stake.",
    );
  if (!hook)
    fixes.push("Add a number or a question to the title to sharpen the hook.");
  fixes.push(
    "Keep the thumbnail to one face and three words or fewer.",
    "Make the thumbnail show the same promise the title makes.",
    "Test a second thumbnail before you film and compare the scores.",
  );
  const level = (n: number) => (n >= 75 ? "Strong" : n >= 60 ? "Okay" : "Weak");
  const thumbScore = Math.round(Math.min(95, score + (r() - 0.5) * 16));
  return {
    id: crypto.randomUUID(),
    mode: "concept",
    link: "",
    title,
    createdAt: Date.now(),
    thumbnail: input.thumbnail,
    score,
    verdict:
      score >= 75
        ? "Strong concept. The promise is clear and worth filming."
        : score >= 60
          ? "Promising concept. Sharpen the promise before you spend on production."
          : "Weak signal. Rework the idea or the thumbnail before filming anything.",
    predictedViews: [reach * 1000, Math.round(reach * 2.2) * 1000],
    targetAudience: [
      {
        name: "Gen Z students",
        fit: Math.round(70 + r() * 25),
        why: "The thumbnail reads in under a second on a phone feed.",
      },
      {
        name: "Young professionals",
        fit: Math.round(50 + r() * 30),
        why: "The topic fits; the promise needs one concrete detail.",
      },
      {
        name: "Diaspora (UK, DE, IT)",
        fit: Math.round(45 + r() * 30),
        why: "Shareable if the setting feels familiar.",
      },
    ],
    reactions: [
      {
        segment: "Gen Z students",
        score: Math.round(40 + r() * 45),
        stayProbability: 96,
        quote: "I would click this on the thumbnail alone.",
      },
      {
        segment: "Young professionals",
        score: Math.round(10 + r() * 40),
        stayProbability: 92,
        quote: "Sounds fun, but what exactly happens?",
      },
      {
        segment: "Long-time fans",
        score: Math.round(30 + r() * 40),
        stayProbability: 98,
        quote: "Different from your usual, I am curious.",
      },
    ],
    gains: [
      {
        segment: "New viewers from the For You feed",
        size: "+1–4k followers",
        why: "A clear one-line promise travels well in recommendations.",
      },
    ],
    risks: [
      {
        segment: "Viewers expecting your usual format",
        size: "−0.3–0.8k followers",
        why: "A format change costs a few followers if it is not signposted.",
      },
    ],
    moments: [],
    suggestions: fixes.slice(0, 3),
    perception: [
      {
        opinion: "“Looks fun, I want to see how it ends.”",
        share: Math.round(40 + r() * 20),
        tone: "positive",
      },
      {
        opinion: "“Not sure what the video is actually about.”",
        share: Math.round(15 + r() * 15),
        tone: "mixed",
      },
      {
        opinion: "“Feels like clickbait if it does not deliver.”",
        share: Math.round(5 + r() * 10),
        tone: "negative",
      },
    ],
    keyMetrics: [
      {
        label: "Thumbnail",
        value: level(thumbScore),
        hint: "Stops the scroll?",
      },
      {
        label: "Title",
        value: titleOk && hook ? "Clear" : titleOk ? "Okay" : "Vague",
        hint: "Specific, with a hook?",
      },
      {
        label: "Idea",
        value: words >= 30 ? level(score) : "Vague",
        hint: "Would people watch it?",
      },
    ],
  };
}

export function mockSandbox(
  link: string,
  title: string,
  goal: string,
  selly = false,
): SandboxResult {
  const r = seeded(hash(link + title));
  const score = Math.round(58 + r() * 30);
  const reach = Math.round((selly ? 300 : 180) + r() * 400);
  if (link.includes(sellyPilotVideoId)) return sellyPilotPrediction(link);
  const persona = selly ? sellySandboxAudience(r) : {};
  return {
    id: crypto.randomUUID(),
    link,
    title: title || "Untitled clip",
    createdAt: Date.now(),
    score,
    verdict:
      score >= 75
        ? "Likely to land well with your core audience and to pull in new viewers. Publish, ideally in the evening slot."
        : "Promising, but the first seconds and one joke carry risk. Fix the opening and re-test before publishing.",
    predictedViews: [reach * 1000, Math.round(reach * 2.3) * 1000],
    targetAudience: [
      {
        name: "Gen Z students",
        fit: Math.round(78 + r() * 18),
        why: "Fast pacing, relatable everyday situation, quotable line at 0:18.",
      },
      {
        name: "Diaspora (UK, DE, IT)",
        fit: Math.round(60 + r() * 25),
        why: "Strong ‘home’ references; would share with family abroad.",
      },
      {
        name: "Young professionals",
        fit: Math.round(45 + r() * 25),
        why: "Topic fits, but the length may be too long for a lunch-break scroll.",
      },
    ],
    reactions: [
      {
        segment: "Gen Z students",
        score: Math.round(55 + r() * 35),
        stayProbability: 97,
        quote: "This is so us, tagging the whole group.",
      },
      {
        segment: "Young professionals",
        score: Math.round(20 + r() * 40),
        stayProbability: 93,
        quote: "Funny, but I would skip the intro.",
      },
      {
        segment: "Beauty & routine fans",
        score: Math.round(-25 + r() * 30),
        stayProbability: 82,
        quote: "Miss the routine videos, this isn’t for me.",
      },
    ],
    gains: [
      {
        segment: "Diaspora viewers",
        size: "+3–6k followers",
        why: "Shareable nostalgia; mostly reached through family group chats.",
      },
      {
        segment: goal
          ? `People interested in ${goal.toLowerCase()}`
          : "Comedy-sketch fans",
        size: "+1–3k followers",
        why: "Format matches what they already follow on the For You feed.",
      },
    ],
    risks: [
      {
        segment: "Beauty & routine fans",
        size: "−0.5–1k followers",
        why: "Another non-beauty post continues their drift; not caused by this clip alone.",
      },
    ],
    moments: [
      {
        time: "0:00–0:03",
        note: "Opening is slow; predicted 28% swipe-away",
        tone: "negative",
      },
      {
        time: "0:18",
        note: "Strongest line, likely to be quoted in comments",
        tone: "positive",
      },
      {
        time: "0:34",
        note: "Regional joke — could read as mocking to some viewers",
        tone: "mixed",
      },
      {
        time: "0:50",
        note: "Ending invites a follow-up, good for a series",
        tone: "positive",
      },
    ],
    suggestions: [
      "Start on the 0:18 line and cut the first three seconds.",
      "Soften or reframe the 0:34 regional joke so the region is in on it.",
      "Add English captions; the diaspora segment is the most likely to share.",
      "Pin a question comment that invites viewers to suggest part two.",
    ],
    ...persona,
  };
}

const feedbackPool = [
  {
    rating: 5,
    text: "Loved it, the line at 0:18 is going to be everywhere.",
    wouldShare: true,
  },
  {
    rating: 4,
    text: "Funny! The start felt a bit slow though.",
    wouldShare: true,
  },
  {
    rating: 3,
    text: "Good, but the joke about the region might annoy some people.",
    wouldShare: false,
  },
  { rating: 5, text: "Sent it to my mom immediately 😂", wouldShare: true },
  { rating: 4, text: "Would watch a part two for sure.", wouldShare: true },
  {
    rating: 2,
    text: "Not my kind of video, I follow you for the routines.",
    wouldShare: false,
  },
];
export function mockFeedback(
  follower: TopFollower,
  i: number,
): FollowerFeedback {
  const pool = follower.id.startsWith("s-") ? sellyFeedback : feedbackPool;
  const f = pool[(hash(follower.id) + i) % pool.length];
  return { ...f, followerId: follower.id, receivedAt: Date.now() };
}
