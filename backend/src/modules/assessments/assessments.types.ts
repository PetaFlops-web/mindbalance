import type { AssessmentComparison } from '../../engines/who5.js';

export type AssessmentKind = 'baseline' | 'followup';

export interface AssessmentRow {
  id: string;
  instrument: string;
  instrumentVersion: string;
  kind: AssessmentKind;
  answers: number[];
  rawScore: number;
  scorePct: number;
  takenAt: Date;
  localDate: Date;
}

export interface AssessmentItem {
  id: string;
  instrument: string;
  instrumentVersion: string;
  kind: AssessmentKind;
  answers: number[];
  rawScore: number;
  scorePct: number;
  takenAt: string;
  localDate: string;
}

export interface AssessmentsHistoryData {
  baseline: AssessmentItem | null;
  followups: AssessmentItem[];
  comparison: AssessmentComparison | null;
  disclaimer: string;
}

export interface FollowupPromptData {
  followupSkippedAt: string;
  reassessment: {
    due: boolean;
  };
}
