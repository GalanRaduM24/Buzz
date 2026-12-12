// Selly (Andrei Șelaru). Public data collected from the web on 12 Dec 2026:
// vidIQ channel stats, ro.wikipedia, Webstock 2025 coverage, HypeAuditor and
// Romanian press on Beach, Please!. Audience shares, comment themes, sample
// comments and idea answers are simulated.
import type { Channel, CreatorOverview, Idea, Post } from "../types";
import type { Signal } from "../mockIdea";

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

export const sellyOverview = (): CreatorOverview => ({
  name: "Selly",
  description:
    "One of Romania’s best-known YouTubers, posting since 2012, and founder of the Beach, Please! festival.",
  mainAudience: [
    {
      name: "Teens 14–17",
      share: 38,
      growth: -2,
      detail: "Grew up with the sketches; comment the most.",
    },
    {
      name: "Young adults 18–25",
      share: 34,
      growth: 4,
      detail: "The core of the festival crowd.",
    },
    {
      name: "Hip-hop and trap fans",
      share: 15,
      growth: 6,
      detail: "Come for the guests and the line-ups.",
    },
  ],
  emergingAudience: [
    {
      name: "Summer travellers",
      share: 6,
      growth: 28,
      detail: "Slightly older; follow NIBIRU all summer.",
    },
    {
      name: "First-time voters",
      share: 4,
      growth: 19,
      detail: "Share the serious videos widely.",
    },
  ],
  conclusion:
    "Growth comes from one format, TESTUL POLIGRAF, while YouTube subscribers have barely moved since May. Safety at the festival is the main complaint, so answer it before 2027.",
  ideas: [
    {
      title: "A polygraph episode with guests picked by viewers",
      detail: "Joins your best format with what viewers ask for most.",
      idea: {
        title: "Voi alegeți cine vine la poligraf",
        text: "Viewers vote in the comments for the next two polygraph guests. The episode opens with the winning comment, then goes straight to the questions.",
      },
    },
    {
      title: "What changes at Beach, Please! 2027",
      detail: "Answers the biggest complaint in your own voice.",
      idea: {
        title: "Beach, Please! 2027: ce schimbăm",
        text: "A short video from NIBIRU about the new safety rules for minors at the festival: who can enter, who helps, and what parents should know.",
      },
    },
    {
      title: "Three TikTok clips from every episode",
      detail: "Viewers already ask for more short clips.",
      idea: {
        title: "Cele mai tari 3 momente de la poligraf",
        text: "Three short TikTok clips from each polygraph episode, posted on three days in a row. Each one ends with the link to the full episode.",
      },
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
      label: "Ziare.com: răspunsul lui Selly",
      url: "https://ziare.com/beach-please/selly-raspuns-critici-acord-parinti-1953666",
    },
    {
      label: "HypeAuditor: @selly",
      url: "https://hypeauditor.com/fr/instagram/selly/",
    },
  ],
  generatedAt: Date.now(),
});

const hour = 3600_000;
const at = (iso: string) => new Date(iso).getTime();

