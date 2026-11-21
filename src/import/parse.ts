import type { PersonDraft } from '../domain/client';
import { clean } from '../lib/format';
import { splitFullName, type Title } from '../lib/names';
import { GENDERS, GHANA_REGIONS, normalizeDigitalAddress, normalizeGhanaCard, normalizePhone, normalizeTin } from '../schema/common';
import { personSchema } from '../schema/person';
import { COLUMNS, columnForHeader, type ColumnKey } from './columns';

export type RawRow = Partial<Record<ColumnKey, string>>;

/** One spreadsheet row turned into a draft client, ready to review. */
export interface ImportRow {
  /** Spreadsheet row number, for messages. */
  row: number;
  include: boolean;
  businessName?: string;
  businessDigitalAddress?: string;
  boxNumber?: string;
  person: Omit<PersonDraft, 'id'>;
  /** The split of "Full Name" is a guess worth checking (3+ parts). */
  needsReview: boolean;
  issues: string[];
  /** Extra notes that do not block import (guessed title, duplicates...). */
  notes: string[];
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** Accepts DD/MM/YYYY (also - and .), YYYY-MM-DD, "14 May 1990" and Excel serial numbers. Returns ISO or undefined. */
export function parseDate(raw: string): string | undefined {
  const s = clean(raw);
  if (!s) return undefined;
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);
  if (m) return `${m[1]}-${pad(+m[2]!)}-${pad(+m[3]!)}`;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  if (m) return `${m[3]}-${pad(+m[2]!)}-${pad(+m[1]!)}`;
  m = /^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3,})[a-z]*\.?,?[\s-]+(\d{4})$/i.exec(s);
  if (m) {
    const mi = MONTHS.indexOf(m[2]!.slice(0, 3).toLowerCase());
    if (mi >= 0) return `${m[3]}-${pad(mi + 1)}-${pad(+m[1]!)}`;
  }
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  return undefined;
}

export function parseRegion(raw: string): string | undefined {
  const s = clean(raw).toLowerCase().replace(/\s*region$/, '');
  return GHANA_REGIONS.find((r) => r.toLowerCase() === s);
}

export function parseGender(raw: string): string | undefined {
  const s = clean(raw).toLowerCase();
  if (s === 'm' || s === 'male') return GENDERS[0];
  if (s === 'f' || s === 'female') return GENDERS[1];
  return undefined;
}

export function parseTitle(raw: string): Title | undefined {
  const t = clean(raw).toLowerCase().replace(/\.$/, '');
  return ({ mr: 'Mr', mrs: 'Mrs', miss: 'Miss', ms: 'Ms', dr: 'Dr' } as Record<string, Title>)[t];
}

/** Friendly issues for a person: what is missing or wrong, from the same schema the forms rely on. */
export function validatePerson(person: Omit<PersonDraft, 'id'>): string[] {
  const r = personSchema.safeParse({ id: 'x', ...person });
  if (r.success) return [];
  const LABEL: Record<string, string> = {
    firstName: 'First name', lastName: 'Last name', title: 'Title', gender: 'Gender', dob: 'Date of birth',
    placeOfBirth: 'Place of birth', nationality: 'Nationality', occupation: 'Occupation', ghanaCard: 'Ghana Card',
    tin: 'TIN', mobile1: 'Phone', mobile2: 'Phone 2', email: 'Email', 'residential.houseNo': 'House no',
    'residential.streetName': 'Street', 'residential.city': 'City', 'residential.district': 'District',
    'residential.region': 'Region', 'residential.digitalAddress': 'Digital address', businessDigitalAddress: 'Business digital address',
  };
  return r.error.issues.map((i) => {
    const p = i.path.join('.');
    const msg = i.message.startsWith('Invalid input') ? 'Required' : i.message;
    return `${LABEL[p] ?? p}: ${msg}`;
  });
}

const defined = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) as T;

