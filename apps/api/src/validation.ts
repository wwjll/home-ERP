import type { Context } from 'hono';
import { z } from 'zod';
import { fail } from './errors.ts';

export const required = (max: number) => z.string().trim().min(1).max(max);
export const optionalText = (max: number) => z.string().trim().max(max).default('');
export const idInput = z.uuid();
export const relaxedPasswords = process.env.RELAXED_PASSWORDS === '1';
export const passwordMin = relaxedPasswords ? 1 : 8;
export const usernameInput = relaxedPasswords
  ? z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_.-]{1,31}$/, 'Use 2–32 letters, digits, dots, dashes or underscores')
  : z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_.-]{2,31}$/, 'Use 3–32 letters, digits, dots, dashes or underscores');
export const passwordInput = z.string().min(passwordMin).max(128);
export const importInput = z.union([z.iso.date(), z.iso.datetime({ offset: true })]).optional()
  .transform((value) => value === undefined ? undefined : Date.parse(value.length === 10 ? value + 'T12:00:00Z' : value));
export const currencyInput = z.enum(['CAD', 'USD', 'CNY', 'USDT']);
export const recordKind = z.enum(['outboundOrder', 'task', 'request']);
export const referenceInput = z.url({ protocol: /^https?$/ }).max(2048).optional();

export async function body<Input extends z.ZodType>(context: Context, schema: Input): Promise<z.output<Input>> {
  if (!context.req.header('content-type')?.toLowerCase().startsWith('application/json')) fail(415, 'Expected JSON');
  const value = await context.req.json().catch(() => fail(400, 'Malformed JSON'));
  return schema.parse(value);
}
