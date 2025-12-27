import { z } from 'zod';

export const RoutingEvent = z.object({
  from: z.string().url(),
  to: z.string().url(),
  timestamp: z.string().datetime(),
});
