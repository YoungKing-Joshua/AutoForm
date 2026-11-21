import { db } from '../db/db';

export type Paper = 'a4' | 'letter' | 'original';
/** merged = blank form + your text (print this); overlay = text only, for already-printed forms. */
export type PrintMode = 'merged' | 'overlay';

export interface PrintSettings {
  paper: Paper;
  mode: PrintMode;
  /** Shift everything right (+) / left (-), in PDF points (1 mm = 2.835 pt). */
  offsetX: number;
  /** Shift everything down (+) / up (-), in PDF points. */
  offsetY: number;
  /** Extra scale on top of fit-to-paper. 1 = none. */
  scale: number;
}

export const DEFAULT_PRINT: PrintSettings = { paper: 'a4', mode: 'merged', offsetX: 0, offsetY: 0, scale: 1 };

export const A4: [number, number] = [595.276, 841.89];
export const LETTER: [number, number] = [612, 792];
export const MM = 72 / 25.4;

export interface Transform {
  outW: number;
  outH: number;
  /** Total scale applied to form coordinates. */
  s: number;
  /** Where the form's top-left corner lands on the output page (points from top-left). */
  ox: number;
  oy: number;
}

/**
 * The ORC PDFs are US Letter but you print on A4. "Fit to page" in any PDF viewer scales the form
 * uniformly to fit and centres it, so that is the default here; offsets and scale tweak it from there.
 */
export function computeTransform(settings: PrintSettings, pageW: number, pageH: number): Transform {
  let outW = pageW;
  let outH = pageH;
  let s0 = 1;
  if (settings.paper !== 'original') {
    [outW, outH] = settings.paper === 'a4' ? A4 : LETTER;
    s0 = Math.min(outW / pageW, outH / pageH);
  }
  const s = s0 * settings.scale;
  return {
    outW,
    outH,
    s,
    ox: (outW - pageW * s) / 2 + settings.offsetX,
    oy: (outH - pageH * s) / 2 + settings.offsetY,
  };
}

const key = (formId: string) => `print:${formId}`;

export async function loadPrintSettings(formId: string): Promise<PrintSettings> {
  const row = await db.settings.get(key(formId));
  return { ...DEFAULT_PRINT, ...((row?.value as Partial<PrintSettings> | undefined) ?? {}) };
}

export async function savePrintSettings(formId: string, settings: PrintSettings): Promise<void> {
  await db.settings.put({ key: key(formId), value: settings });
}
