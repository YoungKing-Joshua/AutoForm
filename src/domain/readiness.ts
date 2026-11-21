import type { z, ZodError } from 'zod';
import { ageOn, isRealDate } from '../lib/format';
import type { DeepPartial } from '../lib/types';
import { addressSchema } from '../schema/address';
import { personLabel, personSchema } from '../schema/person';
import { registrationSchema } from '../schema/registration';
import type { companySchema, soleProprietorshipSchema } from '../schema/registration';
import type { ClientDoc, PersonDraft } from './client';
import { checkAgainstTyped, suggestFromDigitalAddress } from './digitalAddress';
import { tinFormGaps } from './tinForm';

export interface Issue {
  /** Dotted path, e.g. "people[0].residential.city" or "registration.businessName". */
  path: string;
  message: string;
  /** Human label for the owner of the problem, e.g. "Director 1: Ama Mensah". */
  who?: string;
}

export interface Readiness {
  ready: boolean;
  errors: Issue[];
  warnings: Issue[];
}

type AnyRegistrationDraft = DeepPartial<z.input<typeof soleProprietorshipSchema>> &
  DeepPartial<z.input<typeof companySchema>>;

const friendly = (m: string) => (m.startsWith('Invalid input') ? 'Required' : m);

function fromZod(prefix: string, err: ZodError, who?: string): Issue[] {
  return err.issues.map((i) => ({
    path: [prefix, ...i.path.map(String)].join('.').replace(/\.(\d+)(?=\.|$)/g, '[$1]'),
    message: friendly(i.message),
    ...(who ? { who } : {}),
  }));
}

/** Everything referenced by the registration, with the role label(s) each person plays. */
function collectRoles(doc: ClientDoc, reg: AnyRegistrationDraft): Map<string, string[]> {
  const roles = new Map<string, string[]>();
  const add = (id: string | undefined, role: string) => {
    if (!id) return;
    roles.set(id, [...(roles.get(id) ?? []), role]);
  };
  if (doc.kind === 'sole') {
    add(reg.proprietorId, 'Proprietor');
  } else {
    (reg.directorIds ?? []).forEach((id, i) => add(id, `Director ${i + 1}`));
    add(reg.secretaryId, 'Secretary');
    (reg.subscribers ?? []).forEach((s, i) => add(s?.personId, `Subscriber ${i + 1}`));
  }
  return roles;
}

/**
 * Strict check of a client draft: is every field the forms mark mandatory present and valid?
 * Errors block printing; warnings are things worth a second look.
 */
