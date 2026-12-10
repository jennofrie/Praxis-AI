import { z } from 'zod';
import { fieldErrors } from '@/lib/zod-errors';

// A blank form field arrives as undefined (see formObject). Say so in plain words instead of zod's type message.
z.config({
  customError: (issue) => (issue.code === 'invalid_type' && issue.input === undefined ? 'This field is required.' : undefined),
});

/** The shape every form action returns to `useActionState`. */
export interface FormState {
  ok?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
  values?: Record<string, string>;
}

/** FormData → plain object. Repeated keys become arrays; empty strings become undefined. */
export function formObject(form: FormData): Record<string, string | string[] | undefined> {
  const out: Record<string, string | string[] | undefined> = {};
  for (const key of new Set(form.keys())) {
    if (key.startsWith('$ACTION')) continue;
    const all = form.getAll(key).filter((v): v is string => typeof v === 'string');
    const trimmed = all.map((v) => v.trim());
    out[key] = trimmed.length > 1 ? trimmed.filter(Boolean) : trimmed[0] ? trimmed[0] : undefined;
  }
  return out;
}

export function echoValues(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (typeof v !== 'string' || k.startsWith('$ACTION')) continue;
    out[k] = k in out ? `${out[k]},${v}` : v; // repeated keys (checkbox groups) are joined
  }
  return out;
}

export function invalid(error: z.ZodError, form: FormData): FormState {
  return { ok: false, fieldErrors: fieldErrors(error), values: echoValues(form), error: 'Please correct the highlighted fields.' };
}

// Reusable field schemas
export const optionalText = (max: number) => z.string().max(max).optional();
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date.');
export const optionalIsoDate = isoDate.optional();
export const uuid = z.uuid('Invalid reference.');

/** Postgres errors from triggers and constraints, mapped to messages a clinician can act on. */
export function friendlyDbError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/locked|cannot be deleted|already voided|cannot be edited/.test(msg)) return msg.charAt(0).toUpperCase() + msg.slice(1) + '.';
  if (/participants_org_id_ndis_number_key|duplicate key.*ndis/i.test(msg)) return 'Another participant in your practice already has this NDIS number.';
  if (/violates check constraint/.test(msg)) return 'One of the values is outside the allowed range.';
  if (/foreign key/.test(msg)) return 'A linked record no longer exists. Refresh and try again.';
  return 'Something went wrong saving this. Nothing was changed.';
}
