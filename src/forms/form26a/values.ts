import type { ClientDoc } from '../../domain/client';
import { companyFullName, companyReg, contactLine, personById, residenceLine, slashDate } from '../consent';
import { B, fullName } from '../helpers';
import type { FormCopy } from '../types';

/** Form 26A: one sheet per director. */
export function buildForm26aCopies(doc: ClientDoc): FormCopy[] {
  const reg = companyReg(doc);
  const ids: (string | undefined)[] = reg.directorIds?.length ? reg.directorIds : [undefined];
  return ids.map((id, i) => {
    const p = personById(doc, id);
    return {
      label: `Director ${i + 1}${p ? `: ${fullName(p)}` : ''}`,
      values: {
        'company.name': companyFullName(reg),
        'person.name': fullName(p),
        'person.formerName': B(p?.formerName),
        'person.poBox': B(p?.boxNumber),
        'person.residence': residenceLine(p),
        'person.contact': contactLine(p),
        date: slashDate(reg.signing?.date),
      },
      signers: { 'person.signature': id },
    };
  });
}
