// Frontend integration seams. Endpoint URLs are deliberately not invented.
import type {
  Assignment,
  Experiment,
  PlaybackEvent,
  Profile,
  Review,
  Role,
  Session,
  ValidationStatus,
} from "./types";
import type { ExperimentSnapshot } from "../lib/api";
export interface HitLabApi {
  auth: {
    signIn: (email: string, password: string) => Promise<Session>;
    register: (email: string, password: string, role: Role) => Promise<void>;
    verifyEmail: (token: string) => Promise<void>;
    requestReset: (email: string) => Promise<void>;
    resetPassword: (token: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
  };
  profile: {
    get: () => Promise<Profile>;
    update: (profile: Partial<Profile>) => Promise<Profile>;
  };
  experiments: {
    list: () => Promise<Experiment[]>;
    save: (experiment: Experiment) => Promise<Experiment>;
    launch: (id: string, rightsConsent: boolean) => Promise<Experiment>;
  };
  audience: {
    availability: (
      criteria: Pick<Experiment, "genres" | "age" | "market" | "language">,
    ) => Promise<{ eligible: number | null }>;
  };
  media: {
    upload: (
      file: File,
      signal?: AbortSignal,
    ) => Promise<{ id: string; privateUrl: string }>;
  };
  participation: {
    assignment: (opportunityId: string) => Promise<Assignment>;
    recordPlayback: (events: PlaybackEvent[]) => Promise<void>;
    submit: (
      assignmentId: string,
      answers: Review["answers"],
    ) => Promise<Review>;
    review: (id: string) => Promise<Review>;
    appeal: (id: string, reason: string) => Promise<Review>;
  };
  quality: {
    decision: (
      id: string,
      status: ValidationStatus,
      reason: string,
    ) => Promise<void>;
  };
  rewards: {
    balance: () => Promise<{
      available: number;
      pending: number;
      validated: number;
      threshold: number;
    }>;
    redeem: (
      rewardId: string,
    ) => Promise<{ id: string; code: string; pointsBalance: number }>;
  };
  analytics: {
    get: (experimentId: string) => Promise<ResearchAnalytics>;
    subscribeTrace: (
      experimentId: string,
      onSnapshot: (snapshot: ExperimentSnapshot) => void,
    ) => () => void;
  };
}
export interface ResearchAnalytics {
  source: "real" | "imported" | "synthetic";
  validated: number;
  pending: number;
  excluded: number;
  variants: {
    id: string;
    yes: number;
    total: number;
    interval: [number, number];
  }[];
  significance: "not-established" | "established";
}
export const integrationStatus = {
  authentication: false,
  experiments: false,
  privateMedia: false,
  assignment: false,
  validation: false,
  rewards: false,
  analytics: false,
};
