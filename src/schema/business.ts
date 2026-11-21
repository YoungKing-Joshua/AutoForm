import { z } from 'zod';
import { addressSchema, postalAddressSchema } from './address';
import { count, email, money, optional, optionalText, phone } from './common';

/** Sector tick-boxes shared by Form A and Form 3 (page 1 of each). */
export const SECTORS = [
  'Agriculture',
  'Banking and Finance',
  'Commerce/ Trading',
  'Construction',
  'Education',
  'Entertainment',
  'Estate/Housing',
  'Fashion/Beautification',
  'Food Industry',
  'Health Care',
  'Hospitality',
  'Insurance',
  'Legal',
  'Manufacturing',
  'Media',
  'Oil and Gas',
  'Pharmaceutical',
  'Quarry / Mining',
  'Refinery of Minerals',
  'Sanitation',
  'Securities/Brokers',
  'Security',
  'Shipping & Port',
  'Telecom/ICT',
  'Tourism',
  'Transport/Aerospace',
  'Utilities',
  'Others',
] as const;

/** ISIC class codes are 4 digits (the forms allow up to 3). */
export const isicCode = z.string().trim().regex(/^\d{4}$/, 'ISIC code is 4 digits');

export const BOP_CHOICES = ['now', 'later', 'have'] as const; // Apply now / Apply later / Already have

export const contactSchema = z.object(
  {
    email,
    mobile1: phone,
    mobile2: optional(phone),
    /** Marked * on the forms but the instructions only require one mobile and an email; confirm in Phase 2. */
    phone1: optional(phone),
    phone2: optional(phone),
    website: optionalText,
    fax: optionalText,
  },
  { error: 'Required' },
);

/** Fields common to Form A (sole proprietor) and Form 3 (company). */
export const businessCommonShape = {
  sectors: z.array(z.enum(SECTORS), { error: 'Pick at least one sector' }).min(1, 'Pick at least one sector'),
  otherSector: optionalText,
  isicCodes: z.array(isicCode).max(3, 'At most 3 ISIC codes'),
  /** Used when the ISIC code cannot be determined. */
  activityDescription: optionalText,
  registeredOffice: addressSchema,
  principalSameAsRegistered: z.boolean({ error: 'Required' }),
  principalPlace: addressSchema.optional(),
  postal: postalAddressSchema.optional(),
  contact: contactSchema,
  revenueEnvisaged: money,
  employeesEnvisaged: count,
  bop: z.enum(BOP_CHOICES, { error: 'Choose a BOP option' }),
  bopReference: optionalText,
};
