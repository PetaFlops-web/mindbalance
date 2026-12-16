import { z } from 'zod';

export const insightIdParamsSchema = z.object({
  id: z.string().uuid('ID insight harus berupa UUID yang valid.'),
});

export type InsightIdParams = z.infer<typeof insightIdParamsSchema>;
