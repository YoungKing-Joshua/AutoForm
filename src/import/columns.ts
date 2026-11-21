import { GENDERS, GHANA_REGIONS, TITLES } from '../schema/common';

export type ColumnKey =
  | 'fullName' | 'title' | 'gender' | 'dob' | 'placeOfBirth' | 'nationality' | 'occupation'
  | 'ghanaCard' | 'tin' | 'mobile1' | 'mobile2' | 'email' | 'mothersFullName'
  | 'houseNo' | 'landmark' | 'streetName' | 'city' | 'district' | 'region' | 'digitalAddress'
  | 'boxNumber' | 'businessName' | 'businessDigitalAddress';

export interface Column {
  key: ColumnKey;
  header: string;
  required: boolean;
  width: number;
  hint: string;
  example: string;
  /** Dropdown values in the template. */
  options?: readonly string[];
  /** Other header spellings clients may use (matched ignoring case, spaces and punctuation). */
  aliases?: string[];
}

/** One row per client (one person, one sole proprietorship). Business details beyond these are entered in the app. */
export const COLUMNS: Column[] = [
  { key: 'businessName', header: 'Business Name', required: false, width: 30, hint: 'Intended business name, if known', example: 'Kofi Fresh Foods', aliases: ['proposedbusinessname', 'nameofbusiness', 'companyname', 'proposedcompanyname', 'nameofcompany'] },
  { key: 'fullName', header: 'Full Name', required: true, width: 28, hint: 'First, middle and last name as on the Ghana Card', example: 'Kofi Asante Mensah', aliases: ['name', 'fullnames', 'nameofapplicant', 'proprietorname', 'nameinfull'] },
  { key: 'title', header: 'Title', required: false, width: 8, hint: 'Mr, Mrs, Miss, Ms or Dr (guessed from the name or gender if blank)', example: 'Mr', options: TITLES },
  { key: 'gender', header: 'Gender', required: true, width: 10, hint: 'Male or Female', example: 'Male', options: GENDERS, aliases: ['sex'] },
  { key: 'dob', header: 'Date of Birth', required: true, width: 14, hint: 'DD/MM/YYYY', example: '14/05/1990', aliases: ['dateofbirth', 'birthdate', 'dob', 'birthday'] },
  { key: 'placeOfBirth', header: 'Place of Birth', required: true, width: 18, hint: 'Town or city', example: 'Takoradi', aliases: ['birthplace'] },
  { key: 'nationality', header: 'Nationality', required: false, width: 14, hint: 'Defaults to Ghanaian', example: 'Ghanaian' },
  { key: 'occupation', header: 'Occupation', required: true, width: 18, hint: '', example: 'Trader', aliases: ['profession'] },
  { key: 'ghanaCard', header: 'Ghana Card Number', required: true, width: 20, hint: 'GHA-123456789-0', example: 'GHA-123456789-0', aliases: ['ghanacard', 'ghanacardno', 'ghanacardnumber', 'nationalidnumber', 'idnumber', 'nationalidentitycard', 'nationalid', 'ghanacardnationalidentitycard', 'nia', 'niano'] },
  { key: 'tin', header: 'TIN', required: false, width: 18, hint: 'Leave blank if the client has none', example: 'GHA-123456789-0', aliases: ['tinnumber', 'tinno', 'taxidentificationnumber', 'tintaxidentificationnumber'] },
  { key: 'mobile1', header: 'Phone Number', required: true, width: 15, hint: '10 digits, e.g. 0244123456', example: '0244123456', aliases: ['mobile', 'mobile1', 'phone', 'phoneno', 'phonenumber1', 'contactnumber', 'telephone', 'telephonenumber', 'telno', 'tel', 'mobileno', 'mobileno1', 'mobilenumber', 'mobilenumber1', 'phoneno1', 'whatsappnumber'] },
  { key: 'mobile2', header: 'Phone Number 2', required: false, width: 15, hint: '', example: '', aliases: ['mobile2', 'phone2', 'alternatephone', 'mobileno2', 'mobilenumber2', 'phoneno2', 'telephonenumber2', 'othernumber'] },
  { key: 'email', header: 'Email', required: true, width: 28, hint: '', example: 'kofi.mensah@example.com', aliases: ['emailaddress', 'email', 'mail'] },
  { key: 'mothersFullName', header: "Mother's Full Name", required: false, width: 24, hint: 'Needed only for the GRA TIN form', example: 'Abena Serwaa Mensah', aliases: ['mothersname', 'nameofmother', 'mothersfullname', 'mothername'] },
  { key: 'houseNo', header: 'House No / Building', required: true, width: 22, hint: 'House number, building or flat name', example: 'H/NO 7 PALM AVENUE', aliases: ['houseno', 'housenumber', 'residentialaddress', 'houseaddress', 'housebuildingflat', 'housebuilding', 'buildingname', 'hseno'] },
  { key: 'landmark', header: 'Landmark', required: false, width: 18, hint: '', example: '', aliases: ['nearestlandmark', 'closestlandmark'] },
  { key: 'streetName', header: 'Street Name', required: true, width: 20, hint: '', example: 'Liberation Road', aliases: ['street', 'streetname'] },
  { key: 'city', header: 'City / Town', required: true, width: 16, hint: '', example: 'Takoradi', aliases: ['city', 'town', 'citytown'] },
  { key: 'district', header: 'District', required: true, width: 18, hint: '', example: 'Sekondi-Takoradi' },
  { key: 'region', header: 'Region', required: true, width: 16, hint: 'Pick from the list', example: 'Western', options: GHANA_REGIONS },
  { key: 'digitalAddress', header: 'Digital Address (Residence)', required: true, width: 20, hint: 'GhanaPost GPS, e.g. WS-021-3345', example: 'WS-021-3345', aliases: ['digitaladdress', 'ghanapostgps', 'gpsaddress', 'residentialdigitaladdress', 'digitaladdresshome', 'homedigitaladdress', 'ghanapostgpsaddress'] },
  { key: 'boxNumber', header: 'Box Number', required: false, width: 14, hint: 'Postal box number', example: '123', aliases: ['pobox', 'postaladdress', 'boxno', 'poboxnumber', 'postofficebox'] },
  { key: 'businessDigitalAddress', header: 'Digital Address (Business)', required: false, width: 20, hint: 'Becomes the registered office digital address', example: 'WS-143-6447', aliases: ['businessdigitaladdress', 'officedigitaladdress', 'digitaladdressbusiness', 'digitaladdressoffice', 'shopdigitaladdress'] },
];

export const normHeader = (h: string): string => h.toLowerCase().replace(/\*/g, '').replace(/[^a-z0-9]/g, '');

const lookup = new Map<string, ColumnKey>();
for (const c of COLUMNS) {
  lookup.set(normHeader(c.header), c.key);
  for (const a of c.aliases ?? []) lookup.set(normHeader(a), c.key);
}

/** Every normalised spelling of every column, for readers that match labels in free text (see labels.ts). */
export const COLUMN_SPELLINGS: ReadonlyMap<string, ColumnKey> = lookup;

export function columnForHeader(header: string): ColumnKey | undefined {
  return lookup.get(normHeader(header));
}
