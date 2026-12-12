// Selly (Andrei Șelaru). Public data collected from the web on 12 Dec 2026,
// limited to what matters for 2026–2027: vidIQ channel stats, HypeAuditor,
// press coverage of NIBIRU, Beach, Please! 2026/2027 and the move of
// “Fugiți de acasă” to VOYO. Audience shares, reaction shares, comment
// themes and the live comment stream are model estimates.
import type {
  Channel,
  CreatorOverview,
  Post,
  PostComment,
  SandboxResult,
  TopFollower,
} from "../types";

export const sellyHandles = /^(selly|sellyshow|andreiselaru)$/i;
export const isSellyChannels = (channels: Channel[]) =>
  channels.some((c) => sellyHandles.test(c.handle));

/** Public follower counts (YouTube: vidIQ, 12 Dec 2026; Instagram:
 *  HypeAuditor; TikTok and Facebook: latest public figures, Webstock). */
export const sellyFollowers: Record<string, number> = {
  youtube: 3_950_000,
  instagram: 2_218_203,
  tiktok: 2_200_000,
  facebook: 400_000,
};

export const sellyChannels: Omit<Channel, "id">[] = [
  {
    platform: "youtube",
    handle: "selly",
    url: "https://www.youtube.com/@selly",
    followers: sellyFollowers.youtube,
  },
  {
    platform: "instagram",
    handle: "selly",
    url: "https://www.instagram.com/selly/",
    followers: sellyFollowers.instagram,
  },
  {
    platform: "tiktok",
    handle: "selly",
    url: "https://www.tiktok.com/@selly",
    followers: sellyFollowers.tiktok,
  },
];

// Audience segment names, shared by the overview, HitLab and followers.
const TEENS = "Teens 14–17";
const YOUNG = "Young adults 18–25";
const RAP = "Hip-hop & trap fans";
const ABROAD = "Festival fans abroad (Bulgaria first)";
const OLDER = "30+ audience (VOYO & NIBIRU festivals)";

// YouTube views gained per month, 2026 (vidIQ monthly history).
const youtubeMonthlyViews = [
  { month: "Jun", youtube: 18_260_000 },
  { month: "Jul", youtube: 13_530_000 },
  { month: "Aug", youtube: 11_730_000 },
  { month: "Sep", youtube: 5_890_000 },
  { month: "Oct", youtube: 5_920_000 },
  { month: "Nov", youtube: 9_595_065 },
];

// Tone of comments and mentions per month (model estimate), with the
// public event that drove each month.
const monthlyReactions = [
  {
    month: "Jun",
    positive: 64,
    mixed: 24,
    negative: 12,
    event: "Beach, Please! 2026 countdown, NIBIRU opening date",
  },
  {
    month: "Jul",
    positive: 52,
    mixed: 25,
    negative: 23,
    event:
      "Beach, Please! 2026: 600K+ participants, 9 criminal cases, 359 medical cases on day 3",
  },
  {
    month: "Aug",
    positive: 49,
    mixed: 26,
    negative: 25,
    event: "NIBIRU season: traffic, noise and ‘airport prices’ in Costinești",
  },
  {
    month: "Sep",
    positive: 61,
    mixed: 24,
    negative: 15,
    event: "NIBIRU closes with 2M+ visits (2.6M with the festival)",
  },
  {
    month: "Oct",
    positive: 47,
    mixed: 27,
    negative: 26,
    event: "“Fugiți de acasă” S3 moves from YouTube to VOYO",
  },
  {
    month: "Nov",
    positive: 66,
    mixed: 21,
    negative: 13,
    event:
      "Lil Uzi Vert for 2027, Black Friday passes at 1 leu, Sofia tour stop",
  },
];