export const sellyPosts = (now = Date.now()): Post[] => [
  {
    id: "p-poligraf",
    platform: "youtube",
    title: "BIE vs. ALIN: TESTUL POLIGRAF",
    publishedAt: Math.min(at("2026-12-06T17:00:00+02:00"), now - 30 * hour),
    durationSec: 1860,
    views: 576_060,
    likes: 9_100,
    comments: 1_830,
    sentiment: { positive: 79, neutral: 15, negative: 6 },
    summary:
      "Viewers love the head-to-head format and already name the next guests.",
    keyMoments: [
      { time: "0:45", note: "First ‘FALS’ verdict: many stay to watch" },
      { time: "11:20", note: "Friendship question: most replayed" },
      {
        time: "27:40",
        note: "Final reveal: starts the ‘who’s next?’ comments",
      },
    ],
    themes: [
      {
        label: "Choosing the next guests",
        share: 36,
        sentiment: "positive",
        ask: true,
        comments: [
          { text: "urmatorul la poligraf sa fie Smiley!!", likes: 860 },
          { text: "faceti unul cu doi frati", likes: 312 },
        ],
      },
      {
        label: "The funniest questions",
        share: 28,
        sentiment: "positive",
        comments: [
          {
            text: "am ras 10 minute la intrebarea cu telefonul 😂",
            likes: 512,
          },
          { text: "fata lui cand a iesit FALS 😂", likes: 207 },
        ],
      },
      {
        label: "Is the polygraph real?",
        share: 9,
        sentiment: "mixed",
        comments: [
          { text: "e real aparatul sau e scenariu?", likes: 164 },
          { text: "cine citeste rezultatele, de fapt?", likes: 58 },
        ],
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
    summary: "Very high reach, but the comments are turning into a debate.",
    keyMoments: [
      { time: "0:03", note: "NIBIRU drone shot: strong positive reactions" },
      { time: "0:19", note: "Ticket date: questions about prices and age" },
    ],
    themes: [
      {
        label: "Safety of minors at the festival",
        share: 29,
        sentiment: "negative",
        comments: [
          {
            text: "prea multi minori la festival, cine raspunde daca se intampla ceva?",
            likes: 690,
          },
          {
            text: "sunt mama unui elev de clasa a 9-a. ce reguli aveti anul asta?",
            likes: 402,
          },
        ],
      },
      {
        label: "Can’t wait for 2027",
        share: 41,
        sentiment: "positive",
        comments: [
          {
            text: "nibiru a fost cea mai tare vara, abia astept 2027",
            likes: 403,
          },
          { text: "deja strangem bani cu gasca 🔥", likes: 188 },
        ],
      },
      {
        label: "Ticket and resort prices",
        share: 14,
        sentiment: "negative",
        comments: [
          {
            text: "preturile la NIBIRU au fost prea mari pentru un liceean",
            likes: 388,
          },
          { text: "puneti si bilete pentru elevi", likes: 141 },
        ],
      },
    ],
    flag: "29% of comments ask who answers for the safety of minors.",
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
    summary: "Solid reach, but a quarter of comments say it feels like an ad.",
    keyMoments: [
      { time: "0:30", note: "First app mention: early drop-off" },
      { time: "6:10", note: "Story about his first income: viewers come back" },
    ],
    themes: [
      {
        label: "Feels like an ad",
        share: 24,
        sentiment: "negative",
        comments: [
          {
            text: "iar reclama... mai multe clipuri normale va rog",
            likes: 245,
          },
          { text: "am crezut ca e episod nou, nu promo", likes: 119 },
        ],
      },
      {
        label: "Useful money tips",
        share: 21,
        sentiment: "positive",
        comments: [
          { text: "chiar am invatat ceva despre economii", likes: 96 },
          { text: "partea cu primul salariu a fost sincera", likes: 71 },
        ],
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
    summary: "The clip sends viewers to the full episode on YouTube.",
    keyMoments: [
      {
        time: "0:02",
        note: "Starts on the verdict: almost nobody swipes away",
      },
    ],
    themes: [
      {
        label: "More short clips",
        share: 31,
        sentiment: "positive",
        ask: true,
        comments: [
          { text: "mai pune clipuri din asta", likes: 530 },
          { text: "vreau si momentul cu fratele lui", likes: 174 },
        ],
      },
      {
        label: "Where is the full episode?",
        share: 18,
        sentiment: "mixed",
        ask: true,
        comments: [
          { text: "link la episodul intreg?", likes: 233 },
          { text: "cum se numeste episodul pe youtube?", likes: 61 },
        ],
      },
    ],
  },
  {
    id: "p-melek",
    platform: "youtube",
    title: "MELEK vs. MELEK: TESTUL POLIGRAF",
    publishedAt: at("2026-04-08T17:00:00+03:00"),
    durationSec: 1980,
    views: 3_190_000,
    likes: 61_000,
    comments: 9_800,
    sentiment: { positive: 84, neutral: 12, negative: 4 },
    summary:
      "The year’s breakout, with 7 times the usual views. Use it as the benchmark.",
    keyMoments: [
      { time: "1:10", note: "The twins sit down: a hook nobody else has" },
      { time: "18:30", note: "Most clipped moment on TikTok" },
    ],
    themes: [
      {
        label: "The polygraph format",
        share: 38,
        sentiment: "positive",
        comments: [
          { text: "cel mai bun format de pe youtube romanesc 🔥", likes: 1240 },
          { text: "l-am vazut de trei ori", likes: 655 },
        ],
      },
    ],
  },
];

const festival = /festival|beach|nibiru/i;
const safety = /safe|siguran|\bminor|parent|părin|parin/i;

export const sellySignals: Signal[] = [
  {
    when: /poli(graf|graph)|lie detector|minciun/i,
    points: 14,
    who: "Teens 14–17",
    why: "The polygraph is the format they praise most.",
    theme: "The polygraph format",
    opinion: "“Another polygraph, finally.” It is why many come back.",
    tone: "positive",
  },
  {
    when: /\bvot(e|es|ed|ing|ați|ati|ează)?\b|guests?\b|invita[tț]|pick|choose|aleg/i,
    points: 13,
    who: "Your most active commenters",
    why: "They keep asking to choose who comes next.",
    theme: "Choosing the next guests",
    opinion: "The comments become a vote on favourites.",
    tone: "positive",
  },
  {
    when: /\brac(e|es|ing)\b|compet|challenge|prize|\bteams?\b|echip|curs[aă]|€|premiu/i,
    points: 12,
    who: "Young adults 18–25",
    why: "A competition gives them a team to follow.",
    opinion: "“Finally a real show on Romanian YouTube.”",
    tone: "positive",
  },
  {
    when: /tiktok|\bshorts\b|\bclips?\b|clipuri/i,
    points: 8,
    who: "TikTok followers",
    why: "They ask for more short clips.",
    theme: "More short clips",
    opinion: "“Where is the full episode?” Clips send people to YouTube.",
    tone: "positive",
  },
  {
    when: festival,
    points: 8,
    who: "The festival crowd",
    why: "The 2027 edition already excites them.",
    theme: "Can’t wait for 2027",
    opinion: "“Can’t wait for next summer.”",
    tone: "positive",
  },
  {
    when: safety,
    points: 12,
    who: "Parents and older followers",
    why: "It answers the question they ask most.",
    theme: "Safety of minors at the festival",
    opinion: "“At last, a straight answer.”",
    tone: "positive",
  },
  {
    when: /money|\bbani|econom|saving|budget|salar/i,
    points: 5,
    who: "Viewers who want practical tips",
    why: "They liked the honest money advice.",
    theme: "Useful money tips",
    opinion: "“I actually learned something.”",
    tone: "positive",
  },
  {
    when: /\bads?\b|sponsor|\bbank|banc|\bapp\b|aplica[tț]i|reclam|promo/i,
    points: -14,
    who: "Viewers tired of ads",
    why: "A quarter of comments said your bank video felt like an ad.",
    theme: "Feels like an ad",
    improve:
      "Say it is sponsored in the first 10 seconds, and show why you use it.",
    opinion: "“Another ad.” Some stop at the first mention.",
    tone: "negative",
  },
  {
    when: festival,
    unless: safety,
    points: -14,
    who: "Parents and older followers",
    why: "They ask about the safety of minors, and the idea does not say.",
    theme: "Safety of minors at the festival",
    improve: "Say in the first 20 seconds what changes for minors.",
    opinion: "“Who answers if something happens?”",
    tone: "negative",
  },
  {
    when: /scandal|drama|\bfight|conflict|ceart/i,
    points: -10,
    who: "Viewers tired of staged drama",
    why: "They may call the scandal fake.",
    theme: "Is the polygraph real?",
    improve: "Take “scandal” out of the title and let both sides explain.",
    opinion: "“It’s scripted.” A debate about how real it is.",
    tone: "mixed",
  },
  {
    when: /ticket|bilet|\bprices?\b|pre[tț]uri/i,
    points: -6,
    who: "Students on a small budget",
    why: "They already find the festival expensive.",
    theme: "Ticket and resort prices",
    improve: "Mention one option a student can afford.",
    opinion: "“Too expensive for a high-school student.”",
    tone: "negative",
  },
  {
    when: safety,
    points: -3,
    who: "Viewers who come for fun",
    why: "Some will find it too serious.",
    improve: "Open with one strong festival shot, then the rules.",
    opinion: "“Interesting, but I prefer the shows.”",
    tone: "mixed",
  },
];

// “Fugiți de acasă”: the format facts come from press coverage of the series.
const still = (n: number) => `https://i.ytimg.com/vi/q1aFaVMpPJ0/hq${n}.jpg`;
export const sellyVersions: Idea[] = [
  {
    title: "Prima zi, primul scandal",
    text: "Pilot of a travel race: teams of two influencers compete for €10,000. The episode opens with the first scandal between two teams.",
    thumbnail: still(1),
  },
  {
    title: "Voi alegeți echipele: cursa de 10.000 €",
    text: "Pilot of a travel race for €10,000. Before each episode, viewers vote in the comments for the teams and for the next challenge.",
    thumbnail: still(2),
  },
  {
    title: "Cursa de 10.000 €, plătită cu o aplicație",
    text: "Pilot of a travel race for €10,000. A bank app sponsors the series, and the teams pay for every challenge with it.",
    thumbnail: still(3),
  },
];
