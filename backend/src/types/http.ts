export type SafetyReason =
  | 'STRESS_HIGH_DAILY'
  | 'WHO5_UNDER_50'
  | 'TEXT_MATCH'
  | 'STRESS_STREAK'
  | 'WHO5_LOW';

export interface SafetyFlag {
  triggered: boolean;
  tier?: 1 | 2;
  reasons?: SafetyReason[];
  screen?: 'gentle' | 'crisis';
}

export interface ErrorDetail {
  path: string;
  issue: string;
}
