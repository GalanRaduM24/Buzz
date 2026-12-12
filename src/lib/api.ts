export interface ExperimentSnapshot {
  step: number;
  observations: number;
  reward: number;
  baseline: number;
  allocation: number[];
  posterior: { alpha: number; beta: number; low: number; high: number }[];
  recommendation: number;
  regret: number;
}
