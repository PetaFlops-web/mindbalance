import { z } from 'zod';
import { localDateStringSchema } from '../../lib/dateValidation.js';

export const MAX_REFLECTION_CHARS = 280;

const optionalReflectionFieldSchema = z
  .union([
    z.null(),
    z
      .string()
      .transform((value) => value.trim())
      .refine(
        (value) => value.length <= MAX_REFLECTION_CHARS,
        `Maksimal ${MAX_REFLECTION_CHARS} karakter.`,
      )
      .transform((value) => (value.length === 0 ? null : value)),
  ])
  .optional()
  .transform((value) => value ?? null);

export const reflectionDateParamsSchema = z.object({
  date: localDateStringSchema,
});

export const upsertReflectionSchema = z.object({
  hard: optionalReflectionFieldSchema,
  good: optionalReflectionFieldSchema,
});

export type ReflectionDateParams = z.infer<typeof reflectionDateParamsSchema>;
export type UpsertReflectionInput = z.infer<typeof upsertReflectionSchema>;
