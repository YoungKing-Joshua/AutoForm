import { describe, expect, it } from 'vitest';
import { checkReadiness } from '../domain/readiness';
import { tinFormGaps } from '../domain/tinForm';
import { SECTORS } from '../schema/business';
import { SECRETARY_QUALIFICATIONS } from '../schema/registration';
import { summarise } from './attention';
import { draftFromReview, startReview } from './commitMessage';
import { matchLabel } from './labels';
import { matchQualification, matchSectors, readMessage, rolesIn } from './message';
import { COMPANY_TEMPLATE, SOLE_TEMPLATE } from './templates';

// Every answer here is invented (CLAUDE.md section 9).

/** Fill a template: each "Label...:" line gets the answer for the first matching label start; others stay as they are. */
function fill(template: string, answers: [string, string][]): string {
  return template.split('\n').map((line) => {
    if (!line.trim().endsWith(':')) return line;
    const a = answers.find(([start]) => line.startsWith(start));
    return a ? `${line} ${a[1]}` : line;
  }).join('\n');
}

const ADDRESS = (prefix: string, digital: string): [string, string][] => [
  [`${prefix}house number or building`, 'PLOT 9 HILLTOP'],
  [`${prefix}street`, 'RIDGE ROAD'],
  [`${prefix}landmark`, 'NEAR THE CLOCK TOWER'],
  [`${prefix}city or town`, 'SUNYANI'],
  [`${prefix}district`, 'SUNYANI'],
  [`${prefix}region`, 'BONO'],
  [`${prefix}digital address`, digital],
];

const PERSON = (first: string, last: string, card: string, phone: string, extra: [string, string][] = []): [string, string][] => [
  ['Title', 'Mrs'],
  ['Full name', `${first} ${last}`],
  ['Gender', 'Female'],
  ['Date of birth', '05/08/1990'],
  ['Place of birth', 'Sunyani'],
  ['Nationality', 'Ghanaian'],
  ['Occupation', 'Trader'],
  ['Ghana Card number', card],
  ['Phone number', phone],
  ['Email address', `${first.toLowerCase()}@example.com`],
  ["Mother's full name", 'Abena Kwarteng'],
  ['House number or building', 'H/NO 4 PALM LANE'],
  ['Street', 'PALM LANE'],
  ['Landmark', 'BEHIND THE MARKET'],
  ['City or town', 'SUNYANI'],
  ['District', 'SUNYANI'],
  ['Region', 'BONO'],
  ['Digital address', 'BS-101-2020'],
  ...extra,
  ['Marital status', 'Married'],
  ['Region of birth', 'Bono'],
  ['District of birth', 'Sunyani'],
  ['Ghana Card issue date', '01/02/2021'],
  ['Ghana Card expiry date', '31/01/2031'],
];

describe('every template line is understood', () => {
  it.each([['sole', SOLE_TEMPLATE], ['company', COMPANY_TEMPLATE]])('%s: each answer line is a known label, every other line is skipped', (_, t) => {
    for (const line of t.split('\n').filter((l) => l.trim().endsWith(':'))) {
      expect(matchLabel(line), line).toMatchObject({ value: '' });
    }
    const r = readMessage(t);
    expect(r.notUnderstood).toEqual([]);
    expect(r.people).toEqual([]);
  });
});

