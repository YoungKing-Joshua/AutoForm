import type { ClientDoc, PersonDraft } from '../../domain/client';
import { companyFullName, companyReg, personById } from '../consent';
import { B, dateBoxes, fullName } from '../helpers';
import type { FormValues } from '../../engine/fillPdf';

/** The attestation block (a director and the secretary), identical on BO1 and BO2. */
export function boAttestation(doc: ClientDoc): { values: FormValues; signers: Record<string, string | undefined> } {
  const reg = companyReg(doc);
  const dirId = reg.directorIds?.[0];
  const date = dateBoxes(reg.signing?.date);
  return {
    values: {
      'attest.director.name': fullName(personById(doc, dirId)),
      'attest.director.position': 'DIRECTOR',
      'attest.director.date': date,
      'attest.secretary.name': fullName(personById(doc, reg.secretaryId)),
      'attest.secretary.position': 'COMPANY SECRETARY',
      'attest.secretary.date': date,
    },
    signers: { 'attest.director.signature': dirId, 'attest.secretary.signature': reg.secretaryId },
  };
}

/** Company block of Part A / section 2: the company is new, so it has no TIN or RGD number yet. */
export function boCompany(doc: ClientDoc): FormValues {
  return {
    'purpose.new': true,
    'company.name': companyFullName(companyReg(doc)),
    'company.country': 'GHANA',
  };
}

/** Residential address in one block: house, landmark, street, town, district, region, country, GPS code. */
export function longAddress(p: PersonDraft | undefined): string {
  const a = p?.residential;
  if (!a) return '';
  const parts = [a.houseNo, a.landmark, a.streetName, a.city, a.district, a.region ? `${a.region} REGION` : '', 'GHANA'];
  const main = parts.filter(Boolean).join(', ');
  return B(a.digitalAddress ? `${main}. DIGITAL ADDRESS: ${a.digitalAddress}` : main);
}
