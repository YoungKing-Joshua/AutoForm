import type { ClientDoc } from '../../domain/client';
import type { FormValues } from '../../engine/fillPdf';
import type { DeepPartial } from '../../lib/types';
import { SECTORS } from '../../schema/business';
import type { soleProprietorshipSchema } from '../../schema/registration';
import type { z } from 'zod';
import { B, addressValues, dateBoxes, digitsOnly, fullName, ghanaCardTail, phone, tinBoxes } from '../helpers';

type SoleDraft = DeepPartial<z.input<typeof soleProprietorshipSchema>>;

/**
 * Turn a client record into the values Form A takes. Works on half-filled drafts: whatever is
 * missing is simply left blank (see checkReadiness for what is required).
 */
export function buildFormAValues(doc: ClientDoc): FormValues {
  const reg = doc.registration as SoleDraft;
  const p = doc.people.find((x) => x.id === reg.proprietorId);
  const v: FormValues = {};

  // A / B / C
  v['business.name'] = B(reg.businessName);
  for (const s of SECTORS) v[`sector.${s}`] = reg.sectors?.includes(s) ?? false;
  v['sector.otherText'] = B(reg.otherSector);
  (reg.isicCodes ?? []).slice(0, 3).forEach((code, i) => (v[`isic.${i + 1}`] = B(code)));
  v['business.activityDescription'] = B(reg.activityDescription);
  v['commencement.date'] = dateBoxes(reg.commencementDate);

  // D registered office + premises
  Object.assign(v, addressValues('office', reg.registeredOffice));
  v['premises.rented'] = reg.ownership === 'Rented';
  v['premises.ownerOccupied'] = reg.ownership === 'Owner Occupied';
  v['premises.freeUse'] = reg.ownership === 'Free Use';
  if (reg.ownership === 'Owner Occupied' && reg.partRented !== undefined) {
    v['premises.partRented.yes'] = reg.partRented === true;
    v['premises.partRented.no'] = reg.partRented === false;
  }
  v['landlord.name'] = reg.partRented ? B(reg.landlordName) : '';

  // E principal place of business: ticked "Yes", or filled in when different
  v['principal.same'] = reg.principalSameAsRegistered === true;
  if (reg.principalSameAsRegistered === false) Object.assign(v, addressValues('principal', reg.principalPlace));

  // G postal
  if (reg.postal) {
    v['postal.careOf'] = B(reg.postal.careOf);
    v['postal.type.poBox'] = reg.postal.type === 'P O BOX';
    v['postal.type.pmb'] = reg.postal.type === 'PMB';
    v['postal.type.dtd'] = reg.postal.type === 'DTD';
    v['postal.number'] = B(reg.postal.number);
    v['postal.town'] = B(reg.postal.town);
    v['postal.region'] = B(reg.postal.region);
  }

  // H contact
  const c = reg.contact;
  v['contact.phone1'] = phone(c?.phone1);
  v['contact.phone2'] = phone(c?.phone2);
  v['contact.mobile1'] = phone(c?.mobile1);
  v['contact.mobile2'] = phone(c?.mobile2);
  v['contact.fax'] = B(c?.fax);
  v['contact.email'] = B(c?.email);
  v['contact.website'] = B(c?.website);

  // I proprietor
  v['proprietor.title.mr'] = p?.title === 'Mr';
  v['proprietor.title.mrs'] = p?.title === 'Mrs';
  v['proprietor.title.miss'] = p?.title === 'Miss';
  v['proprietor.title.ms'] = p?.title === 'Ms';
  v['proprietor.title.dr'] = p?.title === 'Dr';
  v['proprietor.firstName'] = B(p?.firstName);
  v['proprietor.middleName'] = B(p?.middleName);
  v['proprietor.lastName'] = B(p?.lastName);
  v['proprietor.formerName'] = B(p?.formerName);
  v['proprietor.gender.male'] = p?.gender === 'Male';
  v['proprietor.gender.female'] = p?.gender === 'Female';
  v['proprietor.dob'] = dateBoxes(p?.dob);
  v['proprietor.nationality'] = B(p?.nationality);
  v['proprietor.occupation'] = B(p?.occupation);
  v['proprietor.mobile1'] = phone(p?.mobile1);
  v['proprietor.mobile2'] = phone(p?.mobile2);
  v['proprietor.email'] = B(p?.email);
  v['proprietor.tin'] = tinBoxes(p?.tin);
  v['proprietor.ghanaCard'] = ghanaCardTail(p?.ghanaCard);

  // J residential address (the form's country line: all addresses here are Ghanaian)
  Object.assign(v, addressValues('residential', p?.residential));
  v['residential.country'] = p?.residential ? 'GHANA' : '';

  // K / L
  v['msme.revenue'] = digitsOnly(reg.revenueEnvisaged);
  v['msme.employees'] = digitsOnly(reg.employeesEnvisaged);
  v['bop.now'] = reg.bop === 'now';
  v['bop.later'] = reg.bop === 'later';
  v['bop.have'] = reg.bop === 'have';
  v['bop.reference'] = B(reg.bopReference);

  // M declaration (signature and date stay blank for the applicant)
  v['declaration.name'] = fullName(p);

  return v;
}
