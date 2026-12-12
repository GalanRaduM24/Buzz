// Bounty marketplace domain. Balances, lifecycle states and assessments are
// always supplied by the API (demo or live); the UI never computes rewards.
import type { Confidence } from "../creator/types";

export interface BountyMedia {
  type: "video" | "image" | "audio" | "carousel" | "youtube";
  src: string;
  poster?: string;
  images?: string[];
  durationSec?: number;
  /** Material is only available after claiming (live private media). */
  locked?: boolean;
}

export type QuestionType = "single" | "multi" | "scale" | "text";

export interface Question {
  id: string;
  prompt: string;
  type: QuestionType;
  options?: string[];
  /** For "scale": labels of the two ends. */
  anchors?: [string, string];
  required: boolean;
}

export interface Bounty {
  id: string;
  title: string;
  /** What the participant is asked to do, in one sentence. */
  task: string;
  objective: string;
  creator: { name: string; handle?: string; visible: boolean };
  media: BountyMedia;
  actions: string[];
  estMinutes: number;
  pointsPerReview: number;
  slotsTotal: number;
  slotsRemaining: number;
  deadline: string;
  category: string;
  eligibility: { criteria: string[]; eligible: boolean; reason?: string };
  questionnaire: Question[];
  status: "open" | "full" | "closed" | "draft";
  demo?: boolean;
}

export type AssignmentStatus =
  | "claimed"
  | "submitted"
  | "pending"
  | "approved"
  | "clarification"
  | "rejected"
  | "appealed"
  | "expired";

export type Answers = Record<string, string | string[] | number>;

export interface Assignment {
  id: string;
  bountyId: string;
  /** Title, so history renders after the bounty leaves the marketplace. */
  bountyTitle?: string;
  status: AssignmentStatus;
  claimedAt: string;
  expiresAt: string;
  submittedAt?: string;
  answers?: Answers;
  decision?: { reason: string; reasonCode?: string; at: string };
  /** Points credited for this review; set only once approved by the API. */
  pointsAwarded?: number;
  clarification?: string;
  appeal?: string;
  history: { status: AssignmentStatus; note: string; at: string }[];
  /** Live review revision, required for resubmission after clarification. */
  revision?: number;
  reviewId?: string | null;
}

export interface WalletTransaction {
  id: string;
  type: "review_approved" | "redemption" | "adjustment";
  points: number;
  label: string;
  at: string;
  status: "confirmed" | "pending";
}

export interface Wallet {
  available: number;
  /** null when the service does not report it. */
  pending: number | null;
  lifetime: number | null;
  transactions: WalletTransaction[];
}

export interface Reward {
  id: string;
  title: string;
  partner: string;
  kind: "ticket" | "merch" | "content" | "voucher";
  cost: number;
  value: string;
  available: boolean;
  unavailableReason?: string;
  terms: string;
  /** Demonstration offers have no partner agreement behind them. */
  demo: boolean;
}

export interface Redemption {
  id: string;
  rewardId: string;
  title: string;
  cost: number;
  code?: string;
  at: string;
  status: "confirmed" | "pending" | "failed";
  demo: boolean;
}

// ---- Creator side -----------------------------------------------------------

export interface BountyDraft {
  title: string;
  media: BountyMedia | null;
  objective: string;
  criteria: string[];
  instructions: string;
  questionnaire: Question[];
  pointsPerReview: number;
  participants: number;
  deadline: string;
  /** Sandbox analysis (live job id) this experiment continues, if any. */
  analysisId?: string;
  /** Live asset id of the uploaded material. */
  assetId?: string;
}

export interface CreatorBounty extends Bounty {
  createdAt: string;
  stats: {
    claimed: number;
    active: number;
    submitted: number;
    validated: number;
    rejected: number;
  };
  budget: { reserved: number; spent: number; remaining: number };
}

export interface BountyResults {
  bountyId: string;
  validated: number;
  /** Consented playback coverage, when the service measures it. */
  retention?: {
    sampleSize: number;
    points: { seconds: number; percent: number }[];
  };
  /** Aggregates over validated responses only. */
  questions: {
    id: string;
    prompt: string;
    type: QuestionType;
    counts?: { option: string; n: number }[];
    mean?: number;
    quotes?: string[];
  }[];
  summary?: string;
  provenance: "observed" | "demo";
}

export type AssessmentStatus =
  | "pending"
  | "likely-valid"
  | "uncertain"
  | "likely-invalid";

export interface ReviewSubmission {
  id: string;
  assignmentId: string;
  bountyId: string;
  bountyTitle: string;
  participant: string;
  submittedAt: string;
  answers: { prompt: string; answer: string }[];
  status: AssignmentStatus;
  assessment: {
    status: AssessmentStatus;
    reasonCodes: string[];
    explanation: string;
    uncertainty: Confidence;
    recommended: "accept" | "clarify" | "reject";
    evidence: {
      label: string;
      value: string;
      state: "pass" | "uncertain" | "missing";
    }[];
    model?: string;
  } | null;
  history: { status: AssignmentStatus; note: string; at: string }[];
  /** Live review revision for optimistic concurrency on decisions. */
  revision?: number;
}

export type HumanDecision = "accept" | "clarify" | "reject";
