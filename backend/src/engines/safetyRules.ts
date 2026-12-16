import type { SafetyKeywordsCatalog } from '../config/safetyKeywords.js';

export const GENTLE_STRESS_MIN = 9;
export const STRESS_STREAK_VALUE = 10;
export const WHO5_LOW_MAX_PCT = 28;
export const WHO5_GENTLE_MAX_PCT = 49;

const SYMBOL_LEET_MAP: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '6': 'g',
  '7': 't',
  '9': 'g',
  '@': 'a',
  $: 's',
  '!': 'i',
};

export interface DailyStressStreakInput {
  todayMaxStress: number | null;
  yesterdayMaxStress: number | null;
  crisisAlreadyShownToday: boolean;
}

/**
 * Mengevaluasi aturan STRESS_STREAK (Tingkat 2):
 * nilai stres tertinggi harian adalah 10 pada dua hari lokal berturut-turut,
 * dan layar tanda bahaya belum tampil hari ini.
 */
export function evaluateStressStreakDaily(input: DailyStressStreakInput): boolean {
  if (input.crisisAlreadyShownToday) {
    return false;
  }
  return input.todayMaxStress === STRESS_STREAK_VALUE &&
    input.yesterdayMaxStress === STRESS_STREAK_VALUE;
}

/**
 * Mengevaluasi aturan pesan lembut Tingkat 1:
 * nilai stres tertinggi hari itu adalah 9 atau 10.
 */
export function evaluateGentleStressDaily(todayMaxStress: number | null): boolean {
  if (todayMaxStress === null || !Number.isFinite(todayMaxStress)) {
    return false;
  }
  return todayMaxStress >= GENTLE_STRESS_MIN;
}

/**
 * Mengevaluasi aturan WHO5_LOW (Tingkat 2):
 * skor persen WHO-5 <= 28 (setara skor mentah <= 7).
 */
export function evaluateWho5Low(scorePct: number): boolean {
  if (!Number.isFinite(scorePct)) {
    return false;
  }
  return scorePct >= 0 && scorePct <= WHO5_LOW_MAX_PCT;
}

/**
 * Mengevaluasi aturan WHO-5 Tingkat 1 pesan lembut:
 * skor persen WHO-5 di bawah 50 (< 50, skor mentah < 13).
 */
export function evaluateWho5Gentle(scorePct: number): boolean {
  if (!Number.isFinite(scorePct)) {
    return false;
  }
  return scorePct >= 0 && scorePct <= WHO5_GENTLE_MAX_PCT;
}

function normalizeInternal(rawText: string, preserveWildcard: boolean): string {
  const withoutDiacritics = rawText
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');

  const normalizedLeet = withoutDiacritics.replace(
    /[01345679@$!]/g,
    (ch) => SYMBOL_LEET_MAP[ch] ?? ch,
  );

  const foldedRepeats = normalizedLeet.replace(/([a-z])\1+/g, '$1');

  const cleaned = preserveWildcard
    ? foldedRepeats
        .replace(/[^a-z0-9*\s]/g, ' ')
        .replace(/\*+/g, '*')
        .replace(/(?:^|\s)\*(?=\s|$)/g, ' ')
    : foldedRepeats.replace(/[^a-z0-9\s]/g, ' ');

  return cleaned.replace(/\s+/g, ' ').trim();
}

/**
 * Menormalkan teks untuk pencocokan kata kunci tanda bahaya:
 * huruf kecil, buang diakritik, konversi leetspeak/simbol umum, hapus huruf berulang,
 * dan rapikan tanda baca/spasi.
 */
export function normalizeSafetyText(rawText: string): string {
  return normalizeInternal(rawText, false);
}