export function sellyOverview(channels: Channel[]): CreatorOverview {
  const total = channels.reduce((s, c) => s + c.followers, 0);
  return {
    name: "Selly",
    role: "Romanian influencer and entrepreneur",
    description:
      "Romanian YouTuber and founder of Beach, Please! and the NIBIRU resort in Costinești; in 2026 he moved “Fugiți de acasă” to VOYO and started an international tour for the 2027 festival.",
    tags: ["TESTUL POLIGRAF", "Beach, Please!", "NIBIRU", "Fugiți de acasă"],
    totalFollowers: total,
    asOf: "12 Dec 2026",
    viewsNote: "YouTube views gained per month, 2026 (vidIQ).",
    reactions: monthlyReactions,
    reactionsNote: "Tone of comments and mentions, AI estimate.",
    mainAudience: [
      {
        name: TEENS,
        share: 36,
        growth: -3,
        detail:
          "Grew up with the channel and watches TESTUL POLIGRAF; Beach, Please! keeps the minimum age at 14 in 2027 (14–15 only with a parent).",
        platforms: ["youtube", "tiktok"],
      },
      {
        name: YOUNG,
        share: 35,
        growth: 5,
        detail:
          "The core of the 600,000+ people at Beach, Please! 2026 and NIBIRU’s summer crowd; follows every line-up announcement.",
        platforms: ["instagram", "tiktok"],
      },
      {
        name: RAP,
        share: 16,
        growth: 9,
        detail:
          "Comes for the headliners: Yeat returns in 2027, Lil Uzi Vert is the first artist with a fee above €1M, plus Swae Lee.",
        platforms: ["tiktok", "instagram"],
      },
    ],
    emergingAudience: [
      {
        name: ABROAD,
        share: 5,
        growth: 46,
        detail:
          "About 30,000 foreigners came in 2026, 6,000 from Bulgaria; almost 500 fans waited for Selly in the street in Sofia, and the tour continues to the UK and the US.",
        platforms: ["instagram"],
      },
      {
        name: OLDER,
        share: 4,
        growth: 31,
        detail:
          "Reached by “Fugiți de acasă” on VOYO and by NIBIRU 2027’s Rock Days, Stardust and Retrograde festivals (Alternosfera, IRIS, ATC, Robin Thicke).",
        platforms: ["instagram", "facebook"],
      },
    ],
    discussions: [
      {
        title: "NIBIRU’s first season beat expectations",
        summary:
          "Over 2 million visits (2.6M with Beach, Please!), about 42,000 people a day and roughly 300 events between 16 July and early September. Organisers claim a €400M impact for Constanța county, with no public methodology.",
        sentiment: "positive",
        sources: ["Oficiul de Știri"],
        link: {
          label: "Read on Oficiul de Știri",
          url: "https://oficiuldestiri.ro/cati-oameni-au-fost-la-nibiru-2026-si-cati-bani-ar-fi-adus-proiectul-in-economia-locala-selly-ne-am-depasit-toate-asteptarile",
        },
      },
      {
        title: "Costinești at its limits: traffic, prices, safety",
        summary:
          "The mayor says the resort was built for 50,000 people, not 150,000 at once; visitors complained about traffic, noise and ‘airport prices’ (beer at 18–24 lei). At Beach, Please! 2026, police opened 9 criminal cases and reported 359 medical cases on day three.",
        sentiment: "negative",
        sources: ["HotNews", "Bugetul.ro"],
        link: {
          label: "Read on HotNews",
          url: "https://hotnews.ro/o-ciocnire-dintre-generatii-care-nu-a-mai-avut-loc-reportaj-de-la-nibiru-noua-statiune-de-pe-litoralul-romanesc-2323207",
        },
      },
      {
        title: "“Fugiți de acasă” leaves YouTube for VOYO",
        summary:
          "Season 3 streams on VOYO from 20 November 2026 with five influencer teams. Many fans pushed back: “On YouTube, the platform that made you grow, you don’t like it anymore?”",
        sentiment: "mixed",
        sources: ["Ziare.com", "VOYO"],
        link: {
          label: "Read on Ziare.com",
          url: "https://ziare.com/selly/semnat-pro-tv-emisiune-premiera-2040387",
        },
      },
      {
        title: "Beach, Please! 2027 hype is already high",
        summary:
          "7–11 July 2027 in Costinești, with Lil Uzi Vert, Yeat and Swae Lee announced. The Black Friday drop sold 350 five-day passes at 1 leu; regular passes start at 758 lei.",
        sentiment: "positive",
        sources: ["Adevărul", "Funky Travel"],
        link: {
          label: "Read on Adevărul",
          url: "https://adevarul.ro/showbiz/muzica/lil-uzi-vert-vine-la-beach-please-2027-de-black-2569332.html",
        },
      },
      {
        title: "TESTUL POLIGRAF carries the YouTube channel",
        summary:
          "“MELEK vs. MELEK” (April 2026) reached 3.19M views, 7.1× the channel’s usual performance; “BIE vs. ALIN” (6 December) passed 576K in under a week. Most other uploads stay far below that.",
        sentiment: "positive",
        sources: ["vidIQ"],
        link: {
          label: "Channel stats on vidIQ",
          url: "https://vidiq.com/youtube-stats/channel/@selly/",
        },
      },
    ],
    views: youtubeMonthlyViews,
    conclusion:
      "In 2026 Selly became a business more than a YouTuber: NIBIRU passed 2.6M visits and Beach, Please! 2027 already has Lil Uzi Vert, while the channel gained only about 90k subscribers all year (3.86M → 3.95M) and lives on TESTUL POLIGRAF spikes. The risks for 2027 are Costinești’s limits and fans who feel he is leaving YouTube for VOYO.",
    tips: [
      {
        title: "Give YouTube a “Fugiți de acasă” companion",
        detail:
          "Behind-the-scenes and team reactions on YouTube for each VOYO episode answer the ‘you left YouTube’ criticism and bring viewers to VOYO.",
        priority: "high",
      },
      {
        title: "Make TESTUL POLIGRAF a fixed weekly slot",
        detail:
          "It produces the outliers of 2026 (3.19M in April, 576K in a week in December); a fixed day turns spikes into a habit.",
        priority: "high",
      },
      {
        title: "Publish a Costinești plan before NIBIRU opens on 24 June 2027",
        detail:
          "Traffic, prices and safety were the most negative topics of the summer; answering them early, in his own voice, protects the 2027 season.",
        priority: "high",
      },
      {
        title: "Film the international tour",
        detail:
          "Sofia drew almost 500 fans in the street; tour vlogs with English subtitles reach the fastest-growing segment before the UK and US stops.",
        priority: "medium",
      },
      {
        title: "Use the 30+ festivals to reach an older audience",
        detail:
          "Rock Days, Stardust and Retrograde bring a different public to NIBIRU; dedicated Instagram and Facebook content keeps them after the summer.",
        priority: "low",
      },
    ],
    sources: [
      {
        label: "vidIQ: @selly",
        url: "https://vidiq.com/youtube-stats/channel/@selly/",
      },
      {
        label: "HypeAuditor: @selly",
        url: "https://hypeauditor.com/fr/instagram/selly/",
      },
      {
        label: "Oficiul de Știri: NIBIRU 2026",
        url: "https://oficiuldestiri.ro/cati-oameni-au-fost-la-nibiru-2026-si-cati-bani-ar-fi-adus-proiectul-in-economia-locala-selly-ne-am-depasit-toate-asteptarile",
      },
      {
        label: "HotNews: reportaj NIBIRU",
        url: "https://hotnews.ro/o-ciocnire-dintre-generatii-care-nu-a-mai-avut-loc-reportaj-de-la-nibiru-noua-statiune-de-pe-litoralul-romanesc-2323207",
      },
      {
        label: "Bugetul.ro: Beach, Please! 2026",
        url: "https://www.bugetul.ro/motivul-pentru-care-a-curs-cu-amenzi-la-beach-please-s-au-facut-si-9-dosare-476807/",
      },
      {
        label: "Ziare.com: Fugiți de acasă pe VOYO",
        url: "https://ziare.com/selly/semnat-pro-tv-emisiune-premiera-2040387",
      },
      {
        label: "Adevărul: Lil Uzi Vert 2027",
        url: "https://adevarul.ro/showbiz/muzica/lil-uzi-vert-vine-la-beach-please-2027-de-black-2569332.html",
      },
      {
        label: "Funky Travel: Yeat 2027, Sofia",
        url: "https://funkytravel.ro/2026/11/20/yeat-beach-please-2027-costinesti-selly-sofia/",
      },
    ],
    generatedAt: Date.now(),
  };
}

