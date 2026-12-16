import type { TriggerCategory } from '../../config/triggers.js';

export interface DayCheckinSummary {
  id: string;
  mood: number;
  energy: number;
  stress: number;
  updatedAt: string;
}

export interface DayCopingActivitySummary {
  id: string;
  suggestionKey: string;
  title: string;
  moodBefore: number;
  moodAfter: number;
  delta: number;
  createdAt: string;
}

export interface DayReflectionSummary {
  hard: string | null;
  good: string | null;
  updatedAt: string;
}

export interface DayStressComparison7d {
  sevenDayStressAvg: number | null;
  stressDiffFrom7DayAvg: number | null;
  sampleDays: number;
}

export interface DaySummaryData {
  localDate: string;
  checkin: DayCheckinSummary | null;
  triggers: TriggerCategory[];
  otherContext: string | null;
  copingActivities: DayCopingActivitySummary[];
  reflection: DayReflectionSummary | null;
  stressComparison7d: DayStressComparison7d;
}