function damerauLevenshteinAtMostOne(a: string, b: string): boolean {
  if (a === b) {
    return true;
  }
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > 1) {
    return false;
  }

  if (lenA === lenB) {
    let diffCount = 0;
    const diffIndices: number[] = [];
    for (let i = 0; i < lenA; i += 1) {
      if (a[i] !== b[i]) {
        diffCount += 1;
        diffIndices.push(i);
        if (diffCount > 2) {
          return false;
        }
      }
    }
    if (diffCount === 1) {
      return true;
    }
    if (diffCount === 2) {
      const [i, j] = diffIndices;
      return (
        i !== undefined &&
        j !== undefined &&
        j === i + 1 &&
        a[i] === b[j] &&
        a[j] === b[i]
      );
    }
    return false;
  }

  const shorter = lenA < lenB ? a : b;
  const longer = lenA < lenB ? b : a;
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i += 1;
      j += 1;
    } else {
      if (skipped) {
        return false;
      }
      skipped = true;
      j += 1;
    }
  }
  return true;
}

function matchesCensoredOrTypoToken(candidateToken: string, targetToken: string): boolean {
  const plainCandidate = candidateToken.replace(/\*/g, '');
  if (candidateToken.includes('*')) {
    if (plainCandidate.length < 2) {
      return false;
    }
    const regexSource = candidateToken
      .split('*')
      .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('[a-z]{0,4}');
    return new RegExp(`^${regexSource}$`).test(targetToken);
  }

  if (candidateToken === targetToken) {
    return true;
  }

  if (targetToken.length >= 4 && candidateToken.length >= 3) {
    return damerauLevenshteinAtMostOne(candidateToken, targetToken);
  }

  return false;
}

function stripExclusions(textWithWildcard: string, exclusions: readonly string[]): string {
  if (exclusions.length === 0) {
    return textWithWildcard;
  }

  let working = ` ${textWithWildcard} `;
  for (const rawExcl of exclusions) {
    const normExcl = normalizeInternal(rawExcl, false);
    if (normExcl.length === 0) {
      continue;
    }
    const escaped = normExcl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    working = working.replace(new RegExp(`\\s${escaped}(?=\\s)`, 'g'), ' ');
  }

  return working.replace(/\s+/g, ' ').trim();
}

/**
 * Mengevaluasi aturan TEXT_MATCH secara deterministik tanpa AI:
 * mengecualikan idiom non-harfiah, memeriksa frasa normalisasi, pola regex,
 * token tersensor (*), dan salah ketik (edit distance <= 1), tanpa penanganan negasi.
 */
export function evaluateTextMatch(
  texts: readonly (string | null | undefined)[],
  catalog: SafetyKeywordsCatalog,
): boolean {
  const compiledPatterns = catalog.patterns.map((pattern) => new RegExp(pattern, 'i'));
  const normalizedPhrases = catalog.phrases
    .map((phrase) => normalizeInternal(phrase, false))
    .filter((phrase) => phrase.length > 0);
  const phraseTokenLists = normalizedPhrases.map((phrase) => phrase.split(' '));

  for (const raw of texts) {
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      continue;
    }

    const normalizedWithWildcard = normalizeInternal(raw, true);
    if (normalizedWithWildcard.length === 0) {
      continue;
    }

    const strippedWithWildcard = stripExclusions(
      normalizedWithWildcard,
      catalog.exclusions,
    );
    if (strippedWithWildcard.length === 0) {
      continue;
    }

    const strippedPlain = strippedWithWildcard.replace(/\*/g, '').replace(/\s+/g, ' ').trim();
    const paddedPlain = ` ${strippedPlain} `;

    for (const phrase of normalizedPhrases) {
      if (paddedPlain.includes(` ${phrase} `)) {
        return true;
      }
    }

    for (const pattern of compiledPatterns) {
      if (pattern.test(strippedPlain)) {
        return true;
      }
    }

    const tokens = strippedWithWildcard.split(' ').filter((token) => token.length > 0);
    for (const phraseTokens of phraseTokenLists) {
      if (phraseTokens.length === 0 || tokens.length < phraseTokens.length) {
        continue;
      }
      for (let start = 0; start <= tokens.length - phraseTokens.length; start += 1) {
        let allMatched = true;
        for (let offset = 0; offset < phraseTokens.length; offset += 1) {
          const candidate = tokens[start + offset]!;
          const target = phraseTokens[offset]!;
          if (!matchesCensoredOrTypoToken(candidate, target)) {
            allMatched = false;
            break;
          }
        }
        if (allMatched) {
          return true;
        }
      }
    }
  }

  return false;
}
