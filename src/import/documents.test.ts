import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { DocumentProblem, decodeText, extractText, itemsToLines, parseCsv, tableToText, wordXmlToText, type OpenPdf } from './documents';
import { readMessage } from './message';
import { readZipFile, zipNames } from './zip';

// Every name, number and place here is invented (CLAUDE.md section 9).

const enc = new TextEncoder();

/** A minimal ZIP writer for tests: stored or deflated entries, enough for a .docx the reader accepts. */
async function makeZip(files: Record<string, string>, deflate = true): Promise<Uint8Array> {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = enc.encode(content);
    const data = deflate
      ? new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
      : raw;
    const nameBytes = enc.encode(name);
    const head = (size: number) => { const b = new Uint8Array(size); return { b, v: new DataView(b.buffer) }; };
    const local = head(30);
    local.v.setUint32(0, 0x04034b50, true); local.v.setUint16(4, 20, true); local.v.setUint16(8, deflate ? 8 : 0, true);
    local.v.setUint32(14, crc32(raw), true); local.v.setUint32(18, data.length, true); local.v.setUint32(22, raw.length, true);
    local.v.setUint16(26, nameBytes.length, true);
    const cen = head(46);
    cen.v.setUint32(0, 0x02014b50, true); cen.v.setUint16(4, 20, true); cen.v.setUint16(6, 20, true); cen.v.setUint16(10, deflate ? 8 : 0, true);
    cen.v.setUint32(16, crc32(raw), true); cen.v.setUint32(20, data.length, true); cen.v.setUint32(24, raw.length, true);
    cen.v.setUint16(28, nameBytes.length, true); cen.v.setUint32(42, offset, true);
    parts.push(local.b, nameBytes, data);
    central.push(cen.b, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const cenSize = central.reduce((n, b) => n + b.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, Object.keys(files).length, true); ev.setUint16(10, Object.keys(files).length, true);
  ev.setUint32(12, cenSize, true); ev.setUint32(16, offset, true);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((n, b) => n + b.length, 0));
  let p = 0;
  for (const b of all) { out.set(b, p); p += b.length; }
  return out;
}

