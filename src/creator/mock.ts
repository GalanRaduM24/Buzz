// Synthetic data for the creator studio. Values are seeded from the channel
// handles, so the same input always gives the same mock.
import type { Channel, CreatorOverview, Idea, Platform, Post } from "./types";
import type { Signal } from "./mockIdea";
import {
  isSellyChannels,
  sellyChannels,
  sellyFollowers,
  sellyHandles,
  sellyOverview,
  sellyPosts,
  sellySignals,
  sellyVersions,
} from "./personas/selly";

export const platforms: { id: Platform; label: string; host: string }[] = [
  { id: "tiktok", label: "TikTok", host: "tiktok.com" },
  { id: "instagram", label: "Instagram", host: "instagram.com" },
  { id: "youtube", label: "YouTube", host: "youtube.com" },
  { id: "x", label: "X", host: "x.com" },
  { id: "twitch", label: "Twitch", host: "twitch.tv" },
  { id: "facebook", label: "Facebook", host: "facebook.com" },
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

export type ParsedChannel = { platform: Platform; handle: string; url: string };
/** Why a pasted value is not a channel; the UI turns this into a message. */
export type ChannelError = "unknown-site" | "not-a-profile" | "invalid-handle";

const hostPlatform = new Map<string, Platform>([
  ...platforms.map((p) => [p.host, p.id] as const),
  ["twitter.com", "x"],
  ["fb.com", "facebook"],
  ["youtu.be", "youtube"],
]);

// First path segments that are pages or posts, never a profile name.
const notProfiles: Record<Platform, string[]> = {
  tiktok: [],
  instagram: "p reel reels tv stories explore accounts direct share".split(" "),
  youtube:
    "watch shorts live playlist embed clip post feed results hashtag gaming premium about".split(
      " ",
    ),
  x: "home i explore search hashtag intent share messages notifications settings".split(
    " ",
  ),
  twitch: "videos directory clip collections settings search".split(" "),
  facebook:
    "watch groups events marketplace gaming photo photo.php video.php story.php permalink.php profile.php pages people reel share sharer stories hashtag login help".split(
      " ",
    ),
};
// "/<profile>/<segment>/<id>" is a post on every platform we read.
const postSegments = /^(status|video|videos|photo|photos|posts|p|reel|clip|v)$/;

const profileUrl = (platform: Platform, path: string) =>
  `https://${platformMeta(platform).host}/${path}`;
const atSign = (platform: Platform) =>
  platform === "youtube" || platform === "tiktok" ? "@" : "";

/** Reads a profile link or a handle. A link decides the platform; a bare
 *  handle uses the one picked in the form. */
export function parseChannel(
  input: string,
  picked: Platform,
): ParsedChannel | { error: ChannelError } {
  const raw = input.trim();
  const validHandle = (handle: string) =>
    /^[\p{L}\p{N}_.-]{2,40}$/u.test(handle);
  // "ana.ro" could be either; with "@" it is always read as a handle.
  const isLink =
    !raw.startsWith("@") &&
    (raw.includes("/") || /\.(com|net|org|tv|be|io|ro)$/i.test(raw));
  if (!isLink) {
    const handle = raw.replace(/^@/, "");
    if (!validHandle(handle)) return { error: "invalid-handle" };
    return {
      platform: picked,
      handle,
      url: profileUrl(picked, atSign(picked) + handle),
    };
  }

  let host: string, segments: string[];
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    host = url.hostname.replace(/^(www|m|mobile)\./, "");
    segments = decodeURIComponent(url.pathname).split("/").filter(Boolean);
  } catch {
    return { error: "unknown-site" };
  }
  const platform = hostPlatform.get(host);
  if (!platform) {
    const subdomain = [...hostPlatform.keys()].some((h) =>
      host.endsWith(`.${h}`),
    );
    return { error: subdomain ? "not-a-profile" : "unknown-site" };
  }

  // youtube.com/channel/<id>, /c/<name> and /user/<name> keep their prefix.
  const prefix =
    platform === "youtube" && /^(channel|c|user)$/.test(segments[0] ?? "")
      ? `${segments.shift()}/`
      : atSign(platform);
  const [first = "", second = "", third] = segments;
  const handle = first.replace(/^@/, "");
  if (
    !handle ||
    host === "youtu.be" ||
    notProfiles[platform].includes(first.toLowerCase()) ||
    (platform === "tiktok" && !first.startsWith("@")) ||
    (third && postSegments.test(second.toLowerCase()))
  )
    return { error: "not-a-profile" };
  if (!validHandle(handle)) return { error: "invalid-handle" };
  return { platform, handle, url: profileUrl(platform, prefix + handle) };
}

