import type { z } from 'zod';
import type { ClientDoc, PersonDraft } from '../../domain/client';
import type { FormValues } from '../../engine/fillPdf';
import type { DeepPartial } from '../../lib/types';
import { SECTORS } from '../../schema/business';
import { normalizeDigitalAddress } from '../../schema/common';
import { SECRETARY_QUALIFICATIONS, type companySchema } from '../../schema/registration';
import { B, dateBoxes, digitsOnly, fullName, ghanaCardTail, phone, tinBoxes } from '../helpers';

type CompanyDraft = DeepPartial<z.input<typeof companySchema>>;
type Addr = { houseNo?: string; streetName?: string; city?: string; district?: string; region?: string; digitalAddress?: string } | undefined;

/** Form 3's digital-address boxes are 9 or 10 wide: write the code without hyphens ("WS1436447"). */
const digitalBoxes = (s: string | undefined) => (s ? B(normalizeDigitalAddress(s)).replace(/-/g, '') : '');

function addr(v: FormValues, prefix: string, a: Addr, country = false) {
  v[`${prefix}.digitalAddress`] = digitalBoxes(a?.digitalAddress);
  v[`${prefix}.houseNo`] = B(a?.houseNo);
  v[`${prefix}.street`] = B(a?.streetName);
  v[`${prefix}.city`] = B(a?.city);
  v[`${prefix}.district`] = B(a?.district);
  v[`${prefix}.region`] = B(a?.region);
  if (country) v[`${prefix}.country`] = a ? 'GHANA' : '';
}

const TITLES = ['Mr', 'Mrs', 'Miss', 'Ms', 'Dr'] as const;

/** The fields every individual block (director, secretary, subscriber) has in common. */
function individual(v: FormValues, pfx: string, p: PersonDraft | undefined, withContact: boolean) {
  for (const t of TITLES) v[`${pfx}.title.${t.toLowerCase()}`] = p?.title === t;
  v[`${pfx}.firstName`] = B(p?.firstName);
  v[`${pfx}.middleName`] = B(p?.middleName);
  v[`${pfx}.lastName`] = B(p?.lastName);
  v[`${pfx}.formerName`] = B(p?.formerName);
  v[`${pfx}.gender.male`] = p?.gender === 'Male';
  v[`${pfx}.gender.female`] = p?.gender === 'Female';
  v[`${pfx}.dob`] = dateBoxes(p?.dob);
  v[`${pfx}.placeOfBirth`] = B(p?.placeOfBirth);
  v[`${pfx}.nationality`] = B(p?.nationality);
  v[`${pfx}.occupation`] = B(p?.occupation);
  v[`${pfx}.tin`] = tinBoxes(p?.tin);
  v[`${pfx}.ghanaCard`] = ghanaCardTail(p?.ghanaCard);
  if (withContact) {
    v[`${pfx}.mobile1`] = phone(p?.mobile1);
    v[`${pfx}.mobile2`] = phone(p?.mobile2);
    v[`${pfx}.email`] = B(p?.email);
  }
}

function attest(v: FormValues, pfx: string, p: PersonDraft | undefined) {
  v[`${pfx}.tin`] = tinBoxes(p?.tin);
  v[`${pfx}.ghanaCard`] = ghanaCardTail(p?.ghanaCard);
  v[`${pfx}.name`] = fullName(p);
}

