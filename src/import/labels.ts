import { COLUMN_SPELLINGS, normHeader, type ColumnKey } from './columns';

/** What a label in a message can name: every spreadsheet column, plus details only messages give. */
export type LabelKey =
  | ColumnKey
  | 'firstName' | 'middleName' | 'lastName'
  | 'activityDescription' | 'ownership' | 'partRented' | 'revenueEnvisaged' | 'employeesEnvisaged'
  // asked by the details templates (templates.ts)
  | 'roles' | 'sharesToTake' | 'considerationCash' | 'otherDirectorships' | 'secretaryQualification'
  | 'workHouseNo' | 'workStreet' | 'workCity' | 'workDistrict' | 'workRegion' | 'workDigitalAddress'
  | 'maritalStatus' | 'birthRegion' | 'birthDistrict' | 'idIssueDate' | 'idExpiryDate'
  | 'sectors' | 'commencementDate' | 'officeHouseNo' | 'officeStreet' | 'officeLandmark' | 'officeCity' | 'officeDistrict'
  | 'officeRegion' | 'principalSame' | 'contactEmail' | 'contactPhone' | 'bop' | 'postalTown' | 'postalRegion'
  | 'constitution' | 'authorisedShares' | 'statedCapital'
  | 'auditorName' | 'auditorPhone' | 'auditorHouseNo' | 'auditorStreet' | 'auditorCity' | 'auditorDistrict' | 'auditorRegion'
  | 'auditorDigitalAddress' | 'presenterName' | 'presenterTin';

interface Extra {
  key: LabelKey;
  spellings: string[];
  /** Shown next to the value when this spelling was used, e.g. a maiden name given for the full name. */
  note?: string;
}

/**
 * Labels that only appear in pasted messages and documents. The spreadsheet column spellings in
 * columns.ts are the other half of the same dictionary, so paste, documents and spreadsheets agree.
 */
const EXTRA: Extra[] = [
  { key: 'firstName', spellings: ['firstname', 'givenname', 'forename'] },
  { key: 'middleName', spellings: ['middlename', 'middlenames', 'othername', 'othernames'] },
  { key: 'lastName', spellings: ['lastname', 'surname', 'familyname'] },
  { key: 'mothersFullName', spellings: ['mothersmaidenname', 'mothermaidenname', 'maidenname'], note: "Given as the mother's maiden name: check it is her full name" },
  {
    key: 'activityDescription',
    spellings: [
      'businessactivities', 'businessactivity', 'natureofbusiness', 'natureofbusinessbusinessactivities',
      'natureofbusinessactivities', 'activities', 'activitiesofthebusiness', 'whatthebusinessdoes', 'principalactivities',
    ],
  },
  { key: 'ownership', spellings: ['ownershipofpremises', 'ownershipofthepremises', 'premisesownership', 'ownership'] },
  { key: 'partRented', spellings: ['ifowneroccupiedisitpartrented', 'isitpartrented', 'partrented', 'ispartrented'] },
  { key: 'revenueEnvisaged', spellings: ['revenueenvisaged', 'expectedrevenue', 'revenue', 'annualrevenue', 'turnover', 'expectedturnover', 'annualturnover'] },
  {
    key: 'employeesEnvisaged',
    spellings: ['noofemployeesenvisaged', 'numberofemployeesenvisaged', 'employeesenvisaged', 'noofemployees', 'numberofemployees', 'employees', 'staff', 'expectednumberofemployees'],
  },
  // ---- labels used by the details templates (templates.ts); every template label must be listed here ----
  { key: 'houseNo', spellings: ['housenumberorbuilding'] },
  { key: 'city', spellings: ['cityortown'] },
  { key: 'revenueEnvisaged', spellings: ['expectedyearlyrevenue', 'yearlyrevenue'] },
  { key: 'roles', spellings: ['role', 'roles', 'roleinthecompany', 'position'] },
  { key: 'sharesToTake', spellings: ['numberofsharestotake', 'sharestotake', 'sharestaken'] },
  { key: 'considerationCash', spellings: ['amountpaidfortheshares', 'amountpaidforshares', 'cashpaidforshares'] },
  { key: 'otherDirectorships', spellings: ['otherdirectorships', 'otherdirectorship'] },
  { key: 'secretaryQualification', spellings: ['secretaryqualification', 'secretarysqualification', 'qualification'] },
  { key: 'workHouseNo', spellings: ['workhousenumberorbuilding', 'workhouse'] },
  { key: 'workStreet', spellings: ['workstreet'] },
  { key: 'workCity', spellings: ['workcityortown', 'workcity', 'worktown'] },
  { key: 'workDistrict', spellings: ['workdistrict'] },
  { key: 'workRegion', spellings: ['workregion'] },
  { key: 'workDigitalAddress', spellings: ['workdigitaladdress', 'digitaladdresswork'] },
  { key: 'maritalStatus', spellings: ['maritalstatus'] },
  { key: 'birthRegion', spellings: ['regionofbirth', 'birthregion'] },
  { key: 'birthDistrict', spellings: ['districtofbirth', 'birthdistrict'] },
  { key: 'idIssueDate', spellings: ['ghanacardissuedate', 'issuedate', 'dateofissue'] },
  { key: 'idExpiryDate', spellings: ['ghanacardexpirydate', 'expirydate', 'dateofexpiry'] },
  { key: 'sectors', spellings: ['businesssectors', 'businesssector', 'sectors', 'sector'] },
  { key: 'commencementDate', spellings: ['datethebusinessstarts', 'commencementdate', 'dateofcommencement', 'startdate'] },
  { key: 'officeHouseNo', spellings: ['businesshousenumberorbuilding'] },
  { key: 'officeStreet', spellings: ['businessstreet'] },
  { key: 'officeLandmark', spellings: ['businesslandmark'] },
  { key: 'officeCity', spellings: ['businesscityortown', 'businesscity', 'businesstown'] },
  { key: 'officeDistrict', spellings: ['businessdistrict'] },
  { key: 'officeRegion', spellings: ['businessregion'] },
  { key: 'principalSame', spellings: ['isthemainplaceofbusinessatthisaddress', 'mainplaceofbusinesssame'] },
  { key: 'partRented', spellings: ['ifowneroccupiedispartofitrented'] },
  { key: 'contactEmail', spellings: ['businessemail', 'businessemailaddress', 'companyemail'] },
  { key: 'contactPhone', spellings: ['businessphone', 'businessphonenumber', 'companyphone'] },
  { key: 'bop', spellings: ['businessoperatingpermit', 'bop'] },
  { key: 'postalTown', spellings: ['poboxtown', 'boxtown', 'postaltown'] },
  { key: 'postalRegion', spellings: ['poboxregion', 'boxregion', 'postalregion'] },
  { key: 'constitution', spellings: ['constitution'] },
  { key: 'authorisedShares', spellings: ['totalnumberofshares', 'authorisedshares', 'authorizedshares'] },
  { key: 'statedCapital', spellings: ['statedcapital'] },
  { key: 'auditorName', spellings: ['auditorfirmname', 'auditorname', 'auditor'] },
  { key: 'auditorPhone', spellings: ['auditorphone', 'auditormobile'] },
  { key: 'auditorHouseNo', spellings: ['auditorhousenumberorbuilding'] },
  { key: 'auditorStreet', spellings: ['auditorstreet'] },
  { key: 'auditorCity', spellings: ['auditorcityortown', 'auditorcity'] },
  { key: 'auditorDistrict', spellings: ['auditordistrict'] },
  { key: 'auditorRegion', spellings: ['auditorregion'] },
  { key: 'auditorDigitalAddress', spellings: ['auditordigitaladdress'] },
  { key: 'presenterName', spellings: ['presentersname', 'presentername'] },
  { key: 'presenterTin', spellings: ['presenterstin', 'presentertin'] },
];

