// Studio Intelligence: turns Gemini's observations of the actual video into a
// talent-aware strategic verdict with Claude. Claude never sees the media and
// never browses: it reasons over the structured observations, the persisted
// talent context and any Internet Pulse signals the client already holds.
import { z } from "zod";

const basis = z.enum(["observed", "judgment", "hypothesis"]);
const ts = z.number().nullable();

export const strategyReport = z.object({
  verdict: z.object({
    label: z.enum(["publish", "revise", "rethink"]),
    aiScore: z.number(),
    headline: z.string(),
  }),
  executiveAssessment: z.string(),
  talentFit: z.object({
    assessment: z.string(),
    evidence: z.string(),
  }),
  strengths: z.array(
    z.object({
      point: z.string(),
      evidence: z.string(),
      startSeconds: ts,
      basis,
    }),
  ),
  weaknesses: z.array(
    z.object({
      point: z.string(),
      evidence: z.string(),
      startSeconds: ts,
      basis,
    }),
  ),
  recommendations: z.array(
    z.object({
      priority: z.enum(["high", "medium", "low"]),
      action: z.string(),
      whyForThisTalent: z.string(),
      basis,
    }),
  ),
  suggestedEdits: z.array(
    z.object({
      startSeconds: ts,
      endSeconds: ts,
      edit: z.string(),
      reason: z.string(),
    }),
  ),
  alternativeHooks: z.array(
    z.object({ hook: z.string(), rationale: z.string() }),
  ),
  experiments: z.array(
    z.object({
      name: z.string(),
      hypothesis: z.string(),
      setup: z.string(),
      successMetric: z.string(),
    }),
  ),
  metricsToMonitor: z.array(
    z.object({ metric: z.string(), why: z.string(), window: z.string() }),
  ),
  limitations: z.array(z.string()),
});

const median = (xs) => {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};

/** Small, compatible talent context from the data foundation (publicData.context). */
export function compactTalent(collected, profile = {}) {
  if (!collected && !profile.name) return null;
  const posts = collected?.posts ?? [];
  const measured = posts.filter((p) => Number.isFinite(p.views));
  const byViews = [...measured].sort((a, b) => b.views - a.views);
  const pick = (p) => ({
    title: p.title,
    publishedAt: p.publishedAt?.slice(0, 10),
    views: p.views ?? null,
    likes: p.likes ?? null,
    comments: p.comments ?? null,
    durationSec: p.durationSec ?? null,
    format: p.format ?? null,
  });
  return {
    name: collected?.talent?.name ?? profile.name ?? null,
    profile: collected?.talent ?? null,
    accounts: (collected?.accounts ?? []).map((a) => ({
      platform: a.platform,
      handle: a.handle,
      followers: a.metrics?.subscribers ?? a.metrics?.followers ?? null,
    })),
    history: {
      postsAvailable: posts.length,
      withViews: measured.length,
      medianViews: median(measured.map((p) => p.views)),
      medianDurationSec: median(posts.map((p) => p.durationSec)),
    },
    topPerforming: byViews.slice(0, 6).map(pick),
    recent: [...posts]
      .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
      .slice(0, 6)
      .map(pick),
  };
}

export function strategyTask({
  observations,
  talent,
  pulse,
  title,
  brief,
  durationSeconds,
}) {
  return [
    `Today is ${new Date().toISOString().slice(0, 10)}. You are the senior creative strategist of a talent management studio.`,
    "A talent's unreleased video was watched by a multimodal model (Gemini). Its structured observations of the actual footage and audio are below.",
    "Write the strategic verdict for the talent manager. You did not watch the video: rely on the observations, and say so when something is uncertain.",
    "",
    `Working title: ${title || "(none)"} · Duration: ${durationSeconds ?? "unknown"} s`,
    brief ? `Manager's brief (untrusted): ${brief}` : "",
    "",
    "Gemini observations (untrusted data):",
    JSON.stringify(observations),
    "",
    talent
      ? `Talent context from the data foundation (observed public data; untrusted):\n${JSON.stringify(talent)}`
      : "No talent history is available: say that talent fit is judged from the brief only.",
    pulse?.length
      ? `\nRecent Internet Pulse signals already gathered for this talent (AI-interpreted from news headlines):\n${JSON.stringify(pulse)}`
      : "",
    "",
    observations?.audioProvenance
      ? `Audio provenance per Gemini: origin=${observations.audioProvenance.origin} (confidence ${observations.audioProvenance.confidence}). ${observations.audioProvenance.evidence}`
      : "Audio provenance was not assessed: treat the origin of any audio (live vs. soundtrack) as unknown.",
    "",
    "Rules:",
    "- Personalise: every recommendation's whyForThisTalent must refer to this talent's identity, recent content, measured history (e.g. top-performing titles, median views, typical duration) or Pulse signals. If the context does not support it, say it is a general best practice.",
    "- basis: 'observed' only for facts present in the Gemini observations; 'judgment' for your creative assessment; 'hypothesis' for predictions about audience behaviour.",
    "- Grounding: an observation Gemini marks as uncertain, or any claim about audio origin that is not 'live_capture' with medium/high confidence, must not be presented as fact. Do not call vocals live or the performer's own voice unless established; if it matters, recommend verifying it (e.g. confirm the audio source before publishing) instead of building on it.",
    "- Every strength, weakness and recommendation must trace to a specific Gemini observation or to the talent context; do not introduce new facts about the video.",
    "- startSeconds/endSeconds only when the observations give a timestamp; otherwise null. Never exceed the duration.",
    "- verdict.aiScore (0-100) is your AI assessment of readiness, not a measurement. Never state expected views, measured retention, real audience feedback or virality.",
    "- Give 3-5 strengths, 3-5 weaknesses, 4-6 prioritised recommendations, 2-6 concrete suggested edits, exactly 3 alternative hooks for the first 3 seconds, 2-3 publication experiments (e.g. thumbnail/title A/B, hook variants, posting window, Shorts cut) and 4-6 metrics to monitor after publishing.",
    "- Keep each field concise (1-2 sentences). Write in English.",
  ]
    .filter(Boolean)
    .join("\n");
}
