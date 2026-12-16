import { z } from 'zod';
import { localDateStringSchema } from '../../lib/dateValidation.js';

export const daySummaryQuerySchema = z.object({
  date: localDateStringSchema.optional(),
});

export type DaySummaryQuery = z.infer<typeof daySummaryQuerySchema>;
