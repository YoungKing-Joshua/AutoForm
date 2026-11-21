// Renders public/icon.svg to the PNG icons phones need, using headless Edge or Chrome (no extra library):
//   public/icon-192.png, public/icon-512.png       (manifest, purpose "any")
//   public/icon-maskable-512.png                    (manifest, purpose "maskable": full square, art in the safe zone)
//   public/apple-touch-icon.png (180)               (iPhone/iPad home screen; iOS ignores SVG icons)
// Run from the project folder after changing icon.svg:  node scripts/make-icons.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const exe = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean).find((p) => existsSync(p));
if (!exe) throw new Error('No Edge or Chrome found; set BROWSER to its path');

const svg = readFileSync('public/icon.svg', 'utf8');
// The maskable and Apple icons need a full square: drop the rounded corners and shrink the art into the safe zone.
const square = (scale) => svg
  .replace(/<rect width="512" height="512" rx="96"/, '<rect width="512" height="512"')
  .replace(/(<svg[^>]*>)([\s\S]*?<rect width="512" height="512"[^>]*\/>)([\s\S]*)<\/svg>/,
    `$1$2<g transform="translate(${256 * (1 - scale)} ${256 * (1 - scale)}) scale(${scale})">$3</g></svg>`);

const work = mkdtempSync(join(tmpdir(), 'icons-'));
const icons = [
  ['public/icon-192.png', 192, svg],
  ['public/icon-512.png', 512, svg],
  ['public/icon-maskable-512.png', 512, square(0.8)],
  ['public/apple-touch-icon.png', 180, square(0.9)],
];
for (const [out, size, art] of icons) {
  const html = join(work, `icon-${size}.html`);
  writeFileSync(html, `<!doctype html><html><body style="margin:0;overflow:hidden;background:transparent">${art.replace('<svg ', `<svg width="${size}" height="${size}" style="display:block" `)}</body></html>`);
  execFileSync(exe, [
    '--headless=new', `--user-data-dir=${join(work, 'profile')}`, '--hide-scrollbars', '--default-background-color=00000000',
    `--window-size=${size},${size}`, `--screenshot=${resolve(out)}`, pathToFileURL(html).href,
  ], { stdio: 'ignore' });
  console.log(`${out} (${size}x${size})`);
}