export const sellyComments: Record<
  "positive" | "neutral" | "negative",
  Omit<PostComment, "id">[]
> = {
  positive: [
    {
      author: "rares.bv",
      text: "lil uzi la costinesti, nu cred ce vad 😭🔥",
      sentiment: "positive",
      likes: 1420,
    },
    {
      author: "ioana_17",
      text: "urmatorul la poligraf sa fie Smiley!!",
      sentiment: "positive",
      likes: 860,
    },
    {
      author: "andrei.ct",
      text: "am ras 10 minute la intrebarea cu telefonul 😂",
      sentiment: "positive",
      likes: 512,
    },
    {
      author: "dianaa.m",
      text: "nibiru a fost cea mai tare vara, abia astept iunie",
      sentiment: "positive",
      likes: 403,
    },
  ],
  neutral: [
    {
      author: "vlad.cj",
      text: "cand se anunta restul line-up-ului pe 2027?",
      sentiment: "mixed",
      likes: 97,
    },
    {
      author: "bianca.r",
      text: "pe voyo e in fiecare saptamana sau toate odata?",
      sentiment: "mixed",
      likes: 64,
    },
  ],
  negative: [
    {
      author: "mihai_tm",
      text: "pe youtube, platforma care te-a crescut, nu mai e loc de fugiti de acasa?",
      sentiment: "negative",
      likes: 1180,
    },
    {
      author: "cosmin.is",
      text: "18 lei berea la nibiru, nu mai vin cu prietenii anul asta",
      sentiment: "negative",
      likes: 388,
    },
    {
      author: "elena.p",
      text: "2 ore in trafic pana in costinesti, rezolvati drumul",
      sentiment: "negative",
      likes: 445,
    },
  ],
};