export function checkReadiness(doc: ClientDoc): Readiness {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const reg = doc.registration as AnyRegistrationDraft;
  const byId = new Map<string, PersonDraft>(doc.people.map((p) => [p.id, p]));
  const roles = collectRoles(doc, reg);

  // 1. Registration fields
  // Companies saved before "companyType" was set on creation lack it; the app only fills companies limited by shares.
  const parsed = registrationSchema.safeParse({ ...(doc.kind === 'company' ? { companyType: 'shares' } : {}), ...doc.registration, kind: doc.kind });
  if (!parsed.success) errors.push(...fromZod('registration', parsed.error));

  // 2. Every referenced person exists and is complete
  const adultRoles = (r: string[]) => r.some((x) => /^(Proprietor|Director|Subscriber)/.test(x));
  for (const [id, roleList] of roles) {
    const person = byId.get(id);
    const who = `${roleList.join(' + ')}${person ? `: ${personLabel(person)}` : ''}`;
    if (!person) {
      errors.push({ path: 'registration', message: 'References a person who no longer exists', who });
      continue;
    }
    const idx = doc.people.findIndex((p) => p.id === id);
    const res = personSchema.safeParse(person);
    if (!res.success) errors.push(...fromZod(`people[${idx}]`, res.error, who));

    if (person.dob && isRealDate(person.dob) && adultRoles(roleList) && ageOn(person.dob) < 18) {
      errors.push({ path: `people[${idx}].dob`, message: 'Must be 18 or older', who });
    }
    if (!person.tin) {
      warnings.push({
        path: `people[${idx}].tin`,
        message: 'No TIN: a GRA TIN form must be filled and attached',
        who,
      });
      if (!person.mothersFullName) {
        warnings.push({
          path: `people[${idx}].mothersFullName`,
          message: "Mother's full name is needed for the TIN form",
          who,
        });
      }
      const gaps = tinFormGaps(person);
      if (gaps.length) {
        warnings.push({ path: `people[${idx}].tinForm`, message: `TIN form: still to fill in by hand or on the person card: ${gaps.join(', ')}`, who });
      }
    }
  }

  // 3. Cross-field rules
  if (reg.principalSameAsRegistered === false && !reg.principalPlace) {
    errors.push({ path: 'registration.principalPlace', message: 'Required when different from the registered office' });
  }
  if (reg.sectors?.includes('Others') && !reg.otherSector) {
    errors.push({ path: 'registration.otherSector', message: 'Specify the sector for "Others"' });
  }
  if ((reg.isicCodes?.length ?? 0) === 0 && !reg.activityDescription) {
    errors.push({
      path: 'registration.isicCodes',
      message: 'Give at least one ISIC code, or describe the business activities',
    });
  }
  if (doc.kind === 'sole' && reg.ownership === 'Owner Occupied' && reg.partRented && !reg.landlordName) {
    errors.push({ path: 'registration.landlordName', message: 'Landlord details needed when part of the premises is rented' });
  }

  if (doc.kind === 'company') {
    const dirs = reg.directorIds ?? [];
    if (new Set(dirs).size !== dirs.length) {
      errors.push({ path: 'registration.directorIds', message: 'The same person is listed as director twice' });
    }
    const subs = reg.subscribers ?? [];
    const totalShares = subs.reduce((n, s) => n + (s?.sharesToTake ?? 0), 0);
    const totalCash = subs.reduce((n, s) => n + (s?.considerationCash ?? 0), 0);
    const authorised = reg.shares?.authorisedEquity;
    const capital = reg.shares?.statedCapital;
    if (authorised !== undefined && totalShares > authorised) {
      errors.push({
        path: 'registration.subscribers',
        message: `Subscribers take ${totalShares} shares but only ${authorised} are authorised`,
      });
    }
    if (capital !== undefined && totalCash > capital) {
      errors.push({
        path: 'registration.subscribers',
        message: `Cash consideration (${totalCash}) exceeds stated capital (${capital})`,
      });
    }
    dirs.forEach((id, n) => {
      const person = byId.get(id);
      if (!person) return;
      const idx = doc.people.findIndex((p) => p.id === id);
      const who = `Director ${n + 1}: ${personLabel(person)}`;
      const occ = addressSchema.safeParse(person.occupationalAddress);
      if (!occ.success) errors.push(...fromZod(`people[${idx}].occupationalAddress`, occ.error, who));
      if (!person.otherDirectorships) {
        errors.push({ path: `people[${idx}].otherDirectorships`, message: 'Required (write NONE if there are none)', who });
      }
    });
    warnings.push({
      path: 'registration.directorIds',
      message: 'Confirm at least one director is resident in Ghana (Act 992)',
    });
  }

  // 4. Region or district that disagree with the address's own digital address (advice only, never changed)
  const addressCheck = (path: string, a: unknown, who?: string) => {
    const addr = (a ?? {}) as { digitalAddress?: string; region?: string; district?: string };
    const s = suggestFromDigitalAddress(addr.digitalAddress);
    const mismatch = s && checkAgainstTyped(s, addr).mismatch;
    if (mismatch) warnings.push({ path, message: mismatch, ...(who ? { who } : {}) });
  };
  for (const [id, roleList] of roles) {
    const person = byId.get(id);
    if (!person) continue;
    const idx = doc.people.findIndex((p) => p.id === id);
    const who = `${roleList.join(' + ')}: ${personLabel(person)}`;
    addressCheck(`people[${idx}].residential.region`, person.residential, who);
    if (roleList.some((r) => r.startsWith('Director'))) addressCheck(`people[${idx}].occupationalAddress.region`, person.occupationalAddress, who);
  }
  addressCheck('registration.registeredOffice.region', reg.registeredOffice);
  if (reg.principalSameAsRegistered === false) addressCheck('registration.principalPlace.region', reg.principalPlace);
  if (doc.kind === 'company') addressCheck('registration.auditor.address.region', reg.auditor?.address);

  // 5. People added but not used
  doc.people.forEach((p, i) => {
    if (!roles.has(p.id)) {
      warnings.push({
        path: `people[${i}]`,
        message: 'Not assigned to any role, so not on any form',
        who: personLabel(p) || `Person ${i + 1}`,
      });
    }
  });

  return { ready: errors.length === 0, errors, warnings };
}
