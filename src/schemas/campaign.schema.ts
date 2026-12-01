import { z } from 'zod';

export const createCampaignSchema = z.object({
  name: z.string().min(3).max(50),
  description: z.string().min(3).max(255),
  goal:z.number().min(1),
  start_date:z.coerce.date(),
  end_date:z.coerce.date(),
}).refine(
  (data) => data.end_date > data.start_date,
  {
    message: 'A data de término deve ser posterior à data de início.',
    path: ['end_date'],
  },
);