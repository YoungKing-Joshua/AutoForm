import type { ClientDoc } from '../../domain/client';
import { MONTHS, companyReg, personById } from '../consent';
import { B, fullName } from '../helpers';
import type { FormCopy } from '../types';

/**
 * Form 26C: one statutory declaration per director. The year is printed as "2020" on the blank, so it is always
 * written over: the signing date's year, or this year when no date is set.
 */
export function buildForm26cCopies(doc: ClientDoc, now: Date = new Date()): FormCopy[] {
  const reg = companyReg(doc);
  const ids: (string | undefined)[] = reg.directorIds?.length ? reg.directorIds : [undefined];
  const iso = reg.signing?.date;
  const m = iso && /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const year = m ? m[1]! : String(now.getFullYear());
  const day = m ? String(Number(m[3])) : '';
  const month = m ? (MONTHS[Number(m[2]) - 1] ?? '') : '';
  return ids.map((id, i) => {
    const p = personById(doc, id);
    const a = p?.residential;
    const name = fullName(p);
    return {
      label: `Director ${i + 1}${p ? `: ${name}` : ''}`,
      values: {
        'person.name': name,
        'declarant.name': name,
        'declarant.houseNo': B(a?.houseNo),
        'declarant.landmark': B(a?.landmark),
        'declarant.street': B(a?.streetName),
        'declarant.town': B(a?.city),
        'declared.at': B(reg.signing?.place),
        'dated.day': day,
        'dated.month': month,
        'dated.year': year,
        'applicant.name': name,
      },
      signers: { 'applicant.signature': id },
    };
  });
}