const SPELLINGS = new Map<string, { key: LabelKey; note?: string }>();
for (const [s, key] of COLUMN_SPELLINGS) SPELLINGS.set(s, { key });
for (const e of EXTRA) for (const s of e.spellings) SPELLINGS.set(normHeader(s), { key: e.key, ...(e.note ? { note: e.note } : {}) });
const LONGEST = Math.max(...[...SPELLINGS.keys()].map((s) => s.length));

const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

export interface LabelMatch {
  key: LabelKey;
  note?: string;
  /** Everything after the label and its separator: the value as typed (may be empty). */
  value: string;
}

/**
 * Find a known label at the start of a line, however it is spelt or punctuated:
 * "Ghana Card Number (Ghana National ID): ...", "P. O BOX ...", "Telephone Number  0...", "Full Name- ...".
 * The longest known label wins, and it must end at a word boundary, so "Name" never matches "Names".
 */
export function matchLabel(line: string): LabelMatch | undefined {
  let norm = '';
  let best: { key: LabelKey; note?: string; end: number } | undefined;
  for (let i = 0; i < line.length && norm.length <= LONGEST; i++) {
    const ch = line[i]!;
    if (!isWordChar(ch)) continue;
    norm += ch.toLowerCase();
    if (isWordChar(line[i + 1])) continue;
    const hit = SPELLINGS.get(norm);
    if (hit) best = { ...hit, end: i + 1 };
  }
  if (!best) return undefined;
  let rest = line.slice(best.end);
  // A bracketed explanation right after the label belongs to it: "(Ghana National ID)", "(Tax Identification Number)",
  // also after a question mark: "...at this address? (Yes or No): Yes". Separators and brackets may come in any order.
  for (let i = 0; i < 3; i++) rest = rest.replace(/^[\s:：\-–—=?.)]+/, '').replace(/^\([^)\d]*\)/, '');
  rest = rest.trim();
  return { key: best.key, ...(best.note ? { note: best.note } : {}), value: rest };
}
