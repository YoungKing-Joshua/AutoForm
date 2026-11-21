import { db } from '../db/db';
import type { ClientDoc, PersonDraft } from '../domain/client';
import { personLabel } from '../schema/person';
import type { RegistrationKind } from '../schema/registration';
import { rolesIn, type BusinessKey, type PersonKey, type ReadResult } from './message';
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

/** Roles a person stated in their own "Role:" answer (template); nothing is ticked otherwise. */
function rolesFrom(stated: string | undefined): Roles {
  const r = rolesIn(stated ?? '');
  return { director: r.includes('Director'), secretary: r.includes('Secretary'), subscriber: r.includes('Shareholder') };
}

/**
 * The review screen's starting state for a read message: every value as read. Roles are ticked only where the
 * person's own "Role:" answer names them; a message without that line ticks nothing.
 */
export function startReview(r: ReadResult): Reviewed {
  const values = <K extends string>(fields: Partial<Record<K, { value: string }>>) =>
    Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, (f as { value: string }).value])) as Partial<Record<K, string>>;
  const hasOfficeAddress = !!(r.business.officeHouseNo || r.business.officeStreet || r.business.officeCity);
  return {
    kind: r.kind,
    business: values(r.business),
    people: r.people.map((p) => ({ fields: values(p.fields), include: true, roles: rolesFrom(p.fields.roles?.value) })),
    businessAddressIsHome: r.kind === 'sole' && r.addressBeforePerson && !hasOfficeAddress,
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
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== '' && !(typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length === 0))) as T;

const isoOrAsTyped = (s: string | undefined) => (s ? (parseDate(s) ?? s) : undefined);
const num = (s: string | undefined) => (s && /^\d+(\.\d+)?$/.test(s) ? Number(s) : undefined);
const yesNo = (s: string | undefined) => (s === 'Yes' ? true : s === 'No' ? false : undefined);
const address = (a: { houseNo?: string; landmark?: string; streetName?: string; city?: string; district?: string; region?: string; digitalAddress?: string }) => defined(a);

/** A reviewed person as a stored draft. Values are saved as typed; the client page's checks flag anything still wrong. */
export function personFrom(f: ReviewedPerson['fields']): Omit<PersonDraft, 'id'> {
  return defined({
    title: f.title,
    firstName: f.firstName,
    middleName: f.middleName,
    lastName: f.lastName,
    gender: f.gender,
    dob: isoOrAsTyped(f.dob),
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
    residential: address({ houseNo: f.houseNo, landmark: f.landmark, streetName: f.streetName, city: f.city, district: f.district, region: f.region, digitalAddress: f.digitalAddress }),
    occupationalAddress: address({ houseNo: f.workHouseNo, streetName: f.workStreet, city: f.workCity, district: f.workDistrict, region: f.workRegion, digitalAddress: f.workDigitalAddress }),
    otherDirectorships: f.otherDirectorships,
    tinForm: defined({
      maritalStatus: f.maritalStatus,
      birthRegion: f.birthRegion,
      birthDistrict: f.birthDistrict,
      idIssueDate: isoOrAsTyped(f.idIssueDate),
      idExpiryDate: isoOrAsTyped(f.idExpiryDate),
    }),
  }) as Omit<PersonDraft, 'id'>;
}

/** "Golden Loom Ltd" -> name "Golden Loom", ending "LTD": Form 3 has a separate tick box for the ending. */
export function splitCompanyName(name: string): { companyName: string; ending?: 'LTD' | 'LIMITED COMPANY' } {
  const m = /^(.*?)[\s,]+(ltd\.?|limited(?:\s+company)?)$/i.exec(name.trim());
  if (!m || !m[1]) return { companyName: name.trim() };
  return { companyName: m[1].trim(), ending: /^ltd/i.test(m[2]!) ? 'LTD' : 'LIMITED COMPANY' };
}

const BOP: Record<string, string> = { 'Apply now': 'now', 'Apply later': 'later', 'Already have': 'have' };
const CONSTITUTION: Record<string, string> = { Standard: 'standard', 'Own (registered)': 'registered' };

/**
 * The client the user confirmed, built in memory and not saved, so it can be checked (and its forms shown)
 * before anything is stored. Same shape as a client made with createClient + addPerson.
 */
