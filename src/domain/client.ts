import type { DeepPartial } from '../lib/types';
import type { PersonInput } from '../schema/person';
import type { RegistrationInput, RegistrationKind } from '../schema/registration';

/** Manual progress marker. "Ready to print" is computed live by checkReadiness, never stored. */
export type ClientStatus = 'draft' | 'printed' | 'filed';

/** People are stored half-filled while you collect details; strict validation happens in checkReadiness. */
export type PersonDraft = DeepPartial<PersonInput> & { id: string };

/** One client engagement: the people involved plus the registration they are applying for. */
export interface ClientDoc {
  id: string;
  /** Free label shown in the list, e.g. the intended business name. */
  label: string;
  kind: RegistrationKind;
  status: ClientStatus;
  people: PersonDraft[];
  registration: DeepPartial<RegistrationInput>;
  notes?: string;
  /** A made-up client added by "Try a sample client". Older saved clients simply lack it. */
  sample?: boolean;
  createdAt: number;
  updatedAt: number;
}
