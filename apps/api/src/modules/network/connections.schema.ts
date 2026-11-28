import { z } from 'zod';

export const sendConnectionRequestSchema = z.object({
  addresseeId: z.string().uuid(),
});
export type SendConnectionRequestInput = z.infer<typeof sendConnectionRequestSchema>;

export const respondConnectionRequestSchema = z.object({
  status: z.enum(['ACCEPTED', 'REJECTED']),
});
export type RespondConnectionRequestInput = z.infer<typeof respondConnectionRequestSchema>;

export const discoverQuerySchema = z.object({
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  department: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().max(120).optional(),
  ),
  gradYear: z.preprocess(
    (value) => (value === '' || value === undefined || value === null ? undefined : value),
    z.coerce.number().int().min(1950).max(2100).optional(),
  ),
  batchId: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().uuid().optional(),
  ),
});
export type DiscoverQueryInput = z.infer<typeof discoverQuerySchema>;
