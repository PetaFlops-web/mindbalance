import { loadHelpGuideContent } from '../../config/helpGuide.js';
import type { HelpGuideContent } from './help.types.js';

/**
 * Mengembalikan panduan menenangkan diri publik tanpa memerlukan autentikasi.
 */
export function getPublicHelpGuide(): HelpGuideContent {
  return loadHelpGuideContent();
}
