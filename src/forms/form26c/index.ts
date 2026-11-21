import { sampleCompanyClient } from '../sample';
import { formUrl, type FormDef } from '../types';
import { FORM_26C_KEYS } from './keys';
import { buildForm26cCopies } from './values';

export const form26c: FormDef = {
  id: 'form-26c',
  title: 'Form 26C: Statutory declaration (one per director)',
  kind: 'company',
  pdfUrl: formUrl('form-26c.pdf'),
  mappingUrl: formUrl('form-26c.mapping.json'),
  keys: FORM_26C_KEYS,
  copies: (doc) => buildForm26cCopies(doc),
  /** The blank holds the form twice; print page 1 once per director. */
  pages: [0],
  buildValues: (doc) => buildForm26cCopies(doc)[0]!.values,
  signers: (doc) => buildForm26cCopies(doc)[0]!.signers,
  sampleClient: sampleCompanyClient,
};
