import { bo1 } from './bo/bo1';
import { bo2 } from './bo/bo2';
import { form26a } from './form26a';
import { form26b } from './form26b';
import { form26c } from './form26c';
import { form3 } from './form3';
import { formA } from './formA';
import { tinForm } from './tin';
import { formAppliesTo, type FormDef } from './types';
import type { RegistrationKind } from '../schema/registration';

/** Every form the app can fill. Adding a form = a PDF + mapping in public/forms, a key list and a values builder. */
export const FORMS: FormDef[] = [formA, form3, form26a, form26b, form26c, bo1, bo2, tinForm];

export const getForm = (id: string): FormDef | undefined => FORMS.find((f) => f.id === id);

/** The forms that go with a registration, in filing order (the main form first). */
export const formsFor = (kind: RegistrationKind): FormDef[] => FORMS.filter((f) => formAppliesTo(f, kind));
