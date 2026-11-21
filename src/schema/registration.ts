import { z } from 'zod';
import { addressSchema } from './address';
import { count, ghanaCard, isoDate, money, optional, optionalText, phone, text, tin } from './common';
import { businessCommonShape } from './business';

/** Limits for now; more than this needs the ORC's supplementary sheets (not generated yet). */
export const MAX_DIRECTORS = 2;
export const MAX_SUBSCRIBERS = 2;

export const ENDINGS = ['LTD', 'LIMITED COMPANY'] as const;
export const ATTESTATIONS = ['directors', 'stamp'] as const;
/** The seven tick-boxes under "Professional qualification" in section L of Form 3. */
export const SECRETARY_QUALIFICATIONS = [
  'Tertiary level qualification',
  'Company Secretary Trainee',
  'Barrister or Solicitor in the Republic',
  'Institute of Chartered Accountants',
  'Under the supervision of a qualified Company Secretary',
  'Institute of Chartered Secretaries and Administrators',
  'Academic qualification / professional body member',
] as const;

export const OWNERSHIP = ['Owner Occupied', 'Rented', 'Free Use'] as const;

/** Form A: Registration of Business Name, Sole Proprietorship. */
export const soleProprietorshipSchema = z.object({
  kind: z.literal('sole'),
  businessName: text,
  /** "Date of Commencement" */
  commencementDate: isoDate,
  proprietorId: z.string({ error: 'Choose the proprietor' }).min(1, 'Choose the proprietor'),
  ownership: z.enum(OWNERSHIP, { error: 'Choose ownership of premises' }),
  /** Only asked when ownership is "Owner Occupied". */
  partRented: z.boolean().optional(),
  landlordName: optionalText,
  ...businessCommonShape,
});

/** Form 3: Application to register a company with shares. */
export const companySchema = z.object({
  kind: z.literal('company'),
  companyType: z.literal('shares'),
  companyName: text,
  /** The "Ending With" tick-box. */
  ending: z.enum(ENDINGS, { error: 'Choose LTD or LIMITED COMPANY' }),
  /** "Nature of Business of the Company" (objects). Optional for ordinary companies. */
  objects: optionalText,
  /** Who authenticates: two directors + secretary signatures (no stamp), or a company stamp with director + secretary. */
  attestation: z.enum(ATTESTATIONS).optional(),
  secretaryQualifications: z
    .array(z.enum(SECRETARY_QUALIFICATIONS), { error: 'Tick the secretary qualification(s)' })
    .min(1, 'Tick the secretary qualification(s)'),
  constitution: z.enum(['standard', 'registered'], { error: 'Choose a constitution' }),
  /** "Presented By": name and TIN of whoever submits to the Registrar (you, usually). */
  presentedBy: z.object({ name: text, tin: optional(tin) }, { error: 'Required' }),
  /** Where and when the director forms are signed (26A/26B date, 26C "declared at" and date). Leave empty to fill by hand. */
  /** Percentage of shares from which a subscriber counts as a beneficial owner (BO1/BO2). Default 20: confirm against the Registrar's current rule. */
  boThreshold: z.number({ error: 'Enter a number' }).min(0).max(100).optional(),
  signing: z.object({ place: optionalText, date: optional(isoDate) }).optional(),
  directorIds: z
    .array(z.string().min(1))
    .min(2, 'A company needs at least two directors')
    .max(MAX_DIRECTORS, `At most ${MAX_DIRECTORS} directors supported for now`),
  secretaryId: z.string({ error: 'Choose the company secretary' }).min(1, 'Choose the company secretary'),
  subscribers: z
    .array(
      z.object({
        personId: z.string().min(1),
        sharesToTake: z.number({ error: 'Enter a number' }).int().positive('Must be at least 1'),
        considerationCash: money,
      }),
    )
    .min(1, 'At least one subscriber')
    .max(MAX_SUBSCRIBERS, `At most ${MAX_SUBSCRIBERS} subscribers supported for now`),
  auditor: z.object(
    {
      firmName: text,
      tin: optional(tin),
      ghanaCard: optional(ghanaCard),
      poBox: optionalText,
      pmbDtd: optionalText,
      officePhone: optional(phone),
      mobile: phone,
      address: addressSchema,
    },
    { error: 'Required' },
  ),
  shares: z.object(
    {
      authorisedEquity: z.number({ error: 'Enter a number' }).int().positive('Must be at least 1'),
      authorisedPreference: count.optional(),
      /** GHS */
      statedCapital: money,
    },
    { error: 'Required' },
  ),
  ...businessCommonShape,
});

export const registrationSchema = z.discriminatedUnion('kind', [soleProprietorshipSchema, companySchema]);

export type SoleProprietorship = z.output<typeof soleProprietorshipSchema>;
export type Company = z.output<typeof companySchema>;
export type Registration = z.output<typeof registrationSchema>;
export type RegistrationInput = z.input<typeof registrationSchema>;
export type RegistrationKind = Registration['kind'];
