import type { PDFFont } from 'pdf-lib';

/** Letters used in Ghanaian names that the standard PDF fonts cannot draw, mapped to look-alikes. */
const FALLBACK: Record<string, string> = {
  'ɛ': 'e', 'Ɛ': 'E', 'ɔ': 'o', 'Ɔ': 'O', 'ŋ': 'n', 'Ŋ': 'N', 'ɖ': 'd', 'Ɖ': 'D', 'ƒ': 'f', 'Ƒ': 'F',
  '’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', ' ': ' ',
};

export interface Sanitized {
  text: string;
  /** Characters that had no safe equivalent and were replaced with "?". */
  replaced: string[];
}

/**
 * Make a string safe for the built-in PDF fonts (basic Latin only).
 * Accents are stripped ("é" -> "e"), known Ghanaian letters are mapped, anything else becomes "?".
 */
export function sanitizeForPdf(input: string): Sanitized {
  const replaced: string[] = [];
  let out = '';
  for (const ch of input) {
    const mapped = FALLBACK[ch] ?? ch;
    const base = mapped.normalize('NFD').replace(/[̀-ͯ]/g, '');
    for (const c of base) {
      const code = c.codePointAt(0)!;
      if (code >= 0x20 && code <= 0x7e) out += c;
      else if (code === 0x09 || code === 0x0a || code === 0x0d) out += ' ';
      else if (code < 0x20) continue;
      else {
        out += '?';
        replaced.push(c);
      }
    }
  }
  return { text: out, replaced };
}

export interface GridLayout {
  lines: string[];
  truncated: boolean;
}

/**
 * Lay text into a character grid (one character per box).
 * - One row: characters are simply cut off at the end.
 * - Several rows: whole words are kept together where they fit, words longer than a row are split,
 *   and a space that would start a new row is dropped.
 */
export function wrapGrid(text: string, cols: number, rows: number): GridLayout {
  const t = text.replace(/\s+/g, ' ').trim();
  if (rows <= 1) return { lines: [t.slice(0, cols)], truncated: t.length > cols };

  const lines: string[] = [];
  let line = '';
  for (const word of t.split(' ')) {
    if (!word) continue;
    if (line && line.length + 1 + word.length <= cols) {
      line += ' ' + word;
      continue;
    }
    if (line) {
      lines.push(line);
      line = '';
    }
    let rest = word;
    while (rest.length > cols) {
      lines.push(rest.slice(0, cols));
      rest = rest.slice(cols);
    }
    line = rest;
  }
  if (line) lines.push(line);
  return { lines: lines.slice(0, rows), truncated: lines.length > rows };
}

/** Word-wrap to a pixel width using real font metrics (for ruled-line paragraphs). */
export function wrapWords(text: string, font: PDFFont, size: number, maxWidth: number, maxLines: number): GridLayout {
  const lines: string[] = [];
  let line = '';
  for (const word of text.replace(/\s+/g, ' ').trim().split(' ')) {
    if (!word) continue;
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return { lines: lines.slice(0, maxLines), truncated: lines.length > maxLines };
}