describe('a filled sole proprietor template', () => {
  const text = fill(SOLE_TEMPLATE, [
    ['Business name', 'Hilltop Bakes'],
    ['Business activities', 'Baking and selling bread and pastries'],
    ['Business sectors', 'Food Industry, Commerce/ Trading'],
    ['Date the business starts', '01/03/2027'],
    ['Expected yearly revenue', '24,000'],
    ['Expected number of employees', '4'],
    ['Business operating permit', 'Apply later'],
    ...ADDRESS('Business ', 'BS-101-3030'),
    ['Ownership of premises', 'Rented'],
    ['Is the main place of business', 'Yes'],
    ['Business email', 'hello@hilltopbakes.example.com'],
    ['Business phone', '0207000111'],
    ...PERSON('Yaa', 'Boakye', 'GHA-100200300-4', '0207000111', [['P.O. Box town', 'SUNYANI'], ['P.O. Box region', 'Bono'], ['P.O. Box', 'BX 12']]),
  ]);

  it('reads with nothing left over and nothing to check', () => {
    const r = readMessage(text);
    expect(r).toMatchObject({ kind: 'sole', kindSure: true, notUnderstood: [] });
    expect(r.people).toHaveLength(1);
    const notOk = [...Object.values(r.business), ...Object.values(r.people[0]!.fields)].filter((f) => f!.status !== 'ok');
    expect(notOk.map((f) => `${f!.key}: ${f!.reason}`)).toEqual([]);
  });

  it('summary after reading: "Everything looks good"', () => {
    expect(summarise(readMessage(text), startReview(readMessage(text)))).toMatchObject({ good: true, headline: 'Everything looks good' });
  });

  it('gives a client with everything the forms need (no errors), including the TIN form details', () => {
    const doc = draftFromReview(startReview(readMessage(text)));
    const ready = checkReadiness(doc);
    expect(ready.errors).toEqual([]);
    expect(doc.people[0]!.tin).toBeUndefined();
    expect(tinFormGaps(doc.people[0]!)).toEqual([]);
    expect(doc.registration).toMatchObject({
      businessName: 'Hilltop Bakes', sectors: ['Commerce/ Trading', 'Food Industry'], commencementDate: '2027-03-01', bop: 'later',
      ownership: 'Rented', principalSameAsRegistered: true, revenueEnvisaged: 24000, employeesEnvisaged: 4,
      registeredOffice: { city: 'SUNYANI', digitalAddress: 'BS-101-3030' }, contact: { email: 'hello@hilltopbakes.example.com' },
      postal: { type: 'P O BOX', number: 'BX 12', town: 'SUNYANI', region: 'Bono' },
    });
  });
});

