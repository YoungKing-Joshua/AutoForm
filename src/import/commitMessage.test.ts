import { beforeEach, describe, expect, it } from 'vitest';
import { getClient } from '../db/clients';
import { db } from '../db/db';
import { commitReviewed, markDuplicatePeople, splitCompanyName, startReview, type Reviewed } from './commitMessage';
import { readMessage } from './message';

// Invented details only (CLAUDE.md section 9).

beforeEach(async () => {
  await db.clients.clear();
});

const person = (first: string, last: string, extra: Reviewed['people'][number]['fields'] = {}) => ({
  fields: { firstName: first, lastName: last, ...extra },
  include: true,
  roles: { director: false, secretary: false, subscriber: false },
});

describe('creating a client from reviewed details', () => {
  it('nothing is created by reading or starting a review', async () => {
    startReview(readMessage('Full name: Yaa Boakye\nBusiness Name: Hilltop Bakes'));
    expect(await db.clients.count()).toBe(0);
  });

  it('a sole proprietor: the person becomes the proprietor, contact and postal box come from them', async () => {
    const id = await commitReviewed({
      kind: 'sole',
      business: { businessName: 'Hilltop Bakes', activityDescription: 'Bakery', ownership: 'Rented', partRented: 'No', revenueEnvisaged: '12500', employeesEnvisaged: '3' },
      people: [person('Yaa', 'Boakye', { dob: '05/08/1993', email: 'yaa@example.com', mobile1: '0207000111', boxNumber: 'BX 12', city: 'Sunyani', digitalAddress: 'BS-101-2020' })],
      businessAddressIsHome: false,
    });
    const c = (await getClient(id))!;
    expect(c).toMatchObject({ kind: 'sole', label: 'Hilltop Bakes', status: 'draft' });
    const p = c.people[0]!;
    expect(p).toMatchObject({ firstName: 'Yaa', dob: '1993-08-05', residential: { city: 'Sunyani', digitalAddress: 'BS-101-2020' } });
    expect(c.registration).toMatchObject({
      proprietorId: p.id, businessName: 'Hilltop Bakes', activityDescription: 'Bakery', ownership: 'Rented', partRented: false,
      revenueEnvisaged: 12500, employeesEnvisaged: 3, postal: { number: 'BX 12' }, contact: { email: 'yaa@example.com', mobile1: '0207000111' },
    });
    expect((c.registration as { registeredOffice?: unknown }).registeredOffice).toBeUndefined();
  });

  it('a sole proprietor whose address came with the business details: the home address becomes the business address', async () => {
    const id = await commitReviewed({
      kind: 'sole',
      business: { businessName: 'Hilltop Bakes', businessDigitalAddress: 'BS-101-3030' },
      people: [person('Yaa', 'Boakye', { houseNo: 'PLOT 9', city: 'Sunyani', digitalAddress: 'BS-101-2020' })],
      businessAddressIsHome: true,
    });
    expect((await getClient(id))!.registration).toMatchObject({ registeredOffice: { houseNo: 'PLOT 9', city: 'Sunyani', digitalAddress: 'BS-101-3030' } });
  });

  it('a company: roles only where ticked, people left out are skipped, the name ending is split off', async () => {
    const director = (p: ReturnType<typeof person>, roles: Partial<Reviewed['people'][number]['roles']>) => ({ ...p, roles: { ...p.roles, ...roles } });
    const id = await commitReviewed({
      kind: 'company',
      business: { businessName: 'Hilltop Bakes Ltd', businessDigitalAddress: 'BS-101-3030' },
      people: [
        director(person('Yaa', 'Boakye'), { director: true, subscriber: true }),
        { ...person('Esi', 'Quartey'), include: false },
        director(person('Kwesi', 'Frimpong'), { director: true, secretary: true }),
        person('Adjoa', 'Sarpong'),
      ],
      businessAddressIsHome: false,
    });
    const c = (await getClient(id))!;
    expect(c.people.map((p) => p.firstName)).toEqual(['Yaa', 'Kwesi', 'Adjoa']);
    const [yaa, kwesi] = c.people;
    expect(c.registration).toMatchObject({
      companyName: 'Hilltop Bakes', ending: 'LTD', registeredOffice: { digitalAddress: 'BS-101-3030' },
      directorIds: [yaa!.id, kwesi!.id], secretaryId: kwesi!.id, subscribers: [{ personId: yaa!.id }],
    });
  });

  it('a company with no roles ticked leaves roles for the client page', async () => {
    const id = await commitReviewed({ kind: 'company', business: {}, people: [person('Yaa', 'Boakye')], businessAddressIsHome: false });
    const reg = (await getClient(id))!.registration as Record<string, unknown>;
    expect(reg.directorIds).toBeUndefined();
    expect(reg.secretaryId).toBeUndefined();
    expect((await getClient(id))!.label).toBe('Yaa Boakye');
  });

  it('keeps a value that is still wrong as typed, so the client page can flag it', async () => {
    const id = await commitReviewed({ kind: 'sole', business: {}, people: [person('Yaa', 'Boakye', { dob: 'sometime in 1990', ghanaCard: 'GHA-1002-4' })], businessAddressIsHome: false });
    expect((await getClient(id))!.people[0]).toMatchObject({ dob: 'sometime in 1990', ghanaCard: 'GHA-1002-4' });
  });
});

describe('people already in the app or repeated in the paste', () => {
  const review = (cards: (string | undefined)[]): Reviewed => ({
    kind: 'company', business: {}, businessAddressIsHome: false,
    people: cards.map((c, i) => person(`P${i}`, 'Test', c ? { ghanaCard: c } : {})),
  });
  it('leaves them out by default and says why; everyone else stays in', () => {
    const r = markDuplicatePeople(review(['GHA-100200300-4', 'GHA-500600700-8', 'GHA-100200300-4', undefined]), new Map([['GHA-500600700-8', 'Hilltop Bakes']]));
    expect(r.people.map((p) => p.include)).toEqual([true, false, false, true]);
    expect(r.people[1]!.duplicate).toMatch(/already saved.*Hilltop Bakes/);
    expect(r.people[2]!.duplicate).toMatch(/person 1/);
  });
});

describe('company name ending', () => {
  it.each([
    ['Hilltop Bakes Ltd', 'Hilltop Bakes', 'LTD'],
    ['Hilltop Bakes LTD.', 'Hilltop Bakes', 'LTD'],
    ['Hilltop Bakes Limited', 'Hilltop Bakes', 'LIMITED COMPANY'],
    ['Hilltop Bakes', 'Hilltop Bakes', undefined],
  ])('%s', (input, companyName, ending) => {
    expect(splitCompanyName(input)).toEqual(ending ? { companyName, ending } : { companyName });
  });
});