/** Everything Form 3 takes, from a (possibly half-filled) company client. Corporate and trustee sections stay blank. */
export function buildForm3Values(doc: ClientDoc): FormValues {
  const reg = doc.registration as CompanyDraft;
  const person = (id: string | undefined) => doc.people.find((x) => x.id === id);
  const v: FormValues = {};

  // A
  v['constitution.registered'] = reg.constitution === 'registered';
  v['constitution.standard'] = reg.constitution === 'standard';
  v['company.name'] = B(reg.companyName);
  v['ending.ltd'] = reg.ending === 'LTD';
  v['ending.limitedCompany'] = reg.ending === 'LIMITED COMPANY';
  v['presentedBy.name'] = B(reg.presentedBy?.name);
  v['presentedBy.tin'] = tinBoxes(reg.presentedBy?.tin);

  // B / C / D
  for (const s of SECTORS) v[`sector.${s}`] = reg.sectors?.includes(s) ?? false;
  v['sector.otherText'] = B(reg.otherSector);
  [0, 1, 2, 3].forEach((i) => (v[`isic.${i + 1}`] = B(reg.isicCodes?.[i])));
  v['business.activityDescription'] = B(reg.activityDescription);
  v['business.objects'] = B(reg.objects);

  // E / F
  addr(v, 'office', reg.registeredOffice);
  v['principal.same'] = reg.principalSameAsRegistered === true;
  if (reg.principalSameAsRegistered === false) addr(v, 'principal', reg.principalPlace);

  // Postal + contact
  if (reg.postal) {
    v['postal.careOf'] = B(reg.postal.careOf);
    v['postal.type.poBox'] = reg.postal.type === 'P O BOX';
    v['postal.type.pmb'] = reg.postal.type === 'PMB';
    v['postal.type.dtd'] = reg.postal.type === 'DTD';
    v['postal.number'] = B(reg.postal.number);
    v['postal.town'] = B(reg.postal.town);
    v['postal.region'] = B(reg.postal.region);
  }
  const c = reg.contact;
  v['contact.phone1'] = phone(c?.phone1);
  v['contact.phone2'] = phone(c?.phone2);
  v['contact.mobile1'] = phone(c?.mobile1);
  v['contact.mobile2'] = phone(c?.mobile2);
  v['contact.fax'] = B(c?.fax);
  v['contact.email'] = B(c?.email);
  v['contact.website'] = B(c?.website);

  // J / K directors
  const dirs = (reg.directorIds ?? []).slice(0, 2).map((id) => person(id));
  dirs.forEach((p, i) => {
    const pfx = `director${i + 1}`;
    for (const k of ['insolvent', 'fraud', 'promotion'] as const) {
      const yes = p?.declarations?.[k] === true;
      v[`${pfx}.decl.${k}.yes`] = !!p && yes;
      v[`${pfx}.decl.${k}.no`] = !!p && !yes;
    }
    v[`${pfx}.statDecl`] = !!p;
    v[`${pfx}.consent`] = !!p;
    individual(v, pfx, p, true);
    addr(v, `${pfx}.res`, p?.residential, true);
    addr(v, `${pfx}.occ`, p?.occupationalAddress, true);
    v[`${pfx}.otherDirectorships`] = B(p?.otherDirectorships);
  });

  // L secretary
  const sec = person(reg.secretaryId);
  SECRETARY_QUALIFICATIONS.forEach((q, i) => (v[`secretary.qual.${i}`] = reg.secretaryQualifications?.includes(q) ?? false));
  v['secretary.consent'] = !!sec;
  individual(v, 'secretary', sec, true);
  addr(v, 'secretary.res', sec?.residential, true);
  v['secretary.email2'] = B(sec?.email);

  // Attested by: two directors + secretary (default), or a stamp with one director + secretary
  if (reg.attestation === 'stamp') {
    attest(v, 'attest.stamp.director', dirs[0]);
    attest(v, 'attest.stamp.secretary', sec);
  } else if (dirs.length || sec) {
    attest(v, 'attest.alt.director1', dirs[0]);
    attest(v, 'attest.alt.director2', dirs[1]);
    attest(v, 'attest.alt.secretary', sec);
  }

  // N auditor
  const a = reg.auditor;
  v['auditor.tin'] = tinBoxes(a?.tin);
  v['auditor.ghanaCard'] = ghanaCardTail(a?.ghanaCard).replace(/-/g, '');
  v['auditor.firmName'] = B(a?.firmName);
  addr(v, 'auditor', a?.address);
  v['auditor.poBox'] = B(a?.poBox);
  v['auditor.pmbDtd'] = B(a?.pmbDtd);
  v['auditor.mobile'] = phone(a?.mobile);
  v['auditor.officePhone'] = phone(a?.officePhone);
  v['auditor.consent'] = !!a?.firmName;

  // O shares: issued shares and cash paid are the subscribers' totals
  const subs = (reg.subscribers ?? []).slice(0, 2);
  const issued = subs.reduce((n, s) => n + (s?.sharesToTake ?? 0), 0);
  const cash = subs.reduce((n, s) => n + (s?.considerationCash ?? 0), 0);
  const sh = reg.shares;
  const pref = sh?.authorisedPreference ?? 0;
  v['shares.authorised'] = sh?.authorisedEquity !== undefined ? digitsOnly((sh.authorisedEquity ?? 0) + pref) : '';
  v['shares.statedCapital'] = digitsOnly(sh?.statedCapital);
  v['shares.authorisedEquity'] = digitsOnly(sh?.authorisedEquity);
  v['shares.authorisedPref'] = pref ? digitsOnly(pref) : '';
  v['shares.issuedEquity'] = issued ? digitsOnly(issued) : '';
  v['shares.cashEquity'] = cash ? digitsOnly(cash) : '';

  // P / Q subscribers (individuals)
  subs.forEach((s, i) => {
    const pfx = `subscriber${i + 1}`;
    const p = person(s?.personId);
    individual(v, pfx, p, false);
    v[`${pfx}.digitalAddress`] = digitalBoxes(p?.residential?.digitalAddress);
    v[`${pfx}.address`] = B([p?.residential?.houseNo, p?.residential?.streetName, p?.residential?.city].filter(Boolean).join(' '));
    v[`${pfx}.shares`] = digitsOnly(s?.sharesToTake);
    v[`${pfx}.cash`] = digitsOnly(s?.considerationCash);
  });

  // W / X
  v['msme.revenue'] = digitsOnly(reg.revenueEnvisaged);
  v['msme.employees'] = digitsOnly(reg.employeesEnvisaged);
  v['bop.now'] = reg.bop === 'now';
  v['bop.later'] = reg.bop === 'later';
  v['bop.have'] = reg.bop === 'have';
  v['bop.reference'] = B(reg.bopReference);

  return v;
}
