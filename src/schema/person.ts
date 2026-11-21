import { z } from 'zod';
import {
  GENDERS,
  TITLES,
  digitalAddress,
  email,
  ghanaCard,
  isoDate,
  optional,
  optionalText,
  phone,
  text,
  tin,
} from './common';
import { addressSchema } from './address';

export const PEP_STATUSES = ['no', 'domestic', 'international'] as const;
export const PEP_CONNECTIONS = ['In person', 'Immediate family of', 'Close associate of'] as const;
/** The seven "Reason for PEP status" tick-boxes on BO2. */
export const PEP_REASONS = [
  'Head of State / Government',
  'Senior Political Party Official',
  'Government Official',
  'Judicial Official',
  'Military Official',
  'Executive of State-Owned Company',
  'Important Political Party Official',
] as const;

/** Extra facts the BO2 form asks about a beneficial owner. Everything has a sensible default, so all of it is optional. */
export const beneficialOwnerSchema = z.object({
  /** Force this person in or out of the beneficial-owner list; otherwise shareholders at or above the threshold are in. */
  include: z.enum(['yes', 'no']).optional(),
  /** Defaults to the residential address. */
  serviceAddress: optionalText,
  /** Defaults to the occupation. */
  placeOfWork: optionalText,
  /** Defaults to GHANA CARD. */
  idType: optionalText,
  /** Defaults to GHANA. */
  idCountry: optionalText,
  /** Defaults to the signing date. */
  becameOwner: optional(isoDate),
  pep: z.enum(PEP_STATUSES).optional(),
  pepConnection: z.enum(PEP_CONNECTIONS).optional(),
  pepReason: z.enum(PEP_REASONS).optional(),
  holder: z
    .object({ firstName: optionalText, lastName: optionalText, previousName: optionalText, dob: optional(isoDate), role: optionalText })
    .optional(),
  /** Defaults to Yes when the person holds more than half the shares. */
  rightToAppoint: z.boolean().optional(),
  veto: z.boolean().optional(),
  otherSecurities: optionalText,
  otherControl: optionalText,
});

export const TIN_CATEGORIES = ['Self employed', 'Employee', 'Foreign mission employee', 'Other'] as const;
export const MARITAL_STATUSES = ['Single', 'Married', 'Divorced', 'Separated', 'Widowed'] as const;
export const TIN_ID_TYPES = ['National ID', "Voter's ID", "Driver's License", 'Passport'] as const;

/** Extra facts the GRA individual TIN form asks for (only used for people without a TIN). All optional: defaults are filled in. */
export const tinFormSchema = z.object({
  /** Defaults: Self employed for a sole proprietor, Employee (of the company) otherwise. */
  category: z.enum(TIN_CATEGORIES).optional(),
  employer: optionalText,
  categoryOther: optionalText,
  maritalStatus: z.enum(MARITAL_STATUSES).optional(),
  /** Defaults to the place of birth. */
  birthTown: optionalText,
  /** Defaults to GHANA. When it is not Ghana, region and district print as N/A. */
  birthCountry: optionalText,
  birthRegion: optionalText,
  birthDistrict: optionalText,
  /** Tax resident in Ghana. Defaults to yes. */
  resident: z.boolean().optional(),
  socialSecurityNumber: optionalText,
  /** Override the split of "Mother's full name": first word / last word. */
  mothersFirstName: optionalText,
  mothersMaidenName: optionalText,
  /** Defaults to National ID (the Ghana Card). */
  idType: z.enum(TIN_ID_TYPES).optional(),
  idIssueDate: optional(isoDate),
  idExpiryDate: optional(isoDate),
  /** Defaults to GHANA. */
  idCountry: optionalText,
  idPlace: optionalText,
  /** "Location / area" of the residential address. Defaults to the landmark. */
  locationArea: optionalText,
  postalCode: optionalText,
});

/**
 * One natural person. Entered once, then referenced by role (proprietor, director,
 * secretary, subscriber) from the registration, so nobody is typed twice.
 */
export const personSchema = z.object({
  id: z.string().min(1),
  title: z.enum(TITLES, { error: 'Choose a title' }),
  firstName: text,
  middleName: optionalText,
  lastName: text,
  formerName: optionalText,
  gender: z.enum(GENDERS, { error: 'Choose a gender' }),
  /** ISO date YYYY-MM-DD */
  dob: isoDate,
  placeOfBirth: text,
  nationality: text,
  occupation: text,
  ghanaCard,
  /** Empty means "Without TIN": a GRA TIN form must be filled. */
  tin: optional(tin),
  mobile1: phone,
  mobile2: optional(phone),
  email,
  /** Needed for the GRA TIN form, not for Form A or Form 3. */
  mothersFullName: optionalText,
  residential: addressSchema,
  /** "Box Number" from the client template; used when building the postal address. */
  boxNumber: optionalText,
  /** "Digital Address (Business)" from the client template; copied to the registered office on import. */
  businessDigitalAddress: optional(digitalAddress),
  /** Directors only (Form 3): "Occupational Address", the current workplace. */
  occupationalAddress: addressSchema.optional(),
  /** Directors only: "Particulars of other Directorships" (write NONE if there are none). */
  otherDirectorships: optionalText,
  /** Directors only: statutory declarations i-iii. Unset counts as "No". */
  declarations: z
    .object({ insolvent: z.boolean().optional(), fraud: z.boolean().optional(), promotion: z.boolean().optional() })
    .optional(),
  /** BO2 details (only used when this person is a beneficial owner). */
  beneficialOwner: beneficialOwnerSchema.optional(),
  /** GRA TIN form details (only used when the person has no TIN). */
  tinForm: tinFormSchema.optional(),
});

export type Person = z.output<typeof personSchema>;
export type PersonInput = z.input<typeof personSchema>;

export function personLabel(p: { firstName?: string; middleName?: string; lastName?: string } | undefined): string {
  if (!p) return '';
  return [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ');
}
