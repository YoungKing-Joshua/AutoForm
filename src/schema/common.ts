import { z } from 'zod';
import { clean, isRealDate } from '../lib/format';

export const GHANA_REGIONS = [
  'Greater Accra',
  'Ashanti',
  'Western',
  'Western North',
  'Central',
  'Eastern',
  'Volta',
  'Oti',
  'Northern',
  'Savannah',
  'North East',
  'Upper East',
  'Upper West',
  'Bono',
  'Bono East',
  'Ahafo',
] as const;

export const TITLES = ['Mr', 'Mrs', 'Miss', 'Ms', 'Dr'] as const;
export const GENDERS = ['Male', 'Female'] as const;

// ---------------------------------------------------------------------------
// Normalisers: take what a client types and return the canonical form.
// They never throw; invalid input is returned tidied so the validator can reject it.
// ---------------------------------------------------------------------------

/** "gha123456789 0" -> "GHA-123456789-0" */
export function normalizeGhanaCard(raw: string): string {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = /^GHA(\d{9})(\d)$/.exec(s);
  return m ? `GHA-${m[1]}-${m[2]}` : raw.trim().toUpperCase();
}

/** "+233 24 412 3456" / "244123456" -> "0244123456" */
export function normalizePhone(raw: string): string {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('233') && d.length === 12) d = '0' + d.slice(3);
  else if (d.length === 9 && !d.startsWith('0')) d = '0' + d;
  return d;
}

/** "ga1436447" -> "GA-143-6447"; 8-digit forms become "XX-1234-5678". */
export function normalizeDigitalAddress(raw: string): string {
  const s = raw.toUpperCase().replace(/[\s-]/g, '');
  const m = /^([A-Z]{2})(\d{3,4})(\d{4})$/.exec(s);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : raw.trim().toUpperCase();
}

/** Individuals' TIN is normally their Ghana Card number; legacy TINs are alphanumeric. */
export function normalizeTin(raw: string): string {
  const s = raw.trim().toUpperCase().replace(/\s+/g, '');
  const asCard = normalizeGhanaCard(s);
  return /^GHA-\d{9}-\d$/.test(asCard) ? asCard : s;
}

// ---------------------------------------------------------------------------
// Building blocks
// ---------------------------------------------------------------------------

/** Required text, whitespace-collapsed. */
export const text = z.string({ error: 'Required' }).trim().min(1, 'Required').transform(clean);

/** Make a string schema optional; '' counts as "not provided". Inner error messages are preserved. */
export const optional = <T extends z.ZodType<string, string>>(schema: T) =>
  z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v : undefined))
    .pipe(schema.optional());

export const optionalText = optional(text);

export const ghanaCard = z
  .string({ error: 'Required' })
  .trim()
  .transform(normalizeGhanaCard)
  .pipe(z.string().regex(/^GHA-\d{9}-\d$/, 'Ghana Card must look like GHA-123456789-0'));

export const phone = z
  .string({ error: 'Required' })
  .trim()
  .transform(normalizePhone)
  .pipe(z.string().regex(/^0\d{9}$/, 'Phone must be 10 digits, e.g. 0244123456'));

export const digitalAddress = z
  .string({ error: 'Required' })
  .trim()
  .transform(normalizeDigitalAddress)
  .pipe(z.string().regex(/^[A-Z]{2}-\d{3,4}-\d{4}$/, 'Digital address must look like GA-143-6447'));

/** TIN: loose on purpose (Ghana Card number or a legacy alphanumeric TIN). Tighten once confirmed with GRA. */
export const tin = z
  .string({ error: 'Required' })
  .trim()
  .transform(normalizeTin)
  .pipe(z.string().regex(/^(GHA-\d{9}-\d|[A-Z0-9]{9,15})$/, 'TIN looks wrong: use the Ghana Card number or the GRA TIN'));

export const email = z
  .string({ error: 'Required' })
  .trim()
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address')
  .transform((s) => s.toLowerCase());

/** ISO date, YYYY-MM-DD. */
export const isoDate = z
  .string({ error: 'Required' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine(isRealDate, 'Not a real calendar date');

export const money = z.number({ error: 'Enter an amount' }).nonnegative('Cannot be negative');
export const count = z.number({ error: 'Enter a number' }).int('Whole number only').nonnegative('Cannot be negative');
