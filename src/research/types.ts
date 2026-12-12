export type Role = "artist" | "fan";
export type ValidationStatus =
  | "Pending"
  | "Validated"
  | "Needs clarification"
  | "Needs human review"
  | "Invalid"
  | "Appealed";
export interface Profile {
  name: string;
  role: Role;
  genres: string[];
  market: string;
  language: string;
  age: string;
  links: string;
  objectives: string;
  discovery: string[];
  consent: boolean;
  notifications: boolean;
  onboarded: boolean;
  avatar?: string;
}
export interface Session {
  id: string;
  email: string;
  role: Role;
  demo: boolean;
  expiresAt: number;
}
export interface Variant {
  id: string;
  name: string;
  image: string;
  src: string;
  type: "video" | "image" | "audio" | "carousel";
  duration: number;
  size?: number;
  local?: boolean;
  images?: string[];
}
export interface Experiment {
  id: string;
  title: string;
  objective: string;
  status: "Draft" | "Collecting" | "Completed" | "Paused";
  variants: Variant[];
  question: string;
  questionType?: string;
  metric: string;
  genres: string[];
  age: string;
  market: string;
  language: string;
  target: number;
  threshold: number;
  points: number;
  budget: number;
  days: number;
  strategy: string;
  valid: number;
  pending: number;
  synthetic: boolean;
  createdAt: string;
}
export interface PlaybackEvent {
  assignmentId: string;
  type:
    | "play"
    | "pause"
    | "progress"
    | "complete"
    | "seek"
    | "replay"
    | "early-exit";
  time: number;
  duration: number;
  at: string;
}
export interface Assignment {
  id: string;
  opportunityId: string;
  variant: Variant;
  blinded: boolean;
}
export interface Review {
  id: string;
  opportunity: string;
  status: ValidationStatus;
  answers: Record<string, string | string[]>;
  submittedAt: string;
  reason: string;
  history: { status: ValidationStatus; note: string; at: string }[];
}
export interface QualityRecord {
  id: string;
  status: ValidationStatus;
  text: string;
  reason: string;
  signals: {
    label: string;
    value: string;
    state: "pass" | "uncertain" | "missing";
  }[];
  history: { status: ValidationStatus; note: string; at: string }[];
}
