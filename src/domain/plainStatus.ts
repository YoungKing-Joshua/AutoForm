import type { ClientDoc } from './client';
import { checkReadiness, type Issue, type Readiness } from './readiness';

/** Everyday names for the fields readiness can complain about (last part of the issue path). */
const FIELD: Record<string, string> = {
  title: 'title', firstName: 'first name', middleName: 'middle name', lastName: 'last name', formerName: 'former name',
  gender: 'gender', dob: 'date of birth', placeOfBirth: 'place of birth', nationality: 'nationality',
  occupation: 'occupation', ghanaCard: 'Ghana Card number', tin: 'TIN', mobile1: 'phone number',
  mobile2: 'second phone number', phone1: 'office phone', phone2: 'second office phone', email: 'email address',
  mothersFullName: "mother's full name", otherDirectorships: 'other directorships',
  houseNo: 'house number or building', landmark: 'landmark', streetName: 'street name', city: 'city or town',
  district: 'district', region: 'region', digitalAddress: 'digital address', careOf: 'care of',
  type: 'box type', number: 'box number', town: 'town',
  businessName: 'business name', commencementDate: 'start date', proprietorId: 'proprietor', ownership: 'ownership of the premises',
  landlordName: "landlord's name", companyType: 'company type', companyName: 'company name', ending: 'name ending (LTD)',
  objects: 'company objects', attestation: 'attestation', secretaryQualifications: "secretary's qualification",
  constitution: 'constitution', presentedBy: 'presenter', name: 'name', directorIds: 'directors', secretaryId: 'secretary',
  subscribers: 'subscribers', sharesToTake: 'number of shares', considerationCash: 'amount paid for shares',
  firmName: 'firm name', poBox: 'P O Box', mobile: 'mobile number', authorisedEquity: 'authorised shares',
  statedCapital: 'stated capital', sectors: 'business sector', otherSector: 'other sector', isicCodes: 'ISIC code',
  activityDescription: 'business activities', principalSameAsRegistered: 'principal place of business',
  principalPlace: 'principal place of business', revenueEnvisaged: 'expected revenue',
  employeesEnvisaged: 'expected number of employees', bop: 'business operating permit',
};

/** Everyday names for the groups a field sits in, so "city" reads as "home address: city or town". */
const GROUP: Record<string, string> = {
  residential: 'home address', occupationalAddress: 'work address', registeredOffice: 'business address',
  postal: 'postal address', contact: 'business contact', auditor: 'auditor', shares: 'shares',
  presentedBy: 'presenter', signing: 'signing', address: 'address', declarations: 'declarations',
};

/** Messages that only make sense next to the field they belong to. */
const NEEDS_FIELD = new Set([
  'Use YYYY-MM-DD', 'Not a real calendar date', 'Enter an amount', 'Enter a number', 'Cannot be negative', 'Whole number only',
]);

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The field an issue is about, in everyday words, e.g. "home address: city or town"; undefined if unknown. */
export function fieldName(path: string): string | undefined {
  const parts = path.replace(/\[\d+\]/g, '').split('.').filter((p) => p !== 'registration' && p !== 'people');
  const last = parts.at(-1);
  if (!last) return undefined;
  const field = FIELD[last] ?? GROUP[last];
  if (!field) return undefined;
  const group = parts.slice(0, -1).map((p) => GROUP[p]).filter(Boolean).at(-1);
  return group && group !== field ? `${group}: ${field}` : field;
}

/** One readiness issue as a sentence anyone can follow, e.g. "Date of birth is missing". */
export function plainIssue(issue: Issue): string {
  const field = fieldName(issue.path);
  const m = issue.message;
  if (field && m === 'Required') return `${upperFirst(field)} is missing`;
  if (field && m.startsWith('Required ')) return `${upperFirst(field)} is missing ${m.slice('Required '.length)}`;
  if (field && m === 'Use YYYY-MM-DD') return `${upperFirst(field)}: enter the full date`;
  if (field && NEEDS_FIELD.has(m)) return `${upperFirst(field)}: ${m.charAt(0).toLowerCase()}${m.slice(1)}`;
  return m;
}

/** "1 thing" / "3 things". */
export const things = (n: number) => `${n} ${n === 1 ? 'thing' : 'things'}`;

export type StatusTone = 'new' | 'todo' | 'ready' | 'done';

/** The one-line status shown on a client card. */
export function statusLine(doc: ClientDoc, r: Readiness = checkReadiness(doc)): { text: string; tone: StatusTone } {
  if (doc.status === 'filed') return { text: 'Filed', tone: 'done' };
  if (doc.status === 'printed') return { text: 'Printed, waiting to be filed', tone: 'done' };
  if (doc.people.length === 0) return { text: 'Just started: add the people involved', tone: 'new' };
  if (r.ready) return { text: 'Ready to print', tone: 'ready' };
  return { text: `${things(r.errors.length)} still needed`, tone: 'todo' };
}

/** Which guided step of the client page an issue belongs to: the people, or the business details. */
export const stepOf = (issue: Issue): 'people' | 'business' => (issue.path.startsWith('people') ? 'people' : 'business');

/**
 * How many issues concern the given registration fields (and anything inside them), e.g. ["registeredOffice"]
 * counts "registration.registeredOffice.city". Used for the "N needed" count on a folded section.
 */
export function countUnder(issues: Issue[], fields: string[]): number {
  const roots = fields.map((f) => `registration.${f}`);
  return issues.filter((i) => roots.some((r) => i.path === r || i.path.startsWith(`${r}.`) || i.path.startsWith(`${r}[`))).length;
}

/** Issues grouped under the person (or "Business details") they concern, in first-seen order. */
export function groupByWho(issues: Issue[], fallback = 'Business details'): { who: string; items: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const i of issues) {
    const who = i.who ?? fallback;
    groups.set(who, [...(groups.get(who) ?? []), plainIssue(i)]);
  }
  return [...groups].map(([who, items]) => ({ who, items: [...new Set(items)] }));
}
