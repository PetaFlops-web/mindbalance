import { describe, expect, it } from 'vitest';
import {
  buildAssessmentComparison,
  isReassessmentDue,
  scoreWho5,
} from '../../src/engines/who5.js';

describe('who5 engine', () => {
  it.each([
    { answers: [0, 0, 0, 0, 0], rawScore: 0, scorePct: 0 },
    { answers: [2, 2, 1, 1, 1], rawScore: 7, scorePct: 28 },
    { answers: [2, 2, 1, 1, 2], rawScore: 8, scorePct: 32 },
    { answers: [3, 3, 2, 2, 2], rawScore: 12, scorePct: 48 },
    { answers: [3, 3, 2, 2, 3], rawScore: 13, scorePct: 52 },
    { answers: [5, 5, 5, 5, 5], rawScore: 25, scorePct: 100 },
  ])('scoreWho5($answers) -> raw=$rawScore, pct=$scorePct', ({ answers, rawScore, scorePct }) => {
    expect(scoreWho5(answers)).toEqual({ rawScore, scorePct });
  });

  it('menolak jawaban WHO-5 yang tidak valid (kurang item, di luar 0..5, non-integer)', () => {
    expect(() => scoreWho5([1, 2, 3, 4])).toThrow();
    expect(() => scoreWho5([1, 2, 3, 4, 6])).toThrow();
    expect(() => scoreWho5([-1, 2, 3, 4, 5])).toThrow();
    expect(() => scoreWho5([1.5, 2, 3, 4, 5])).toThrow();
  });

  it.each([
    {
      label: 'belum ada baseline -> false',
      baselineLocalDate: null,
      hasFollowup: false,
      followupSkippedAt: null,
      todayLocalDate: '2026-12-10',
      expected: false,
    },
    {
      label: 'hari ke-6 setelah baseline -> false',
      baselineLocalDate: '2026-12-01',
      hasFollowup: false,
      followupSkippedAt: null,
      todayLocalDate: '2026-12-07',
      expected: false,
    },
    {
      label: 'tepat hari ke-7 setelah baseline -> true',
      baselineLocalDate: '2026-12-01',
      hasFollowup: false,
      followupSkippedAt: null,
      todayLocalDate: '2026-12-08',
      expected: true,
    },
    {
      label: 'hari ke-12 setelah baseline tanpa skip/followup -> tetap true (FR-12.6)',
      baselineLocalDate: '2026-12-01',
      hasFollowup: false,
      followupSkippedAt: null,
      todayLocalDate: '2026-12-13',
      expected: true,
    },
    {
      label: 'sudah followup pada hari ke-9 -> false',
      baselineLocalDate: '2026-12-01',
      hasFollowup: true,
      followupSkippedAt: null,
      todayLocalDate: '2026-12-10',
      expected: false,
    },
    {
      label: 'sudah memilih Lewati -> false',
      baselineLocalDate: '2026-12-01',
      hasFollowup: false,
      followupSkippedAt: new Date('2026-12-08T10:00:00.000Z'),
      todayLocalDate: '2026-12-12',
      expected: false,
    },
  ])('$label', ({ baselineLocalDate, hasFollowup, followupSkippedAt, todayLocalDate, expected }) => {
    expect(
      isReassessmentDue({
        baselineLocalDate,
        hasFollowup,
        followupSkippedAt,
        todayLocalDate,
      }),
    ).toBe(expected);
  });

  it('menghitung perbandingan baseline dan followup dengan tepat', () => {
    expect(buildAssessmentComparison({ rawScore: 10, scorePct: 40 }, null)).toBeNull();
    expect(
      buildAssessmentComparison(
        { rawScore: 10, scorePct: 40 },
        { rawScore: 16, scorePct: 64 },
      ),
    ).toEqual({
      baselineRaw: 10,
      followupRaw: 16,
      baselinePct: 40,
      followupPct: 64,
      deltaRaw: 6,
      deltaPct: 24,
    });
  });
});