describe('a filled company template with three people', () => {
  const people = [
    PERSON('Yaa', 'Boakye', 'GHA-100200300-4', '0207000111', [
      ['Role', 'Director and Shareholder'], ['Number of shares to take', '600'], ['Amount paid for the shares', '600'],
      ['Other directorships', 'NONE'], ...ADDRESS('Work ', 'BS-101-4040'),
    ]),
    PERSON('Esi', 'Quartey', 'GHA-500600700-8', '0557000222', [
      ['Role', 'Director, Shareholder'], ['Number of shares to take', '400'], ['Amount paid for the shares', '400'],
      ['Other directorships', 'none'], ...ADDRESS('Work ', 'BS-101-5050'),
    ]),
    PERSON('Adjoa', 'Sarpong', 'GHA-900800700-1', '0247000333', [['Role', 'Secretary'], ['Secretary qualification', 'HND in Accounting']]),
  ];
  const [head, block] = COMPANY_TEMPLATE.split('PERSON 1');
  const company = fill(head!, [
    ['Proposed company name', 'Hilltop Bakes Ltd'],
    ['Business activities', 'Baking and selling bread'],
    ['Business sectors', 'Food Industry'],
    ['Constitution', 'Standard'],
    ['Total number of shares', '1000'],
    ['Stated capital', '1000'],
    ['Expected yearly revenue', '50000'],
    ['Expected number of employees', '6'],
    ['Business operating permit', 'Apply now'],
    ...ADDRESS('Business ', 'BS-101-3030'),
    ['Is the main place of business', 'Yes'],
    ['Business email', 'hello@hilltopbakes.example.com'],
    ['Business phone', '0207000111'],
    ['Auditor firm name', 'Ridge Audit Partners'],
    ['Auditor phone', '0302000444'],
    ...ADDRESS('Auditor ', 'BS-101-6060'),
    ["Presenter's name", 'Kojo Agent'],
    ["Presenter's TIN", 'GHA-123123123-1'],
  ]);
  const text = [company, ...people.map((p, i) => `PERSON ${i + 1}${fill(block!, p)}`)].join('\n');

  it('reads three people with nothing left over and nothing to check', () => {
    const r = readMessage(text);
    expect(r).toMatchObject({ kind: 'company', kindSure: true, notUnderstood: [] });
    expect(r.people).toHaveLength(3);
    const notOk = [...Object.values(r.business), ...r.people.flatMap((p) => Object.values(p.fields))].filter((f) => f!.status !== 'ok');
    expect(notOk.map((f) => `${f!.key}: ${f!.reason}`)).toEqual([]);
  });

  it('summary after reading: "Everything looks good"', () => {
    expect(summarise(readMessage(text), startReview(readMessage(text)))).toMatchObject({ good: true, headline: 'Everything looks good', fromMessage: [], missingCount: 0 });
  });

  it('ticks roles only from each person\'s own "Role" answer, and gives a client with everything the forms need', () => {
    const review = startReview(readMessage(text));
    expect(review.people.map((p) => p.roles)).toEqual([
      { director: true, secretary: false, subscriber: true },
      { director: true, secretary: false, subscriber: true },
      { director: false, secretary: true, subscriber: false },
    ]);
    const doc = draftFromReview(review);
    expect(checkReadiness(doc).errors).toEqual([]);
    for (const p of doc.people) expect(tinFormGaps(p)).toEqual([]);
    const [yaa, esi, adjoa] = doc.people;
    expect(doc.registration).toMatchObject({
      companyType: 'shares', companyName: 'Hilltop Bakes', ending: 'LTD', constitution: 'standard',
      directorIds: [yaa!.id, esi!.id], secretaryId: adjoa!.id, secretaryQualifications: ['Tertiary level qualification'],
      subscribers: [{ personId: yaa!.id, sharesToTake: 600, considerationCash: 600 }, { personId: esi!.id, sharesToTake: 400, considerationCash: 400 }],
      shares: { authorisedEquity: 1000, statedCapital: 1000 },
      auditor: { firmName: 'Ridge Audit Partners', mobile: '0302000444', address: { city: 'SUNYANI', digitalAddress: 'BS-101-6060' } },
      presentedBy: { name: 'Kojo Agent', tin: 'GHA-123123123-1' },
    });
    expect(yaa!.otherDirectorships).toBe('NONE');
    expect(yaa!.occupationalAddress).toMatchObject({ houseNo: 'PLOT 9 HILLTOP', digitalAddress: 'BS-101-4040' });
  });
});

describe('free-text choices', () => {
  it('every form sector matches itself and nothing else', () => {
    for (const s of SECTORS) expect(matchSectors(s), s).toEqual([s]);
  });
  it('everyday words find the sector', () => {
    expect(matchSectors('hair salon and selling cosmetics')).toEqual(['Commerce/ Trading', 'Fashion/Beautification']);
    expect(matchSectors('transport and delivery')).toEqual(['Transport/Aerospace']);
    expect(matchSectors('consulting')).toEqual([]);
  });
  it('every secretary qualification matches itself; everyday descriptions find one', () => {
    for (const q of SECRETARY_QUALIFICATIONS) expect(matchQualification(q)).toBe(q);
    expect(matchQualification('BSc degree')).toBe('Tertiary level qualification');
    expect(matchQualification('Lawyer')).toBe('Barrister or Solicitor in the Republic');
    expect(matchQualification('none')).toBeUndefined();
  });
  it('reads roles from plain words', () => {
    expect(rolesIn('Director and shareholder')).toEqual(['Director', 'Shareholder']);
    expect(rolesIn('subscriber')).toEqual(['Shareholder']);
    expect(rolesIn('the boss')).toEqual([]);
  });
});
