import { addPerson, createClient, updateRegistration } from '../db/clients';
import type { PersonDraft } from '../domain/client';
import { personLabel } from '../schema/person';
import type { RegistrationKind } from '../schema/registration';
import type { BusinessKey, PersonKey, ReadResult } from './message';
import { parseDate } from './parse';

export interface Roles {
  director: boolean;
  secretary: boolean;
  subscriber: boolean;
}

/** What the user confirmed on the review screen: plain strings as shown there. */
export interface ReviewedPerson {
  fields: Partial<Record<PersonKey, string>>;
  include: boolean;
  roles: Roles;
  /** Why this person was left out by default: their Ghana Card is already in the app or earlier in the paste. */
  duplicate?: string;
}

export interface Reviewed {
  kind: RegistrationKind;
  business: Partial<Record<BusinessKey, string>>;
  people: ReviewedPerson[];
  /** Sole proprietor only: use the person's home address as the business address. */
  businessAddressIsHome: boolean;
}

const NO_ROLES: Roles = { director: false, secretary: false, subscriber: false };

/** The review screen's starting state for a read message: every value as read, nobody given a role. */
export function startReview(r: ReadResult): Reviewed {
  const values = <K extends string>(fields: Partial<Record<K, { value: string }>>) =>
    Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, (f as { value: string }).value])) as Partial<Record<K, string>>;
  return {
    kind: r.kind,
    business: values(r.business),
    people: r.people.map((p) => ({ fields: values(p.fields), include: true, roles: { ...NO_ROLES } })),
    businessAddressIsHome: r.kind === 'sole' && r.addressBeforePerson,
  };
}

/**
 * Leave out (by default, visibly) anyone whose Ghana Card already belongs to a saved client or to an earlier person
 * in the same paste, as the spreadsheet import does. `existing` maps Ghana Card -> client name.
 */
export function markDuplicatePeople(r: Reviewed, existing: ReadonlyMap<string, string>): Reviewed {
  const seen = new Map<string, number>();
  return {
    ...r,
    people: r.people.map((p, i) => {
      const card = p.fields.ghanaCard;
      if (!card) return p;
      const inApp = existing.get(card);
      const earlier = seen.get(card);
      if (earlier === undefined) seen.set(card, i);
      const duplicate = inApp !== undefined
        ? `This Ghana Card is already saved for the client "${inApp}"`
        : earlier !== undefined ? `Same Ghana Card as person ${earlier + 1} in this message` : undefined;
      return duplicate ? { ...p, include: false, duplicate } : p;
    }),
  };
}

const defined = <T extends object>(o: T): T =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && !(typeof v === 'object' && Object.keys(v).length === 0))) as T;

/** A reviewed person as a stored draft. Values are saved as typed; the client page's checks flag anything still wrong. */
export function personFrom(f: ReviewedPerson['fields']): Omit<PersonDraft, 'id'> {
  return defined({
    title: f.title,
    firstName: f.firstName,
    middleName: f.middleName,
    lastName: f.lastName,
    gender: f.gender,
    dob: f.dob ? (parseDate(f.dob) ?? f.dob) : undefined,
    placeOfBirth: f.placeOfBirth,
    nationality: f.nationality,
    occupation: f.occupation,
    ghanaCard: f.ghanaCard,
    tin: f.tin,
    mobile1: f.mobile1,
    mobile2: f.mobile2,
    email: f.email,
    mothersFullName: f.mothersFullName,
    boxNumber: f.boxNumber,
    residential: defined({
      houseNo: f.houseNo,
      landmark: f.landmark,
      streetName: f.streetName,
      city: f.city,
      district: f.district,
      region: f.region,
      digitalAddress: f.digitalAddress,
    }),
  }) as Omit<PersonDraft, 'id'>;
}

const num = (s: string | undefined) => (s && /^\d+(\.\d+)?$/.test(s) ? Number(s) : undefined);

/** "Golden Loom Ltd" -> name "Golden Loom", ending "LTD": Form 3 has a separate tick box for the ending. */
export function splitCompanyName(name: string): { companyName: string; ending?: 'LTD' | 'LIMITED COMPANY' } {
  const m = /^(.*?)[\s,]+(ltd\.?|limited(?:\s+company)?)$/i.exec(name.trim());
  if (!m || !m[1]) return { companyName: name.trim() };
  return { companyName: m[1].trim(), ending: /^ltd/i.test(m[2]!) ? 'LTD' : 'LIMITED COMPANY' };
}

/** Create the draft client the user confirmed. Returns its id. Nothing is created before this is called. */
export async function commitReviewed(r: Reviewed): Promise<string> {
  const people = r.people.filter((p) => p.include);
  const b = r.business;
  const drafts = people.map((p) => personFrom(p.fields));
  const label = b.businessName || personLabel(drafts[0]) || 'Pasted client';
  const client = await createClient(r.kind, label);
  const ids: string[] = [];
  for (const d of drafts) ids.push((await addPerson(client.id, d as never)).id);

  const common = defined({
    activityDescription: b.activityDescription,
    revenueEnvisaged: num(b.revenueEnvisaged),
    employeesEnvisaged: num(b.employeesEnvisaged),
  });
  const office = b.businessDigitalAddress ? { digitalAddress: b.businessDigitalAddress } : {};

  if (r.kind === 'sole') {
    const owner = drafts[0];
    const home = owner?.residential ?? {};
    await updateRegistration(client.id, defined({
      ...common,
      ...(ids[0] ? { proprietorId: ids[0] } : {}),
      businessName: b.businessName,
      ownership: b.ownership,
      partRented: b.partRented ? b.partRented === 'Yes' : undefined,
      registeredOffice: r.businessAddressIsHome ? { ...home, ...office } : office,
      postal: owner?.boxNumber ? { number: owner.boxNumber } : {},
      contact: defined({ email: owner?.email, mobile1: owner?.mobile1 }),
    }) as never);
  } else {
    const withRole = (role: keyof Roles) => people.map((p, i) => (p.roles[role] ? ids[i]! : undefined)).filter((x): x is string => !!x);
    const name = b.businessName ? splitCompanyName(b.businessName) : undefined;
    const directors = withRole('director');
    const secretary = withRole('secretary')[0];
    const subscribers = withRole('subscriber');
    await updateRegistration(client.id, defined({
      ...common,
      ...(name ? { companyName: name.companyName, ...(name.ending ? { ending: name.ending } : {}) } : {}),
      registeredOffice: office,
      ...(directors.length ? { directorIds: directors } : {}),
      ...(secretary ? { secretaryId: secretary } : {}),
      ...(subscribers.length ? { subscribers: subscribers.map((personId) => ({ personId })) } : {}),
    }) as never);
  }
  return client.id;
}