const hour = 3600_000;
const at = (iso: string) => new Date(iso).getTime();

export function sellyPosts(now = Date.now()): Omit<Post, "recentComments">[] {
  return [
    {
      id: "p-poligraf",
      platform: "youtube",
      title: "BIE vs. ALIN: TESTUL POLIGRAF (Detectorul de Minciuni)",
      publishedAt: Math.min(at("2026-12-06T17:00:00+02:00"), now - 30 * hour),
      durationSec: 1860,
      views: 576_060,
      likes: 9_100,
      comments: 1_830,
      sentiment: { positive: 79, neutral: 15, negative: 6 },
      viewsTimeline: [
        42_000, 61_000, 38_000, 22_000, 14_000, 9_000, 6_500, 4_200, 2_800,
        1_900, 1_400, 1_100,
      ],
      summary:
        "Strong episode: 576K views in under six days, 1.25× the channel’s usual performance. Bie and Alin are also a team in “Fugiți de acasă” season 3, so the episode doubles as a bridge to the VOYO show.",
      keyMoments: [
        { time: "Opening", note: "First ‘FALS’ verdict: retention spike" },
        {
          time: "Middle",
          note: "Questions about the VOYO season: most replayed part",
        },
        { time: "Final reveal", note: "Drives ‘who’s next?’ comments" },
      ],
      themes: [
        {
          label: "Nominating the next guests",
          share: 36,
          sentiment: "positive",
          example: "urmatorul la poligraf sa fie Smiley!!",
        },
        {
          label: "Funniest questions",
          share: 27,
          sentiment: "positive",
          example: "am ras 10 minute la intrebarea cu telefonul",
        },
        {
          label: "Asking about Fugiți de acasă on VOYO",
          share: 12,
          sentiment: "mixed",
          example: "deci ii vedem doar pe voyo acum?",
        },
      ],
    },
    {
      id: "p-accent",
      platform: "instagram",
      title: "Fugiți de acasă S3: episod nou pe VOYO",
      publishedAt: now - 7 * hour,
      durationSec: 30,
      views: 940_000,
      likes: 61_000,
      comments: 5_320,
      sentiment: { positive: 44, neutral: 18, negative: 38 },
      viewsTimeline: [
        160_000, 210_000, 180_000, 140_000, 110_000, 85_000, 70_000,
      ],
      summary:
        "High reach, but the comments are dominated by fans who want the show back on YouTube and don’t want to pay for VOYO. The most-liked comments are all about the platform, not the episode.",
      keyMoments: [
        { time: "0:03", note: "Team teaser: positive reactions" },
        {
          time: "0:24",
          note: "‘Doar pe VOYO’ end card: where the negative replies start",
        },
      ],
      themes: [
        {
          label: "Wants it back on YouTube",
          share: 31,
          sentiment: "negative",
          example:
            "pe youtube, platforma care te-a crescut, nu mai e loc de fugiti de acasa?",
        },
        {
          label: "Excited for the teams",
          share: 34,
          sentiment: "positive",
          example: "Iorga si Elicopter castiga tot",
        },
        {
          label: "Questions about VOYO price",
          share: 15,
          sentiment: "mixed",
          example: "cat costa voyo?",
        },
      ],
      flag: "Backlash pattern: 31% of comments ask for the show back on YouTube; 4 of the 5 most-liked comments are on this topic.",
      escalateTo: 44,
    },
    {
      id: "p-sponsor",
      platform: "youtube",
      title: "Video din 27 noiembrie: aplicația băncii",
      publishedAt: at("2026-11-27T17:00:00+02:00"),
      durationSec: 760,
      views: 688_000,
      likes: 7_300,
      comments: 1_210,
      sentiment: { positive: 52, neutral: 24, negative: 24 },
      viewsTimeline: [
        120_000, 90_000, 40_000, 21_000, 12_000, 8_000, 5_000, 3_600,
      ],
      summary:
        "Gave the channel its best day of the past month, but a quarter of the comments say it feels like an ad.",
      keyMoments: [
        { time: "Start", note: "First on-screen app mention: early drop-off" },
        { time: "Middle", note: "Personal money story: retention recovers" },
      ],
      themes: [
        {
          label: "Feels like an ad",
          share: 24,
          sentiment: "negative",
          example: "iar reclama... mai multe clipuri normale va rog",
        },
        {
          label: "Useful money tips",
          share: 21,
          sentiment: "positive",
          example: "chiar am invatat ceva despre economii",
        },
      ],
    },
    {
      id: "p-uzi",
      platform: "instagram",
      title: "Lil Uzi Vert vine la Beach, Please! 2027",
      publishedAt: at("2026-11-05T21:00:00+02:00"),
      durationSec: 24,
      views: 2_100_000,
      likes: 182_000,
      comments: 11_400,
      sentiment: { positive: 77, neutral: 14, negative: 9 },
      viewsTimeline: [9_000, 7_500, 6_200, 5_000, 4_100, 3_500],
      summary:
        "The biggest announcement of the autumn: the first artist with a fee above €1M for the festival, plus the Black Friday drop of 350 passes at 1 leu the next morning.",
      keyMoments: [{ time: "0:08", note: "Name reveal: most shared moment" }],
      themes: [
        {
          label: "Hype for the headliner",
          share: 46,
          sentiment: "positive",
          example: "lil uzi la costinesti, nu cred ce vad",
        },
        {
          label: "Couldn’t get the 1 leu passes",
          share: 11,
          sentiment: "negative",
          example: "s-au terminat in 2 minute...",
        },
      ],
    },
    {
      id: "p-clip",
      platform: "tiktok",
      title: "Poligraf: cel mai tare moment din BIE vs. ALIN",
      publishedAt: now - 20 * hour,
      durationSec: 41,
      views: 830_000,
      likes: 112_000,
      comments: 2_960,
      sentiment: { positive: 83, neutral: 12, negative: 5 },
      viewsTimeline: [60_000, 95_000, 120_000, 110_000, 90_000, 85_000, 82_000],
      summary:
        "The short is outperforming the full episode’s first day and sends viewers to YouTube. Comments ask for the full episode and more cut-downs.",
      keyMoments: [
        { time: "0:02", note: "Starts on the verdict: almost no swipe-away" },
      ],
      themes: [
        {
          label: "Asking for more clips",
          share: 31,
          sentiment: "positive",
          example: "mai pune clipuri din asta",
        },
        {
          label: "Where is the full episode?",
          share: 18,
          sentiment: "mixed",
          example: "link la episodul intreg?",
        },
      ],
    },
    {
      id: "p-melek",
      platform: "youtube",
      title: "MELEK vs. MELEK: TESTUL POLIGRAF (Detectorul de Minciuni)",
      publishedAt: at("2026-04-08T17:00:00+03:00"),
      durationSec: 1980,
      views: 3_190_000,
      likes: 61_000,
      comments: 9_800,
      sentiment: { positive: 84, neutral: 12, negative: 4 },
      viewsTimeline: [7_000, 6_200, 5_800, 5_100, 4_700, 4_400],
      summary:
        "The channel’s breakout of 2026 (7.1× the usual performance) and still pulling views eight months later. The benchmark for every new episode.",
      keyMoments: [
        {
          time: "Opening",
          note: "The twin setup: a hook no other episode had",
        },
        { time: "Middle", note: "Most clipped moment on TikTok" },
      ],
      themes: [
        {
          label: "Best episode ever",
          share: 38,
          sentiment: "positive",
          example: "cel mai bun format de pe youtube romanesc",
        },
      ],
    },
  ];
}

