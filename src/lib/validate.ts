import { z } from 'zod';
import { ValidationError } from '@/lib/errors';

/** Parses input with a Zod schema, throwing a ValidationError with the first issue's message. */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.infer<T> {
  const result = schema.safeParse(input);
  if (!result.success) throw new ValidationError(result.error.issues[0]?.message ?? 'Invalid input.');
  return result.data;
}

/** Optional YYYY-MM-DD date; empty string becomes null. */
export const optionalDate = z
  .union([z.literal(''), z.null(), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date.')])
  .optional()
  .transform((v) => (v ? v : null));

/** Optional uuid; empty string becomes null. */
export const optionalId = z
  .union([z.literal(''), z.null(), z.string().uuid('Invalid selection.')])
  .optional()
  .transform((v) => (v ? v : null));

export const optionalText = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v && v.trim() ? v.trim() : null));

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);
