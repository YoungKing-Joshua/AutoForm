import { PDFDocument } from 'pdf-lib';
import type { ClientDoc } from '../domain/client';
import type { Mapping } from '../engine/mapping';
import type { PrintSettings } from '../engine/printSettings';
import { renderForm, type RenderResult } from './render';
import type { FormDef } from './types';

export interface PackSection {
  id: string;
  title: string;
  /** First page of this form in the pack (1-based) and how many pages it has. */
  startPage: number;
  pages: number;
  copies: number;
}

export interface PackResult {
  bytes: Uint8Array;
  sections: PackSection[];
  /** Forms left out, with the reason (e.g. nobody needs a TIN form). */
  skipped: { id: string; title: string; reason: string }[];
  warnings: (RenderResult['warnings'][number] & { form: string })[];
  signed: { have: number; of: number };
}

export interface PackInputs {
  pdf: Uint8Array;
  mapping: Mapping;
  settings: PrintSettings;
}

/**
 * All the chosen forms of a client in one PDF, in the order given (filing order), so it is printed in one go.
 * `load` supplies each form's blank PDF, mapping and print settings.
 */
export async function renderPack(
  forms: FormDef[],
  doc: ClientDoc,
  load: (f: FormDef) => Promise<PackInputs>,
  signatures?: Record<string, Uint8Array>,
): Promise<PackResult> {
  const out = await PDFDocument.create();
  const sections: PackSection[] = [];
  const skipped: PackResult['skipped'] = [];
  const warnings: PackResult['warnings'] = [];
  const signed = { have: 0, of: 0 };
  for (const f of forms) {
    let r: RenderResult;
    try {
      const inp = await load(f);
      r = await renderForm(f, doc, inp.pdf, inp.mapping, { settings: inp.settings, signatures });
    } catch (e) {
      skipped.push({ id: f.id, title: f.title, reason: e instanceof Error ? e.message : String(e) });
      continue;
    }
    const src = await PDFDocument.load(r.bytes);
    const start = out.getPageCount() + 1;
    for (const p of await out.copyPages(src, src.getPageIndices())) out.addPage(p);
    sections.push({ id: f.id, title: f.title, startPage: start, pages: src.getPageCount(), copies: r.copies });
    for (const w of r.warnings) warnings.push({ ...w, form: f.title });
    signed.have += r.signed.have;
    signed.of += r.signed.of;
  }
  if (sections.length === 0) throw new Error('None of the selected forms has anything to print yet.');
  return { bytes: await out.save(), sections, skipped, warnings, signed };
}
