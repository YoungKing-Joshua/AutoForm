import type { ClientDoc } from '../../domain/client';
import { beneficialOwners, fmtPct } from '../../domain/beneficial';
import { normalizeGhanaCard, normalizeTin } from '../../schema/common';
import { companyReg, contactLine, slashDate } from '../consent';
import { B, fullName } from '../helpers';
import { sampleCompanyClient } from '../sample';
import { formUrl, type FormCopy, type FormDef } from '../types';
import { BO2_KEYS } from '../bo2/keys';
import { boAttestation, boCompany, longAddress } from './shared';

/** "1990-05-14" -> "14-05-1990" (BO2 asks for DD-MM-YYYY). */
const dashDate = (iso: string | undefined) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('-') : '');

const REASON_KEYS = {
  'Head of State / Government': 'reason.head',
  'Senior Political Party Official': 'reason.party',
  'Government Official': 'reason.govt',
  'Judicial Official': 'reason.judicial',
  'Military Official': 'reason.military',
  'Executive of State-Owned Company': 'reason.soe',
  'Important Political Party Official': 'reason.partyOfficial',
} as const;

/** BO2: one sheet per natural-person beneficial owner. */
export function buildBo2Copies(doc: ClientDoc): FormCopy[] {
  const reg = companyReg(doc);
  const a = boAttestation(doc);
  return beneficialOwners(doc).map((o, i) => {
    const p = o.person;
    const bo = p.beneficialOwner;
    const v: FormCopy['values'] = { ...boCompany(doc), ...a.values };
    v['bo.firstName'] = B([p.firstName, p.middleName].filter(Boolean).join(' '));
    v['bo.lastName'] = B(p.lastName);
    v['bo.previousName'] = B(p.formerName);
    v['bo.dob'] = dashDate(p.dob);
    v['bo.placeOfBirth'] = B(p.placeOfBirth);
    v['bo.nationality'] = B(p.nationality);
    v['bo.residential'] = longAddress(p);
    v['bo.service'] = B(bo?.serviceAddress) || longAddress(p);
    v['bo.digital'] = B(p.residential?.digitalAddress);
    v['bo.tin'] = p.tin ? normalizeTin(p.tin) : '';
    v['bo.phone'] = contactLine(p);
    v['bo.email'] = B(p.email);
    v['bo.idType'] = B(bo?.idType) || 'GHANA CARD';
    v['bo.idNumber'] = p.ghanaCard ? normalizeGhanaCard(p.ghanaCard) : '';
    v['bo.idCountry'] = B(bo?.idCountry) || 'GHANA';
    v['bo.placeOfWork'] = B(bo?.placeOfWork) || B(p.occupation);
    const became = bo?.becameOwner ?? reg.signing?.date;
    v['became.date'] = slashDate(became);

    // Part C: politically exposed person
    const pep = bo?.pep ?? 'no';
    v['pep.no'] = pep === 'no';
    v['pep.domestic'] = pep === 'domestic';
    v['pep.international'] = pep === 'international';
    if (pep !== 'no') {
      v['conn.self'] = bo?.pepConnection === 'In person';
      v['conn.family'] = bo?.pepConnection === 'Immediate family of';
      v['conn.associate'] = bo?.pepConnection === 'Close associate of';
      if (bo?.pepConnection && bo.pepConnection !== 'In person') {
        v['holder.firstName'] = B(bo.holder?.firstName);
        v['holder.lastName'] = B(bo.holder?.lastName);
        v['holder.previousName'] = B(bo.holder?.previousName);
        v['holder.dob'] = dashDate(bo.holder?.dob);
      }
      if (bo?.pepReason) v[REASON_KEYS[bo.pepReason]] = true;
      v['holder.role'] = B(bo?.holder?.role);
    }

    // Part D: nature of interest
    const holds = o.directPct > 0;
    v['share.no'] = !holds;
    v['share.direct'] = holds;
    if (holds) {
      v['share.pctDirect'] = fmtPct(o.directPct);
      v['share.pctIndirect'] = '0';
    }
    v['vote.no'] = !holds;
    v['vote.direct'] = holds;
    if (holds) {
      v['vote.pct'] = fmtPct(o.directPct);
      v['vote.vetoYes'] = bo?.veto === true;
      v['vote.vetoNo'] = bo?.veto !== true;
    }
    const appoint = bo?.rightToAppoint ?? o.directPct > 50;
    v['appoint.yes'] = appoint;
    v['appoint.no'] = !appoint;
    const sec = B(bo?.otherSecurities);
    v['securities.yes'] = !!sec;
    v['securities.no'] = !sec;
    v['securities.desc'] = sec;
    const ctl = B(bo?.otherControl);
    v['control.yes'] = !!ctl;
    v['control.no'] = !ctl;
    v['control.desc'] = ctl;
    return { label: `Owner ${i + 1}: ${fullName(p)} (${fmtPct(o.directPct)}%)`, values: v, signers: a.signers };
  });
}

export const bo2: FormDef = {
  id: 'bo2',
  title: 'BO2: Beneficial owner, natural person (one per owner)',
  kind: 'company',
  pdfUrl: formUrl('bo2.pdf'),
  mappingUrl: formUrl('bo2.mapping.json'),
  keys: BO2_KEYS,
  /** The form is pages 1 and 2; page 3 is only the office-use date box, then instructions. */
  pages: [0, 1],
  copies: buildBo2Copies,
  buildValues: (doc) => buildBo2Copies(doc)[0]?.values ?? {},
  signers: (doc) => buildBo2Copies(doc)[0]?.signers ?? {},
  sampleClient: sampleCompanyClient,
};
