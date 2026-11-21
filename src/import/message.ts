import { checkAgainstTyped, suggestFromDigitalAddress } from '../domain/digitalAddress';
import { clean } from '../lib/format';
import { splitFullName } from '../lib/names';
import { digitalAddress, email, ghanaCard, normalizeDigitalAddress, normalizeGhanaCard, normalizePhone, normalizeTin, phone, tin } from '../schema/common';
import { SECTORS } from '../schema/business';
import { MARITAL_STATUSES } from '../schema/person';
import { OWNERSHIP, SECRETARY_QUALIFICATIONS, type RegistrationKind } from '../schema/registration';
import { matchLabel, type LabelKey } from './labels';
import { TEMPLATE_HEADINGS } from './templates';
import { parseDate, parseGender, parseRegion, parseTitle } from './parse';

/**
 * The paste reader: turns a WhatsApp message (or several pasted together) into details to review.
 * Rule-based and offline. It never invents a value: what it is unsure of is marked "check" with a reason,
 * and every line it could not place is listed. Nothing is saved here; see commitMessage.ts.
 */

export type PersonKey =
  | 'title' | 'firstName' | 'middleName' | 'lastName' | 'gender' | 'dob' | 'placeOfBirth' | 'nationality' | 'occupation'
  | 'ghanaCard' | 'tin' | 'mobile1' | 'mobile2' | 'email' | 'mothersFullName'
  | 'houseNo' | 'landmark' | 'streetName' | 'city' | 'district' | 'region' | 'digitalAddress' | 'boxNumber'
  // asked by the details templates (templates.ts)
  | 'roles' | 'sharesToTake' | 'considerationCash' | 'otherDirectorships' | 'secretaryQualification'
  | 'workHouseNo' | 'workStreet' | 'workCity' | 'workDistrict' | 'workRegion' | 'workDigitalAddress'
  | 'maritalStatus' | 'birthRegion' | 'birthDistrict' | 'idIssueDate' | 'idExpiryDate';
export type BusinessKey =
  | 'businessName' | 'activityDescription' | 'businessDigitalAddress' | 'ownership' | 'partRented'
  | 'revenueEnvisaged' | 'employeesEnvisaged'
  // asked by the details templates (templates.ts)
  | 'sectors' | 'commencementDate' | 'officeHouseNo' | 'officeStreet' | 'officeLandmark' | 'officeCity' | 'officeDistrict'
  | 'officeRegion' | 'principalSame' | 'contactEmail' | 'contactPhone' | 'bop' | 'postalTown' | 'postalRegion'
  | 'constitution' | 'authorisedShares' | 'statedCapital'
  | 'auditorName' | 'auditorPhone' | 'auditorHouseNo' | 'auditorStreet' | 'auditorCity' | 'auditorDistrict' | 'auditorRegion'
  | 'auditorDigitalAddress' | 'presenterName' | 'presenterTin';
export type FieldKey = PersonKey | BusinessKey;

export type FieldStatus = 'ok' | 'check' | 'invalid';

export interface ReadField {
  key: FieldKey;
  /** The value as it will be saved, in the form the user edits it (dates as DD/MM/YYYY). */
  value: string;
  status: FieldStatus;
  /** Why it is "check" or "invalid", in everyday words. */
  reason?: string;
  /** The text as it appeared in the message. */
  raw: string;
}

export interface ReadPerson {
  fields: Partial<Record<PersonKey, ReadField>>;
}

export interface ReadResult {
  kind: RegistrationKind;
  /** Why this registration type was chosen; `kindSure` is false when it was only guessed. */
  kindReason: string;
  kindSure: boolean;
  business: Partial<Record<BusinessKey, ReadField>>;
  people: ReadPerson[];
  /** Address lines came before any personal details, as in a business-first form: probably the business address. */
  addressBeforePerson: boolean;
  /** Lines with text the reader could not place, as typed. */
  notUnderstood: string[];
  /** How many lines of the request template (headings, attachment notes) were skipped. */
  templateLines: number;
}

