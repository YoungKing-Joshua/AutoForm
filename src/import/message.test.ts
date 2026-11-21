import { describe, expect, it } from 'vitest';
import { matchLabel } from './labels';
import { checkValue, cleanLine, readMessage } from './message';

// Every name, number and place here is invented (CLAUDE.md section 9: never reuse fixture details).

describe('cleaning a line', () => {
  it('drops forward headers, bullets, emojis, bold marks and curly quotes', () => {
    expect(cleanLine('[02/01/2026 09:15] Agent Desk: Full Name: Yaa Boakye')).toEqual({ text: 'Full Name: Yaa Boakye', forwarded: true });
    expect(cleanLine('02/01/2026, 9:15 pm - Agent Desk: *Phone:* 0207000111').text).toBe('Phone: 0207000111');
    expect(cleanLine('• Mother’s Full Name 👩🏾‍🦱 : Ama Twum').text).toBe("Mother's Full Name : Ama Twum");
    expect(cleanLine('  *  _Region_ :   Bono  ').text).toBe('Region : Bono');
    expect(cleanLine('2) Occupation: Baker').text).toBe('Occupation: Baker');
  });
});

describe('finding labels however they are written', () => {
  it.each([
    ['Ghana Card Number (Ghana National ID): GHA-100200300-4', 'ghanaCard', 'GHA-100200300-4'],
    ['GHANA CARD (NATIONAL IDENTITY CARD): GHA-100200300-4', 'ghanaCard', 'GHA-100200300-4'],
    ['Telephone Number   0207000111', 'mobile1', '0207000111'],
    ['MOBILE NO. 1: 0207000111', 'mobile1', '0207000111'],
    ['Full Name- Yaa Boakye', 'fullName', 'Yaa Boakye'],
    ['Place of Birth :Sunyani', 'placeOfBirth', 'Sunyani'],
    ['P. O BOX: BX 12 Sunyani', 'boxNumber', 'BX 12 Sunyani'],
    ['Digital Address (Home)-BS-101-2020', 'digitalAddress', 'BS-101-2020'],
    ['Digital Address (Business): BS-101-3030', 'businessDigitalAddress', 'BS-101-3030'],
    ['HOUSE/BUILDING/FLAT: PLOT 9 HILLTOP', 'houseNo', 'PLOT 9 HILLTOP'],
    ['Nature of Business / Business Activities: Bakery', 'activityDescription', 'Bakery'],
    ['If Owner Occupied is it part rented? NO', 'partRented', 'NO'],
    ['NO. OF EMPLOYEES ENVISAGED: 4', 'employeesEnvisaged', '4'],
    ['TIN (Tax Identification Number)', 'tin', ''],
  ])('%s', (line, key, value) => {
    expect(matchLabel(line)).toMatchObject({ key, value });
  });

  it('does not match a label inside a longer word, or plain text', () => {
    expect(matchLabel('Names are on the card')).toBeUndefined();
    expect(matchLabel('Kindly confirm by evening')).toBeUndefined();
  });

  it('keeps a note when the label means something slightly different', () => {
    expect(matchLabel("Mother's Maiden Name: Ama Twum")).toMatchObject({ key: 'mothersFullName', note: expect.stringMatching(/maiden/) });
  });
});

