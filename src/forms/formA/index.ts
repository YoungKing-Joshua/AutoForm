import { sampleSoleClient } from '../sample';
import { formUrl, type FormDef } from '../types';
import { FORM_A_KEYS } from './keys';
import { buildFormAValues } from './values';

export const formA: FormDef = {
  id: 'form-a',
  title: 'Form A: Business name (sole proprietorship)',
  kind: 'sole',
  pdfUrl: formUrl('form-a.pdf'),
  mappingUrl: formUrl('form-a.mapping.json'),
  keys: FORM_A_KEYS,
  buildValues: buildFormAValues,
  signers: (doc) => ({ 'proprietor.signature': (doc.registration as { proprietorId?: string }).proprietorId }),
  sampleClient: sampleSoleClient,
};
