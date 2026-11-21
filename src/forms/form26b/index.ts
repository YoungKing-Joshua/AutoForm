import { sampleCompanyClient } from '../sample';
import { formUrl, type FormDef } from '../types';
import { FORM_26B_KEYS } from './keys';
import { buildForm26bCopies } from './values';

export const form26b: FormDef = {
  id: 'form-26b',
  title: 'Form 26B: Consent to act as secretary',
  kind: 'company',
  pdfUrl: formUrl('form-26b.pdf'),
  mappingUrl: formUrl('form-26b.mapping.json'),
  keys: FORM_26B_KEYS,
  copies: buildForm26bCopies,
  buildValues: (doc) => buildForm26bCopies(doc)[0]!.values,
  signers: (doc) => buildForm26bCopies(doc)[0]!.signers,
  sampleClient: sampleCompanyClient,
};
