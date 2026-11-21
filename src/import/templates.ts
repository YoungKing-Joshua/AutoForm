import { SECTORS } from '../schema/business';
import { SECRETARY_QUALIFICATIONS } from '../schema/registration';
import type { RegistrationKind } from '../schema/registration';

/**
 * The details templates a client fills in (on WhatsApp, or as a text file) and sends back to be pasted.
 * Every label here is in the reader's label dictionary (labels.ts), and together they ask for everything
 * the forms need: templates.test.ts fills each one with invented answers and checks nothing is missing.
 * Instruction lines are in brackets and headings are listed in TEMPLATE_HEADINGS, so the reader skips them.
 */

const INSTRUCTIONS = '(Please write your answer after each colon and send this message back. Leave a line empty if it does not apply.)';
const ATTACH = '(Also send: a clear photo of each person\'s Ghana Card, front and back, and each person\'s signature in dark ink on plain white paper.)';
const SECTOR_LIST = `(Sectors: ${SECTORS.join(', ')})`;
const QUALIFICATIONS = `(Qualifications: ${SECRETARY_QUALIFICATIONS.join('; ')})`;

/** Section headings used in the templates (matched as whole lines, ignoring case, spaces and punctuation). */
export const TEMPLATE_HEADINGS = [
  'aboutthebusiness', 'aboutthecompany', 'businessaddress', 'companyaddress', 'auditor', 'presentedby', 'theowner', 'homeaddress',
];

const businessAddress = (who: 'business' | 'company') => [
  who === 'company' ? 'COMPANY ADDRESS' : 'BUSINESS ADDRESS',
  "(If the business is at the owner's home, write the home address again.)",
  'Business house number or building:',
  'Business street:',
  'Business landmark:',
  'Business city or town:',
  'Business district:',
  'Business region:',
  'Business digital address:',
];

const person = (extra: string[]) => [
  'Title (Mr, Mrs, Miss, Ms or Dr):',
  'Full name (as on the Ghana Card):',
  'Gender:',
  'Date of birth (DD/MM/YYYY):',
  'Place of birth:',
  'Nationality:',
  'Occupation:',
  'Ghana Card number:',
  'TIN (leave empty if none):',
  'Phone number:',
  'Email address:',
  "Mother's full name:",
  'House number or building:',
  'Street:',
  'Landmark:',
  'City or town:',
  'District:',
  'Region:',
  'Digital address:',
  ...extra,
  'Marital status (only if no TIN):',
  'Region of birth (only if no TIN):',
  'District of birth (only if no TIN):',
  'Ghana Card issue date (only if no TIN):',
  'Ghana Card expiry date (only if no TIN):',
];

export const SOLE_TEMPLATE = [
  'SOLE PROPRIETORSHIP REGISTRATION DETAILS',
  INSTRUCTIONS,
  '',
  'ABOUT THE BUSINESS',
  'Business name:',
  'Business activities (what the business will do):',
  'Business sectors (choose from the list below):',
  SECTOR_LIST,
  'Date the business starts (DD/MM/YYYY):',
  'Expected yearly revenue (GHS):',
  'Expected number of employees:',
  'Business operating permit (Apply now, Apply later or Already have):',
  '',
  ...businessAddress('business'),
  'Ownership of premises (Owner Occupied, Rented or Free Use):',
  'If owner occupied, is part of it rented (Yes or No):',
  'Is the main place of business at this address (Yes or No):',
  'Business email:',
  'Business phone:',
  '',
  'THE OWNER',
  ...person(['P.O. Box (if any):', 'P.O. Box town:', 'P.O. Box region:']),
  '',
  ATTACH,
].join('\n');

export const COMPANY_TEMPLATE = [
  'COMPANY LIMITED BY SHARES REGISTRATION DETAILS',
  INSTRUCTIONS,
  '',
  'ABOUT THE COMPANY',
  'Proposed company name (ending in LTD or LIMITED):',
  'Business activities (what the company will do):',
  'Business sectors (choose from the list below):',
  SECTOR_LIST,
  'Constitution (Standard or Own):',
  'Total number of shares:',
  'Stated capital (GHS):',
  'Expected yearly revenue (GHS):',
  'Expected number of employees:',
  'Business operating permit (Apply now, Apply later or Already have):',
  '',
  ...businessAddress('company'),
  'Is the main place of business at this address (Yes or No):',
  'Business email:',
  'Business phone:',
  '',
  'AUDITOR',
  'Auditor firm name:',
  'Auditor phone:',
  'Auditor house number or building:',
  'Auditor street:',
  'Auditor city or town:',
  'Auditor district:',
  'Auditor region:',
  'Auditor digital address:',
  '',
  'PRESENTED BY',
  '(The person who will submit the forms. The agent can fill this in.)',
  "Presenter's name:",
  "Presenter's TIN:",
  '',
  'PERSON 1',
  '(Copy this block for every director, the secretary and every shareholder. One person can have more than one role.)',
  'Role (Director, Secretary and/or Shareholder):',
  ...person([
    'Number of shares to take (shareholders only):',
    'Amount paid for the shares (GHS, shareholders only):',
    'Secretary qualification (secretary only):',
    QUALIFICATIONS,
    'Other directorships (directors only, write NONE if none):',
    'Work house number or building (directors only):',
    'Work street (directors only):',
    'Work city or town (directors only):',
    'Work district (directors only):',
    'Work region (directors only):',
    'Work digital address (directors only):',
  ]),
  '',
  ATTACH,
].join('\n');

export const TEMPLATES: Record<RegistrationKind, { title: string; text: string; fileName: string }> = {
  sole: { title: 'Sole proprietor (one owner)', text: SOLE_TEMPLATE, fileName: 'sole-proprietor-details.txt' },
  company: { title: 'Company limited by shares', text: COMPANY_TEMPLATE, fileName: 'company-details.txt' },
};