describe('checking values', () => {
  it('normalises good values', () => {
    expect(checkValue('ghanaCard', 'gha 100200300 4')).toEqual({ value: 'GHA-100200300-4', status: 'ok' });
    expect(checkValue('mobile1', '+233 20 700 0111')).toEqual({ value: '0207000111', status: 'ok' });
    expect(checkValue('digitalAddress', 'bs1012020')).toEqual({ value: 'BS-101-2020', status: 'ok' });
    expect(checkValue('digitalAddress', 'BS-0101-2020')).toEqual({ value: 'BS-0101-2020', status: 'ok' });
    expect(checkValue('dob', '5th August 1993')).toEqual({ value: '05/08/1993', status: 'ok' });
    expect(checkValue('dob', '05/08/1993')).toEqual({ value: '05/08/1993', status: 'ok' });
    expect(checkValue('region', 'BONO REGION')).toEqual({ value: 'Bono', status: 'ok' });
    expect(checkValue('ownership', 'owner occupied')).toEqual({ value: 'Owner Occupied', status: 'ok' });
    expect(checkValue('revenueEnvisaged', 'GHS 12,500')).toEqual({ value: '12500', status: 'ok' });
    expect(checkValue('partRented', 'NO')).toEqual({ value: 'No', status: 'ok' });
  });

  it('says what is wrong instead of fixing it', () => {
    expect(checkValue('ghanaCard', 'GHA-10020030-4')).toMatchObject({ status: 'invalid', reason: expect.stringMatching(/9 digits.*10/) });
    expect(checkValue('email', 'yaa.boakye@mailbox')).toMatchObject({ status: 'invalid', reason: expect.stringMatching(/ending/) });
    expect(checkValue('digitalAddress', 'B5-101-2020')).toMatchObject({ status: 'invalid', reason: expect.stringMatching(/two letters/) });
    expect(checkValue('digitalAddress', 'opposite the market')).toMatchObject({ status: 'invalid' });
    expect(checkValue('mobile1', '207000111')).toEqual({ value: '0207000111', status: 'ok' }); // leading 0 dropped
    expect(checkValue('mobile1', '02070001')).toMatchObject({ status: 'invalid', reason: expect.stringMatching(/8 digits.*10/) });
    expect(checkValue('dob', 'sometime in 1990')).toMatchObject({ status: 'invalid' });
    expect(checkValue('region', 'Atlantis')).toMatchObject({ status: 'invalid' });
  });

  it('pulls a digital address out of a longer text, and says so', () => {
    expect(checkValue('digitalAddress', '4 Hilltop Lane BS 101-2020')).toMatchObject({ value: 'BS-101-2020', status: 'check', reason: expect.stringMatching(/rest was left out/) });
    expect(checkValue('houseNo', '4 Hilltop Lane BS 101-2020')).toMatchObject({ status: 'check', reason: expect.stringMatching(/digital address/) });
  });
});

const company = `[02/01/2026 09:15] Agent Desk: LIMITED BY SHARES / GUARANTEE REGISTRATION

PERSONAL DETAILS
Please provide the following:

* Full Name: Yaa Boakye
* Date of Birth: 05/08/1993
* Telephone Number: 0207000111
* Ghana Card Number (Ghana National ID): GHA-100200300-4
* TIN (Tax Identification Number)
* Email Address: yaa.boakye@example.com

BUSINESS DETAILS
* Business Name: Hilltop Bakes
* Nature of Business / Business Activities: Bakery

REQUIRED ATTACHMENTS
* Clear picture of your Ghana Card (Front & Back)
NOTE:
This applies to all individuals participating in the registration.
[02/01/2026 09:20] Agent Desk: LIMITED BY SHARES / GUARANTEE REGISTRATION
* Full Name: Kwesi Adomako Frimpong
* Date of Birth: 12th March 1988
* Telephone Number: 0557000222
* Business Name: Hilltop Bakes
`;