export const sellyIncoming: Omit<
  Post,
  "platform" | "publishedAt" | "recentComments"
>[] = [
  {
    id: "p-live-1",
    title: "Cine vine la poligraf? Votați în comentarii",
    durationSec: 22,
    views: 0,
    likes: 0,
    comments: 0,
    sentiment: { positive: 72, neutral: 24, negative: 4 },
    viewsTimeline: [0],
    summary: "Just published. Early signal is collecting.",
    keyMoments: [{ time: "0:04", note: "Call to vote for next guests" }],
    themes: [
      {
        label: "Nominating guests",
        share: 52,
        sentiment: "positive",
        example: "Smiley vs. Delia!",
      },
    ],
  },
  {
    id: "p-live-2",
    title: "NIBIRU 2027: 74 de zile, de pe 24 iunie",
    durationSec: 35,
    views: 0,
    likes: 0,
    comments: 0,
    sentiment: { positive: 68, neutral: 20, negative: 12 },
    viewsTimeline: [0],
    summary: "Just published. Early signal is collecting.",
    keyMoments: [
      {
        time: "0:10",
        note: "Festival calendar: Galaxia, Rock Days, Stardust, Retrograde",
      },
    ],
    themes: [
      {
        label: "Planning the summer",
        share: 41,
        sentiment: "positive",
        example: "rock days cu alternosfera, vin sigur",
      },
    ],
  },
];

