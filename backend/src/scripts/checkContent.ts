import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadCopingCatalog } from '../config/coping.js';
import { helpGuideSchema, type HelpGuideContent } from '../config/helpGuide.js';
import {
  safetyKeywordsSchema,
  type SafetyKeywordsCatalog,
} from '../config/safetyKeywords.js';
import { loadTriggersCatalog } from '../config/triggers.js';
import { who5CatalogSchema } from '../config/who5.js';
import { aiGuardContentSchema } from '../config/aiContent.js';
import { loadSolutionTemplatesCatalog } from '../config/solutionTemplates.js';

export const SAFETY_KEYWORDS_REVIEW_DEADLINE = '2026-12-09';

export interface ContentCheckOptions {
  strict?: boolean;
  contentDir?: string;
}

export interface ContentCheckResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

function readJsonFile(filePath: string): unknown {
  return JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
}

/**
 * Memvalidasi metadata tinjauan daftar kata kunci tanda bahaya.
 */
export function evaluateSafetyKeywordsReview(
  catalog: SafetyKeywordsCatalog,
  strict: boolean,
): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!catalog.reviewedBy || !catalog.reviewedAt) {
    // Metadata tinjauan bersifat opsional, beri peringatan tanpa menggagalkan rilis
    warnings.push(
      'safety-keywords.id.json belum memiliki metadata reviewedBy / reviewedAt (opsional).',
    );
    return { errors, warnings };
  }

  if (catalog.reviewedAt > SAFETY_KEYWORDS_REVIEW_DEADLINE) {
    const msg = `Tanggal reviewedAt (${catalog.reviewedAt}) melewati batas ${SAFETY_KEYWORDS_REVIEW_DEADLINE}.`;
    if (strict) {
      errors.push(msg);
    } else {
      warnings.push(msg);
    }
  }

  return { errors, warnings };
}

/**
 * Memeriksa seluruh berkas konten JSON di `backend/content/`.
 */
export function runContentCheck(options: ContentCheckOptions = {}): ContentCheckResult {
  const strict = options.strict ?? false;
  const contentDir = options.contentDir ?? resolve(process.cwd(), 'content');
  const errors: string[] = [];
  const warnings: string[] = [];

  try {
    loadTriggersCatalog();
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Gagal memuat triggers.json.');
  }

  try {
    loadCopingCatalog();
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Gagal memuat coping.json.');
  }

  let guide: HelpGuideContent | null = null;
  try {
    const parsedGuide = helpGuideSchema.safeParse(
      readJsonFile(resolve(contentDir, 'help-guide.json')),
    );
    if (!parsedGuide.success) {
      errors.push(`help-guide.json tidak valid: ${parsedGuide.error.message}`);
    } else {
      guide = parsedGuide.data;
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Gagal membaca help-guide.json.');
  }

  let safetyCatalog: SafetyKeywordsCatalog | null = null;
  try {
    const parsedSafety = safetyKeywordsSchema.safeParse(
      readJsonFile(resolve(contentDir, 'safety-keywords.id.json')),
    );
    if (!parsedSafety.success) {
      errors.push(`safety-keywords.id.json tidak valid: ${parsedSafety.error.message}`);
    } else {
      safetyCatalog = parsedSafety.data;
    }
  } catch (err) {
    errors.push(
      err instanceof Error ? err.message : 'Gagal membaca safety-keywords.id.json.',
    );
  }

  if (guide && guide.calmingSteps.length === 0) {
    errors.push('help-guide.json minimal harus memiliki 1 calmingSteps.');
  }

  try {
    const parsedWho5 = who5CatalogSchema.safeParse(
      readJsonFile(resolve(contentDir, 'who5.id.json')),
    );
    if (!parsedWho5.success) {
      errors.push(`who5.id.json tidak valid: ${parsedWho5.error.message}`);
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Gagal membaca who5.id.json.');
  }

  try {
    loadSolutionTemplatesCatalog();
  } catch (err) {
    errors.push(
      err instanceof Error ? err.message : 'Gagal memuat solution-templates.id.json.',
    );
  }

  try {
    const parsedAiGuard = aiGuardContentSchema.safeParse(
      readJsonFile(resolve(contentDir, 'ai-banned-terms.id.json')),
    );
    if (!parsedAiGuard.success) {
      errors.push(`ai-banned-terms.id.json tidak valid: ${parsedAiGuard.error.message}`);
    }
  } catch (err) {
    errors.push(
      err instanceof Error ? err.message : 'Gagal membaca ai-banned-terms.id.json.',
    );
  }

  if (safetyCatalog) {
    const reviewCheck = evaluateSafetyKeywordsReview(safetyCatalog, strict);
    errors.push(...reviewCheck.errors);
    warnings.push(...reviewCheck.warnings);
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
  };
}

const invokedPath = process.argv[1];
if (invokedPath && import.meta.url === pathToFileURL(invokedPath).href) {
  const strict = process.argv.includes('--strict');
  const result = runContentCheck({ strict });

  for (const warning of result.warnings) {
    console.warn(`[WARN] ${warning}`);
  }
  for (const error of result.errors) {
    console.error(`[ERROR] ${error}`);
  }

  if (!result.ok) {
    process.exit(1);
  }

  console.log(
    `[OK] Seluruh katalog konten valid (mode=${strict ? 'strict-release' : 'dev'}).`,
  );
}
