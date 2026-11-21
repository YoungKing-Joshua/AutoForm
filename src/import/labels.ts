import { COLUMN_SPELLINGS, normHeader, type ColumnKey } from './columns';

/** What a label in a message can name: every spreadsheet column, plus details only messages give. */
export type LabelKey =
  | ColumnKey
  | 'firstName' | 'middleName' | 'lastName'
  | 'activityDescription' | 'ownership' | 'partRented' | 'revenueEnvisaged' | 'employeesEnvisaged';

interface Extra {
  key: LabelKey;
  spellings: string[];
  /** Shown next to the value when this spelling was used, e.g. a maiden name given for the full name. */
  note?: string;
}

/**
 * Labels that only appear in pasted messages and documents. The spreadsheet column spellings in
 * columns.ts are the other half of the same dictionary, so paste, documents and spreadsheets agree.
 */
const EXTRA: Extra[] = [
  { key: 'firstName', spellings: ['firstname', 'givenname', 'forename'] },
  { key: 'middleName', spellings: ['middlename', 'middlenames', 'othername', 'othernames'] },
  { key: 'lastName', spellings: ['lastname', 'surname', 'familyname'] },
  { key: 'mothersFullName', spellings: ['mothersmaidenname', 'mothermaidenname', 'maidenname'], note: "Given as the mother's maiden name: check it is her full name" },
  {
    key: 'activityDescription',
    spellings: [
      'businessactivities', 'businessactivity', 'natureofbusiness', 'natureofbusinessbusinessactivities',
      'natureofbusinessactivities', 'activities', 'activitiesofthebusiness', 'whatthebusinessdoes', 'principalactivities',
    ],
  },
  { key: 'ownership', spellings: ['ownershipofpremises', 'ownershipofthepremises', 'premisesownership', 'ownership'] },
  { key: 'partRented', spellings: ['ifowneroccupiedisitpartrented', 'isitpartrented', 'partrented', 'ispartrented'] },
  { key: 'revenueEnvisaged', spellings: ['revenueenvisaged', 'expectedrevenue', 'revenue', 'annualrevenue', 'turnover', 'expectedturnover', 'annualturnover'] },
  {
    key: 'employeesEnvisaged',
    spellings: ['noofemployeesenvisaged', 'numberofemployeesenvisaged', 'employeesenvisaged', 'noofemployees', 'numberofemployees', 'employees', 'staff'],
  },
];

const SPELLINGS = new Map<string, { key: LabelKey; note?: string }>();
for (const [s, key] of COLUMN_SPELLINGS) SPELLINGS.set(s, { key });
for (const e of EXTRA) for (const s of e.spellings) SPELLINGS.set(normHeader(s), { key: e.key, ...(e.note ? { note: e.note } : {}) });
const LONGEST = Math.max(...[...SPELLINGS.keys()].map((s) => s.length));

const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

export interface LabelMatch {
  key: LabelKey;
  note?: string;
  /** Everything after the label and its separator: the value as typed (may be empty). */
  value: string;
}

/**
 * Find a known label at the start of a line, however it is spelt or punctuated:
 * "Ghana Card Number (Ghana National ID): ...", "P. O BOX ...", "Telephone Number  0...", "Full Name- ...".
 * The longest known label wins, and it must end at a word boundary, so "Name" never matches "Names".
 */
export function matchLabel(line: string): LabelMatch | undefined {
  let norm = '';
  let best: { key: LabelKey; note?: string; end: number } | undefined;
  for (let i = 0; i < line.length && norm.length <= LONGEST; i++) {
    const ch = line[i]!;
    if (!isWordChar(ch)) continue;
    norm += ch.toLowerCase();
    if (isWordChar(line[i + 1])) continue;
    const hit = SPELLINGS.get(norm);
    if (hit) best = { ...hit, end: i + 1 };
  }
  if (!best) return undefined;
  let rest = line.slice(best.end);
  // A bracketed explanation right after the label belongs to it: "(Ghana National ID)", "(Tax Identification Number)".
  rest = rest.replace(/^\s*\)/, '').replace(/^\s*\([^)\d]*\)/, '');
  rest = rest.replace(/^[\s:：\-–—=?.)]+/, '').trim();
  return { key: best.key, ...(best.note ? { note: best.note } : {}), value: rest };
}
