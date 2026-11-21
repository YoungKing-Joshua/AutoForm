import { sampleCompanyClient } from '../sample';
import { formUrl, type FormDef } from '../types';
import { FORM_3_KEYS } from './keys';
import { buildForm3Values } from './values';

export const form3: FormDef = {
  id: 'form-3',
  title: 'Form 3: Company with shares',
  kind: 'company',
  pdfUrl: formUrl('form-3.pdf'),
  mappingUrl: formUrl('form-3.mapping.json'),
  keys: FORM_3_KEYS,
  buildValues: buildForm3Values,
  signers: (doc) => {
    const r = doc.registration as { directorIds?: string[]; secretaryId?: string; subscribers?: { personId?: string }[]; attestation?: string };
    const [d1, d2] = r.directorIds ?? [];
    const out: Record<string, string | undefined> = {
      'director1.signature': d1,
      'director2.signature': d2,
      'secretary.signature': r.secretaryId,
      'subscriber1.signature': r.subscribers?.[0]?.personId,
      'subscriber2.signature': r.subscribers?.[1]?.personId,
    };
    if (r.attestation === 'stamp') {
      out['attest.stamp.director.signature'] = d1;
      out['attest.stamp.secretary.signature'] = r.secretaryId;
    } else {
      out['attest.alt.director1.signature'] = d1;
      out['attest.alt.director2.signature'] = d2;
      out['attest.alt.secretary.signature'] = r.secretaryId;
    }
    return out;
  },
  sampleClient: sampleCompanyClient,
};
