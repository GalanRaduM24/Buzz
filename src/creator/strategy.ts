// Studio Intelligence contract (mirrors server/studio/strategy.mjs).
export type Basis = "observed" | "judgment" | "hypothesis";
type At = number | null;

export interface StudioStrategy {
  verdict: {
    label: "publish" | "revise" | "rethink";
    /** AI assessment of readiness, 0-100. Not a measurement. */
    aiScore: number;
    headline: string;
  };
  executiveAssessment: string;
  talentFit: { assessment: string; evidence: string };
  strengths: {
    point: string;
    evidence: string;
    startSeconds: At;
    basis: Basis;
  }[];
  weaknesses: {
    point: string;
    evidence: string;
    startSeconds: At;
    basis: Basis;
  }[];
  recommendations: {
    priority: "high" | "medium" | "low";
    action: string;
    whyForThisTalent: string;
    basis: Basis;
  }[];
  suggestedEdits: {
    startSeconds: At;
    endSeconds: At;
    edit: string;
    reason: string;
  }[];
  alternativeHooks: { hook: string; rationale: string }[];
  experiments: {
    name: string;
    hypothesis: string;
    setup: string;
    successMetric: string;
  }[];
  metricsToMonitor: { metric: string; why: string; window: string }[];
  limitations: string[];
  meta?: { provider: string; model: string; generatedAt: string };
}

/** Optional pieces a live Studio job can add to the Gemini output. */
export interface StudioExtras {
  strategy?: StudioStrategy;
  strategyError?: string;
}

/** Signals the Internet Pulse view already loaded, keyed by talent id. */
export interface PulseHint {
  title: string;
  category: string;
  polarity: string;
  interpretation: string;
  action: string;
}
export const recentPulse = new Map<string, PulseHint[]>();

const originLabel = {
  live_capture: "Live capture",
  soundtrack_or_overlay: "Soundtrack or overlay",
  voiceover: "Voice-over",
  mixed: "Mixed sources",
  undetermined: "Undetermined",
  no_audio: "No audio",
} as const;
/** Audio origin is an inference, kept apart from what is audible. */
export function audioOrigin(
  p?: NonNullable<
    import("./types").SandboxAnalysis["media"]
  >["audioProvenance"],
) {
  return p
    ? `${originLabel[p.origin]} (inferred, ${p.confidence} confidence) — ${p.evidence}`
    : "Not assessed in this analysis: whether the audio is live or a soundtrack is unknown.";
}
