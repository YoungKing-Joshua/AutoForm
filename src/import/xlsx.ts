import { COLUMNS } from './columns';
import { GHANA_REGIONS } from '../schema/common';

// exceljs is large, so it is loaded only when a template is made or read.
const load = async () => (await import('exceljs')).default;

const colLetter = (i: number) => String.fromCharCode(65 + i); // up to 26 columns

/** The client template: instructions, a Clients sheet with dropdowns, and an example row. */
export async function buildTemplate(): Promise<Uint8Array> {
  const ExcelJS = await load();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BizReg Filler';

  const info = wb.addWorksheet('Read me');
  info.columns = [{ width: 110 }];
  [
    'CLIENT DETAILS TEMPLATE',
    '',
    '1. Fill one row per client on the "Clients" sheet. Headings marked * are needed for the forms.',
    '2. Do not rename, move or delete the headings. Extra columns are ignored.',
    '3. Dates: DD/MM/YYYY. Phone numbers: 10 digits. Ghana Card: GHA-123456789-0.',
    '4. Full Name: first, middle and last name in that order, as on the Ghana Card.',
    '5. Leave TIN blank if the client has none (a GRA TIN form is then needed).',
    '6. The grey example row on the second line can be overwritten or deleted.',
    '',
    'REQUIRED ATTACHMENTS (per individual): clear copy of Ghana Card (both sides), passport picture, signature.',
    'Details apply to every individual named on the registration.',
  ].forEach((t, i) => {
    const c = info.getCell(i + 1, 1);
    c.value = t;
    if (i === 0) c.font = { bold: true, size: 14 };
    c.alignment = { wrapText: true };
  });

  const lists = wb.addWorksheet('Lists', { state: 'hidden' });
  GHANA_REGIONS.forEach((r, i) => (lists.getCell(i + 1, 1).value = r));

  const ws = wb.addWorksheet('Clients', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = COLUMNS.map((c) => ({ width: c.width }));
  const head = ws.getRow(1);
  COLUMNS.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.value = c.required ? `${c.header}*` : c.header;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: c.required ? 'FF14532D' : 'FF5D675F' } };
    cell.alignment = { vertical: 'middle', wrapText: true };
    if (c.hint) cell.note = c.hint;
  });
  head.height = 32;

  const example = ws.getRow(2);
  COLUMNS.forEach((c, i) => {
    const cell = example.getCell(i + 1);
    cell.value = c.example;
    cell.font = { color: { argb: 'FF7A7A7A' }, italic: true };
  });

  COLUMNS.forEach((c, i) => {
    const L = colLetter(i);
    for (let r = 2; r <= 300; r++) {
      const cell = ws.getCell(`${L}${r}`);
      cell.numFmt = '@'; // text: keeps leading zeros in phone numbers
      if (c.options) {
        cell.dataValidation = {
          type: 'list',
          allowBlank: true,
          formulae: c.key === 'region' ? [`Lists!$A$1:$A$${GHANA_REGIONS.length}`] : [`"${c.options.join(',')}"`],
          showErrorMessage: true,
          errorTitle: c.header,
          error: `Pick a value from the list`,
        };
      }
    }
  });

  return new Uint8Array(await wb.xlsx.writeBuffer());
}

function cellText(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return `${v.getUTCFullYear()}-${String(v.getUTCMonth() + 1).padStart(2, '0')}-${String(v.getUTCDate()).padStart(2, '0')}`;
  if (typeof v === 'object') {
    const o = v as { richText?: { text: string }[]; text?: unknown; result?: unknown; hyperlink?: string };
    if (o.richText) return o.richText.map((t) => t.text).join('');
    if (o.result !== undefined) return cellText(o.result);
    if (o.text !== undefined) return cellText(o.text);
    return '';
  }
  return String(v);
}

/** First "Clients" sheet (or first sheet) as a grid of strings, headings first. */
export async function readTable(bytes: ArrayBuffer | Uint8Array): Promise<string[][]> {
  const ExcelJS = await load();
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(bytes as ArrayBuffer);
  const ws = wb.getWorksheet('Clients') ?? wb.worksheets.find((s) => s.state !== 'hidden') ?? wb.worksheets[0];
  if (!ws) return [];
  const table: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (row) => {
    const cells: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, n) => (cells[n - 1] = cellText(cell.value)));
    table.push(Array.from(cells, (c) => c ?? ''));
  });
  return table;
}
