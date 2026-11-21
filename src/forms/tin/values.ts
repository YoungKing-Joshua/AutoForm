import type { ClientDoc, PersonDraft } from '../../domain/client';
import { peopleWithoutTin } from '../../domain/tinForm';
import type { FormValues } from '../../engine/fillPdf';
import { normalizeGhanaCard, normalizeTin } from '../../schema/common';
import { companyFullName, companyReg, slashDate } from '../consent';
import { B, digitsOnly, fullName, phone } from '../helpers';
import type { FormCopy } from '../types';

type SoleReg = {
  businessName?: string;
  activityDescription?: string;
  sectors?: (string | undefined)[];
  revenueEnvisaged?: number | string;
  employeesEnvisaged?: number | string;
  registeredOffice?: PersonDraft['residential'];
};

const isGhana = (s: string | undefined) => !s || /^\s*ghana\s*$/i.test(s);

/** "House number" boxes hold 8 characters: a short number goes there, a longer house name goes to "Building name". */
export function splitHouse(houseNo: string | undefined): { number: string; building: string } {
  const h = B(houseNo);
  if (!h) return { number: '', building: '' };
  return h.length <= 8 && /\d/.test(h) ? { number: h, building: '' } : { number: '', building: h };
}

/** The postal-number boxes are 2 prefix boxes + 11 number boxes: "NS 123" -> "NS" + "123"; plain digits go in the number boxes. */
export function postalBoxes(raw: string | undefined): string {
  const s = B(raw).replace(/P\.?\s?O\.?\s?BOX|\bBOX\b|\bPMB\b|\bDTD\b/g, '').replace(/[.#:]/g, ' ').trim();
  const m = /^([A-Z]{1,3})[\s-]*(\d+)$/.exec(s);
  if (m) return m[1]!.padEnd(2, ' ') + m[2]!;
  return '  ' + s.replace(/\s+/g, '');
}

/** Mother's "first name" and "maiden last name" from the full name (first word / last word), unless overridden. */
export function motherNames(p: PersonDraft): { first: string; maiden: string } {
  const parts = B(p.mothersFullName).split(' ').filter(Boolean);
  return {
    first: B(p.tinForm?.mothersFirstName) || (parts[0] ?? ''),
    maiden: B(p.tinForm?.mothersMaidenName) || (parts.length > 1 ? parts[parts.length - 1]! : ''),
  };
}

export function buildTinValues(doc: ClientDoc, p: PersonDraft): FormValues {
  const sole = doc.kind === 'sole';
  const reg = doc.registration as SoleReg;
  const creg = companyReg(doc);
  const t = p.tinForm;
  const a = p.residential;
  const v: FormValues = {};

  // 1. prior registration
  v['registered.yes'] = !!p.tin;
  v['registered.no'] = !p.tin;
  if (p.tin) v.oldTin = normalizeTin(p.tin).replace(/[^A-Z0-9]/g, '');

  // 2. category
  const category = t?.category ?? (sole ? 'Self employed' : 'Employee');
  v['category.self'] = category === 'Self employed';
  v['category.employee'] = category === 'Employee';
  v['category.mission'] = category === 'Foreign mission employee';
  v['category.other'] = category === 'Other';
  if (category === 'Employee') v['category.employer'] = B(t?.employer) || (sole ? '' : companyFullName(creg));
  if (category === 'Other') v['category.otherSpecify'] = B(t?.categoryOther);

  // 3. personal details
  v['title.mr'] = p.title === 'Mr';
  v['title.mrs'] = p.title === 'Mrs';
  v['title.ms'] = p.title === 'Ms';
  v['title.other'] = p.title === 'Miss' || p.title === 'Dr';
  if (p.title === 'Miss' || p.title === 'Dr') v['title.specify'] = B(p.title);
  v.firstName = B(p.firstName);
  v.middleName = B(p.middleName);
  v.lastName = B(p.lastName);
  v.previousName = B(p.formerName);
  v['gender.male'] = p.gender === 'Male';
  v['gender.female'] = p.gender === 'Female';
  v.occupation = B(p.occupation);
  for (const m of ['single', 'married', 'divorced', 'separated', 'widowed']) v[`marital.${m}`] = t?.maritalStatus?.toLowerCase() === m;
  v.dob = slashDate(p.dob);
  const birthCountry = B(t?.birthCountry) || 'GHANA';
  v.birthTown = B(t?.birthTown) || B(p.placeOfBirth);
  v.birthCountry = birthCountry;
  v.birthRegion = isGhana(birthCountry) ? B(t?.birthRegion) : 'N/A';
  v.birthDistrict = isGhana(birthCountry) ? B(t?.birthDistrict) : 'N/A';
  v.nationality = B(p.nationality);
  v['resident.yes'] = t?.resident !== false;
  v['resident.no'] = t?.resident === false;
  v.ssnit = B(t?.socialSecurityNumber);
  v['other.none'] = true;
  const mom = motherNames(p);
  v['mother.maiden'] = mom.maiden;
  v['mother.first'] = mom.first;

  // 5. identification
  const idType = t?.idType ?? 'National ID';
  v['id.national'] = idType === 'National ID';
  v['id.voters'] = idType === "Voter's ID";
  v['id.driver'] = idType === "Driver's License";
  v['id.passport'] = idType === 'Passport';
  v['id.number'] = p.ghanaCard && idType === 'National ID' ? normalizeGhanaCard(p.ghanaCard) : '';
  v['id.issueDate'] = slashDate(t?.idIssueDate);
  v['id.expiryDate'] = slashDate(t?.idExpiryDate);
  v['id.country'] = B(t?.idCountry) || 'GHANA';
  v['id.place'] = B(t?.idPlace);

  // 6. residential address
  const house = splitHouse(a?.houseNo);
  v['res.houseNo'] = house.number;
  v['res.building'] = house.building;
  v['res.street'] = B(a?.streetName);
  v['res.city'] = B(a?.city);
  v['res.area'] = B(t?.locationArea) || B(a?.landmark);
  v['res.postcode'] = B(t?.postalCode);
  v['res.country'] = a ? 'GHANA' : '';
  v['res.region'] = B(a?.region);
  v['res.district'] = B(a?.district);

  // 7. postal address
  if (p.boxNumber) {
    v['postal.pobox'] = true;
    v['postal.number'] = postalBoxes(p.boxNumber);
    v['postal.region'] = B(a?.region);
    v['postal.town'] = B(a?.city);
  } else {
    v['postal.same'] = true;
  }

  // 8. contact
  v['mobile.purpose'] = 'P';
  v.mobile = phone(p.mobile1);
  v['email.purpose'] = p.email ? 'P' : '';
  v.email = B(p.email);
  v['prefer.mobile'] = true;

  // 9. business (self-employed sole proprietors: from the registration)
  if (sole && category === 'Self employed') {
    const nature = reg.activityDescription || (reg.sectors ?? []).filter(Boolean).join(', ');
    v['business.nature'] = B(nature);
    v['business.turnover'] = digitsOnly(reg.revenueEnvisaged);
    v['business.employees'] = digitsOnly(reg.employeesEnvisaged);
    v['business.rgd.no'] = true;
    v['business.name'] = B(reg.businessName);
    const o = reg.registeredOffice;
    const bh = splitHouse(o?.houseNo);
    v['business.houseNo'] = bh.number;
    v['business.building'] = bh.building;
    v['business.street'] = B(o?.streetName);
    v['business.city'] = B(o?.city);
    v['business.country'] = o ? 'GHANA' : '';
    v['business.region'] = B(o?.region);
    v['business.district'] = B(o?.district);
  }

  // 10. declaration
  v['declaration.name'] = fullName(p);
  v['declaration.date'] = slashDate(creg.signing?.date);
  return v;
}

/** One TIN form per person without a TIN. */
export function buildTinCopies(doc: ClientDoc): FormCopy[] {
  return peopleWithoutTin(doc).map((p) => ({
    label: fullName(p) || 'Unnamed person',
    values: buildTinValues(doc, p),
    signers: { 'declaration.signature': p.id },
  }));
}
