import { sampleCompanyClient } from '../sample';
import { formUrl, type FormDef } from '../types';
import { TIN_KEYS } from './keys';
import { buildTinCopies } from './values';

export const tinForm: FormDef = {
  id: 'tin',
  title: 'GRA TIN form, individual (one per person without a TIN)',
  kind: 'company',
  kinds: ['sole', 'company'],
  pdfUrl: formUrl('tin.pdf'),
  mappingUrl: formUrl('tin.mapping.json'),
  keys: TIN_KEYS,
  /** Pages 1-2 are the form; 3-4 are the completion notes. */
  pages: [0, 1],
  copies: buildTinCopies,
  emptyMessage: 'Everyone in this registration already has a TIN, so no TIN form is needed.',
  buildValues: (doc) => buildTinCopies(doc)[0]?.values ?? {},
  signers: (doc) => buildTinCopies(doc)[0]?.signers ?? {},
  sampleClient: () => {
    const d = sampleCompanyClient();
    d.people.forEach((p, i) => {
      delete p.tin;
      p.mothersFullName = 'Abena Serwaa Mensah';
      p.tinForm = {
        maritalStatus: i === 1 ? 'Married' : 'Single',
        birthRegion: 'WESTERN',
        birthDistrict: 'SEKONDI-TAKORADI',
        idIssueDate: '2020-02-10',
        idExpiryDate: '2030-02-09',
        idPlace: 'ACCRA',
      };
      if (i === 0) p.boxNumber = 'P O BOX TK 123';
    });
    return d;
  },
};
