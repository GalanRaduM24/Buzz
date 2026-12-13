// Wire types for the HitLab live API (Codex, feature/live-intelligence:
// docs/LIVE_API_CONTRACT.md, docs/openapi.live.json, server/contracts.mjs).
// Only the subset the frontend consumes is mirrored here; once that branch
// is merged these can be replaced by the generated src/lib/liveApiSchema.ts.

export interface LiveErrorBody {
  mode: "live";
  error: { code: string; message: string; details?: unknown };
}

export type ClaimKind = "observed" | "estimate" | "hypothesis";
export interface LiveSupport {
  sourceIds: string[];
  commentIds: string[];
  detail: string;
}
export interface LiveClaim {
  statement: string;
  kind: ClaimKind;
  evidence: LiveSupport;
}
export interface LiveRecommendation {
  action: string;
  priority: "high" | "medium" | "low";
  rationale: string;
  uncertainty: string;
  evidence: LiveSupport;
}
export interface LiveSource {
  id: string;
  url: string;
  title: string;
  retrievedAt: string;
  origin: "google_search" | "web_search" | "supplied";
}

export interface LiveCreatorOutput {
  status: "analyzed" | "insufficient_data";
  identity: LiveClaim | null;
  executiveSummary: string;
  story: LiveClaim[];
  reaction: LiveClaim[];
  narratives: LiveClaim[];
  momentum: LiveClaim[];
  signals: LiveClaim[];
  principalAudiences: LiveClaim[];
  growthAudiences: LiveClaim[];
  historicalPerformance: {
    metric: string;
    value: string;
    period: string;
    evidence: LiveSupport;
  }[];
  competitiveResearch: LiveClaim[];
  marketOpportunities: LiveClaim[];
  recommendations: LiveRecommendation[];
  limitations: string[];
}

export type LiveContentStatus =
  | "healthy"
  | "opportunity"
  | "warning"
  | "critical"
  | "insufficient_data";
export interface LiveContentOutput {
  status: LiveContentStatus;
  summary: string;
  recurringOpinions: LiveClaim[];
  positiveThemes: LiveClaim[];
  negativeThemes: LiveClaim[];
  reputationalRisks: LiveClaim[];
  followUpOpportunities: LiveClaim[];
  hotspots: LiveClaim[];
  alerts: LiveClaim[];
  recommendations: LiveRecommendation[];
  limitations: string[];
}

export type InsightCategory =
  | "opening_hook"
  | "narrative"
  | "pacing"
  | "visual"
  | "audio"
  | "predicted_retention_risk"
  | "strong_moment"
  | "hotspot"
  | "audience_fit";
export interface LiveHitlabOutput {
  status: "analyzed" | "insufficient_data";
  summary: string;
  structure: string;
  topicAndFormat: string;
  openingHook: string;
  narrativeAndPacing: string;
  visualContent: string | null;
  audioContent: string | null;
  audioProvenance?: NonNullable<
    import("../creator/types").SandboxAnalysis["media"]
  >["audioProvenance"];
  existingAudienceFit: string | null;
  potentialNewAudiences: string[];
  audienceMismatch: string[];
  insights: {
    category: InsightCategory;
    observation: string;
    startSeconds: number | null;
    endSeconds: number | null;
    evidence: string;
    possibleExplanation: string;
    recommendedImprovement: string;
    uncertainty: string;
  }[];
  creativeRecommendations: string[];
  humanTestingQuestions: string[];
  limitations: string[];
}
export interface LiveMarketOutput {
  similarFormatsAndCreators: LiveClaim[];
  opportunities: LiveClaim[];
  limitations: string[];
}

export interface LiveAssessment {
  status:
    | "validated_candidate"
    | "needs_clarification"
    | "needs_human_review"
    | "invalid_candidate";
  relevance: number;
  specificity: number;
  completion: number;
  reasonCodes: string[];
  evidence: { questionId: string | null; detail: string }[];
  uncertainty: "low" | "medium" | "high";
  recommendedNextAction: string;
}

