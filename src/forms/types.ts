import type { ClientDoc } from '../domain/client';
import type { FormValues } from '../engine/fillPdf';
import type { FieldType } from '../engine/mapping';
import type { RegistrationKind } from '../schema/registration';

/** One thing a form can receive: its key, what it is, and a hint of the box layout to snap to. */
export interface KeyDef {
  key: string;
  label: string;
  type: FieldType;
  /** Section letter/name on the form, used to group the list. */
  section: string;
  /** Zero-based page where this normally lives (the calibration tool jumps there). */
  page: number;
  /** Boxes per row / number of rows, for grids. */
  cols?: number;
  rows?: number;
  /** Number of ruled lines, for paragraphs. */
  lines?: number;
}

/** One printed sheet-set of a form: e.g. Form 26A is printed once per director. */
export interface FormCopy {
  /** Shown in the print panel, e.g. "Director 1: KOFI MENSAH". */
  label: string;
  values: FormValues;
  /** Signature field key -> person id. */
  signers: Record<string, string | undefined>;
}

export interface FormDef {
  id: string;
  title: string;
  kind: RegistrationKind;
  /** Every registration kind this form applies to (defaults to just `kind`). */
  kinds?: RegistrationKind[];
  /** Zero-based pages to print (default: all). Leave the instruction pages out. */
  pages?: number[];
  /** Forms printed once per person (directors, beneficial owners). Without it the form is printed once. */
  copies?: (doc: ClientDoc) => FormCopy[];
  /** Shown when `copies` returns nothing (e.g. everyone already has a TIN). */
  emptyMessage?: string;
  /** Blank ORC PDF (put it in public/forms). */
  pdfUrl: string;
  /** Mapping shipped with the app; a calibration saved in the browser takes precedence. */
  mappingUrl: string;
  keys: KeyDef[];
  /** Everything this form needs from a client record, as BLOCK-CAPITAL text and booleans. */
  buildValues: (doc: ClientDoc) => FormValues;
  /** Which person signs where: signature field key -> person id (undefined when the role is not filled yet). */
  signers: (doc: ClientDoc) => Record<string, string | undefined>;
  /** A fully filled example client, for previews and tests. */
  sampleClient: () => ClientDoc;
}

const base = import.meta.env.BASE_URL;
export const formUrl = (file: string) => `${base}forms/${file}`;

export const formAppliesTo = (f: FormDef, kind: RegistrationKind) => (f.kinds ?? [f.kind]).includes(kind);

/** The sheets to print for a client: the per-person copies, or one copy built from buildValues/signers. */
export function formCopies(f: FormDef, doc: ClientDoc): FormCopy[] {
  return f.copies ? f.copies(doc) : [{ label: '', values: f.buildValues(doc), signers: f.signers(doc) }];
}
