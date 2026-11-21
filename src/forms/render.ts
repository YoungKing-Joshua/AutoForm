import { PDFDocument } from 'pdf-lib';
import type { ClientDoc } from '../domain/client';
import { fillForm, type FillWarning } from '../engine/fillPdf';
import type { Mapping } from '../engine/mapping';
import type { PrintSettings } from '../engine/printSettings';
import { formCopies, type FormDef } from './types';

export interface RenderOptions {
  settings: PrintSettings;
  /** Signature PNGs by person id; omit to leave every signature space blank. */
  signatures?: Record<string, Uint8Array>;
  debug?: boolean;
}

export interface RenderResult {
  bytes: Uint8Array;
  warnings: (FillWarning & { copy?: string })[];
  /** Signature spaces on the sheets that got an image / exist in total. */
  signed: { have: number; of: number };
  copies: number;
}

/** Fill every copy of a form (one per director etc.) and join them into one PDF, in order. */
export async function renderForm(
  form: FormDef,
  doc: ClientDoc,
  pdf: Uint8Array,
  mapping: Mapping,
  opts: RenderOptions,
): Promise<RenderResult> {
  const copies = formCopies(form, doc);
  if (copies.length === 0) throw new Error(form.emptyMessage ?? 'Nothing to print for this form yet.');
  const warnings: RenderResult['warnings'] = [];
  const parts: Uint8Array[] = [];
  let have = 0;
  let of = 0;
  for (const c of copies) {
    const images: Record<string, Uint8Array> = {};
    for (const [k, pid] of Object.entries(c.signers)) {
      of++;
      const img = pid ? opts.signatures?.[pid] : undefined;
      if (img) {
        images[k] = img;
        have++;
      }
    }
    const r = await fillForm(pdf, mapping, c.values, {
      settings: opts.settings,
      images,
      pages: form.pages,
      debug: opts.debug,
    });
    for (const w of r.warnings) warnings.push(c.label ? { ...w, copy: c.label } : w);
    parts.push(r.bytes);
  }
  if (parts.length === 1) return { bytes: parts[0]!, warnings, signed: { have, of }, copies: 1 };
  const out = await PDFDocument.create();
  for (const b of parts) {
    const src = await PDFDocument.load(b);
    for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p);
  }
  return { bytes: await out.save(), warnings, signed: { have, of }, copies: parts.length };
}

/** Every person whose signature any copy of this form could use. */
export function signerIds(form: FormDef, doc: ClientDoc): string[] {
  const ids = new Set<string>();
  for (const c of formCopies(form, doc)) for (const id of Object.values(c.signers)) if (id) ids.add(id);
  return [...ids];
}
