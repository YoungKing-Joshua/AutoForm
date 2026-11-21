import type { ClientDoc } from '../../domain/client';
import { companyFullName, companyReg, personById, residenceLine, slashDate } from '../consent';
import { B, fullName, phone } from '../helpers';
import type { FormCopy } from '../types';

/** Form 26B: one sheet, for the company secretary. */
export function buildForm26bCopies(doc: ClientDoc): FormCopy[] {
  const reg = companyReg(doc);
  const p = personById(doc, reg.secretaryId);
  const quals = ((doc.registration as { secretaryQualifications?: (string | undefined)[] }).secretaryQualifications ?? []).filter(Boolean);
  return [
    {
      label: p ? `Secretary: ${fullName(p)}` : 'Secretary',
      values: {
        'company.name': companyFullName(reg),
        'person.name': fullName(p),
        'person.formerName': B(p?.formerName),
        'person.residence': residenceLine(p),
        'person.poBox': B(p?.boxNumber),
        'person.mobile': phone(p?.mobile1),
        'person.qualification': B(quals.join('; ')),
        date: slashDate(reg.signing?.date),
      },
      signers: { 'person.signature': reg.secretaryId },
    },
  ];
}
