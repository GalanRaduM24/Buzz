// Selly (Andrei Șelaru). Public data collected from the web on 12 Dec 2026:
// vidIQ channel stats, ro.wikipedia, Webstock 2025 coverage, HypeAuditor,
// Romanian press on Beach, Please! and his civic videos. Audience shares,
// comment themes and the live comment stream are model estimates.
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

/** Public follower counts (YouTube: vidIQ 12 Dec 2026; Instagram: HypeAuditor;
 *  TikTok and Facebook: Webstock 2025 coverage). */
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

// YouTube views gained per month, 2026 (vidIQ monthly history).
const youtubeMonthlyViews = [
  { month: "Jun", youtube: 18_260_000 },
  { month: "Jul", youtube: 13_530_000 },
  { month: "Aug", youtube: 11_730_000 },
  { month: "Sep", youtube: 5_890_000 },
  { month: "Oct", youtube: 5_920_000 },
  { month: "Nov", youtube: 9_595_065 },
];

export function sellyOverview(channels: Channel[]): CreatorOverview {
  const total = channels.reduce((s, c) => s + c.followers, 0);
  return {
    name: "Selly",
    description:
      "Andrei Șelaru (born 28 February 2001, Craiova) is one of Romania’s best-known YouTubers, posting since December 2012. He grew up on comedy sketch series such as “Tipuri de profesori” and “Dacă Google ar fi om”, formed the group 5GANG in 2017 and starred in the films “5GANG: Un altfel de Crăciun” (2019) and “Buzz House: The Movie” (2024). Today his channel is driven by formats like TESTUL POLIGRAF, and he is the founder and sole shareholder of Beach, Please!, the urban music festival in Costinești that opened the NIBIRU resort in July 2026. Webstock named him the most-followed public person in Romania for the second year running in 2025, with more than 8.5 million followers across platforms.",
    tags: [
      "Entertainment & formats",
      "TESTUL POLIGRAF",
      "Beach, Please! founder",
      "Romanian",
      "Since 2012",
    ],
    totalFollowers: total,
    asOf: "12 Dec 2026",
    viewsNote:
      "YouTube views gained per month (vidIQ). Instagram and TikTok do not publish monthly view totals.",
    mainAudience: [
      {
        name: "Teens 14–17",
        share: 38,
        growth: -2,
        detail:
          "The audience that grew up with the channel’s sketches and 5GANG; watches YouTube formats and TikTok clips, comments the most.",
        platforms: ["youtube", "tiktok"],
      },
      {
        name: "Young adults 18–25",
        share: 34,
        growth: 4,
        detail:
          "Core of the Beach, Please! crowd (Selly put minors at about 20% of festival attendees, the rest mostly 18–25); follows Instagram for festival news.",
        platforms: ["instagram", "youtube"],
      },
      {
        name: "Romanian hip-hop & trap fans",
        share: 15,
        growth: 6,
        detail:
          "Come for the guests on TESTUL POLIGRAF and the festival line-ups; share clips featuring artists.",
        platforms: ["tiktok", "instagram"],
      },
    ],
    emergingAudience: [
      {
        name: "Summer & seaside travellers (NIBIRU)",
        share: 6,
        growth: 28,
        detail:
          "NIBIRU stays open all summer, not just for the festival: a new, slightly older audience that follows for resort and travel content.",
        platforms: ["instagram"],
      },
      {
        name: "First-time voters & civic-minded youth",
        share: 4,
        growth: 19,
        detail:
          "Reached by his calls to vote in 2024–2025 and his long-running criticism of the education system; share these videos well beyond his usual audience.",
        platforms: ["youtube", "instagram"],
      },
    ],
    discussions: [
      {
        title: "TESTUL POLIGRAF is the channel’s engine",
        summary:
          "“MELEK vs. MELEK” (Apr 2026) reached 3.19M views, 7.1× the channel’s usual performance, and “Bogdan IBM vs. Danu” is the all-time top video with 3.95M. The latest episode, “BIE vs. ALIN” (6 Dec), passed 576K in under a week.",
        sentiment: "positive",
        sources: ["vidIQ channel stats"],
      },
      {
        title: "Beach, Please! 2026: biggest edition, opened NIBIRU",
        summary:
          "Fifth edition, 8–12 July 2026 in Costinești, with Playboi Carti, Future, Yeat, Don Toliver, Tyla and Quavo. Praised for scale; the press also reported many medical interventions, fines and nine criminal cases.",
        sentiment: "mixed",
        sources: ["Zile și Nopți", "iConcert", "Bugetul.ro"],
      },
      {
        title: "Safety and minors after the 2025 edition",
        summary:
          "A teenager was badly hurt after jumping from the stage when urged by Destroy Loney; Selly called it irresponsible and said the artist would not be invited again. Explicit lyrics and parental waivers were debated widely.",
        sentiment: "negative",
        sources: ["Ziare.com", "Playtech", "DailyBusiness"],
      },
      {
        title: "Most-followed public person in Romania",
        summary:
          "Named at Webstock 2025 for the second year running, with 8.5M+ followers across YouTube, Instagram, TikTok and Facebook.",
        sentiment: "positive",
        sources: ["G4Media", "Zile și Nopți"],
      },
      {
        title: "Civic voice: voting and education",
        summary:
          "Urged young people to vote, and to inform themselves first, in the 2024 and 2025 elections; has criticised the education system since 2020, including a speech at the European Parliament. Praised by many, attacked by others.",
        sentiment: "mixed",
        sources: ["Digi24", "Euronews", "Adevărul", "EVZ"],
      },
    ],
    views: youtubeMonthlyViews,
    conclusion:
      "Selly’s reach is huge and stable, but the YouTube channel has stopped growing: subscribers moved only from 3.91M to 3.95M since May, with zero net gain in August–October, and monthly views fell from 18M in June to under 6M in September before recovering to 9.6M in November. Growth now comes in spikes from one format, TESTUL POLIGRAF, while daily volume is high (61 videos in the last 28 days). Beach, Please! has become the bigger brand and brings a young-adult audience, but it also carries the main reputational risk: safety and minors are the most negative conversation about him. The best path is to build around the formats that spike, turn festival fans into year-round viewers, and get ahead of safety questions before 2027.",
    tips: [
      {
        title: "Make TESTUL POLIGRAF a fixed weekly slot",
        detail:
          "It produces the outliers (3.19M, 3.95M). A predictable day and a public guest wishlist turn one-off spikes into a habit.",
        priority: "high",
      },
      {
        title: "Fewer, stronger uploads",
        detail:
          "61 videos in 28 days at ~324K views/day: cut the weakest daily uploads and put that effort into formats that reach 500K+.",
        priority: "high",
      },
      {
        title: "Lead the safety conversation before Beach, Please! 2027",
        detail:
          "Publish the measures for minors and crowd safety early, in your own voice, instead of reacting after incidents.",
        priority: "high",
      },
      {
        title: "Off-season festival content",
        detail:
          "Line-up hints, behind-the-scenes from NIBIRU and artist episodes in winter keep the 18–25 festival crowd subscribed all year.",
        priority: "medium",
      },
      {
        title: "Keep civic videos rare and well-sourced",
        detail:
          "They reach new audiences and build trust; spacing them out keeps them credible and avoids fatigue.",
        priority: "low",
      },
    ],
    sources: [
      {
        label: "vidIQ: @selly",
        url: "https://vidiq.com/youtube-stats/channel/@selly/",
      },
      {
        label: "Wikipedia: Andrei Șelaru",
        url: "https://ro.wikipedia.org/wiki/Andrei_%C8%98elaru",
      },
      {
        label: "Zile și Nopți: Webstock 2025",
        url: "https://zilesinopti.ro/2025/10/17/selly-cea-mai-urmarita-persoana-publica/",
      },
      {
        label: "Zile și Nopți: Beach, Please! 2026",
        url: "https://zilesinopti.ro/2026/07/07/start-beach-please-2026/",
      },
      {
        label: "Bugetul.ro: amenzi și dosare",
        url: "https://www.bugetul.ro/motivul-pentru-care-a-curs-cu-amenzi-la-beach-please-s-au-facut-si-9-dosare-476807/",
      },
      {
        label: "Ziare.com: răspunsul lui Selly",
        url: "https://ziare.com/beach-please/selly-raspuns-critici-acord-parinti-1953666",
      },
      {
        label: "Digi24: apel la vot",
        url: "https://www.digi24.ro/alegeri-prezidentiale-2024/selly-incurajeaza-tinerii-sa-mearga-la-vot-ganditi-va-la-viitorul-vostru-are-insa-si-un-avertisment-nu-va-faceti-mari-sperante-3017851",
      },
      {
        label: "HypeAuditor: @selly",
        url: "https://hypeauditor.com/fr/instagram/selly/",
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
      text: "cel mai bun format de pe youtube romanesc 🔥",
      sentiment: "positive",
      likes: 1240,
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
      text: "nibiru a fost cea mai tare vara, abia astept 2027",
      sentiment: "positive",
      likes: 403,
    },
  ],
  neutral: [
    {
      author: "vlad.cj",
      text: "cand se anunta line-up-ul pentru 2027?",
      sentiment: "mixed",
      likes: 97,
    },
    {
      author: "bianca.r",
      text: "unde se filmeaza poligraful?",
      sentiment: "mixed",
      likes: 31,
    },
  ],
  negative: [
    {
      author: "mihai_tm",
      text: "prea multi minori la festival, cine raspunde daca se intampla ceva?",
      sentiment: "negative",
      likes: 690,
    },
    {
      author: "elena.p",
      text: "iar reclama... mai multe clipuri normale va rog",
      sentiment: "negative",
      likes: 245,
    },
    {
      author: "cosmin.is",
      text: "preturile la NIBIRU au fost prea mari pentru un liceean",
      sentiment: "negative",
      likes: 388,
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
        "Strong episode: 576K views in under six days and 1.25× the channel’s usual performance. Viewers love the head-to-head format and are already nominating the next guests.",
      keyMoments: [
        {
          time: "0:45",
          note: "Cold open with the first ‘FALS’ verdict: retention spike",
        },
        {
          time: "11:20",
          note: "Question about their friendship: most replayed segment",
        },
        { time: "27:40", note: "Final reveal: drives ‘who’s next?’ comments" },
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
          share: 28,
          sentiment: "positive",
          example: "am ras 10 minute la intrebarea cu telefonul",
        },
        {
          label: "Is the polygraph real?",
          share: 9,
          sentiment: "mixed",
          example: "e real aparatul sau e scenariu?",
        },
      ],
    },
    {
      id: "p-accent",
      platform: "instagram",
      title: "Beach, Please! 2027: primele detalii",
      publishedAt: now - 7 * hour,
      durationSec: 34,
      views: 1_240_000,
      likes: 96_000,
      comments: 4_870,
      sentiment: { positive: 49, neutral: 13, negative: 38 },
      viewsTimeline: [
        210_000, 260_000, 230_000, 180_000, 140_000, 120_000, 100_000,
      ],
      summary:
        "Very high reach, but the comment section is turning into a debate about safety and minors. The most-liked comments reference the 2025 stage-jump incident and the criminal cases reported after 2026.",
      keyMoments: [
        { time: "0:03", note: "NIBIRU drone shot: strong positive reactions" },
        {
          time: "0:19",
          note: "‘Bilete de la 1 ianuarie’: questions about prices and age limits",
        },
      ],
      themes: [
        {
          label: "Safety & minors at the festival",
          share: 29,
          sentiment: "negative",
          example:
            "prea multi minori la festival, cine raspunde daca se intampla ceva?",
        },
        {
          label: "Hype for 2027",
          share: 41,
          sentiment: "positive",
          example: "nibiru a fost cea mai tare vara, abia astept 2027",
        },
        {
          label: "Ticket and resort prices",
          share: 14,
          sentiment: "negative",
          example: "preturile la NIBIRU au fost prea mari pentru un liceean",
        },
      ],
      flag: "Concern pattern: 29% of comments are parents and older followers asking about minors’ safety; 4 of the top 5 most-liked comments are on this topic.",
      escalateTo: 44,
    },
    {
      id: "p-sponsor",
      platform: "youtube",
      title: "Cum îmi gestionez banii (aplicația băncii)",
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
        "Solid reach on the day it went up (the channel’s best day of the month), but a quarter of comments are about it feeling like an ad.",
      keyMoments: [
        { time: "0:30", note: "First on-screen app mention: early drop-off" },
        {
          time: "6:10",
          note: "Personal story about his first income: retention recovers",
        },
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
        "The short is outperforming the full episode’s first day and sends viewers to YouTube. Comments ask for the full episode link and for more cut-downs.",
      keyMoments: [
        { time: "0:02", note: "Starts on the verdict: almost no swipe-away" },
      ],
      themes: [
        {
          label: "Asking for part two / more clips",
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
        "The year’s breakout (7.1× the usual performance) and still pulling views eight months later. Use it as the benchmark for new episodes.",
      keyMoments: [
        { time: "1:10", note: "Setup of the twin format: unique hook" },
        { time: "18:30", note: "Most clipped moment on TikTok" },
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
    title: "Un an de NIBIRU: behind the scenes",
    durationSec: 58,
    views: 0,
    likes: 0,
    comments: 0,
    sentiment: { positive: 70, neutral: 22, negative: 8 },
    viewsTimeline: [0],
    summary: "Just published. Early signal is collecting.",
    keyMoments: [{ time: "0:15", note: "Construction timelapse" }],
    themes: [
      {
        label: "Hype for 2027",
        share: 44,
        sentiment: "positive",
        example: "abia astept vara",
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
    segment: "Teens 14–17",
    engagement: 97,
  },
  {
    id: "s-f2",
    name: "Rareș",
    handle: "rares.bv",
    platform: "tiktok",
    segment: "Young adults 18–25",
    engagement: 93,
  },
  {
    id: "s-f3",
    name: "Diana",
    handle: "dianaa.m",
    platform: "instagram",
    segment: "Young adults 18–25",
    engagement: 90,
  },
  {
    id: "s-f4",
    name: "Andrei",
    handle: "andrei.ct",
    platform: "tiktok",
    segment: "Romanian hip-hop & trap fans",
    engagement: 86,
  },
  {
    id: "s-f5",
    name: "Vlad",
    handle: "vlad.cj",
    platform: "instagram",
    segment: "Summer & seaside travellers (NIBIRU)",
    engagement: 81,
  },
  {
    id: "s-f6",
    name: "Bianca",
    handle: "bianca.r",
    platform: "youtube",
    segment: "Teens 14–17",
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
    text: "Nu e pentru mine, prefer vlogurile de la festival.",
    wouldShare: false,
  },
];

export function sellySandboxAudience(
  r: () => number,
): Pick<SandboxResult, "targetAudience" | "reactions" | "gains" | "risks"> {
  return {
    targetAudience: [
      {
        name: "Teens 14–17",
        fit: Math.round(80 + r() * 16),
        why: "Fast head-to-head format and guests they already follow.",
      },
      {
        name: "Romanian hip-hop & trap fans",
        fit: Math.round(62 + r() * 25),
        why: "Artist guests and festival references; likely to clip it on TikTok.",
      },
      {
        name: "Young adults 18–25",
        fit: Math.round(50 + r() * 25),
        why: "Topic fits, but they skip long intros; a TikTok cut-down reaches them better.",
      },
    ],
    reactions: [
      {
        segment: "Teens 14–17",
        score: Math.round(60 + r() * 30),
        stayProbability: 98,
        quote: "Format de 10, îl dau mai departe.",
      },
      {
        segment: "Young adults 18–25",
        score: Math.round(25 + r() * 35),
        stayProbability: 95,
        quote: "Bun, dar aș tăia primele minute.",
      },
      {
        segment: "First-time voters & civic-minded youth",
        score: Math.round(-20 + r() * 30),
        stayProbability: 88,
        quote: "Prefer când vorbește despre lucruri serioase.",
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
        segment: "Civic-minded viewers",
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
        name: "Teens 14–17",
        fit: 93,
        why: "Influencers they already follow, competition, and drama from day one; easiest series to binge after school.",
      },
      {
        name: "Young adults 18–25",
        fit: 81,
        why: "Reality-competition fans; will treat it like a homegrown travel race and pick a team to support.",
      },
      {
        name: "Romanian hip-hop & trap fans",
        fit: 58,
        why: "Interested if their favourite creators or artists are in a team; lower fit for the travel parts.",
      },
    ],
    reactions: [
      {
        segment: "Teens 14–17",
        score: 84,
        stayProbability: 99,
        quote: "Cine a făcut scandal?? Vreau episodul 2 acum.",
      },
      {
        segment: "Young adults 18–25",
        score: 63,
        stayProbability: 97,
        quote: "Seamănă cu Asia Express, dar cu influenceri. Mă uit.",
      },
      {
        segment: "First-time voters & civic-minded youth",
        score: 12,
        stayProbability: 92,
        quote: "Ok ca divertisment, dar prefer când face conținut serios.",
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
        why: "Arguments and strong language in a show watched by 14–17 year olds may revive the ‘bad example’ debate around Beach, Please!.",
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
