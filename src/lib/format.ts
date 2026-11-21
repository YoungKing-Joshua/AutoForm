/** Collapse runs of whitespace and trim. */
export function clean(s: string): string {
  return s.trim().replace(/\s+/g, ' ');
}

/** The forms ask for BLOCK LETTERS with single spaces between words. */
export function toBlock(s: string | undefined): string {
  return s ? clean(s).toUpperCase() : '';
}

export function isRealDate(iso: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Whole years between an ISO date and `on` (default: today). */
export function ageOn(iso: string, on: Date = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  let age = on.getUTCFullYear() - y;
  const beforeBirthday =
    on.getUTCMonth() + 1 < m || (on.getUTCMonth() + 1 === m && on.getUTCDate() < d);
  if (beforeBirthday) age -= 1;
  return age;
}

/**
 * Split an ISO date for the DD MM YYYY character boxes on the forms.
 * `boxes` is the 8 characters in print order: D D M M Y Y Y Y.
 */
export function dateParts(iso: string): { dd: string; mm: string; yyyy: string; boxes: string[] } {
  const [yyyy = '', mm = '', dd = ''] = iso.split('-');
  return { dd, mm, yyyy, boxes: [...(dd + mm + yyyy)] };
}

/** Spread a string across `n` boxes (padded with empty strings, truncated if longer). */
export function toBoxes(s: string, n: number): string[] {
  const chars = [...s];
  return Array.from({ length: n }, (_, i) => chars[i] ?? '');
}