/** Turn one raw spreadsheet row into a reviewable draft. Never throws: problems become issues. */
export function buildImportRow(raw: RawRow, row: number): ImportRow {
  const get = (k: ColumnKey) => clean(raw[k] ?? '');
  const notes: string[] = [];
  const issues: string[] = [];

  const split = splitFullName(get('fullName'));
  const gender = parseGender(get('gender'));
  if (get('gender') && !gender) issues.push(`Gender "${get('gender')}" is not Male or Female`);

  let title = parseTitle(get('title')) ?? split.title;
  if (!title && gender) {
    title = gender === 'Male' ? 'Mr' : undefined;
    if (!title) notes.push('Title left blank: choose Mrs, Miss or Ms for this client');
    else notes.push('Title guessed as Mr from gender');
  }

  const dobRaw = get('dob');
  const dob = parseDate(dobRaw);
  if (dobRaw && !dob) issues.push(`Date of birth "${dobRaw}" not understood: use DD/MM/YYYY`);

  const regionRaw = get('region');
  const region = parseRegion(regionRaw);
  if (regionRaw && !region) issues.push(`Region "${regionRaw}" is not one of the 16 regions`);

  const phone = (k: ColumnKey) => (get(k) ? normalizePhone(get(k)) : undefined);
  const card = get('ghanaCard') ? normalizeGhanaCard(get('ghanaCard')) : undefined;

  const person = defined({
    title,
    firstName: split.firstName,
    middleName: split.middleName,
    lastName: split.lastName,
    gender,
    dob,
    placeOfBirth: get('placeOfBirth'),
    nationality: get('nationality') || 'Ghanaian',
    occupation: get('occupation'),
    ghanaCard: card,
    tin: get('tin') ? normalizeTin(get('tin')) : undefined,
    mobile1: phone('mobile1'),
    mobile2: phone('mobile2'),
    email: get('email').toLowerCase(),
    mothersFullName: get('mothersFullName'),
    boxNumber: get('boxNumber'),
    residential: defined({
      houseNo: get('houseNo'),
      landmark: get('landmark'),
      streetName: get('streetName'),
      city: get('city'),
      district: get('district'),
      region,
      digitalAddress: get('digitalAddress') ? normalizeDigitalAddress(get('digitalAddress')) : undefined,
    }),
  }) as Omit<PersonDraft, 'id'>;

  if (split.needsReview) notes.push('Name split into first/middle/last by position: check it');
  if (!split.lastName) issues.push('Full name needs at least a first and last name');

  const biz = get('businessDigitalAddress');
  return {
    row,
    include: true,
    ...(get('businessName') ? { businessName: get('businessName') } : {}),
    ...(biz ? { businessDigitalAddress: normalizeDigitalAddress(biz) } : {}),
    ...(get('boxNumber') ? { boxNumber: get('boxNumber') } : {}),
    person,
    needsReview: split.needsReview,
    issues: [...issues, ...validatePerson(person)].filter((m, i, a) => a.indexOf(m) === i),
    notes,
  };
}

/** Rows of cells (first row = headers) -> import rows. Unknown columns are ignored; blank rows skipped. */
export function parseTable(table: string[][]): { rows: ImportRow[]; ignoredHeaders: string[]; missingRequired: string[] } {
  const [head = [], ...body] = table;
  const keys = head.map((h) => columnForHeader(h));
  const ignoredHeaders = head.filter((h, i) => h.trim() && !keys[i]);
  const present = new Set(keys.filter(Boolean));
  const missingRequired = COLUMNS.filter((c) => c.required && !present.has(c.key)).map((c) => c.header);
  const rows: ImportRow[] = [];
  body.forEach((cells, i) => {
    const raw: RawRow = {};
    cells.forEach((v, c) => {
      const k = keys[c];
      if (k && v && String(v).trim()) raw[k] = String(v);
    });
    if (Object.keys(raw).length === 0) return;
    rows.push(buildImportRow(raw, i + 2));
  });
  return { rows, ignoredHeaders, missingRequired };
}

/** Re-split an edited first/middle/last and revalidate. */
export function withName(r: ImportRow, name: { firstName?: string; middleName?: string; lastName?: string }): ImportRow {
  const person = { ...r.person, ...name } as ImportRow['person'];
  for (const k of ['firstName', 'middleName', 'lastName'] as const) if (!person[k]) delete person[k];
  return { ...r, person, needsReview: false, notes: r.notes.filter((n) => !n.startsWith('Name split')), issues: validatePerson(person) };
}

/** Flag rows whose Ghana Card repeats within the file or already exists in the app. */
export function markDuplicates(rows: ImportRow[], existingCards: Iterable<string>): ImportRow[] {
  const seen = new Set<string>(existingCards);
  return rows.map((r) => {
    const c = r.person.ghanaCard;
    const notes = r.notes.filter((n) => !n.startsWith('Duplicate'));
    if (!c) return { ...r, notes };
    const dup = seen.has(c);
    seen.add(c);
    return dup ? { ...r, notes: [...notes, 'Duplicate: this Ghana Card is already in the app or earlier in the file'], include: false } : { ...r, notes };
  });
}