/** Everyday names, used on the review screen and in reasons. */
export const FIELD_LABELS: Record<FieldKey, string> = {
  title: 'Title', firstName: 'First name', middleName: 'Middle name', lastName: 'Last name', gender: 'Gender',
  dob: 'Date of birth', placeOfBirth: 'Place of birth', nationality: 'Nationality', occupation: 'Occupation',
  ghanaCard: 'Ghana Card number', tin: 'TIN', mobile1: 'Phone number', mobile2: 'Second phone number', email: 'Email address',
  mothersFullName: "Mother's full name", houseNo: 'House number or building', landmark: 'Landmark', streetName: 'Street name',
  city: 'City or town', district: 'District', region: 'Region', digitalAddress: 'Home digital address', boxNumber: 'Box number',
  businessName: 'Business name', activityDescription: 'Business activities', businessDigitalAddress: 'Business digital address',
  ownership: 'Ownership of the premises', partRented: 'Part of the premises rented', revenueEnvisaged: 'Expected revenue (GHS)',
  employeesEnvisaged: 'Expected number of employees',
  roles: 'Role', sharesToTake: 'Number of shares to take', considerationCash: 'Amount paid for the shares (GHS)',
  otherDirectorships: 'Other directorships', secretaryQualification: "Secretary's qualification",
  workHouseNo: 'Work address: house or building', workStreet: 'Work address: street', workCity: 'Work address: city or town',
  workDistrict: 'Work address: district', workRegion: 'Work address: region', workDigitalAddress: 'Work address: digital address',
  maritalStatus: 'Marital status', birthRegion: 'Region of birth', birthDistrict: 'District of birth',
  idIssueDate: 'Ghana Card issue date', idExpiryDate: 'Ghana Card expiry date',
  sectors: 'Business sector(s)', commencementDate: 'Date the business starts',
  officeHouseNo: 'Business address: house or building', officeStreet: 'Business address: street', officeLandmark: 'Business address: landmark',
  officeCity: 'Business address: city or town', officeDistrict: 'Business address: district', officeRegion: 'Business address: region',
  principalSame: 'Main place of business is the business address', contactEmail: 'Business email', contactPhone: 'Business phone',
  bop: 'Business operating permit', postalTown: 'P.O. Box town', postalRegion: 'P.O. Box region', constitution: 'Constitution', authorisedShares: 'Number of shares', statedCapital: 'Stated capital (GHS)',
  auditorName: 'Auditor: firm name', auditorPhone: 'Auditor: phone', auditorHouseNo: 'Auditor: house or building', auditorStreet: 'Auditor: street',
  auditorCity: 'Auditor: city or town', auditorDistrict: 'Auditor: district', auditorRegion: 'Auditor: region',
  auditorDigitalAddress: 'Auditor: digital address', presenterName: 'Presented by: name', presenterTin: 'Presented by: TIN',
};

/** Display order on the review screen ("roles" is shown as tick boxes instead). */
export const PERSON_KEYS: PersonKey[] = [
  'title', 'firstName', 'middleName', 'lastName', 'gender', 'dob', 'placeOfBirth', 'nationality', 'occupation',
  'ghanaCard', 'tin', 'mobile1', 'mobile2', 'email', 'mothersFullName',
  'houseNo', 'streetName', 'landmark', 'city', 'district', 'region', 'digitalAddress', 'boxNumber',
  'sharesToTake', 'considerationCash', 'secretaryQualification', 'otherDirectorships',
  'workHouseNo', 'workStreet', 'workCity', 'workDistrict', 'workRegion', 'workDigitalAddress',
  'maritalStatus', 'birthRegion', 'birthDistrict', 'idIssueDate', 'idExpiryDate',
];
export const BUSINESS_KEYS: BusinessKey[] = [
  'businessName', 'activityDescription', 'sectors', 'commencementDate',
  'officeHouseNo', 'officeStreet', 'officeLandmark', 'officeCity', 'officeDistrict', 'officeRegion', 'businessDigitalAddress',
  'ownership', 'partRented', 'principalSame', 'contactEmail', 'contactPhone', 'postalTown', 'postalRegion', 'revenueEnvisaged', 'employeesEnvisaged', 'bop',
  'constitution', 'authorisedShares', 'statedCapital',
  'auditorName', 'auditorPhone', 'auditorHouseNo', 'auditorStreet', 'auditorCity', 'auditorDistrict', 'auditorRegion', 'auditorDigitalAddress',
  'presenterName', 'presenterTin',
];
const BUSINESS = new Set<string>(BUSINESS_KEYS);
const ADDRESS = new Set<string>(['houseNo', 'landmark', 'streetName', 'city', 'district', 'region', 'digitalAddress']);
const NAME = new Set<string>(['firstName', 'middleName', 'lastName']);