const para = (text: string) => `<w:p><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
const row = (...cells: string[]) => `<w:tr>${cells.map((c) => `<w:tc>${para(c)}</w:tc>`).join('')}</w:tr>`;
const docx = (body: string) => `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="x"><w:body>${body}</w:body></w:document>`;

const openPdf: OpenPdf = async (bytes) => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: false }).promise as never;
};
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0));

async function textPdf(pages: (string[] | 'image')[]): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const lines of pages) {
    const page = doc.addPage([595, 842]);
    if (lines === 'image') page.drawImage(await doc.embedPng(PNG), { x: 0, y: 0, width: 595, height: 842 });
    else lines.forEach((l, i) => page.drawText(l, { x: 50, y: 780 - i * 20, size: 11, font }));
  }
  return doc.save();
}

const problem = (p: Promise<unknown>, re: RegExp) => expect(p).rejects.toThrow(expect.objectContaining({ constructor: DocumentProblem, message: expect.stringMatching(re) }));

describe('zip reading', () => {
  it('reads stored and deflated entries', async () => {
    for (const deflate of [false, true]) {
      const z = await makeZip({ 'a.txt': 'hello', 'dir/b.xml': '<x>Bono</x>' }, deflate);
      expect(zipNames(z)).toEqual(['a.txt', 'dir/b.xml']);
      expect(new TextDecoder().decode(await readZipFile(z, 'dir/b.xml'))).toBe('<x>Bono</x>');
      expect(await readZipFile(z, 'missing')).toBeUndefined();
    }
  });
});

describe('plain text', () => {
  it('decodes UTF-8 with or without BOM, and UTF-16 with a BOM', () => {
    expect(decodeText(enc.encode('﻿Full name: Yaa Boakye'))).toBe('Full name: Yaa Boakye');
    const utf16 = new Uint8Array([0xff, 0xfe, ...[...'Yaa'].flatMap((c) => [c.charCodeAt(0), 0])]);
    expect(decodeText(utf16)).toBe('Yaa');
  });
  it('reads a text file like a pasted message', async () => {
    const r = await extractText({ name: 'details.txt', bytes: enc.encode('Full Name: Yaa Boakye\r\nPhone: 0207000111') });
    expect(r).toMatchObject({ kind: 'text', notes: [] });
    expect(readMessage(r.text).people[0]!.fields.mobile1?.value).toBe('0207000111');
  });
});

describe('Word documents', () => {
  it('turns paragraphs into lines and table rows into "label<tab>value" lines', () => {
    const xml = docx(para('PERSONAL DETAILS') + `<w:tbl>${row('Full Name', 'Yaa Boakye')}${row('Date of Birth', '05/08/1993')}</w:tbl>` + para('Region: Bono &amp; more'));
    expect(wordXmlToText(xml)).toBe('PERSONAL DETAILS\nFull Name\tYaa Boakye\nDate of Birth\t05/08/1993\nRegion: Bono & more');
  });
  it('leaves out deleted tracked changes and field codes, keeps tabs and line breaks', () => {
    const xml = docx('<w:p><w:r><w:t>Phone:</w:t></w:r><w:r><w:tab/><w:t>0207000111</w:t><w:br/><w:t>Email: yaa@example.com</w:t></w:r>'
      + '<w:r><w:delText>0557000222</w:delText></w:r><w:r><w:instrText> PAGE </w:instrText></w:r></w:p>');
    expect(wordXmlToText(xml)).toBe('Phone:\t0207000111\nEmail: yaa@example.com');
  });
  it('reads a .docx end to end into the paste reader', async () => {
    const bytes = await makeZip({
      '[Content_Types].xml': '<Types/>',
      'word/document.xml': docx(`<w:tbl>${row('Full Name:', 'Yaa Boakye')}${row('Ghana Card Number', 'GHA-100200300-4')}${row('Business Name', 'Hilltop Bakes')}</w:tbl>`),
    });
    const r = await extractText({ name: 'Client details.DOCX', bytes });
    expect(r.kind).toBe('word');
    const m = readMessage(r.text);
    expect(m.people[0]!.fields.ghanaCard).toMatchObject({ value: 'GHA-100200300-4', status: 'ok' });
    expect(m.business.businessName?.value).toBe('Hilltop Bakes');
    expect(m.notUnderstood).toEqual([]);
  });
  it('says so when a .docx is not readable, and for old .doc files', async () => {
    await problem(extractText({ name: 'x.docx', bytes: enc.encode('not a zip at all') }), /could not be opened/);
    await problem(extractText({ name: 'x.docx', bytes: await makeZip({ 'other.xml': '<a/>' }) }), /not a Word document/);
    await problem(extractText({ name: 'x.docx', bytes: await makeZip({ 'word/document.xml': docx('') }) }), /no text/);
    await problem(extractText({ name: 'old.doc', bytes: enc.encode('x') }), /save it as \.docx/i);
  });
});

describe('PDF files', () => {
  it('puts text items into lines, top to bottom, with a tab for a wide gap', () => {
    const item = (str: string, x: number, y: number, width = str.length * 5) => ({ str, transform: [1, 0, 0, 1, x, y], width });
    expect(itemsToLines([item('Boakye', 200, 700), item('Full Name', 50, 701), item('Phone:', 50, 680), item('0207000111', 85, 680)]))
      .toEqual(['Full Name\tBoakye', 'Phone: 0207000111']);
  });
  it('reads a text PDF into the paste reader', async () => {
    const bytes = await textPdf([['Full Name: Yaa Boakye', 'Date of Birth: 05/08/1993', 'Telephone Number: 0207000111']]);
    const r = await extractText({ name: 'form.pdf', bytes }, { openPdf });
    expect(r).toMatchObject({ kind: 'pdf', notes: [] });
    const m = readMessage(r.text);
    expect(m.people[0]!.fields.dob?.value).toBe('05/08/1993');
    expect(m.people[0]!.fields.mobile1?.value).toBe('0207000111');
  }, 20_000);
  it('says honestly that a scanned PDF cannot be read', async () => {
    await problem(extractText({ name: 'scan.pdf', bytes: await textPdf(['image', 'image']) }, { openPdf }), /scan or a photo/);
  }, 20_000);
  it('reads the text pages and names the scanned ones', async () => {
    const r = await extractText({ name: 'mixed.pdf', bytes: await textPdf([['Full Name: Yaa Boakye'], 'image']) }, { openPdf });
    expect(r.notes).toEqual([expect.stringMatching(/^Page 2 .*no readable text/)]);
    expect(readMessage(r.text).people[0]!.fields.firstName?.value).toBe('Yaa');
  }, 20_000);
  it('reads filled-in PDF form fields as "Field: value"', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    page.drawText('Client details form, please complete', { x: 50, y: 800, size: 11, font: await doc.embedFont(StandardFonts.Helvetica) });
    const f = doc.getForm().createTextField('Ghana Card Number');
    f.setText('GHA-100200300-4');
    f.addToPage(page, { x: 50, y: 700, width: 200, height: 20 });
    const r = await extractText({ name: 'filled.pdf', bytes: await doc.save() }, { openPdf });
    expect(r.notes).toEqual([expect.stringMatching(/1 filled-in form field/)]);
    expect(readMessage(r.text).people[0]!.fields.ghanaCard?.value).toBe('GHA-100200300-4');
  }, 20_000);
  it('says so for a damaged PDF', async () => {
    await problem(extractText({ name: 'broken.pdf', bytes: enc.encode('%PDF-1.7 nothing else') }, { openPdf }), /could not be opened/);
  }, 20_000);
});

describe('spreadsheets', () => {
  it('a template-shaped sheet becomes "Heading: value" lines, one block per row', () => {
    const t = tableToText([['Full Name*', 'Date of Birth*', 'Phone Number*', 'Colour'], ['Yaa Boakye', '05/08/1993', '0207000111', 'blue'], ['', '', '', '']]);
    expect(t).toEqual({ text: 'Full Name: Yaa Boakye\nDate of Birth: 05/08/1993\nPhone Number: 0207000111\nColour: blue', rows: 1, asTemplate: true });
  });
  it('a two-column label/value sheet becomes one line per row', () => {
    expect(tableToText([['Full Name', 'Yaa Boakye'], ['', ''], ['Region', 'Bono']]).text).toBe('Full Name\tYaa Boakye\nRegion\tBono');
  });
  it('parses CSV with quotes, commas inside quotes and semicolon files', () => {
    expect(parseCsv('Full Name,Address\r\n"Boakye, Yaa","4 Hilltop ""Lane"""\n')).toEqual([['Full Name', 'Address'], ['Boakye, Yaa', '4 Hilltop "Lane"']]);
    expect(parseCsv('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']]);
  });
  it('reads a CSV of the client template; several rows become several people, with a pointer to the spreadsheet import', async () => {
    const csv = 'Full Name,Phone Number,Ghana Card Number\nYaa Boakye,0207000111,GHA-100200300-4\nKwesi Frimpong,0557000222,GHA-500600700-8\n';
    const r = await extractText({ name: 'clients.csv', bytes: enc.encode(csv) });
    expect(r.kind).toBe('csv');
    expect(r.notes).toEqual([expect.stringMatching(/2 rows.*Import clients from a spreadsheet/)]);
    expect(readMessage(r.text).people.map((p) => p.fields.firstName?.value)).toEqual(['Yaa', 'Kwesi']);
  });
  it('reads an Excel workbook through the spreadsheet reader', async () => {
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Details');
    ws.addRows([['Full Name', 'Yaa Boakye'], ['Business Name', 'Hilltop Bakes'], ['Email Address', 'yaa@example.com']]);
    const r = await extractText({ name: 'details.xlsx', bytes: new Uint8Array(await wb.xlsx.writeBuffer()) });
    expect(r.kind).toBe('excel');
    const m = readMessage(r.text);
    expect(m.business.businessName?.value).toBe('Hilltop Bakes');
    expect(m.people[0]!.fields.email?.value).toBe('yaa@example.com');
  }, 30_000);
  it('says so when an Excel file cannot be opened, and for old .xls files', async () => {
    await problem(extractText({ name: 'x.xlsx', bytes: enc.encode('garbage') }, { readTable: async () => { throw new Error('bad'); } }), /could not be opened/);
    await problem(extractText({ name: 'x.xls', bytes: enc.encode('x') }), /save it as \.xlsx/i);
  });
});

describe('files the app cannot read', () => {
  it('explains photos, empty files and unknown binary files', async () => {
    await problem(extractText({ name: 'card.jpg', bytes: new Uint8Array([0xff, 0xd8, 0xff]) }), /photo/);
    await problem(extractText({ name: 'note.txt', bytes: new Uint8Array() }), /empty/);
    await problem(extractText({ name: 'thing.bin', bytes: new Uint8Array([1, 0, 2, 0]) }), /cannot read this kind/);
    await problem(extractText({ name: 'letter.odt', bytes: enc.encode('x') }), /\.docx/);
  });
});
