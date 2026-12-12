import type {
  Answers,
  Assignment,
  Bounty,
  BountyDraft,
  BountyResults,
  CreatorBounty,
  HumanDecision,
  Redemption,
  ReviewSubmission,
  Reward,
  Wallet,
} from "./types";
import { useMode } from "../live/mode";
import { demoBountyApi } from "./demoServer";
import { liveBountyApi } from "./liveApi";

export type PlaybackEventType = "play" | "progress" | "pause" | "seek" | "end";

export interface BountyApi {
  marketplace: () => Promise<Bounty[]>;
  bounty: (id: string) => Promise<Bounty>;
  /** Accepts a private invitation (token or full link) and returns its bounty. */
  acceptInvitation: (tokenOrLink: string) => Promise<Bounty>;
  /** Claims a slot; callers collect the eligibility attestation first. */
  claim: (id: string) => Promise<Assignment>;
  assignments: () => Promise<Assignment[]>;
  /** Bounty with playable media and questionnaire for a claimed assignment. */
  material: (assignmentId: string) => Promise<Bounty>;
  consent: (assignmentId: string, consent: boolean) => Promise<void>;
  event: (
    assignmentId: string,
    type: PlaybackEventType,
    positionSeconds: number,
  ) => Promise<void>;
  submit: (
    assignmentId: string,
    answers: Answers,
    playback?: unknown[],
    revision?: number,
  ) => Promise<Assignment>;
  clarify: (assignmentId: string, text: string) => Promise<Assignment>;
  appeal: (assignmentId: string, reason: string) => Promise<Assignment>;
  wallet: () => Promise<Wallet>;
  rewards: () => Promise<Reward[]>;
  redemptions: () => Promise<Redemption[]>;
  redeem: (
    rewardId: string,
    idempotencyKey?: string,
  ) => Promise<{ redemption: Redemption; wallet: Wallet }>;
  creatorBounties: () => Promise<CreatorBounty[]>;
  createBounty: (draft: BountyDraft) => Promise<CreatorBounty>;
  results: (id: string) => Promise<BountyResults>;
  reviews: () => Promise<ReviewSubmission[]>;
  decide: (
    reviewId: string,
    decision: HumanDecision,
    reason: string,
    revision?: number,
  ) => Promise<ReviewSubmission>;
  /** Asks the quality agent to (re)assess the current review revision. */
  assess: (reviewId: string) => Promise<void>;
  /** Stores creative material; returns the asset id and a preview URL if any. */
  uploadMedia: (file: File) => Promise<{ id: string; url: string }>;
}

export const bountyApi = (): BountyApi =>
  useMode.getState().mode === "live" ? liveBountyApi : demoBountyApi;