describe('reading a whole message', () => {
  it('finds the company, both people and the shared business details, and skips the template', () => {
    const r = readMessage(company);
    expect(r).toMatchObject({ kind: 'company', kindSure: true, notUnderstood: [] });
    expect(r.people).toHaveLength(2);
    expect(r.people[0]!.fields.firstName?.value).toBe('Yaa');
    expect(r.people[0]!.fields.tin).toBeUndefined();
    expect(r.people[1]!.fields.lastName).toMatchObject({ value: 'Frimpong', status: 'check' });
    expect(r.people[1]!.fields.dob?.value).toBe('12/03/1988');
    expect(r.business.businessName).toMatchObject({ value: 'Hilltop Bakes', status: 'ok' });
    expect(r.templateLines).toBeGreaterThanOrEqual(8);
  });

  it('starts a new person when a detail repeats, even without a forward header', () => {
    const r = readMessage('First name: Yaa\nLast name: Boakye\nPhone: 0207000111\nFirst name: Kwesi\nLast name: Frimpong');
    expect(r.people.map((p) => p.fields.firstName?.value)).toEqual(['Yaa', 'Kwesi']);
    expect(r).toMatchObject({ kind: 'company', kindSure: false });
  });

  it('guesses a sole proprietor for one person and says it is a guess', () => {
    expect(readMessage('Full name: Yaa Boakye')).toMatchObject({ kind: 'sole', kindSure: false, kindReason: expect.stringMatching(/guessed/) });
  });

  it('takes a value from the next line when the label has none, and marks it for checking', () => {
    const r = readMessage('Full name:\nYaa Boakye\nOccupation\nBaker');
    expect(r.people[0]!.fields.firstName?.value).toBe('Yaa');
    expect(r.people[0]!.fields.occupation).toMatchObject({ value: 'Baker', status: 'check', reason: expect.stringMatching(/line under/) });
  });

  it('lists lines it could not place, and drops "None" answers', () => {
    const r = readMessage('Full name: Yaa Boakye\nBox Number- None\nI will send the rest tomorrow');
    expect(r.notUnderstood).toEqual(['I will send the rest tomorrow']);
    expect(r.people[0]!.fields.boxNumber).toBeUndefined();
  });

  it('takes a remark in brackets out of a name and says so', () => {
    const r = readMessage("Full name: Yaa Boakye\nMother's Maiden Name: Ama Twum (late)");
    expect(r.people[0]!.fields.mothersFullName).toMatchObject({ value: 'Ama Twum', status: 'check', reason: expect.stringMatching(/maiden.*remark/s) });
  });

  it('splits two phone numbers on one line', () => {
    const r = readMessage('Full name: Yaa Boakye\nPhone: 0207000111 / 0557000222');
    expect(r.people[0]!.fields.mobile1?.value).toBe('0207000111');
    expect(r.people[0]!.fields.mobile2?.value).toBe('0557000222');
  });

  it('flags business details that disagree between messages', () => {
    const r = readMessage('Full name: Yaa Boakye\nBusiness Name: Hilltop Bakes\nFull name: Kwesi Frimpong\nBusiness Name: Hilltop Bakery');
    expect(r.business.businessName).toMatchObject({ value: 'Hilltop Bakes', status: 'check', reason: expect.stringMatching(/Another part/) });
  });

  it('notices an address given with the business details, before any personal details', () => {
    const r = readMessage('BUSINESS NAME: Hilltop Bakes\nDIGITAL ADDRESS: BS-101-2020\nCITY: Sunyani\nFIRST NAME: Yaa\nLAST NAME: Boakye');
    expect(r.addressBeforePerson).toBe(true);
    expect(readMessage('First name: Yaa\nCity: Sunyani\nBusiness name: Hilltop Bakes').addressBeforePerson).toBe(false);
  });

  it('suggests region and district from a digital address, marked for checking', () => {
    const r = readMessage('Full name: Yaa Boakye\nDigital Address: AK-101-2020');
    expect(r.people[0]!.fields.region).toMatchObject({ value: 'Ashanti', status: 'check', reason: expect.stringMatching(/Suggested from the digital address/) });
    expect(r.people[0]!.fields.district).toMatchObject({ value: 'Kumasi Metropolitan District', status: 'check' });
  });

  it('never replaces a region or district the message gives; a disagreement is marked for checking', () => {
    const agree = readMessage('Full name: Yaa Boakye\nDigital Address: AK-101-2020\nRegion: Ashanti\nDistrict: Kumasi');
    expect(agree.people[0]!.fields.region).toMatchObject({ value: 'Ashanti', status: 'ok' });
    expect(agree.people[0]!.fields.district).toMatchObject({ value: 'Kumasi', status: 'ok' });
    const differ = readMessage('Full name: Yaa Boakye\nDigital Address: AK-101-2020\nRegion: Eastern');
    expect(differ.people[0]!.fields.region).toMatchObject({ value: 'Eastern', status: 'check', reason: expect.stringMatching(/points to Ashanti/) });
    expect(differ.people[0]!.fields.district).toMatchObject({ value: 'Kumasi Metropolitan District', status: 'check' });
  });

  it('suggests nothing from a digital address that is not valid', () => {
    const r = readMessage('Full name: Yaa Boakye\nDigital Address: A5-101-2020');
    expect(r.people[0]!.fields.region).toBeUndefined();
  });

  it('reads Windows line endings the same as plain ones', () => {
    expect(readMessage(company.replace(/\n/g, '\r\n'))).toEqual(readMessage(company));
  });
});
