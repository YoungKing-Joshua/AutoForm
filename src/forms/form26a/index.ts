import { sampleCompanyClient } from '../sample';
import { formUrl, type FormDef } from '../types';
import { FORM_26A_KEYS } from './keys';
import { buildForm26aCopies } from './values';

export const form26a: FormDef = {
  id: 'form-26a',
  title: 'Form 26A: Consent to act as director (one per director)',
  kind: 'company',
  pdfUrl: formUrl('form-26a.pdf'),
  mappingUrl: formUrl('form-26a.mapping.json'),
  keys: FORM_26A_KEYS,
  copies: buildForm26aCopies,
  /** The blank holds the form twice; print page 1 once per director. */
  pages: [0],
  buildValues: (doc) => buildForm26aCopies(doc)[0]!.values,
  signers: (doc) => buildForm26aCopies(doc)[0]!.signers,
  sampleClient: sampleCompanyClient,
};
