import { columnForHeader } from './columns';
import { readZipFile, ZipError } from './zip';

/**
 * Text out of a client's file, so a document gives the same review screen as a pasted message (readMessage).
 * Word (.docx), text-based PDF, Excel (.xlsx), CSV and plain text. Scanned PDFs and photos are reported
 * honestly instead of guessed at: there is no OCR yet.
 */

export type DocumentKind = 'text' | 'word' | 'pdf' | 'excel' | 'csv';

export interface ExtractedText {
  text: string;
  kind: DocumentKind;
  /** Things the user should know about how the file was read, in everyday words. */
  notes: string[];
}

/** A file the app cannot read, with what to do instead. Shown to the user as is. */
export class DocumentProblem extends Error {}

export const KIND_NAMES: Record<DocumentKind, string> = {
  text: 'text file', word: 'Word document', pdf: 'PDF', excel: 'Excel spreadsheet', csv: 'spreadsheet (CSV)',
};

/** What the file picker offers. */
export const ACCEPT = '.docx,.pdf,.xlsx,.csv,.txt,.text,.md,text/plain,text/csv,application/pdf,'
  + 'application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const MAX_BYTES = 20 * 1024 * 1024;

// ---------------------------------------------------------------------------
// Plain text

/** UTF-8 (with or without BOM) or UTF-16 with a BOM, as Notepad and phones save. */
export function decodeText(b: Uint8Array): string {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2));
  const s = new TextDecoder('utf-8').decode(b);
  return s.charCodeAt(0) === 0xfeff ? s.slice(1) : s;
}

// ---------------------------------------------------------------------------
// Word

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decodeEntities = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e] ?? m));

/**
 * The visible text of word/document.xml: one line per paragraph, table cells on one line separated by tabs
 * (so a "Label | Value" table reads like "Label: Value"). Deleted tracked changes and field codes are left out.
 */
