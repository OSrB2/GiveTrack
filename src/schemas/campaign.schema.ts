import { z } from 'zod';

export const createCampaignSchema = z.object({
  name: z.string().min(3).max(50),
  description: z.string().min(3).max(255),
  goal:z.number().min(1),
  start_date:z.coerce.date(),
  end_date:z.coerce.date(),
});