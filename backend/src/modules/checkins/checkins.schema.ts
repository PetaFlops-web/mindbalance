import { z } from 'zod';
import { TRIGGER_CODES } from '../../config/triggers.js';
import { localDateStringSchema } from '../../lib/dateValidation.js';

export const createCheckinSchema = z.object({
  clientId: z.uuid('clientId harus berupa UUID yang valid.'),
  mood: z
    .number()
    .int('mood harus bilangan bulat.')
    .min(1, 'mood minimal 1.')
    .max(5, 'mood maksimal 5.'),
  energy: z
    .number()
    .int('energy harus bilangan bulat.')
    .min(1, 'energy minimal 1.')
    .max(5, 'energy maksimal 5.'),
  stress: z
    .number()
    .int('stress harus bilangan bulat.')
    .min(1, 'stress minimal 1.')
    .max(10, 'stress maksimal 10.'),
});

export const listCheckinsQuerySchema = z.object({
  from: localDateStringSchema.optional(),
  to: localDateStringSchema.optional(),
});

export const checkinIdParamsSchema = z.object({
  id: z.uuid('ID check-in harus berupa UUID yang valid.'),
});

export const setTriggersSchema = z.object({
  categories: z
    .array(
      z.enum(TRIGGER_CODES, {
        message: 'Kategori pemicu tidak valid.',
      }),
    )
    .min(1, 'Pilih minimal 1 pemicu stres.')
    .max(3, 'Maksimal memilih 3 pemicu stres.')
    .refine(
      (items) => new Set(items).size === items.length,
      'Kategori pemicu tidak boleh duplikat.',
    ),
  otherContext: z
    .string()
    .trim()
    .max(100, 'Konteks pemicu lainnya maksimal 100 karakter.')
    .optional(),
});

export type CreateCheckinInput = z.infer<typeof createCheckinSchema>;
export type ListCheckinsQuery = z.infer<typeof listCheckinsQuerySchema>;
export type SetTriggersInput = z.infer<typeof setTriggersSchema>;