export function wordXmlToText(xml: string): string {
  return decodeEntities(
    xml
      .replace(/<w:(delText|instrText)\b[^>]*>[\s\S]*?<\/w:\1>/g, '')
      // Every table cell holds its own paragraph(s): keep a cell on one line, then a tab before the next cell.
      .replace(/<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g, (_, inner: string) => `${inner.replace(/<\/w:p>/g, ' ').replace(/<w:(br|cr)\b[^>]*\/>/g, ' ')}\t`)
      .replace(/<w:tab\b[^>]*\/>/g, '\t')
      .replace(/<w:(br|cr)\b[^>]*\/>/g, '\n')
      .replace(/<\/w:p>/g, '\n')
      .replace(/<\/w:tr>/g, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .split('\n')
    .map((l) => l.replace(/ *\t[\t ]*/g, '\t').replace(/^\t|\t$/g, '').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function wordText(bytes: Uint8Array): Promise<ExtractedText> {
  let xml: Uint8Array | undefined;
  try {
    xml = await readZipFile(bytes, 'word/document.xml');
  } catch (e) {
    if (e instanceof ZipError && /password/.test(e.message)) throw new DocumentProblem('This Word document is password-protected. Open it, copy the text and paste it here instead.');
    throw new DocumentProblem('This Word document could not be opened. Open it, copy the text and paste it here instead.');
  }
  if (!xml) throw new DocumentProblem('This file is not a Word document the app can read. Open it, copy the text and paste it here instead.');
  const text = wordXmlToText(new TextDecoder().decode(xml));
  if (!text) throw new DocumentProblem('This Word document has no text in it (it may only contain pictures). Type or paste the details instead.');
  return { text, kind: 'word', notes: [] };
}

// ---------------------------------------------------------------------------
// PDF

/** The few pdf.js calls used here, so tests can pass the Node build of pdf.js. */
export interface PdfLike {
  numPages: number;
  getPage(n: number): Promise<{
    getTextContent(): Promise<{ items: unknown[] }>;
    getAnnotations(): Promise<unknown[]>;
  }>;
}
export type OpenPdf = (bytes: Uint8Array) => Promise<PdfLike>;

interface TextItem { str: string; transform: number[]; width?: number; hasEOL?: boolean }
const isTextItem = (x: unknown): x is TextItem => typeof (x as TextItem)?.str === 'string' && Array.isArray((x as TextItem).transform);

/** Text items in reading order: lines top to bottom (items within ~3 pt of each other's baseline), left to right. */
export function itemsToLines(items: TextItem[]): string[] {
  const rows: { y: number; parts: { x: number; s: string; end: number }[] }[] = [];
  for (const it of items) {
    if (!it.str.trim()) continue;
    const x = it.transform[4] ?? 0;
    const y = it.transform[5] ?? 0;
    let row = rows.find((r) => Math.abs(r.y - y) <= 3);
    if (!row) rows.push((row = { y, parts: [] }));
    row.parts.push({ x, s: it.str, end: x + (it.width ?? it.str.length * 5) });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map((r) => {
    r.parts.sort((a, b) => a.x - b.x);
    let line = '';
    let prevEnd = -Infinity;
    for (const p of r.parts) {
      // a wide gap is a new column ("Label     Value"): keep it as a tab
      line += line ? (p.x - prevEnd > 12 ? '\t' : p.x - prevEnd > 1 ? ' ' : '') + p.s : p.s;
      prevEnd = p.end;
    }
    return line.trim();
  });
}

interface FieldAnnotation { fieldName?: string; alternativeText?: string; fieldValue?: unknown; fieldType?: string }

async function pdfText(bytes: Uint8Array, open: OpenPdf): Promise<ExtractedText> {
  let pdf: PdfLike;
  try {
    pdf = await open(bytes);
  } catch (e) {
    if (/password/i.test(String((e as Error)?.name ?? '') + String((e as Error)?.message ?? ''))) {
      throw new DocumentProblem('This PDF is password-protected. Open it, copy the text and paste it here instead.');
    }
    throw new DocumentProblem('This PDF could not be opened. It may be damaged; ask the client to send it again, or paste the text instead.');
  }
  const lines: string[] = [];
  const emptyPages: number[] = [];
  let fields = 0;
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    const pageLines = itemsToLines(content.items.filter(isTextItem));
    // Filled-in form fields are not part of the page text: add them as "Field: value".
    for (const a of (await page.getAnnotations()) as FieldAnnotation[]) {
      const v = typeof a.fieldValue === 'string' ? a.fieldValue.trim() : Array.isArray(a.fieldValue) ? a.fieldValue.join(', ') : '';
      if (a.fieldType === 'Tx' && v) {
        pageLines.push(`${(a.alternativeText || a.fieldName || '').trim()}: ${v}`);
        fields++;
      }
    }
    if (pageLines.join('').replace(/\s/g, '').length < 15) emptyPages.push(n);
    lines.push(...pageLines, '');
  }
  if (emptyPages.length === pdf.numPages) {
    throw new DocumentProblem(
      'This PDF has no text the app can read: it is probably a scan or a photo of a paper form. '
      + 'Reading scans is not available yet. Type the details, or ask the client to send them as a message or a Word file.',
    );
  }
  const notes: string[] = [];
  if (emptyPages.length) {
    notes.push(`${emptyPages.length === 1 ? 'Page' : 'Pages'} ${emptyPages.join(', ')} of the PDF ${emptyPages.length === 1 ? 'has' : 'have'} no readable text (probably scanned): copy anything needed from ${emptyPages.length === 1 ? 'it' : 'them'} by hand.`);
  }
  if (fields) notes.push(`${fields} filled-in form ${fields === 1 ? 'field was' : 'fields were'} read from the PDF.`);
  return { text: lines.join('\n').trim(), kind: 'pdf', notes };
}

// ---------------------------------------------------------------------------
// Spreadsheets (Excel and CSV)

/** Simple CSV: commas or semicolons, double quotes, quoted line breaks. */
export function parseCsv(text: string): string[][] {
  const sep = (text.split('\n', 1)[0] ?? '').split(';').length > (text.split('\n', 1)[0] ?? '').split(',').length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/**
 * A grid of cells as message-like text. A sheet whose first row has several known headings (like the client
 * template) becomes "Heading: value" lines per row, so each row reads as one person. Anything else, such as a
 * two-column "Label | Value" sheet, becomes one line per row with cells separated by tabs.
 */
export function tableToText(table: string[][]): { text: string; rows: number; asTemplate: boolean } {
  const rows = table.map((r) => r.map((c) => (c ?? '').trim())).filter((r) => r.some(Boolean));
  const head = rows[0] ?? [];
  const known = head.filter((h) => h && columnForHeader(h)).length;
  if (known >= 3 && rows.length > 1) {
    const body = rows.slice(1);
    const text = body
      .map((r) => head.map((h, i) => (h && r[i] ? `${h.replace(/\*$/, '')}: ${r[i]}` : '')).filter(Boolean).join('\n'))
      .join('\n\n');
    return { text, rows: body.length, asTemplate: true };
  }
  return { text: rows.map((r) => r.filter(Boolean).join('\t')).join('\n'), rows: rows.length, asTemplate: false };
}

function sheetResult(table: string[][], kind: 'excel' | 'csv'): ExtractedText {
  const t = tableToText(table);
  if (!t.text.trim()) throw new DocumentProblem('This spreadsheet is empty.');
  const notes = t.asTemplate && t.rows > 1
    ? [`This looks like the client spreadsheet template with ${t.rows} rows, read here as people of one registration. To add each row as its own client, use Settings → Import clients from a spreadsheet.`]
    : [];
  return { text: t.text, kind, notes };
}

// ---------------------------------------------------------------------------

const ext = (name: string) => (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toLowerCase();
const startsWith = (b: Uint8Array, s: string) => [...s].every((c, i) => b[i] === c.charCodeAt(0));

const defaultOpenPdf: OpenPdf = async (bytes) => (await import('../engine/pdfRender')).openPdf(bytes) as unknown as Promise<PdfLike>;

/**
 * Read a client's file into text for the paste reader. Throws DocumentProblem (with advice) for anything
 * that cannot be read: scans, photos, old Word/Excel formats, password-protected or damaged files.
 */
export async function extractText(
  file: { name: string; bytes: Uint8Array },
  deps: { openPdf?: OpenPdf; readTable?: (b: Uint8Array) => Promise<string[][]> } = {},
): Promise<ExtractedText> {
  const { name, bytes } = file;
  const e = ext(name);
  if (bytes.length === 0) throw new DocumentProblem('This file is empty.');
  if (bytes.length > MAX_BYTES) throw new DocumentProblem('This file is too large to read here (over 20 MB). Copy the details and paste them instead.');

  if (e === 'pdf' || startsWith(bytes, '%PDF')) return pdfText(bytes, deps.openPdf ?? defaultOpenPdf);
  if (['jpg', 'jpeg', 'png', 'heic', 'heif', 'webp', 'gif', 'bmp', 'tif', 'tiff'].includes(e)) {
    throw new DocumentProblem('This is a photo. Reading photos is not available yet: type the details, or ask the client to send them as a message.');
  }
  if (e === 'doc') throw new DocumentProblem('This is an old Word file (.doc). Open it in Word and save it as .docx, or copy the text and paste it here.');
  if (e === 'xls') throw new DocumentProblem('This is an old Excel file (.xls). Open it in Excel and save it as .xlsx, or copy the cells and paste them here.');
  if (['odt', 'rtf', 'pages'].includes(e)) throw new DocumentProblem(`The app cannot read .${e} files. Save it as a Word document (.docx), or copy the text and paste it here.`);

  if (e === 'docx' || (startsWith(bytes, 'PK') && e !== 'xlsx')) return wordText(bytes);
  if (e === 'xlsx') {
    const read = deps.readTable ?? (async (b: Uint8Array) => (await import('./xlsx')).readTable(b));
    let table: string[][];
    try {
      table = await read(bytes);
    } catch {
      throw new DocumentProblem('This Excel file could not be opened. It may be password-protected or damaged; copy the cells and paste them here instead.');
    }
    return sheetResult(table, 'excel');
  }
  const text = decodeText(bytes);
  if (e === 'csv') return sheetResult(parseCsv(text), 'csv');
  // Anything else must at least look like text (no NUL bytes in the first few KB).
  if (bytes.subarray(0, 4096).includes(0)) {
    throw new DocumentProblem('The app cannot read this kind of file. Use a Word, PDF, Excel or text file, or paste the details.');
  }
  if (!text.trim()) throw new DocumentProblem('This file is empty.');
  return { text, kind: 'text', notes: [] };
}
