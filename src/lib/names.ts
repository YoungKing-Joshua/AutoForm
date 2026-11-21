import { clean } from './format';

export type Title = 'Mr' | 'Mrs' | 'Miss' | 'Ms' | 'Dr';

const TITLES: Record<string, Title> = {
  mr: 'Mr',
  mister: 'Mr',
  mrs: 'Mrs',
  miss: 'Miss',
  ms: 'Ms',
  dr: 'Dr',
};

export interface SplitName {
  title?: Title;
  firstName: string;
  middleName?: string;
  lastName: string;
  /** True when the split is a guess worth a human glance (3+ name parts). */
  needsReview: boolean;
}

/**
 * Split the template's single "Full Name" into First / Middle / Last.
 * Accepts "Kwame Asante Mensah", "Mr. Kwame Mensah" and "Mensah, Kwame Asante".
 * The forms need three fields, so the UI shows this as an editable preview.
 */
export function splitFullName(full: string): SplitName {
  let tokens: string[];
  const s = clean(full);
  if (s.includes(',')) {
    const i = s.indexOf(',');
    const last = clean(s.slice(0, i)).split(' ').filter(Boolean);
    const rest = clean(s.slice(i + 1)).split(' ').filter(Boolean);
    tokens = [...rest, ...last];
  } else {
    tokens = s.split(' ').filter(Boolean);
  }

  let title: Title | undefined;
  const head = tokens[0]?.toLowerCase().replace(/\.$/, '');
  if (head && TITLES[head] && tokens.length > 1) {
    title = TITLES[head];
    tokens = tokens.slice(1);
  }

  const first = tokens[0] ?? '';
  const last = tokens.length > 1 ? (tokens[tokens.length - 1] ?? '') : '';
  const middle = tokens.length > 2 ? tokens.slice(1, -1).join(' ') : undefined;

  return {
    ...(title ? { title } : {}),
    firstName: first,
    ...(middle ? { middleName: middle } : {}),
    lastName: last,
    needsReview: tokens.length > 2,
  };
}