// ---------------------------------------------------------------------------
// Cleaning

/** WhatsApp forward headers: "[19/10/2026 16:09] Name: " (desktop) and "19/10/2026, 16:09 - Name: " (phone export). */
const FORWARD = [
  /^\[\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?\]\s*[^:\n]{1,60}?:\s*/i,
  /^\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\.?m\.?)?\s+[-–]\s+[^:\n]{1,60}?:\s*/i,
];
const BULLET = /^\s*(?:[*•·●▪◦‣○■□➤►→✓✔☑️-]+|\d{1,2}[.)])\s*/u;
const INVISIBLE = /[​-‏‪-‮⁠-⁤﻿­]/g;
const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}︎️⃣]/gu;

/** One line without forward header, bullet, emojis, *bold* / _italic_ / ~strike~ marks, curly quotes or doubled spaces. */
export function cleanLine(line: string): { text: string; forwarded: boolean } {
  let s = line.replace(INVISIBLE, '').replace(/ /g, ' ');
  let forwarded = false;
  for (const re of FORWARD) {
    if (re.test(s)) {
      s = s.replace(re, '');
      forwarded = true;
      break;
    }
  }
  s = s.replace(EMOJI, ' ');
  s = s.replace(BULLET, '');
  s = s.replace(/(^|[\s(])[*_~]+(?=\S)/g, '$1').replace(/(?<=\S)[*_~]+(?=[\s),.:;!?]|$)/g, '');
  s = s.replace(/[‘’ʼ`]/g, "'").replace(/[“”]/g, '"');
  return { text: clean(s), forwarded };
}

/** Letters and digits only, lower case: for comparing lines with the template. */
const squash = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Lines of the details-request template that carry no client information. */
const TEMPLATE_EXACT = new Set(['note', 'notes', 'personaldetails', 'businessdetails', 'companydetails', 'details', 'requiredattachments', 'attachments']);
const TEMPLATE_PREFIX = [
  'pleaseprovidethefollowing', 'pleaseprovide', 'kindlyprovide', 'clearpictureofyourghanacard', 'pictureofyourghanacard',
  'signatureonaplainwhitesheet', 'signatureonplainwhitesheet', 'thisappliestoallindividualsparticipating',
];
function isTemplateLine(text: string): boolean {
  const s = squash(text);
  if (!s) return false;
  if (TEMPLATE_EXACT.has(s) || TEMPLATE_HEADINGS.includes(s)) return true;
  // our own templates: "PERSON 2" headings and instructions written wholly in brackets
  if (/^person\d*$/.test(s)) return true;
  if (/^\(.*\)$/.test(text.trim())) return true;
  return TEMPLATE_PREFIX.some((p) => s.startsWith(p) || (s.length >= 16 && p.startsWith(s)));
}

/** A line that only says what is being registered: "SOLE PROPRIETORSHIP REGISTRATION", "LIMITED BY SHARES / GUARANTEE". */
function kindFromLine(text: string): { kind: RegistrationKind; said: string } | undefined {
  const s = text.toLowerCase();
  // Only explicit headings count, so an unlabelled line that merely mentions "Ltd" is still listed as not understood.
  if (/sole\s*proprietor/.test(s) || /business\s+name\s+registration/.test(s)) return { kind: 'sole', said: text };
  if (/limited\s+by\s+(shares|guarantee)|company\s+registration/.test(s)) return { kind: 'company', said: text };
  return undefined;
}

// ---------------------------------------------------------------------------
// Values

interface Checked {
  value: string;
  status: FieldStatus;
  reason?: string;
}

const ok = (value: string): Checked => ({ value, status: 'ok' });
const check = (value: string, reason: string): Checked => ({ value, status: 'check', reason });
const invalid = (value: string, reason: string): Checked => ({ value, status: 'invalid', reason });

/** Answers that mean "nothing to fill in". ("No" is not one: it answers yes/no questions.) */
const BLANK = /^(none|nil|null|n\/?a|na|not\s+applicable|-+|\.+|nothing)$/i;
const DIGITAL = /\b([A-Z][A-Z0-9])[\s-]*(\d{3,4})[\s-]*(\d{4})\b/i;

function ghanaCardReason(v: string): string {
  const digits = v.replace(/\D/g, '');
  if (!/^GHA/i.test(v.replace(/\W/g, ''))) return 'Should start with GHA, like GHA-123456789-0';
  if (digits.length !== 10) return `Has ${digits.length} digits; a Ghana Card number has 10 (GHA-123456789-0)`;
  return 'Should look like GHA-123456789-0';
}

function digitalReason(v: string): string {
  if (/^[A-Z][0-9]/i.test(v)) return 'Should start with two letters, like GA-143-6447';
  return 'Should look like GA-143-6447';
}

/** Everyday words that point to each sector tick-box on Forms A and 3 (matched at the start of a word). */
const SECTOR_WORDS: Record<(typeof SECTORS)[number], string[]> = {
  Agriculture: ['agric', 'farm', 'crop', 'poultry', 'livestock', 'fish'],
  'Banking and Finance': ['bank', 'financ', 'loan', 'microfinanc'],
  'Commerce/ Trading': ['commerce', 'trad', 'sell', 'sale', 'shop', 'retail', 'wholesale', 'provision', 'merchandis'],
  Construction: ['construct', 'building', 'civil work', 'contractor'],
  Education: ['educat', 'school', 'tutor', 'training'],
  Entertainment: ['entertain', 'music', 'event', 'film'],
  'Estate/Housing': ['estate', 'housing', 'property', 'real estate'],
  'Fashion/Beautification': ['fashion', 'beaut', 'salon', 'hair', 'cosmetic', 'tailor', 'dressmak', 'spa', 'nail', 'barber'],
  'Food Industry': ['food', 'restaurant', 'catering', 'bakery', 'baking'],
  'Health Care': ['health', 'clinic', 'medical', 'nursing'],
  Hospitality: ['hospitality', 'hotel', 'guest house', 'lodging'],
  Insurance: ['insur'],
  Legal: ['legal', 'law firm'],
  Manufacturing: ['manufactur', 'factory', 'production', 'processing'],
  Media: ['media', 'printing', 'advert', 'publish', 'radio', 'television'],
  'Oil and Gas': ['oil and gas', 'petrol', 'fuel', 'lpg'],
  Pharmaceutical: ['pharm', 'drug', 'chemical shop'],
  'Quarry / Mining': ['quarry', 'mining'],
  'Refinery of Minerals': ['refin'],
  Sanitation: ['sanitat', 'waste', 'cleaning'],
  'Securities/Brokers': ['securities', 'broker', 'stock'],
  Security: ['security', 'guard'],
  'Shipping & Port': ['shipping', 'port', 'clearing', 'freight'],
  'Telecom/ICT': ['telecom', 'ict', 'it support', 'software', 'computer', 'network', 'internet'],
  Tourism: ['touris', 'tour', 'travel'],
  'Transport/Aerospace': ['transport', 'logistic', 'haulage', 'aviation', 'aerospace', 'delivery'],
  Utilities: ['utilit', 'water', 'electric'],
  Others: ['other'],
};

/** Sectors named in free text ("Trading, hair salon"), as the form's own sector names. */
export function matchSectors(text: string): string[] {
  const s = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ')}`;
  return SECTORS.filter((sector) => SECTOR_WORDS[sector].some((w) => s.includes(` ${w}`)));
}

/** The Form 3 secretary qualification a description points to. */
export function matchQualification(text: string): (typeof SECRETARY_QUALIFICATIONS)[number] | undefined {
  const s = text.toLowerCase();
  const exact = SECRETARY_QUALIFICATIONS.find((q) => squash(q) === squash(text));
  if (exact) return exact;
  if (/trainee/.test(s)) return 'Company Secretary Trainee';
  if (/supervis/.test(s)) return 'Under the supervision of a qualified Company Secretary';
  if (/barrister|solicitor|lawyer/.test(s)) return 'Barrister or Solicitor in the Republic';
  if (/chartered secretar|icsa/.test(s)) return 'Institute of Chartered Secretaries and Administrators';
  if (/chartered accountant|icag/.test(s)) return 'Institute of Chartered Accountants';
  if (/academic|professional body/.test(s)) return 'Academic qualification / professional body member';
  if (/tertiary|degree|diploma|university|hnd|bachelor|master/.test(s)) return 'Tertiary level qualification';
  return undefined;
}

/** Roles named in free text: Director, Secretary, Shareholder (subscriber). */
export function rolesIn(text: string): ('Director' | 'Secretary' | 'Shareholder')[] {
  const out: ('Director' | 'Secretary' | 'Shareholder')[] = [];
  if (/director/i.test(text)) out.push('Director');
  if (/secretary/i.test(text)) out.push('Secretary');
  if (/share\s*holder|subscriber|owner|member/i.test(text)) out.push('Shareholder');
  return out;
}

/** Turn ISO back into what the user edits. */
const toDisplayDate = (iso: string) => iso.split('-').reverse().join('/');

/**
 * Check one value as the user will save it. Used for values read from a message and again whenever
 * the user edits a field on the review screen, so the badge always matches what will be saved.
 */
export function checkValue(key: FieldKey, input: string): Checked {
  const v = clean(input);
  if (!v) return ok('');
  switch (key) {
    case 'ghanaCard': {
      const n = normalizeGhanaCard(v);
      return ghanaCard.safeParse(n).success ? ok(n) : invalid(n, ghanaCardReason(v));
    }
    case 'tin':
    case 'presenterTin': {
      const n = normalizeTin(v);
      return tin.safeParse(n).success ? ok(n) : invalid(n, 'Should be the Ghana Card number or an 11-character GRA TIN');
    }
    case 'mobile1':
    case 'mobile2':
    case 'contactPhone':
    case 'auditorPhone': {
      const n = normalizePhone(v);
      return phone.safeParse(n).success ? ok(n) : invalid(v, `Has ${n.length} digits; a phone number has 10, like 0244123456`);
    }
    case 'email':
    case 'contactEmail': {
      const n = v.toLowerCase().replace(/\s+/g, '').replace(/[.,;]+$/, '');
      if (email.safeParse(n).success) return ok(n);
      if (/^[^@\s]+@[^@\s.]+$/.test(n)) return invalid(n, 'Is missing its ending, such as .com');
      return invalid(n, 'Does not look like an email address');
    }
    case 'digitalAddress':
    case 'businessDigitalAddress':
    case 'workDigitalAddress':
    case 'auditorDigitalAddress': {
      const n = normalizeDigitalAddress(v);
      if (digitalAddress.safeParse(n).success) return ok(n);
      const found = DIGITAL.exec(v);
      if (found) {
        const inner = normalizeDigitalAddress(found[0]);
        if (digitalAddress.safeParse(inner).success) return check(inner, `Taken out of "${v}"; the rest was left out`);
        return invalid(v, digitalReason(found[0]));
      }
      return invalid(v, 'Not a digital address; it should look like GA-143-6447');
    }
    case 'dob':
    case 'commencementDate':
    case 'idIssueDate':
    case 'idExpiryDate': {
      const iso = parseDate(v.replace(/[.,]$/, ''));
      return iso ? ok(toDisplayDate(iso)) : invalid(v, 'Date not understood: write it as DD/MM/YYYY');
    }
    case 'region':
    case 'officeRegion':
    case 'workRegion':
    case 'postalRegion':
    case 'birthRegion':
    case 'auditorRegion': {
      const r = parseRegion(v);
      return r ? ok(r) : invalid(v, 'Not one of the 16 regions');
    }
    case 'gender': {
      const g = parseGender(v);
      return g ? ok(g) : invalid(v, 'Should be Male or Female');
    }
    case 'title': {
      const t = parseTitle(v);
      return t ? ok(t) : invalid(v, 'Should be Mr, Mrs, Miss, Ms or Dr');
    }
    case 'ownership': {
      const o = OWNERSHIP.find((x) => squash(x) === squash(v));
      return o ? ok(o) : invalid(v, `Should be ${OWNERSHIP.join(', ')}`);
    }
    case 'partRented':
    case 'principalSame': {
      if (/^(yes|y|yeah|same)\b/i.test(v)) return ok('Yes');
      if (/^(no|n|nope|different)\b/i.test(v)) return ok('No');
      return invalid(v, 'Should be Yes or No');
    }
    case 'revenueEnvisaged':
    case 'employeesEnvisaged':
    case 'sharesToTake':
    case 'authorisedShares':
    case 'considerationCash':
    case 'statedCapital': {
      const n = v.replace(/ghs|gh₵|ghc|cedis?|₵|,|\s/gi, '');
      if (!/^\d+(\.\d+)?$/.test(n)) return invalid(v, 'Should be a number');
      if (['employeesEnvisaged', 'sharesToTake', 'authorisedShares'].includes(key) && n.includes('.')) return invalid(v, 'Should be a whole number');
      return ok(n);
    }
    case 'maritalStatus': {
      const m = MARITAL_STATUSES.find((x) => squash(v).startsWith(squash(x).slice(0, 4)));
      return m ? ok(m) : invalid(v, `Should be ${MARITAL_STATUSES.join(', ')}`);
    }
    case 'bop': {
      const b = /already|have|has|got/i.test(v) ? 'Already have' : /later/i.test(v) ? 'Apply later' : /now|yes/i.test(v) ? 'Apply now' : undefined;
      return b ? ok(b) : invalid(v, 'Should be Apply now, Apply later or Already have');
    }
    case 'constitution': {
      if (/standard/i.test(v)) return ok('Standard');
      if (/own|registered|custom/i.test(v)) return ok('Own (registered)');
      return invalid(v, 'Should be Standard or Own');
    }
    case 'sectors': {
      const found = matchSectors(v);
      return found.length ? ok(found.join('; ')) : invalid(v, 'Not one of the sectors on the form: see the list in the template');
    }
    case 'secretaryQualification': {
      const q = matchQualification(v);
      return q ? ok(q) : invalid(v, 'Not one of the qualifications on Form 3: see the list in the template');
    }
    case 'roles': {
      const r = rolesIn(v);
      return r.length ? ok(r.join(', ')) : invalid(v, 'Should be Director, Secretary and/or Shareholder');
    }
    case 'otherDirectorships':
      return ok(/^(none|nil|no|n\/?a)$/i.test(v) ? 'NONE' : v.replace(/[.,;]+$/, ''));
    case 'houseNo': {
      const found = DIGITAL.exec(v);
      return found ? check(v, `Also contains what looks like a digital address (${found[0]})`) : ok(v);
    }
    default:
      return ok(v.replace(/[.,;]+$/, ''));
  }
}

/** A value read from the message: drop "None", pull out remarks in brackets, then check it. */
function readValue(key: FieldKey, raw: string, labelNote?: string): ReadField | undefined {
  let v = clean(raw);
  // "NONE" is a real answer for other directorships (the form asks for it); elsewhere it means "nothing to fill in".
  if (!v || (BLANK.test(v) && key !== 'otherDirectorships')) return undefined;
  const notes: string[] = [];
  if (labelNote) notes.push(labelNote);
  if (!['email', 'contactEmail', 'dob', 'commencementDate', 'idIssueDate', 'idExpiryDate', 'revenueEnvisaged', 'employeesEnvisaged',
    'sharesToTake', 'authorisedShares', 'considerationCash', 'statedCapital', 'sectors', 'secretaryQualification', 'roles', 'bop', 'constitution'].includes(key)) {
    const remark = /\s*\(([^)]*)\)\s*\.?$/.exec(v);
    if (remark && remark.index > 0 && !/\d{3}/.test(remark[1]!)) {
      notes.push(`Left out the remark "(${remark[1]})"`);
      v = v.slice(0, remark.index).trim();
    }
  }
  const c = checkValue(key, v);
  const reasons = [...notes, ...(c.reason ? [c.reason] : [])];
  const status: FieldStatus = c.status === 'invalid' ? 'invalid' : notes.length || c.status === 'check' ? 'check' : 'ok';
  return { key, value: c.value, status, ...(reasons.length ? { reason: reasons.join('. ') } : {}), raw };
}

// ---------------------------------------------------------------------------
// Reading

/** The label key from labels.ts that this reader stores under a different field (or splits). */
function fieldsFor(key: LabelKey, raw: string, note?: string): ReadField[] {
  if (key === 'fullName') {
    const v = clean(raw).replace(/[.,;]+$/, '');
    if (!v || BLANK.test(v)) return [];
    const split = splitFullName(v);
    const why = split.needsReview ? 'Split by position from the full name: check the order (the surname may come first)' : undefined;
    const part = (k: PersonKey, value: string | undefined): ReadField[] =>
      value ? [{ key: k, value, status: why ? 'check' : 'ok', ...(why ? { reason: why } : {}), raw }] : [];
    return [
      ...part('title', split.title),
      ...part('firstName', split.firstName),
      ...part('middleName', split.middleName),
      ...(split.lastName ? part('lastName', split.lastName) : [{ key: 'lastName' as const, value: '', status: 'invalid' as const, reason: 'Only one name was given', raw }]),
    ];
  }
  if (key === 'mobile1') {
    // "0244123456 / 0551234567": two numbers on one line become the first and second phone.
    const nums = raw.match(/(?:\+?233|0)[\d\s-]{8,13}\d/g);
    if (nums && nums.length >= 2) {
      return [readValue('mobile1', nums[0]!), readValue('mobile2', nums[1]!)].filter((f): f is ReadField => !!f);
    }
  }
  const f = readValue(key as FieldKey, raw, note);
  return f ? [f] : [];
}

const isPersonKey = (k: FieldKey): k is PersonKey => !BUSINESS.has(k);

/**
 * A digital address without a region or district: suggest them from the Ghana Post GPS code, marked "check".
 * A region or district given in the message that disagrees is kept as written and marked "check" with the reason.
 */
function addAddressSuggestions(p: ReadPerson): void {
  const da = p.fields.digitalAddress;
  if (!da || da.status === 'invalid') return;
  const s = suggestFromDigitalAddress(da.value);
  if (!s) return;
  const region = p.fields.region?.status === 'ok' ? p.fields.region.value : undefined;
  const district = p.fields.district?.value;
  const c = checkAgainstTyped(s, { ...(region ? { region } : {}), ...(district ? { district } : {}) });
  const list = s.source === 'official' ? 'official code list' : s.source === 'wikipedia' ? 'unofficial code list' : 'region letter only';
  const regionWhy = `Suggested from the digital address (${s.code}, ${list}): please confirm`;
  const districtWhy = `Suggested from the digital address (${s.code}, ${list}): districts have changed since 2017, so check the district`;
  if (c.fill.region && !p.fields.region) p.fields.region = { key: 'region', value: c.fill.region, status: 'check', reason: regionWhy, raw: '' };
  if (c.fill.district && !p.fields.district) p.fields.district = { key: 'district', value: c.fill.district, status: 'check', reason: districtWhy, raw: '' };
  if (c.mismatch) {
    for (const k of ['region', 'district'] as const) {
      const f = p.fields[k];
      if (f && f.raw && f.status === 'ok' && c.mismatch.includes(`the ${k} is`)) p.fields[k] = { ...f, status: 'check', reason: c.mismatch };
    }
  }
}

export function readMessage(text: string): ReadResult {
  const people: ReadPerson[] = [];
  const business: ReadResult['business'] = {};
  const notUnderstood: string[] = [];
  let templateLines = 0;
  let kind: { kind: RegistrationKind; said: string } | undefined;
  let current: ReadPerson | undefined;
  let addressBeforePerson = false;
  let sawPersonDetail = false;
  /** The last label had no value: the next unlabelled line may be its value. */
  let pending: { key: LabelKey; note?: string } | undefined;

  const person = () => {
    if (!current) {
      current = { fields: {} };
      people.push(current);
    }
    return current;
  };

  const put = (f: ReadField) => {
    if (BUSINESS.has(f.key)) {
      const k = f.key as BusinessKey;
      const had = business[k];
      if (!had) business[k] = f;
      else if (squash(had.value) !== squash(f.value)) {
        const reason = `Another part of the message says "${f.raw}"`;
        if (had.status === 'ok' && f.status === 'ok') business[k] = { ...had, status: 'check', reason };
        else if (had.status !== 'ok' && f.status === 'ok') business[k] = { ...f, status: 'check', reason: `Another part of the message says "${had.raw}"` };
      }
      return;
    }
    const k = f.key as PersonKey;
    if (!isPersonKey(f.key)) return;
    // A detail this person already has means the next person has started.
    if (current && current.fields[k] && !(NAME.has(k) && f.raw === current.fields[k]!.raw)) current = undefined;
    const p = person();
    p.fields[k] = f;
    if (!ADDRESS.has(k) && k !== 'boxNumber' && k !== 'mobile1' && k !== 'mobile2' && k !== 'email') sawPersonDetail = true;
    if (ADDRESS.has(k) && !sawPersonDetail && Object.keys(business).length > 0) addressBeforePerson = true;
  };

  for (const rawLine of text.replace(/\r\n?/g, '\n').split('\n')) {
    const { text: line, forwarded } = cleanLine(rawLine);
    if (forwarded && current && Object.keys(current.fields).length > 0) current = undefined;
    if (!line) continue;
    if (isTemplateLine(line)) {
      templateLines++;
      pending = undefined;
      continue;
    }
    const label = matchLabel(line);
    if (label) {
      pending = undefined;
      if (!label.value) {
        pending = { key: label.key, ...(label.note ? { note: label.note } : {}) };
        continue;
      }
      for (const f of fieldsFor(label.key, label.value, label.note)) put(f);
      continue;
    }
    const k = kindFromLine(line);
    if (k) {
      kind ??= k;
      templateLines++;
      pending = undefined;
      continue;
    }
    if (pending) {
      const fields = fieldsFor(pending.key, line, pending.note).map((f) => ({
        ...f,
        status: f.status === 'invalid' ? f.status : ('check' as const),
        reason: ['Taken from the line under its label', f.reason].filter(Boolean).join('. '),
      }));
      pending = undefined;
      if (fields.length) {
        fields.forEach(put);
        continue;
      }
    }
    notUnderstood.push(line);
  }

  const found = people.filter((p) => Object.keys(p.fields).length > 0);
  found.forEach(addAddressSuggestions);
  let kindReason: string;
  let kindSure = true;
  let chosen: RegistrationKind;
  if (kind) {
    chosen = kind.kind;
    kindReason = kind.kind === 'company'
      ? /guarantee/i.test(kind.said) && !/shares/i.test(kind.said)
        ? `The message says "${kind.said}". The app fills companies limited by shares only: check this`
        : `The message says "${kind.said}". The app fills companies limited by shares`
      : `The message says "${kind.said}"`;
    if (kind.kind === 'company' && /guarantee/i.test(kind.said) && !/shares/i.test(kind.said)) kindSure = false;
  } else {
    chosen = found.length > 1 ? 'company' : 'sole';
    kindSure = false;
    kindReason = found.length > 1
      ? 'Not stated in the message: guessed "company" because it has more than one person'
      : 'Not stated in the message: guessed "sole proprietor" because it has one person';
  }
  return { kind: chosen, kindReason, kindSure, business, people: found, addressBeforePerson, notUnderstood, templateLines };
}
