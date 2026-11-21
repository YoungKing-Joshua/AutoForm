import type { ClientDoc } from '../domain/client';

const address = {
  houseNo: 'H/NO 12 ADWOA CLOSE',
  streetName: 'LIBERATION ROAD',
  city: 'TAKORADI',
  district: 'SEKONDI-TAKORADI',
  region: 'Western' as const,
  digitalAddress: 'WS-143-6447',
};

/** A fully filled sole proprietorship: used for previews in the calibration tool and in tests. */
export function sampleSoleClient(): ClientDoc {
  return {
    id: 'sample-sole',
    label: 'Sample: Kofi Fresh Foods',
    kind: 'sole',
    status: 'draft',
    people: [
      {
        id: 'p1',
        title: 'Mr',
        firstName: 'Kofi',
        middleName: 'Asante',
        lastName: 'Mensah',
        gender: 'Male',
        dob: '1990-05-14',
        placeOfBirth: 'Takoradi',
        nationality: 'Ghanaian',
        occupation: 'Trader',
        ghanaCard: 'GHA-123456789-0',
        tin: 'GHA-123456789-0',
        mobile1: '0244123456',
        email: 'kofi.mensah@example.com',
        residential: { ...address, houseNo: 'H/NO 7 PALM AVENUE', digitalAddress: 'WS-021-3345' },
      },
    ],
    registration: {
      kind: 'sole',
      businessName: 'Kofi and Sons Fresh Farm Produce and General Merchandise',
      commencementDate: '2026-12-01',
      proprietorId: 'p1',
      ownership: 'Rented',
      sectors: ['Food Industry', 'Commerce/ Trading'],
      isicCodes: ['4721', '0111'],
      activityDescription: 'Retail sale of fresh farm produce, groceries and household goods.',
      registeredOffice: address,
      principalSameAsRegistered: true,
      postal: { type: 'P O BOX', number: '123', town: 'Takoradi', region: 'Western' },
      contact: { email: 'info@kofifresh.example.com', mobile1: '0244123456', phone1: '0312012345' },
      revenueEnvisaged: 50000,
      employeesEnvisaged: 3,
      bop: 'later',
    },
    createdAt: 1,
    updatedAt: 1,
  };
}

/** A fully filled company with shares: two directors who are also the subscribers, plus a separate secretary. */
export function sampleCompanyClient(): ClientDoc {
  const sole = sampleSoleClient();
  const base = sole.people[0]!;
  const occ = { ...address, houseNo: 'PLOT 4 HARBOUR ROAD', digitalAddress: 'WS-010-2020' };
  const p1 = { ...base, id: 'p1', occupationalAddress: occ, otherDirectorships: 'NONE', declarations: { insolvent: false } };
  const p2 = {
    ...base, id: 'p2', title: 'Mrs' as const, firstName: 'Ama', middleName: 'Serwaa', lastName: 'Boateng', gender: 'Female' as const,
    dob: '1988-11-02', ghanaCard: 'GHA-987654321-1', tin: 'GHA-987654321-1', mobile1: '0551234567', email: 'ama.boateng@example.com',
    occupationalAddress: occ, otherDirectorships: 'NONE',
  };
  const p3 = {
    ...base, id: 'p3', title: 'Mr' as const, firstName: 'Yaw', middleName: undefined, lastName: 'Darko', dob: '1985-03-21',
    ghanaCard: 'GHA-555555555-5', tin: undefined, mobile1: '0201234567', email: 'yaw.darko@example.com',
  };
  return {
    id: 'sample-co',
    label: 'Sample: Fresh Foods Ghana Ltd',
    kind: 'company',
    status: 'draft',
    people: [p1, p2, p3],
    registration: {
      ...sole.registration,
      kind: 'company',
      companyType: 'shares',
      companyName: 'Fresh Foods Ghana',
      ending: 'LTD',
      constitution: 'standard',
      presentedBy: { name: 'Jai Presenter', tin: 'GHA-111222333-4' },
      directorIds: ['p1', 'p2'],
      secretaryId: 'p3',
      signing: { place: 'Takoradi', date: '2026-12-01' },
      secretaryQualifications: ['Tertiary level qualification'],
      subscribers: [
        { personId: 'p1', sharesToTake: 600, considerationCash: 600 },
        { personId: 'p2', sharesToTake: 400, considerationCash: 400 },
      ],
      auditor: { firmName: 'Mensima Audit and Advisory', tin: 'C0012345678', mobile: '0201112222', address, poBox: 'PO BOX 55' },
      shares: { authorisedEquity: 1000, statedCapital: 1000 },
      objects: 'Wholesale and retail of fresh farm produce.',
      proprietorId: undefined,
      businessName: undefined,
      ownership: undefined,
    } as never,
    createdAt: 1,
    updatedAt: 1,
  };
}
