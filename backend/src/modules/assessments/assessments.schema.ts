import { z } from 'zod';
import {
  WHO5_ITEM_COUNT,
  WHO5_OPTION_MAX,
  WHO5_OPTION_MIN,
} from '../../engines/who5.js';

export const createAssessmentSchema = z.object({
  kind: z.enum(['baseline', 'followup'], {
    message: 'Jenis kuesioner harus berupa baseline atau followup.',
  }),
  instrumentVersion: z.string().trim().min(1, 'Versi instrumen wajib diisi.'),
  answers: z
    .array(
      z
        .number()
        .int('Setiap jawaban harus bilangan bulat.')
        .min(WHO5_OPTION_MIN, `Nilai jawaban minimal ${WHO5_OPTION_MIN}.`)
        .max(WHO5_OPTION_MAX, `Nilai jawaban maksimal ${WHO5_OPTION_MAX}.`),
    )
    .length(WHO5_ITEM_COUNT, `Harus mengisi tepat ${WHO5_ITEM_COUNT} butir jawaban.`),
});

export const followupPromptSchema = z.object({
  action: z.literal('skip', {
    message: 'Aksi yang didukung untuk endpoint ini adalah "skip".',
  }),
});

export type CreateAssessmentInput = z.infer<typeof createAssessmentSchema>;
export type FollowupPromptInput = z.infer<typeof followupPromptSchema>;
