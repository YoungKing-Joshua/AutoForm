import type { ClientDoc, PersonDraft } from '../domain/client';
import type { DeepPartial } from '../lib/types';
import type { RegistrationInput } from '../schema/registration';

export const address = {
  houseNo: 'H/NO 12',
  landmark: 'Near the market',
  streetName: 'Liberation Road',
  city: 'Takoradi',
  district: 'Sekondi-Takoradi',
  region: 'Western' as const,
  digitalAddress: 'WS-143-6447',
};

export function person(id: string, over: Partial<PersonDraft> = {}): PersonDraft {
  return {
    id,
    title: 'Mr',
    firstName: 'Kofi',
    lastName: 'Mensah',
    gender: 'Male',
    dob: '1990-05-14',
    placeOfBirth: 'Takoradi',
    nationality: 'Ghanaian',
    occupation: 'Trader',
    ghanaCard: 'GHA-123456789-0',
    tin: 'GHA-123456789-0',
    mobile1: '0244123456',
    email: 'kofi@example.com',
    residential: address,
    ...over,
  };
}

const businessBits = {
  sectors: ['Food Industry' as const],
  isicCodes: ['1079'],
  registeredOffice: address,
  principalSameAsRegistered: true,
  contact: { email: 'biz@example.com', mobile1: '0244123456' },
  revenueEnvisaged: 50000,
  employeesEnvisaged: 3,
  bop: 'later' as const,
};

export function soleClient(): ClientDoc {
  const registration: DeepPartial<RegistrationInput> = {
    kind: 'sole',
    businessName: 'Kofi Fresh Foods',
    commencementDate: '2026-12-01',
    proprietorId: 'p1',
    ownership: 'Rented',
    ...businessBits,
  };
  return {
    id: 'c-sole',
    label: 'Kofi Fresh Foods',
    kind: 'sole',
    status: 'draft',
    people: [person('p1')],
    registration,
    createdAt: 1,
    updatedAt: 1,
  };
}

export function companyClient(): ClientDoc {
  const registration: DeepPartial<RegistrationInput> = {
    kind: 'company',
    companyType: 'shares',
    companyName: 'Fresh Foods Ghana',
    ending: 'LTD',
    secretaryQualifications: ['Tertiary level qualification'],
    constitution: 'standard',
    presentedBy: { name: 'Jai', tin: 'GHA-999999999-9' },
    directorIds: ['p1', 'p2'],
    secretaryId: 'p2',
    subscribers: [
      { personId: 'p1', sharesToTake: 500, considerationCash: 500 },
      { personId: 'p2', sharesToTake: 500, considerationCash: 500 },
    ],
    auditor: { firmName: 'Audit & Co', mobile: '0201234567', address },
    shares: { authorisedEquity: 1000, statedCapital: 1000 },
    ...businessBits,
  };
  return {
    id: 'c-co',
    label: 'Fresh Foods Ghana',
    kind: 'company',
    status: 'draft',
    people: [person('p1', { occupationalAddress: address, otherDirectorships: 'NONE' }), person('p2', { occupationalAddress: address, otherDirectorships: 'NONE', firstName: 'Ama', gender: 'Female', title: 'Mrs', ghanaCard: 'GHA-987654321-1', tin: 'GHA-987654321-1' })],
    registration,
    createdAt: 1,
    updatedAt: 1,
  };
}
