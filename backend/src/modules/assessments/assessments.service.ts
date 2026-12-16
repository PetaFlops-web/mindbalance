import { loadWho5Catalog, type Who5Catalog } from '../../config/who5.js';
import { localDate } from '../../engines/localDate.js';
import {
  ASSESSMENT_NON_DIAGNOSTIC_DISCLAIMER,
  buildAssessmentComparison,
  scoreWho5,
} from '../../engines/who5.js';
import type { SafetyFlag } from '../../types/http.js';
import { evaluateAfterAssessment } from '../safety/safety.service.js';
import {
  createAssessmentTransaction,
  listUserAssessments,
  skipFollowupPrompt,
} from './assessments.repository.js';
import type {
  CreateAssessmentInput,
  FollowupPromptInput,
} from './assessments.schema.js';
import type {
  AssessmentItem,
  AssessmentRow,
  AssessmentsHistoryData,
  FollowupPromptData,
} from './assessments.types.js';

function toAssessmentItem(row: AssessmentRow): AssessmentItem {
  return {
    id: row.id,
    instrument: row.instrument,
    instrumentVersion: row.instrumentVersion,
    kind: row.kind,
    answers: row.answers,
    rawScore: row.rawScore,
    scorePct: row.scorePct,
    takenAt: row.takenAt.toISOString(),
    localDate: row.localDate.toISOString().slice(0, 10),
  };
}

export function getWho5Instrument(): Who5Catalog {
  return loadWho5Catalog();
}

export async function submitAssessment(
  userId: string,
  timezone: string,
  input: CreateAssessmentInput,
): Promise<{ assessment: AssessmentItem; safety: SafetyFlag }> {
  const catalog = loadWho5Catalog();
  const now = new Date();
  const localDateStr = localDate(now, timezone);
  const { rawScore, scorePct } = scoreWho5(input.answers);

  const created = await createAssessmentTransaction(userId, {
    instrument: catalog.instrument,
    expectedActiveVersion: catalog.instrumentVersion,
    requestedVersion: input.instrumentVersion,
    kind: input.kind,
    answers: input.answers,
    rawScore,
    scorePct,
    localDateStr,
    now,
  });

  const safety = await evaluateAfterAssessment(userId, scorePct, localDateStr, now);

  return {
    assessment: toAssessmentItem(created),
    safety,
  };
}

export async function getAssessmentHistory(
  userId: string,
): Promise<AssessmentsHistoryData> {
  const rows = await listUserAssessments(userId);
  const items = rows.map(toAssessmentItem);

  const baseline = items.find((item) => item.kind === 'baseline') ?? null;
  const followups = items.filter((item) => item.kind === 'followup');
  const latestFollowup = followups.at(-1) ?? null;

  return {
    baseline,
    followups,
    comparison: buildAssessmentComparison(baseline, latestFollowup),
    disclaimer: ASSESSMENT_NON_DIAGNOSTIC_DISCLAIMER,
  };
}

export async function handleFollowupPrompt(
  userId: string,
  _input: FollowupPromptInput,
): Promise<FollowupPromptData> {
  const skippedAt = await skipFollowupPrompt(userId, new Date());
  return {
    followupSkippedAt: skippedAt.toISOString(),
    reassessment: {
      due: false,
    },
  };
}