export const sellyTopFollowers: TopFollower[] = [
  {
    id: "s-f1",
    name: "Ioana",
    handle: "ioana_17",
    platform: "youtube",
    segment: TEENS,
    engagement: 97,
  },
  {
    id: "s-f2",
    name: "Rareș",
    handle: "rares.bv",
    platform: "tiktok",
    segment: YOUNG,
    engagement: 93,
  },
  {
    id: "s-f3",
    name: "Diana",
    handle: "dianaa.m",
    platform: "instagram",
    segment: YOUNG,
    engagement: 90,
  },
  {
    id: "s-f4",
    name: "Andrei",
    handle: "andrei.ct",
    platform: "tiktok",
    segment: RAP,
    engagement: 86,
  },
  {
    id: "s-f5",
    name: "Nikolay",
    handle: "niko.sofia",
    platform: "instagram",
    segment: ABROAD,
    engagement: 82,
  },
  {
    id: "s-f6",
    name: "Bianca",
    handle: "bianca.r",
    platform: "youtube",
    segment: OLDER,
    engagement: 78,
  },
];

export const sellyFeedback = [
  {
    rating: 5,
    text: "Format de 10, ăsta o să rupă trendingul.",
    wouldShare: true,
  },
  { rating: 4, text: "Tare, dar începutul e puțin lung.", wouldShare: true },
  {
    rating: 3,
    text: "Ok, dar parcă seamănă prea mult cu ultimul episod.",
    wouldShare: false,
  },
  {
    rating: 5,
    text: "L-am trimis direct pe grupul clasei 😂",
    wouldShare: true,
  },
  { rating: 4, text: "Vreau și partea a doua cu ei doi!", wouldShare: true },
  {
    rating: 2,
    text: "Prefer să fie pe YouTube, nu pe altă platformă.",
    wouldShare: false,
  },
];

