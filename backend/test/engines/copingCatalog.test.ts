import { describe, expect, it } from 'vitest';
import { COPING_TYPES, loadCopingCatalog } from '../../src/config/coping.js';
import { TRIGGER_CODES } from '../../src/config/triggers.js';

describe('loadCopingCatalog', () => {
  it('memuat katalog coping.json yang valid dengan keragaman tipe dan cakupan 9 pemicu', () => {
    const catalog = loadCopingCatalog();

    expect(catalog.length).toBeGreaterThanOrEqual(6);

    const uniqueKeys = new Set(catalog.map((item) => item.key));
    expect(uniqueKeys.size).toBe(catalog.length);

    const coveredTypes = new Set(catalog.map((item) => item.type));
    for (const type of COPING_TYPES) {
      expect(coveredTypes.has(type)).toBe(true);
    }

    const coveredTriggers = new Set(catalog.flatMap((item) => item.triggers));
    for (const code of TRIGGER_CODES) {
      expect(coveredTriggers.has(code)).toBe(true);
    }
  });
});
