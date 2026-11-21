import { z } from 'zod';
import { GHANA_REGIONS, digitalAddress, optionalText, text } from './common';

/** A physical address as the ORC forms ask for it (residential, registered office, principal place of business). */
export const addressSchema = z.object(
  {
    /** "House/Building/Flat (Name or House No.)/LMB" */
    houseNo: text,
    landmark: optionalText,
    streetName: text,
    city: text,
    district: text,
    region: z.enum(GHANA_REGIONS, { error: 'Choose a region' }),
    digitalAddress,
  },
  { error: 'Required' },
);
export type Address = z.output<typeof addressSchema>;
export type AddressInput = z.input<typeof addressSchema>;

export const POSTAL_TYPES = ['P O BOX', 'PMB', 'DTD'] as const;

/** Postal address block: tick one of P O Box / PMB / DTD and give the number. */
export const postalAddressSchema = z.object(
  {
    careOf: optionalText,
    type: z.enum(POSTAL_TYPES, { error: 'Choose P O Box, PMB or DTD' }),
    number: text,
    town: text,
    region: z.enum(GHANA_REGIONS, { error: 'Choose a region' }),
    district: optionalText,
  },
  { error: 'Required' },
);
export type PostalAddress = z.output<typeof postalAddressSchema>;
