import { z } from 'zod';
import { copingKeySchema } from '../../config/coping.js';

const MAX_RECENT_KEYS = 20;

const recentKeysInputSchema = z.union([z.string(), z.array(z.string())]);

export const getCopingSuggestionsQuerySchema = z.object({
  recentKeys: recentKeysInputSchema
    .optional()
    .transform((raw, ctx): string[] => {
      if (raw === undefined) {
        return [];
      }

      const tokens = (Array.isArray(raw) ? raw : raw.split(','))
        .flatMap((part) => part.split(','))
        .map((part) => part.trim());

      if (tokens.length === 0 || tokens.some((token) => token.length === 0)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Parameter recentKeys tidak boleh berisi nilai kosong.',
        });
        return z.NEVER;
      }

      if (tokens.length > MAX_RECENT_KEYS) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Parameter recentKeys maksimal berisi ${MAX_RECENT_KEYS} item.`,
        });
        return z.NEVER;
      }

      const unique: string[] = [];
      const seen = new Set<string>();
      for (const token of tokens) {
        const parsed = copingKeySchema.safeParse(token);
        if (!parsed.success) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: parsed.error.issues[0]?.message ?? 'Format key saran coping tidak valid.',
          });
          return z.NEVER;
        }
        if (!seen.has(parsed.data)) {
          seen.add(parsed.data);
          unique.push(parsed.data);
        }
      }

      return unique;
    }),
});

export const createCopingRatingSchema = z.object({
  suggestionKey: copingKeySchema,
  moodAfter: z
    .number()
    .int('moodAfter harus bilangan bulat.')
    .min(1, 'moodAfter minimal 1.')
    .max(5, 'moodAfter maksimal 5.'),
  note: z
    .string()
    .trim()
    .max(280, 'Catatan coping maksimal 280 karakter.')
    .optional(),
  checkinId: z.uuid('checkinId harus berupa UUID yang valid.').optional(),
});

export const getCopingStatsQuerySchema = z.object({
  days: z.coerce
    .number()
    .int('days harus bilangan bulat.')
    .min(1, 'days minimal 1.')
    .max(90, 'days maksimal 90.')
    .optional(),
});

export type GetCopingSuggestionsQuery = z.infer<typeof getCopingSuggestionsQuerySchema>;
export type CreateCopingRatingInput = z.infer<typeof createCopingRatingSchema>;
export type GetCopingStatsQuery = z.infer<typeof getCopingStatsQuerySchema>;
