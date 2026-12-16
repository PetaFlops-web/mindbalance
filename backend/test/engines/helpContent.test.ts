import { describe, expect, it } from 'vitest';
import { loadHelpGuideContent } from '../../src/config/helpGuide.js';
import { loadSafetyKeywordsCatalog } from '../../src/config/safetyKeywords.js';
import { loadSolutionTemplatesCatalog } from '../../src/config/solutionTemplates.js';
import { loadWho5Catalog } from '../../src/config/who5.js';
import {
  evaluateSafetyKeywordsReview,
  runContentCheck,
} from '../../src/scripts/checkContent.js';

describe('Help content & check:content validation', () => {
  it('memuat help-guide.json dan solution-templates.id.json yang valid', () => {
    const guide = loadHelpGuideContent();
    expect(guide.calmingSteps.length).toBeGreaterThanOrEqual(2);
    expect(guide.professionalOptions.length).toBeGreaterThanOrEqual(2);
    expect(guide.reassuranceNote.toLowerCase()).toContain('tidak memblokir');

    const solutionTemplates = loadSolutionTemplatesCatalog();
    expect(solutionTemplates.generalFallback.length).toBeGreaterThanOrEqual(2);
  });

  it('mode dev dan strict runContentCheck lolos dengan peringatan ketika F11.7 opsional belum diisi', () => {
    const devResult = runContentCheck({ strict: false });
    expect(devResult.ok).toBe(true);
    expect(devResult.errors).toHaveLength(0);
    expect(devResult.warnings.length).toBeGreaterThanOrEqual(1);

    const strictResult = runContentCheck({ strict: true });
    expect(strictResult.ok).toBe(true);
    expect(strictResult.errors).toHaveLength(0);
    expect(strictResult.warnings.length).toBeGreaterThanOrEqual(1);
  });

  it('evaluateSafetyKeywordsReview lolos dalam mode strict bila reviewedBy terisi & reviewedAt <= 2026-12-09', () => {
    const base = loadSafetyKeywordsCatalog();
    const reviewed = {
      ...base,
      reviewedBy: 'Konselor Kampus',
      reviewedAt: '2026-12-05',
    };
    expect(evaluateSafetyKeywordsReview(reviewed, true)).toEqual({
      errors: [],
      warnings: [],
    });

    const late = {
      ...base,
      reviewedBy: 'Konselor Kampus',
      reviewedAt: '2026-12-10',
    };
    const lateResult = evaluateSafetyKeywordsReview(late, true);
    expect(lateResult.errors).toHaveLength(1);
  });

  it('memuat who5.id.json resmi sesuai FR-12.1 dan FR-12.7', () => {
    const who5 = loadWho5Catalog();
    expect(who5.instrument).toBe('who5');
    expect(who5.logoAllowed).toBe(false);
    expect(who5.items).toHaveLength(5);
    expect(who5.options).toHaveLength(6);
    expect(who5.citation).toContain('CC BY-NC-SA 3.0 IGO');
    expect(who5.translationDisclaimer).toContain('Terjemahan ini bukan buatan WHO');
  });
});
