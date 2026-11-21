import type { ClientDoc } from '../../domain/client';
import { beneficialOwners } from '../../domain/beneficial';
import { fullName } from '../helpers';
import { sampleCompanyClient } from '../sample';
import { formUrl, type FormCopy, type FormDef } from '../types';
import { BO1_KEYS } from '../bo1/keys';
import { boAttestation, boCompany } from './shared';

export const BO1_MAX_ROWS = 15;

/** BO1: one sheet for the company, listing every beneficial owner (all natural persons here). */
export function buildBo1Copies(doc: ClientDoc): FormCopy[] {
  const owners = beneficialOwners(doc);
  const a = boAttestation(doc);
  const values: FormCopy['values'] = {
    ...boCompany(doc),
    'type.shares': true,
    none: owners.length === 0,
    ...a.values,
  };
  owners.slice(0, BO1_MAX_ROWS).forEach((o, i) => {
    values[`owner${i + 1}.name`] = fullName(o.person);
    values[`owner${i + 1}.natural`] = true;
  });
  return [{ label: 'Company', values, signers: a.signers }];
}

export const bo1: FormDef = {
  id: 'bo1',
  title: 'BO1: Beneficial ownership, company declaration',
  kind: 'company',
  pdfUrl: formUrl('bo1.pdf'),
  mappingUrl: formUrl('bo1.mapping.json'),
  keys: BO1_KEYS,
  /** Page 1 (attestation) and page 2 (secretary); the rest is instructions. */
  pages: [0, 1],
  copies: buildBo1Copies,
  buildValues: (doc) => buildBo1Copies(doc)[0]!.values,
  signers: (doc) => buildBo1Copies(doc)[0]!.signers,
  sampleClient: sampleCompanyClient,
};
