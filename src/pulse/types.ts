// Internet Pulse contract (mirrors server/pulse/index.mjs).

export interface PulseLocale {
  /** ISO 639-1 language, e.g. "ro". */
  language: string;
  /** ISO 3166-1 alpha-2 country, e.g. "RO". */
  country: string;
}

/** Everything Internet Pulse needs about a talent. Any talent source
 *  (session channels today, Global Records roster / persisted profiles
 *  later) maps into this shape; the module never looks a talent up itself. */
export interface TalentContext {
  /** Stable id; scans and preferences are keyed by it. */
  id: string;
  /** Public name used to search coverage. */
  name: string;
  /** Other public names (legal name, stage name variants). Max 4. */
  aliases?: string[];
  /** e.g. "artist", "creator", "band". */
  kind?: string;
  /** One or two sentences used to tell this talent apart from namesakes. */
  description?: string;
  /** Disambiguating context terms (genre, label, projects). Max 8. */
  keywords?: string[];
  /** Namesakes excluded from news search (e.g. "Selly Oak"). Max 6. */
  excludeTerms?: string[];
  /** Verified home market; the default news market for the scan. */
  locale?: PulseLocale;
  /** Verified Wikipedia article; otherwise matched by name and flagged. */
  wikipedia?: { lang: string; title: string };
  channels?: { platform: string; handle: string; url: string }[];
}

export type SignalCategory =
  | "emerging_trend"
  | "public_discussion"
  | "mention"
  | "sentiment_shift"
  | "reputation_risk"
  | "content_opportunity"
  | "cultural_event"
  | "momentum"
  | "strategic_opportunity";

export interface PulseMention {
  id: string;
  origin: "google_news";
  title: string;
  url: string;
  publisher: string;
  publishedAt: string;
  locale: string;
  /** Observed: aliases, keywords or verified handles that tie the record to
   *  the talent ("context search" = found by a context-qualified query). */
  match: { context: string[] };
  /** AI reading of the headline; absent when interpretation is off. */
  ai?: {
    relevant: boolean;
    stance: "positive" | "neutral" | "negative" | "unclear";
    topic: string;
  };
}

export interface PulseSignal {
  id: string;
  title: string;
  category: SignalCategory;
  polarity: "opportunity" | "risk" | "neutral";
  interpretation: string;
  relevance: "high" | "medium" | "low";
  relevanceReason: string;
  evidenceIds: string[];
  action: string;
  priority: "now" | "soon" | "watch";
}

export interface PulseSource {
  id: "google_news" | "wikipedia_pageviews" | "gdelt_tone";
  label: string;
  status: "ok" | "empty" | "error";
  detail: string;
  url: string | null;
}

export interface PulseScan {
  talent: { id: string; name: string };
  market: PulseLocale;
  generatedAt: string;
  sources: PulseSource[];
  mentions: PulseMention[];
  series: {
    attention: {
      article: string;
      lang: string;
      url: string;
      confirmed: boolean;
      points: { date: string; views: number }[];
    } | null;
    coverage: {
      filtered: boolean;
      capped: boolean;
      points: { week: string; count: number }[];
    };
    tone: { points: { date: string; tone: number }[] } | null;
  };
  metrics: {
    attention7d: number | null;
    attentionPrev7d: number | null;
    coverage7d: number | null;
    coveragePrev7d: number | null;
    tone14d: number | null;
    tonePrev14d: number | null;
  };
  interpretation: {
    provider: string;
    model: string;
    generatedAt: string;
    summary: string;
    signals: PulseSignal[];
    limitations: string[];
  } | null;
  warnings: string[];
}