export function sellySandboxAudience(
  r: () => number,
): Pick<SandboxResult, "targetAudience" | "reactions" | "gains" | "risks"> {
  return {
    targetAudience: [
      {
        name: TEENS,
        fit: Math.round(80 + r() * 16),
        why: "Fast head-to-head format and guests they already follow.",
      },
      {
        name: RAP,
        fit: Math.round(62 + r() * 25),
        why: "Artist guests and festival references; likely to clip it on TikTok.",
      },
      {
        name: YOUNG,
        fit: Math.round(50 + r() * 25),
        why: "Topic fits, but they skip long intros; a TikTok cut-down reaches them better.",
      },
    ],
    reactions: [
      {
        segment: TEENS,
        score: Math.round(60 + r() * 30),
        stayProbability: 98,
        quote: "Format de 10, îl dau mai departe.",
      },
      {
        segment: YOUNG,
        score: Math.round(25 + r() * 35),
        stayProbability: 95,
        quote: "Bun, dar aș tăia primele minute.",
      },
      {
        segment: OLDER,
        score: Math.round(-20 + r() * 30),
        stayProbability: 88,
        quote: "Nu e pentru mine, mă uit mai mult la ce face pe VOYO.",
      },
    ],
    gains: [
      {
        segment: "Guests’ own fans",
        size: "+15–40k subscribers",
        why: "Each guest brings an audience that rarely watched the channel before.",
      },
      {
        segment: "TikTok-only viewers",
        size: "+5–12k subscribers",
        why: "A strong 40-second cut sends them to the full episode.",
      },
    ],
    risks: [
      {
        segment: OLDER,
        size: "−1–3k followers",
        why: "Another pure entertainment piece; not driven by this clip alone.",
      },
    ],
  };
}

// HitLab example: the pilot of “Fugiți de acasă”, treated as an unlisted
// upload before release. Format facts (teams of two influencers race from
// point A to point Z through challenges, €10,000 prize) come from press
// coverage of the series; everything else is the model's prediction.
export const sellyPilotVideoId = "q1aFaVMpPJ0";
export const sellyPilotLink = `https://www.youtube.com/watch?v=${sellyPilotVideoId}`;
export const sellyPilotTitle =
  "PRIMA ZI, PRIMUL SCANDAL (Fugiti de Acasa: Ep. 1)";