export interface LiveJob<R = unknown> {
  id: string;
  kind: "creator" | "content" | "hitlab" | "assessment";
  status: "queued" | "running" | "succeeded" | "failed";
  createdAt: string;
  updatedAt: string;
  output: {
    provenance: "live" | "cached_live";
    models: string[];
    generatedAt: string;
    grounding:
      | "google_search"
      | "web_search"
      | "supplied_data"
      | "unavailable"
      | "not_requested";
    sources: LiveSource[];
    result: R;
    marketResearch?: LiveMarketOutput | null;
    groundingError?: { code: string; message: string };
  } | null;
  error: { code: string; message: string } | null;
}

export interface LiveAsset {
  id: string;
  name: string;
  mimeType: "video/mp4" | "video/webm";
  durationSeconds: number;
  sizeBytes: number;
  seeded: boolean;
}

export interface LiveQuestion {
  id: string;
  prompt: string;
  type: "text" | "rating" | "choice";
  required: boolean;
  options?: string[];
}

export interface LiveBounty {
  id: string;
  experimentId: string;
  title: string;
  description: string;
  instructions: string;
  eligibility: string;
  estimatedMinutes: number;
  pointsPerReview: number;
  maxParticipants: number;
  deadline: string;
  visibility: "private" | "marketplace";
  approval: "human" | "gemini_assisted";
  approvalRequirements: string;
  minimumPlaybackPercent: number;
  remainingSlots: number;
  status: "draft" | "published" | "closed";
  seeded: boolean;
  assignmentId: string | null;
}

export interface LiveExperiment {
  id: string;
  title: string;
  instructions: string;
  asset: LiveAsset;
  bounty: LiveBounty;
  questionnaire: LiveQuestion[];
  seeded: boolean;
}

export type LiveAssignmentStatus =
  | "claimed"
  | "in_progress"
  | "submitted"
  | "under_review"
  | "needs_clarification"
  | "approved"
  | "rejected"
  | "rewarded";

export interface LiveAssignment {
  id: string;
  status: LiveAssignmentStatus;
  experiment: LiveExperiment;
  consented: boolean;
  reviewId: string | null;
  reviewRevision: number;
  claimedAt: string;
}

export interface LiveReview {
  id: string;
  assignmentId: string;
  status: LiveAssignmentStatus;
  revision: number;
  answers: { questionId: string; value: string | number }[];
  assessment: LiveAssessment | null;
  history: {
    action: string;
    actor: "tester" | "creator" | "system";
    reason: string;
    revision: number;
    at: string;
  }[];
  awardedPoints: number;
  submittedAt: string;
}

export interface LiveResults {
  experimentId: string;
  claimed: number;
  submitted: number;
  approved: number;
  statuses: Record<string, number>;
  reviews: LiveReview[];
  questions: {
    questionId: string;
    answerCount: number;
    averageRating: number | null;
    choices: Record<string, number>;
  }[];
  retention: {
    methodology: "consented_client_playback_coverage";
    sampleSize: number;
    consentedAssignments: number;
    points: { seconds: number; viewers: number; percent: number }[];
  };
}

export type LiveWallet =
  | {
      role: "tester";
      availablePoints: number;
      transactions: {
        id: string;
        kind: "review_award" | "redemption";
        points: number;
        referenceId: string;
        createdAt: string;
      }[];
    }
  | {
      role: "creator";
      budgetPoints: number;
      reservedPoints: number;
      awardedPoints: number;
      availablePoints: number;
    };

export interface LiveReward {
  id: string;
  title: string;
  description: string;
  points: number;
  demonstration: true;
}

export interface LiveRedemption {
  id: string;
  rewardId: string;
  points: number;
  voucherCode: string;
  demonstration: true;
  redeemedAt: string;
}

export interface LiveSession {
  id: string;
  displayName: string;
  role: "creator" | "tester";
  seeded: boolean;
}

export interface LiveHealth {
  studio?: {
    provider: "claude" | "gemini";
    configured: boolean;
    model: string;
    multimodal?: { provider: "gemini"; configured: boolean; model: string };
  };
  status: "ok";
  gemini: "configured" | "unconfigured";
  models: string[];
}
