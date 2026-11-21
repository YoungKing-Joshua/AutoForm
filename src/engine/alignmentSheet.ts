import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { MM, computeTransform, type PrintSettings } from './printSettings';

/**
 * One-page printer check. Print it at 100% / "Actual size" (NOT "fit to page") and measure:
 *  - the 100 mm bar: if it is not 100 mm, your print dialog is scaling the page;
 *  - the corner crosses: they mark where the form's corners will land with the current settings.
 */
export async function makeAlignmentSheet(settings: PrintSettings, pageW = 612, pageH = 792): Promise<Uint8Array> {
  const T = computeTransform(settings, pageW, pageH);
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([T.outW, T.outH]);
  const grey = rgb(0.75, 0.75, 0.75);
  const ink = rgb(0.1, 0.1, 0.1);
  const red = rgb(0.8, 0.1, 0.1);

  // 10 mm grid
  for (let x = 0; x <= T.outW; x += 10 * MM) {
    page.drawLine({ start: { x, y: 0 }, end: { x, y: T.outH }, thickness: 0.25, color: grey });
  }
  for (let y = 0; y <= T.outH; y += 10 * MM) {
    page.drawLine({ start: { x: 0, y }, end: { x: T.outW, y }, thickness: 0.25, color: grey });
  }

  // Form corner crosses
  const left = T.ox;
  const right = T.ox + pageW * T.s;
  const top = T.outH - T.oy;
  const bottom = T.outH - (T.oy + pageH * T.s);
  for (const [x, y] of [[left, top], [right, top], [left, bottom], [right, bottom]] as const) {
    page.drawLine({ start: { x: x - 10, y }, end: { x: x + 10, y }, thickness: 0.8, color: red });
    page.drawLine({ start: { x, y: y - 10 }, end: { x, y: y + 10 }, thickness: 0.8, color: red });
  }

  // 100 mm scale bar
  const barX = 20 * MM;
  const barY = T.outH / 2;
  page.drawLine({ start: { x: barX, y: barY }, end: { x: barX + 100 * MM, y: barY }, thickness: 1.5, color: ink });
  for (const x of [barX, barX + 100 * MM]) {
    page.drawLine({ start: { x, y: barY - 6 }, end: { x, y: barY + 6 }, thickness: 1.5, color: ink });
  }

  const lines = [
    'BizReg Filler: printer alignment check',
    'Print at 100% / "Actual size". Do NOT use "Fit to page".',
    'The bar below must measure exactly 100 mm. If not, your print dialog is scaling the page.',
    'Red crosses mark the corners of the form with the current settings.',
    `Paper ${settings.paper.toUpperCase()} | offset ${settings.offsetX.toFixed(1)}, ${settings.offsetY.toFixed(1)} pt | scale ${settings.scale}`,
  ];
  lines.forEach((t, i) => page.drawText(t, { x: 20 * MM, y: T.outH - 28 * MM - i * 14, size: i === 0 ? 12 : 9, font, color: ink }));
  page.drawText('100 mm', { x: barX + 40 * MM, y: barY + 10, size: 9, font, color: ink });

  return doc.save();
}