export function sellyPilotPrediction(link = sellyPilotLink): SandboxResult {
  return {
    id: `pilot-${sellyPilotVideoId}-${Date.now()}`,
    link,
    title: sellyPilotTitle,
    createdAt: Date.now(),
    kind: "Series pilot · Unlisted",
    thumbnail: `https://i.ytimg.com/vi/${sellyPilotVideoId}/hqdefault.jpg`,
    premise:
      "Pilot of a new adventure reality series: teams of two influencers leave from the same start point and race to the finish through challenges along the way, with €10,000 for the winners. Episode 1 introduces the teams and ends day one with the first conflict.",
    score: 88,
    verdict:
      "Strong pilot. A competition format with familiar faces and a conflict in the first episode is exactly what pulls Selly’s audience into a series. Publish it as the start of a weekly run, not as a one-off: the scandal in the title will get the click, the teams will bring people back for episode 2.",
    predictedViews: [1_200_000, 2_600_000],
    targetAudience: [
      {
        name: TEENS,
        fit: 93,
        why: "Influencers they already follow, competition, and drama from day one; easiest series to binge after school.",
      },
      {
        name: YOUNG,
        fit: 81,
        why: "Reality-competition fans; will treat it like a homegrown travel race and pick a team to support.",
      },
      {
        name: RAP,
        fit: 58,
        why: "Interested if their favourite creators or artists are in a team; lower fit for the travel parts.",
      },
    ],
    reactions: [
      {
        segment: TEENS,
        score: 84,
        stayProbability: 99,
        quote: "Cine a făcut scandal?? Vreau episodul 2 acum.",
      },
      {
        segment: YOUNG,
        score: 63,
        stayProbability: 97,
        quote: "Seamănă cu Asia Express, dar cu influenceri. Mă uit.",
      },
      {
        segment: OLDER,
        score: 22,
        stayProbability: 93,
        quote: "Dacă e ca sezoanele de pe VOYO, mă uit și aici.",
      },
    ],
    gains: [
      {
        segment: "Fans of the participating influencers",
        size: "+40–90k subscribers over the season",
        why: "Every team brings its own audience; series viewers subscribe to not miss the next episode.",
      },
      {
        segment: "Reality-TV viewers (25–34)",
        size: "+10–25k subscribers",
        why: "A TV-style competition with a cash prize reaches people who don’t watch YouTube vlogs.",
      },
      {
        segment: "Brands & TV partners",
        size: "Sponsorship and licensing interest",
        why: "A season-long format with a predictable audience is easy to sponsor and could later be sold to a streaming platform.",
      },
    ],
    risks: [
      {
        segment: "Viewers tired of staged drama",
        size: "−2–5k followers",
        why: "If the ‘scandal’ in the title feels set up, part of the audience will call it fake in the comments.",
      },
      {
        segment: "Parents of younger viewers",
        size: "Reputation risk",
        why: "Arguments and strong language in a show watched by 14–17 year olds may revive the ‘bad example’ debate around the festival.",
      },
    ],
    perception: [
      {
        opinion:
          "“Finally a real show on Romanian YouTube.” Viewers compare it with TV formats and expect a full season.",
        share: 41,
        tone: "positive",
      },
      {
        opinion:
          "Team picks: the comments become a vote on favourites, while also predicting who goes home first.",
        share: 24,
        tone: "positive",
      },
      {
        opinion:
          "“The scandal is scripted.” Debate about how real the conflict is.",
        share: 17,
        tone: "mixed",
      },
      {
        opinion:
          "“It’s a copy of Asia Express.” Comparison with the TV format, mostly playful.",
        share: 11,
        tone: "mixed",
      },
      {
        opinion:
          "Concern about the example set for young viewers: arguments, language, money as the main motivation.",
        share: 7,
        tone: "negative",
      },
    ],
    impact: [
      {
        label: "Episode 2 return rate",
        value: "68–75%",
        detail:
          "Share of episode 1 viewers predicted to come back within a week; the cliffhanger is the main driver.",
      },
      {
        label: "Season views (10 episodes)",
        value: "12–20M",
        detail:
          "If release is weekly and drops no more than 25% per episode after episode 2.",
      },
      {
        label: "New subscribers",
        value: "+50–110k",
        detail:
          "The channel has been flat; a series is the most likely format to restart subscriber growth.",
      },
      {
        label: "Format value",
        value: "High",
        detail:
          "Repeatable each season with new teams; strong candidate for a TV or streaming partnership later.",
      },
    ],
    moments: [
      {
        time: "Cold open",
        note: "Start with a flash-forward to the scandal before the intro; it justifies the title in the first 10 seconds.",
        tone: "positive",
      },
      {
        time: "Team intros",
        note: "Longest risk of drop-off: keep each team under 40 seconds and give each one a clear ‘character’.",
        tone: "mixed",
      },
      {
        time: "First challenge",
        note: "Where viewers pick favourites: likely the most clipped segment on TikTok.",
        tone: "positive",
      },
      {
        time: "The scandal",
        note: "Will drive comments and shares; also where ‘it’s scripted’ and ‘bad example’ comments will cluster.",
        tone: "mixed",
      },
      {
        time: "End of day one",
        note: "End on an open question (who leaves, who wins the advantage) to push episode 2.",
        tone: "positive",
      },
    ],
    suggestions: [
      "Announce the release day for episode 2 on screen at the end and in a pinned comment.",
      "Show the €10,000 prize and the finish line early so new viewers understand the stakes.",
      "Cut 3–4 TikTok clips from the first challenge and the scandal, each ending with ‘episodul întreg pe YouTube’.",
      "Let both sides of the conflict explain themselves on camera to defuse ‘it’s scripted’ and ‘bad example’ reactions.",
      "Ask viewers to vote for their favourite team in the comments to build a habit from episode 1.",
    ],
  };
}