export function draftFromReview(r: Reviewed, now = Date.now()): ClientDoc {
  const included = r.people.filter((p) => p.include);
  const b = r.business;
  const people: PersonDraft[] = included.map((p) => ({ nationality: 'Ghanaian', ...personFrom(p.fields), id: crypto.randomUUID() }));
  const ids = people.map((p) => p.id);
  const office = address({
    houseNo: b.officeHouseNo, landmark: b.officeLandmark, streetName: b.officeStreet, city: b.officeCity,
    district: b.officeDistrict, region: b.officeRegion, digitalAddress: b.businessDigitalAddress,
  });
  const owner = people[0];
  const common = defined({
    // No ISIC codes come from a message: the activities are described instead (the forms accept either).
    isicCodes: [] as string[],
    activityDescription: b.activityDescription,
    sectors: b.sectors ? b.sectors.split(/;\s*/).filter(Boolean) : undefined,
    revenueEnvisaged: num(b.revenueEnvisaged),
    employeesEnvisaged: num(b.employeesEnvisaged),
    principalSameAsRegistered: yesNo(b.principalSame),
    bop: b.bop ? BOP[b.bop] : undefined,
    registeredOffice: r.kind === 'sole' && r.businessAddressIsHome ? { ...(owner?.residential ?? {}), ...office } : office,
  });

  let registration: Record<string, unknown>;
  if (r.kind === 'sole') {
    registration = defined({
      ...common,
      proprietorId: ids[0],
      businessName: b.businessName,
      commencementDate: isoOrAsTyped(b.commencementDate),
      ownership: b.ownership,
      partRented: yesNo(b.partRented),
      // The box type is read from the number as written ("PMB 12", "DTD 4"); otherwise it is a P.O. Box.
      postal: owner?.boxNumber
        ? defined({ type: /^pmb\b/i.test(owner.boxNumber) ? 'PMB' : /^dtd\b/i.test(owner.boxNumber) ? 'DTD' : 'P O BOX', number: owner.boxNumber, town: b.postalTown, region: b.postalRegion })
        : undefined,
      contact: defined({ email: b.contactEmail || owner?.email, mobile1: b.contactPhone || owner?.mobile1 }),
    });
  } else {
    const withRole = (role: keyof Roles) => included.map((p, i) => (p.roles[role] ? i : -1)).filter((i) => i >= 0);
    const name = b.businessName ? splitCompanyName(b.businessName) : undefined;
    const secretary = withRole('secretary')[0];
    const qualification = secretary !== undefined ? included[secretary]!.fields.secretaryQualification : undefined;
    registration = defined({
      ...common,
      companyType: 'shares',
      ...(name ? { companyName: name.companyName, ...(name.ending ? { ending: name.ending } : {}) } : {}),
      constitution: b.constitution ? CONSTITUTION[b.constitution] : undefined,
      directorIds: withRole('director').map((i) => ids[i]!),
      secretaryId: secretary !== undefined ? ids[secretary] : undefined,
      secretaryQualifications: qualification ? [qualification] : undefined,
      subscribers: withRole('subscriber').map((i) => defined({
        personId: ids[i]!,
        sharesToTake: num(included[i]!.fields.sharesToTake),
        considerationCash: num(included[i]!.fields.considerationCash),
      })),
      shares: defined({ authorisedEquity: num(b.authorisedShares), statedCapital: num(b.statedCapital) }),
      auditor: defined({
        firmName: b.auditorName,
        mobile: b.auditorPhone,
        address: address({
          houseNo: b.auditorHouseNo, streetName: b.auditorStreet, city: b.auditorCity,
          district: b.auditorDistrict, region: b.auditorRegion, digitalAddress: b.auditorDigitalAddress,
        }),
      }),
      presentedBy: defined({ name: b.presenterName, tin: b.presenterTin }),
      contact: defined({ email: b.contactEmail, mobile1: b.contactPhone }),
    });
    for (const k of ['directorIds', 'subscribers'] as const) if ((registration[k] as unknown[]).length === 0) delete registration[k];
  }

  return {
    id: crypto.randomUUID(),
    label: (b.businessName || personLabel(people[0]) || 'Pasted client').trim(),
    kind: r.kind,
    status: 'draft',
    people,
    registration: { kind: r.kind, ...registration } as ClientDoc['registration'],
    createdAt: now,
    updatedAt: now,
  };
}

/** Save the client the user confirmed (as a draft). Returns its id. Nothing is saved before this is called. */
export async function commitReviewed(r: Reviewed): Promise<string> {
  const doc = draftFromReview(r);
  await db.clients.add(doc);
  return doc.id;
}
