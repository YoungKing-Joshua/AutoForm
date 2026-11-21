// Unpacks the phase TXT files into the project. No tokens, no dependencies.
// Usage (from the project folder):  node unpack.mjs phase1.txt phase2.txt ... phase10.txt
// Files are applied in the order given; a later file overwrites an earlier one.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, normalize, resolve } from 'node:path';

const root = process.cwd();
const inputs = process.argv.slice(2);
if (inputs.length === 0) {
  console.error('Usage: node unpack.mjs phase1.txt phase2.txt ...');
  process.exit(1);
}

const HEADER = /^=== FILE: (.+?) ===\s*$/;
const written = new Map();

for (const input of inputs) {
  const lines = readFileSync(input, 'utf8').replace(/\r\n/g, '\n').split('\n');
  let path = null;
  let buf = [];
  let count = 0;
  const flush = () => {
    if (!path) return;
    const rel = normalize(path);
    const abs = resolve(root, rel);
    if (isAbsolute(rel) || rel.startsWith('..') || !abs.startsWith(root)) {
      console.error(`  skipped unsafe path: ${path}`);
    } else {
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, buf.join('\n').replace(/\n+$/, '') + '\n');
      written.set(rel, input);
      count++;
    }
    path = null;
    buf = [];
  };
  for (const line of lines) {
    const m = HEADER.exec(line);
    if (m) {
      flush();
      path = m[1];
    } else if (path) buf.push(line);
  }
  flush();
  console.log(`${input}: ${count} files`);
}
console.log(`Done: ${written.size} files in ${root}`);