export function followersFor(platform: Platform, handle: string) {
  if (sellyHandles.test(handle) && sellyFollowers[platform])
    return sellyFollowers[platform];
  const r = seeded(hash(platform + handle));
  const base = {
    tiktok: 420,
    instagram: 260,
    youtube: 180,
    x: 60,
    twitch: 40,
    facebook: 90,
  }[platform];
  return Math.round((base + r() * base) * 1000);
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

/** The name the overview gives this creator. */
export const creatorName = (channels: Channel[]) =>
  isSellyChannels(channels)
    ? "Selly"
    : displayName(channels[0]?.handle ?? "Creator");

export function mockOverview(channels: Channel[]): CreatorOverview {
  if (isSellyChannels(channels)) return sellyOverview();
  const lead = [...channels].sort((a, b) => b.followers - a.followers)[0];
  return {
    name: creatorName(channels),
    description: `A lifestyle and comedy creator known for short, unscripted clips. Most viewers come from ${platformMeta(lead.platform).label}.`,
    mainAudience: [
      {
        name: "Students 18–24",
        share: 38,
        growth: 6,
        detail: "Watch in the evening; comment the most.",
      },
      {
        name: "Young professionals",
        share: 27,
        growth: 3,
        detail: "Save and share office and budget clips.",
      },
      {
        name: "Beauty and routine fans",
        share: 16,
        growth: -2,
        detail: "Miss the older morning-routine clips.",
      },
    ],
    emergingAudience: [
      {
        name: "Romanians abroad",
        share: 7,
        growth: 41,
        detail: "Share clips about home; ask for subtitles.",
      },
      {
        name: "Budget viewers",
        share: 5,
        growth: 33,
        detail: "Came for the minimum-wage series.",
      },
    ],
    conclusion:
      "Growth comes from honest stories about money, and viewers already ask for the next episode. Ads and the accent joke are the main complaints, so space out sponsored posts.",
    ideas: [
      {
        title: "The last week on minimum wage",
        detail: "The most requested follow-up.",
        idea: {
          title: "One month on minimum wage: the last week",
          text: "The final episode of the minimum-wage series. I show every receipt, what I could not afford, and answer the most liked questions.",
        },
      },
      {
        title: "Tanti Geta every Friday",
        detail: "Viewers ask to make the character a weekly series.",
        idea: {
          title: "Tanti Geta goes to the gym",
          text: "A weekly Friday sketch with Tanti Geta. In the first one she tries a treadmill and gives advice to the trainer.",
        },
      },
      {
        title: "Accents, with locals in the video",
        detail: "Answers the people who felt mocked.",
        idea: {
          title: "Locals rate my accent",
          text: "I repeat the accent video, but with guests from each region. They correct me and teach me one real phrase.",
        },
      },
    ],
    generatedAt: Date.now(),
  };
}

const hour = 3600_000;
export function mockPosts(channels: Channel[], now = Date.now()): Post[] {
  if (isSellyChannels(channels)) {
    const own = new Set(channels.map((c) => c.platform));
    return sellyPosts(now).filter((p) => own.has(p.platform));
  }
  const ps = channels.map((c) => c.platform);
  const pick = (i: number) => ps[i % ps.length];
  return [
    {
      id: "p-wage2",
      platform: pick(0),
      title: "One month on minimum wage: week 3",
      publishedAt: now - 5 * hour,
      durationSec: 74,
      views: 412_000,
      likes: 51_000,
      comments: 3_120,
      sentiment: { positive: 81, neutral: 12, negative: 7 },
      summary: "Well above your average. Viewers want the final episode.",
      keyMoments: [
        { time: "0:04", note: "The receipt: most people stay to watch" },
        { time: "0:31", note: "Grocery shopping: the most quoted line" },
        { time: "1:02", note: "Open ending: starts the ‘part 4?’ comments" },
      ],
      themes: [
        {
          label: "The next episode",
          share: 34,
          sentiment: "positive",
          ask: true,
          comments: [
            { text: "part 4 when??", likes: 412 },
            { text: "I need to know how the month ends", likes: 233 },
          ],
        },
        {
          label: "Honest about money",
          share: 29,
          sentiment: "positive",
          comments: [
            { text: "this is my exact budget", likes: 318 },
            { text: "finally someone shows real prices", likes: 150 },
          ],
        },
        {
          label: "Prices abroad",
          share: 11,
          sentiment: "mixed",
          comments: [
            { text: "in Germany this is 3x", likes: 96 },
            { text: "do this in London next", likes: 44 },
          ],
        },
      ],
    },
    {
      id: "p-accent",
      platform: pick(1),
      title: "Ordering coffee in every region of Romania",
      publishedAt: now - 9 * hour,
      durationSec: 48,
      views: 268_000,
      likes: 19_000,
      comments: 2_410,
      sentiment: { positive: 46, neutral: 16, negative: 38 },
      summary: "Many views, but the comments are splitting into two camps.",
      keyMoments: [
        { time: "0:09", note: "Transylvania part: well received" },
        { time: "0:22", note: "Moldova part: most complaints point here" },
      ],
      themes: [
        {
          label: "Feeling mocked",
          share: 31,
          sentiment: "negative",
          comments: [
            {
              text: "not funny for people who actually live there",
              likes: 301,
            },
            { text: "this stereotype is getting old", likes: 220 },
          ],
        },
        {
          label: "The impressions",
          share: 37,
          sentiment: "positive",
          comments: [
            { text: "the Cluj one is spot on 😂", likes: 264 },
            { text: "sent this to my whole family", likes: 187 },
          ],
        },
      ],
      flag: "31% of comments come from people who feel mocked.",
    },
    {
      id: "p-sponsor",
      platform: pick(2),
      title: "My night routine (ad)",
      publishedAt: now - 26 * hour,
      durationSec: 62,
      views: 96_000,
      likes: 4_100,
      comments: 690,
      sentiment: { positive: 41, neutral: 27, negative: 32 },
      summary: "Below average. Viewers are tired of ads in a row.",
      keyMoments: [
        { time: "0:03", note: "Product first: many leave early" },
        { time: "0:35", note: "Personal story: viewers come back" },
      ],
      themes: [
        {
          label: "Too many ads",
          share: 28,
          sentiment: "negative",
          comments: [
            { text: "another ad… unfollowing soon", likes: 144 },
            { text: "third sponsored post this week", likes: 89 },
          ],
        },
        {
          label: "The personal part",
          share: 18,
          sentiment: "positive",
          comments: [
            { text: "loved the story about your mom", likes: 73 },
            { text: "more of this, less product", likes: 52 },
          ],
        },
      ],
    },
    {
      id: "p-geta",
      platform: pick(0),
      title: "Tanti Geta discovers ChatGPT",
      publishedAt: now - 50 * hour,
      durationSec: 55,
      views: 731_000,
      likes: 98_000,
      comments: 5_400,
      sentiment: { positive: 88, neutral: 9, negative: 3 },
      summary: "One of your best posts this quarter. People keep quoting it.",
      keyMoments: [
        { time: "0:06", note: "First question: the biggest laugh" },
        { time: "0:44", note: "Last line: the most repeated" },
      ],
      themes: [
        {
          label: "Tanti Geta",
          share: 41,
          sentiment: "positive",
          comments: [
            { text: "dragă, e deștept ăsta 😂😂", likes: 702 },
            { text: "Geta for president", likes: 388 },
          ],
        },
        {
          label: "A weekly Geta series",
          share: 23,
          sentiment: "positive",
          ask: true,
          comments: [
            { text: "make this a weekly thing", likes: 455 },
            { text: "send her to the gym next", likes: 167 },
          ],
        },
      ],
    },
    {
      id: "p-vlog",
      platform: pick(3),
      title: "Weekly vlog: moving flats",
      publishedAt: now - 76 * hour,
      durationSec: 840,
      views: 54_000,
      likes: 3_900,
      comments: 410,
      sentiment: { positive: 70, neutral: 24, negative: 6 },
      summary: "Steady. Long-time viewers are happy the vlog is back.",
      keyMoments: [
        { time: "2:10", note: "Flat tour: the most watched part" },
        { time: "9:40", note: "Furniture shopping: many leave here" },
      ],
      themes: [
        {
          label: "The vlog is back",
          share: 36,
          sentiment: "positive",
          comments: [
            { text: "missed these!", likes: 61 },
            { text: "perfect with my Sunday coffee", likes: 33 },
          ],
        },
        {
          label: "Shorter vlogs",
          share: 12,
          sentiment: "mixed",
          ask: true,
          comments: [
            { text: "could be 8 minutes", likes: 27 },
            { text: "skip the shopping part", likes: 12 },
          ],
        },
      ],
    },
  ];
}

const localsJoin = /\blocals?\b|guests?\b|from each region/i;
const genericSignals: Signal[] = [
  {
    when: /minimum wage|receipt|budget|money|salary|\bcosts?\b|bani/i,
    points: 14,
    who: "Budget viewers",
    why: "Honest money stories are what they praise most.",
    theme: "Honest about money",
    opinion: "“This is my exact budget.”",
    tone: "positive",
  },
  {
    when: /next|final|last week|\bpart\b|weekly|series|episode|every friday/i,
    points: 10,
    who: "Students 18–24",
    why: "They already ask for the next episode.",
    theme: "The next episode",
    opinion: "“Finally, the next one.”",
    tone: "positive",
  },
  {
    when: /geta|sketch|character/i,
    points: 12,
    who: "Fans of Tanti Geta",
    why: "They quote the character under every clip.",
    theme: "Tanti Geta",
    opinion: "“Geta for president.”",
    tone: "positive",
  },
  {
    when: localsJoin,
    points: 12,
    who: "People from the regions",
    why: "They get a voice instead of being the joke.",
    theme: "Feeling mocked",
    opinion: "“Respect for inviting real people.”",
    tone: "positive",
  },
  {
    when: /abroad|london|germany|italy|subtitles/i,
    points: 8,
    who: "Romanians abroad",
    why: "They compare prices and share clips about home.",
    theme: "Prices abroad",
    opinion: "“Do this in London next.”",
    tone: "positive",
  },
  {
    when: /vlog|day in|morning|routine/i,
    points: 6,
    who: "Long-time viewers",
    why: "They are happy when the vlog returns.",
    theme: "The vlog is back",
    opinion: "“Missed these!”",
    tone: "positive",
  },
  {
    when: /\bads?\b|sponsor|\bbrand|\bapp\b|promo|discount/i,
    points: -14,
    who: "Viewers tired of ads",
    why: "They count sponsored posts and say so.",
    theme: "Too many ads",
    improve:
      "Say it is sponsored at the start, and post two clips without ads first.",
    opinion: "“Another ad.” Some stop watching.",
    tone: "negative",
  },
  {
    when: /accent|region|moldova|stereotyp/i,
    unless: localsJoin,
    points: -15,
    who: "People from the regions",
    why: "The last accent video made them feel mocked.",
    theme: "Feeling mocked",
    improve: "Put someone from each region in the video.",
    opinion: "“Not funny for people who live there.”",
    tone: "negative",
  },
];
const genericVersions: Idea[] = [
  {
    title: "My last week on minimum wage",
    text: "The final episode of the minimum-wage series. I show every receipt from the last week and what I could not afford.",
  },
  {
    title: "Minimum wage, paid with one app",
    text: "The final episode of the minimum-wage series. A budget app sponsors it, and I pay for everything with the app.",
  },
  {
    title: "Minimum wage in the capital",
    text: "I repeat the minimum-wage challenge in an expensive city and compare the prices side by side.",
  },
];

export const signalsFor = (channels: Channel[]) =>
  isSellyChannels(channels) ? sellySignals : genericSignals;
/** Sample versions of one idea, for trying the test and the comparison. */
export const exampleVersions = (channels: Channel[]) =>
  isSellyChannels(channels) ? sellyVersions : genericVersions;
