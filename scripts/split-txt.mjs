// Rebuild a project folder from a bundled TXT.
//
// Usage:  node scripts/split-txt.mjs phase1.txt [outputDir]
//
// The TXT has one block per file, each starting with a line like:
//   === FILE: src/schema/person.ts ===
// Everything after that line, up to the next header, is the file's content.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize, resolve } from 'node:path';

const [input, outDir = '.'] = process.argv.slice(2);
if (!input) {
  console.error('Usage: node scripts/split-txt.mjs <bundle.txt> [outputDir]');
  process.exit(1);
}

const root = resolve(outDir);
const lines = readFileSync(input, 'utf8').replace(/\r\n/g, '\n').split('\n');
const header = /^=== FILE: (.+?) ===$/;

let current = null;
let buf = [];
let written = 0;

function flush() {
  if (!current) return;
  while (buf.length && buf[buf.length - 1] === '') buf.pop();
  const target = resolve(join(root, normalize(current)));
  if (!target.startsWith(root)) throw new Error(`Refusing to write outside ${root}: ${current}`);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, buf.join('\n') + '\n');
  console.log('wrote', current);
  written++;
}

for (const line of lines) {
  const m = header.exec(line);
  if (m) {
    flush();
    current = m[1];
    buf = [];
  } else if (current) {
    buf.push(line);
  }
}
flush();
console.log(`\n${written} files written to ${root}`);
