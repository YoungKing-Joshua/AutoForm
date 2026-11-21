import { SECTORS } from '../../schema/business';
import type { KeyDef } from '../types';

const grid = (key: string, label: string, section: string, page: number, cols: number, rows = 1): KeyDef => ({
  key, label, type: 'grid', section, page, cols, rows,
});
const check = (key: string, label: string, section: string, page: number): KeyDef => ({
  key, label, type: 'check', section, page,
});

/** Standard physical-address rows (17 boxes wide). */
const address = (prefix: string, section: string, page: number, label: string, houseRows = 2, streetRows = 1): KeyDef[] => [
  grid(`${prefix}.digitalAddress`, `${label}: Digital address`, section, page, 17),
  grid(`${prefix}.houseNo`, `${label}: House / building / flat`, section, page, 17, houseRows),
  grid(`${prefix}.street`, `${label}: Street name`, section, page, 17, streetRows),
  grid(`${prefix}.city`, `${label}: City`, section, page, 17),
  grid(`${prefix}.district`, `${label}: District`, section, page, 17),
  grid(`${prefix}.region`, `${label}: Region`, section, page, 17),
];

/** Every value Form A (sole proprietorship) can take. Positions come from the mapping, not from here. */
export const FORM_A_KEYS: KeyDef[] = [
  grid('business.name', 'Business name', 'A', 0, 19, 11),
  { key: 'proprietor.signature', label: 'Proprietor: signature image', type: 'signature', section: 'M', page: 2 },

  ...SECTORS.map((s) => check(`sector.${s}`, `Sector: ${s}`, 'B', 0)),
  { key: 'sector.otherText', label: 'Sector: "Others" description', type: 'paragraph', section: 'B', page: 0, lines: 3 },

  grid('isic.1', 'ISIC code 1', 'C', 0, 19),
  grid('isic.2', 'ISIC code 2', 'C', 0, 19),
  grid('isic.3', 'ISIC code 3', 'C', 0, 19),
  { key: 'business.activityDescription', label: 'Business activities (if no ISIC code)', type: 'paragraph', section: 'C', page: 0, lines: 7 },
  grid('commencement.date', 'Date of commencement (DDMMYYYY)', 'C', 0, 8),

  grid('office.digitalAddress', 'Registered office: Digital address', 'D', 0, 17),
  grid('office.houseNo', 'Registered office: House / building / flat', 'D', 0, 17, 2),
  grid('office.street', 'Registered office: Street name', 'D', 0, 17),
  grid('office.city', 'Registered office: City', 'D', 0, 17),
  grid('office.district', 'Registered office: District', 'D', 1, 17),
  grid('office.region', 'Registered office: Region', 'D', 1, 17),
  check('premises.rented', 'Premises: Rented', 'D', 1),
  check('premises.ownerOccupied', 'Premises: Owner occupied', 'D', 1),
  check('premises.freeUse', 'Premises: Free use', 'D', 1),
  check('premises.partRented.yes', 'Owner occupied, part rented: Yes', 'D', 1),
  check('premises.partRented.no', 'Owner occupied, part rented: No', 'D', 1),
  grid('landlord.name', 'Landlord name', 'D', 1, 17, 2),

  check('principal.same', 'Principal place is the same as registered office (tick Yes)', 'E', 1),
  ...address('principal', 'E', 1, 'Principal place', 2, 2),

  grid('postal.careOf', 'Postal: C/O', 'G', 1, 17, 3),
  check('postal.type.poBox', 'Postal: P O Box', 'G', 1),
  check('postal.type.pmb', 'Postal: PMB', 'G', 1),
  check('postal.type.dtd', 'Postal: DTD', 'G', 1),
  grid('postal.number', 'Postal: Number', 'G', 1, 17),
  grid('postal.town', 'Postal: Town', 'G', 1, 17),
  grid('postal.region', 'Postal: Region', 'G', 1, 17),

  grid('contact.phone1', 'Contact: Phone no 1', 'H', 1, 17),
  grid('contact.phone2', 'Contact: Phone no 2', 'H', 1, 17),
  grid('contact.mobile1', 'Contact: Mobile no 1', 'H', 1, 17),
  grid('contact.mobile2', 'Contact: Mobile no 2', 'H', 1, 17),
  grid('contact.fax', 'Contact: Fax', 'H', 1, 17),
  grid('contact.email', 'Contact: Email', 'H', 1, 17),
  grid('contact.website', 'Contact: Website', 'H', 1, 17),

  check('proprietor.title.mr', 'Proprietor title: Mr', 'I', 1),
  check('proprietor.title.mrs', 'Proprietor title: Mrs', 'I', 1),
  check('proprietor.title.miss', 'Proprietor title: Miss', 'I', 1),
  check('proprietor.title.ms', 'Proprietor title: Ms', 'I', 1),
  check('proprietor.title.dr', 'Proprietor title: Dr', 'I', 1),
  grid('proprietor.firstName', 'Proprietor: First name', 'I', 1, 17),
  grid('proprietor.middleName', 'Proprietor: Middle name', 'I', 1, 17),
  grid('proprietor.lastName', 'Proprietor: Last name', 'I', 1, 17),
  grid('proprietor.formerName', 'Proprietor: Any former name', 'I', 1, 17),
  check('proprietor.gender.male', 'Proprietor gender: Male', 'I', 1),
  check('proprietor.gender.female', 'Proprietor gender: Female', 'I', 1),
  grid('proprietor.dob', 'Proprietor: Date of birth (DDMMYYYY)', 'I', 1, 8),
  grid('proprietor.nationality', 'Proprietor: Nationality', 'I', 2, 17),
  grid('proprietor.occupation', 'Proprietor: Occupation', 'I', 2, 17),
  grid('proprietor.mobile1', 'Proprietor: Mobile no 1', 'I', 2, 17),
  grid('proprietor.mobile2', 'Proprietor: Mobile no 2', 'I', 2, 17),
  grid('proprietor.fax', 'Proprietor: Fax', 'I', 2, 17),
  grid('proprietor.email', 'Proprietor: Email', 'I', 2, 17),
  grid('proprietor.tin', 'Proprietor: TIN', 'I', 2, 11),
  grid('proprietor.ghanaCard', 'Proprietor: Ghana Card (after "GHA -")', 'I', 2, 11),

  ...address('residential', 'J', 2, 'Residential', 2, 1),
  grid('residential.country', 'Residential: Country', 'J', 2, 17),

  grid('msme.revenue', 'Revenue envisaged', 'K', 2, 17),
  grid('msme.employees', 'No. of employees envisaged', 'K', 2, 17),

  check('bop.now', 'BOP: Apply now', 'L', 2),
  check('bop.later', 'BOP: Apply later', 'L', 2),
  check('bop.have', 'BOP: Already have', 'L', 2),
  grid('bop.reference', 'BOP reference no.', 'L', 2, 17),

  { key: 'declaration.name', label: 'Declaration: full name of applicant', type: 'text', section: 'M', page: 2 },
];
