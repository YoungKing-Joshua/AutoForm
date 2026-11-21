import { groupByWho, things } from '../domain/plainStatus';
import { checkReadiness } from '../domain/readiness';
import { personLabel } from '../schema/person';
import { draftFromReview, type Reviewed } from './commitMessage';
import { BUSINESS_KEYS, FIELD_LABELS, PERSON_KEYS, checkValue, type FieldKey, type FieldStatus, type ReadField, type ReadResult } from './message';

/** A field's badge: the reader's verdict while the value is untouched, a fresh check once the user edits it. */
export function verdict(key: FieldKey, value: string, read: ReadField | undefined): { status: FieldStatus; reason?: string } {
  if (read && read.value === value) return { status: read.status, ...(read.reason ? { reason: read.reason } : {}) };
  const c = checkValue(key, value);
  return { status: c.status, ...(c.reason ? { reason: c.reason } : {}) };
}

export interface AttentionItem {
  /** Who or what it is about: "Business", "Person 1 · Yaa Boakye". */
  who: string;
  text: string;
  /** 'read': something in the message looks wrong; 'missing': the forms still need it. */
  kind: 'read' | 'missing';
  severity: 'check' | 'invalid';
}

export interface Summary {
  /** "Everything looks good" or "3 things to check". */
  headline: string;
  good: boolean;
  /** Things in the message to look at, worst first. */
  fromMessage: AttentionItem[];
  /** Details the forms still need that the message did not give, grouped by person. */
  missing: { who: string; items: string[] }[];
  missingCount: number;
}

const personName = (fields: Partial<Record<string, string>>, i: number) => {
  const n = personLabel(fields as never);
  return `Person ${i + 1}${n ? ` · ${n}` : ''}`;
};

/**
 * What deserves a look after reading a message, before anything is saved: values that look wrong, lines not
 * understood, people left out as duplicates, a guessed registration type, then what the forms still need
 * (from the same readiness check the client page uses, run on the unsaved draft).
 */
export function summarise(read: ReadResult, review: Reviewed): Summary {
  const fromMessage: AttentionItem[] = [];
  for (const k of BUSINESS_KEYS) {
    const v = review.business[k];
    if (v === undefined) continue;
    const r = verdict(k, v, read.business[k]);
    if (r.status !== 'ok') fromMessage.push({ who: 'Business', text: `${FIELD_LABELS[k]}${v ? ` “${v}”` : ''}: ${r.reason ?? 'check it'}`, kind: 'read', severity: r.status });
  }
  review.people.forEach((p, i) => {
    const who = personName(p.fields, i);
    if (p.duplicate) fromMessage.push({ who, text: `${p.duplicate}: left out`, kind: 'read', severity: 'check' });
    if (!p.include) return;
    // A full name split by position flags first, middle and last name with one reason: show it once, as the name.
    const NAMES = ['firstName', 'middleName', 'lastName'] as const;
    const nameChecks = NAMES.filter((k) => p.fields[k] !== undefined).map((k) => verdict(k, p.fields[k]!, read.people[i]?.fields[k]));
    const oneNameNote = nameChecks.length > 1 && nameChecks.every((c) => c.status === 'check' && c.reason === nameChecks[0]!.reason);
    if (oneNameNote) {
      const full = NAMES.map((k) => p.fields[k]).filter(Boolean).join(' ');
      fromMessage.push({ who, text: `Name “${full}”: ${nameChecks[0]!.reason}`, kind: 'read', severity: 'check' });
    }
    for (const k of PERSON_KEYS) {
      if (oneNameNote && (NAMES as readonly string[]).includes(k)) continue;
      const v = p.fields[k];
      if (v === undefined) continue;
      const r = verdict(k, v, read.people[i]?.fields[k]);
      if (r.status !== 'ok') fromMessage.push({ who, text: `${FIELD_LABELS[k]}${v ? ` “${v}”` : ''}: ${r.reason ?? 'check it'}`, kind: 'read', severity: r.status });
    }
  });
  for (const line of read.notUnderstood) fromMessage.push({ who: 'Message', text: `Not understood: “${line}”`, kind: 'read', severity: 'check' });
  if (!read.kindSure) fromMessage.push({ who: 'Registration type', text: read.kindReason, kind: 'read', severity: 'check' });
  fromMessage.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'invalid' ? -1 : 1));

  const included = review.people.filter((p) => p.include).length;
  if (included === 0) {
    fromMessage.unshift({
      who: 'Message',
      text: review.people.length ? 'Everyone in the message is left out: include at least one person' : 'No person was found in the message: is the template still empty?',
      kind: 'read', severity: 'invalid',
    });
  }
  const errors = included ? checkReadiness(draftFromReview(review)).errors : [];
  const missing = groupByWho(errors);
  const missingCount = missing.reduce((n, g) => n + g.items.length, 0);
  const total = fromMessage.length + missingCount;
  return { headline: total === 0 ? 'Everything looks good' : `${things(total)} to check`, good: total === 0, fromMessage, missing, missingCount };
}
