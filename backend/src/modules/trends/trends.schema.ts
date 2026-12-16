import { z } from 'zod';
import { localDateStringSchema } from '../../lib/dateValidation.js';

export const trendsQuerySchema = z.object({
  range: z
    .enum(['week', 'month'], {
      message: 'Rentang tren harus berupa week atau month.',
    })
    .default('week'),
  end: localDateStringSchema.optional(),
});

export type TrendsQuery = z.infer<typeof trendsQuerySchema>;
