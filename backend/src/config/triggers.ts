import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

export const TRIGGER_CODES = [
  'tugas_tenggat',
  'ujian_nilai',
  'organisasi_kegiatan',
  'keuangan',
  'relasi',
  'tidur_kesehatan',
  'distraksi_digital',
  'masa_depan_karier',
  'lainnya',
] as const;

export type TriggerCategory = (typeof TRIGGER_CODES)[number];

export interface TriggerCatalogItem {
  code: TriggerCategory;
  label: string;
}

const triggerCatalogSchema = z
  .array(
    z.object({
      code: z.enum(TRIGGER_CODES),
      label: z.string().trim().min(1),
    }),
  )
  .length(TRIGGER_CODES.length)
  .refine(
    (items) => new Set(items.map((item) => item.code)).size === TRIGGER_CODES.length,
    'Katalog pemicu harus memuat tepat 9 kode kategori unik.',
  );

let cachedCatalog: readonly TriggerCatalogItem[] | null = null;

export function loadTriggersCatalog(): readonly TriggerCatalogItem[] {
  if (cachedCatalog) {
    return cachedCatalog;
  }

  const filePath = resolve(process.cwd(), 'content', 'triggers.json');
  const rawJson = JSON.parse(readFileSync(filePath, 'utf8')) as unknown;
  const parsed = triggerCatalogSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new Error(`Katalog triggers.json tidak valid: ${parsed.error.message}`);
  }

  cachedCatalog = parsed.data;
  return cachedCatalog;
}
