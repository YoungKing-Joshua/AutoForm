import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { detectLines, type PageLines } from './gridDetect';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type PdfDoc = pdfjs.PDFDocumentProxy;

/** The page's visible box as [x0, y0, x1, y1], typed as a real tuple. */
function viewBox(page: pdfjs.PDFPageProxy): [number, number, number, number] {
  const v = page.view;
  return [v[0] ?? 0, v[1] ?? 0, v[2] ?? 612, v[3] ?? 792];
}

export async function openPdf(bytes: Uint8Array): Promise<PdfDoc> {
  // pdf.js takes ownership of the buffer it is given, so hand it a copy.
  return pdfjs.getDocument({ data: bytes.slice() }).promise;
}

export interface PageSize { width: number; height: number }

export async function pageSize(pdf: PdfDoc, pageIndex: number): Promise<PageSize> {
  const page = await pdf.getPage(pageIndex + 1);
  const [x0, y0, x1, y1] = viewBox(page);
  return { width: x1 - x0, height: y1 - y0 };
}

/** Draw a page onto a canvas. `scale` is canvas pixels per PDF point. */
export async function renderPage(pdf: PdfDoc, pageIndex: number, canvas: HTMLCanvasElement, scale: number): Promise<PageSize> {
  const page = await pdf.getPage(pageIndex + 1);
  const viewport = page.getViewport({ scale });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  const [x0, y0, x1, y1] = viewBox(page);
  return { width: x1 - x0, height: y1 - y0 };
}

const DETECT_SCALE = 3;

/** Render offscreen at a fixed scale and find the ruled lines (points, top-left origin). */
export async function detectPageLines(pdf: PdfDoc, pageIndex: number): Promise<PageLines> {
  const canvas = document.createElement('canvas');
  await renderPage(pdf, pageIndex, canvas, DETECT_SCALE);
  const img = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  return detectLines(img, DETECT_SCALE);
}

export interface TextAnchor { text: string; x: number; y: number; w: number; h: number }

/** Printed words with their boxes (points, top-left origin): labels to aim at while calibrating. */
export async function pageTextAnchors(pdf: PdfDoc, pageIndex: number): Promise<TextAnchor[]> {
  const page = await pdf.getPage(pageIndex + 1);
  const [x0, y0, , y1] = viewBox(page);
  const H = y1 - y0;
  const content = await page.getTextContent();
  const out: TextAnchor[] = [];
  for (const item of content.items) {
    if (!('str' in item) || !item.str.trim()) continue;
    const [, , , , e, f] = item.transform as number[];
    const h = item.height || 8;
    out.push({ text: item.str, x: e! - x0, y: H - (f! - y0) - h * 0.85, w: item.width, h });
  }
  return out;
}
