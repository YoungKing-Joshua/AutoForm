// Phone-width check of every screen, plus installability and offline behaviour, using headless Edge or Chrome
// through the DevTools protocol (no extra library). Run against the production build:
//   npm run build && npx vite preview --port 4173 --strictPort   (in one terminal)
//   node scripts/phone-check.mjs http://localhost:4173/ <folder for screenshots>
// It reports, per screen: sideways overflow, tap targets smaller than 44 px, and tiny text; it saves a screenshot
// of each screen; then it checks the web app manifest, installability, and that the app reloads with the network off.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = (process.argv[2] ?? 'http://localhost:4173/').replace(/#.*$/, '');
const outDir = process.argv[3] ?? join(tmpdir(), 'phone-check');
mkdirSync(outDir, { recursive: true });

const BROWSERS = [
  process.env.BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const exe = BROWSERS.find((p) => existsSync(p));
if (!exe) throw new Error('No Edge or Chrome found; set BROWSER to its path');

const PORT = 9333;
const profile = mkdtempSync(join(tmpdir(), 'phone-check-profile-'));
const browser = spawn(exe, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-extensions', 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function targets() {
  for (let i = 0; i < 50; i++) {
    try { return await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); } catch { await sleep(200); }
  }
  throw new Error('Browser did not start');
}

const page = (await targets()).find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let nextId = 1;
const pending = new Map();
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    msg.error ? reject(new Error(`${msg.error.message}`)) : resolve(msg.result);
  }
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
/** A fresh page load per screen (a hash-only change would keep the previous screen's state). */
const go = async (hash) => {
  await send('Page.navigate', { url: 'about:blank' });
  await sleep(200);
  await send('Page.navigate', { url: base + hash });
  await sleep(1500);
};
const waitFor = async (expr, ms = 8000) => {
  for (let t = 0; t < ms; t += 200) { if (await evaluate(expr)) return true; await sleep(200); }
  return false;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });

/** Runs in the page: overflow, small tap targets and tiny text on the current screen. */
const AUDIT = `(() => {
  const vw = document.documentElement.clientWidth;
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('details:not([open]) > :not(summary)'); };
  const label = (el) => (el.innerText || el.value || el.getAttribute('aria-label') || el.placeholder || el.type || el.tagName).trim().replace(/\\s+/g, ' ').slice(0, 40);
  const wide = [...document.querySelectorAll('body *')].filter((el) => visible(el) && el.getBoundingClientRect().right > vw + 1)
    .map((el) => el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : '') + ' "' + label(el) + '" right=' + Math.round(el.getBoundingClientRect().right));
  const small = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, summary')]
    // Links inside a sentence are exempt from the size rule (WCAG 2.5.8 "inline" exception).
    .filter(visible).filter((el) => !(el.tagName === 'A' && getComputedStyle(el).display === 'inline' && (el.parentElement?.innerText.trim().length ?? 0) > el.innerText.trim().length + 3))
    .filter((el) => { const r = el.getBoundingClientRect();
      if (el.type === 'checkbox' || el.type === 'radio') { const lab = el.closest('label'); const lr = lab ? lab.getBoundingClientRect() : r; return lr.height < 40; }
      return r.height < 40 || r.width < 40; })
    .map((el) => el.tagName.toLowerCase() + ' "' + label(el) + '" ' + Math.round(el.getBoundingClientRect().width) + 'x' + Math.round(el.getBoundingClientRect().height));
  const tiny = [...document.querySelectorAll('body *')].filter((el) => visible(el) && el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 12)
    .map((el) => '"' + label(el) + '" ' + getComputedStyle(el).fontSize);
  return { overflow: document.documentElement.scrollWidth - vw, wide: wide.slice(0, 8), small: [...new Set(small)].slice(0, 15), tiny: [...new Set(tiny)].slice(0, 8) };
})()`;

const report = [];
/** Screenshot and audit the current screen; `expect` is text that must be on it, so a wrong screen is caught. */
async function shoot(name, expect) {
  if (expect && !(await waitFor(`document.body.innerText.includes(${JSON.stringify(expect)})`, 5000))) {
    throw new Error(`[${name}] expected "${expect}" on the screen; got: ${(await evaluate('document.body.innerText')).slice(0, 200)}`);
  }
  const audit = await evaluate(AUDIT);
  const metrics = await send('Page.getLayoutMetrics');
  const h = Math.min(Math.ceil(metrics.cssContentSize.height), 6000);
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: 390, height: h, scale: 1 } });
  const file = join(outDir, `${String(report.length + 1).padStart(2, '0')}-${name}.png`);
  writeFileSync(file, Buffer.from(shot.data, 'base64'));
  report.push({ screen: name, ...audit, screenshot: file });
  console.log(`\n[${name}] overflow=${audit.overflow}px  small targets=${audit.small.length}  tiny text=${audit.tiny.length}`);
  for (const w of audit.wide) console.log(`  too wide: ${w}`);
  for (const s of audit.small) console.log(`  small: ${s}`);
  for (const t of audit.tiny) console.log(`  tiny: ${t}`);
}
const click = (text, sel = 'button, a, summary, label') => evaluate(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find((e) => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (el) el.click(); return !!el; })()`);
const typeInto = (selector, value) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); const set = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set; set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);

// ---- screens ----
await go('#/');
await shoot('home-empty', 'Paste details or add a file');
await go('#/templates');
await shoot('templates', 'Get a details template');
for (const [t, text] of [['', 'How registration works'], ['/sole', 'Registering a sole proprietorship'], ['/company', 'Registering a company limited by shares']]) {
  await go(`#/guide${t}`);
  await shoot(`guide${t.replace('/', '-') || '-start'}`, text);
}
await go('#/clients');
await shoot('your-work-empty', 'Nothing here yet');
await click('Start from scratch');
await sleep(400);
await shoot('your-work-new-client', 'What is being registered?');

// Step 2 folds: closed at first on a phone, with "N needed" on sections still missing something; open on a wide screen.
const FOLDS = `(() => { const f = [...document.querySelectorAll('details.fold')]; const step2 = [...document.querySelectorAll('.step')][1];
  return { folds: f.length, open: f.filter((d) => d.open).length, needed: f.filter((d) => /needed/.test(d.querySelector('summary').innerText)).length,
    step2Height: step2 ? Math.round(step2.getBoundingClientRect().height) : 0 }; })()`;
await click('A company');
if (!(await waitFor(`location.hash.startsWith('#/client/')`))) throw new Error('The new company did not open');
await sleep(1200);
await shoot('client-new-company', 'Business details');
const phoneFolds = await evaluate(FOLDS);
console.log(`folds on a phone: ${JSON.stringify(phoneFolds)}`);
if (phoneFolds.folds < 10 || phoneFolds.open !== 0 || phoneFolds.needed < 5) throw new Error('Step 2 sections are not folded as expected on a phone');
await evaluate(`document.querySelectorAll('details.fold').forEach((d) => d.open = true)`);
await sleep(300);
console.log(`step 2 height with every section open: ${(await evaluate(FOLDS)).step2Height}px (folded: ${phoneFolds.step2Height}px)`);
await send('Emulation.setDeviceMetricsOverride', { width: 1024, height: 800, deviceScaleFactor: 1, mobile: false });
await send('Page.reload');
await sleep(1500);
const wideFolds = await evaluate(FOLDS);
console.log(`folds on a wide screen: ${JSON.stringify(wideFolds)}`);
if (wideFolds.open !== wideFolds.folds) throw new Error('Step 2 sections should start open on a wide screen');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await go('#/clients');
if (!(await click('Try a sample client'))) throw new Error('No "Try a sample client" button');
if (!(await waitFor(`location.hash.startsWith('#/client/')`))) throw new Error('The sample client did not open');
await sleep(1200);
await shoot('client-sample-company', 'Check before printing');
// Signature: feed a drawn "photo" (grey paper, a shadow, an ink squiggle) to the first person's photo input.
await evaluate(`document.querySelector('details.person').open = true`);
await sleep(300);
await evaluate(`(async () => {
  const c = document.createElement('canvas'); c.width = 800; c.height = 500;
  const g = c.getContext('2d'); g.fillStyle = '#d9d6cf'; g.fillRect(0, 0, 800, 500);
  g.fillStyle = '#bdb9b0'; g.fillRect(0, 380, 800, 120);
  g.strokeStyle = '#1b2440'; g.lineWidth = 7; g.beginPath(); g.moveTo(150, 260);
  for (let x = 150; x < 650; x += 25) g.lineTo(x, 260 + Math.sin(x / 30) * 60);
  g.stroke();
  const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9));
  const input = document.querySelector('.sig input[capture]');
  const dt = new DataTransfer(); dt.items.add(new File([blob], 'signature.jpg', { type: 'image/jpeg' }));
  input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
})()`);
await waitFor(`!!document.querySelector('.sig-editor canvas.checker')`, 8000);
await evaluate(`document.querySelector('.sig-editor details').open = true`);
await sleep(300);
await shoot('signature-editor', 'After (what prints)');
await click('Save signature');
const sigSaved = await waitFor(`!!document.querySelector('.sig img.sig-img')`, 8000);
console.log(`signature saved and shown: ${sigSaved}`);
if (!sigSaved) throw new Error('The signature was not saved');
await evaluate(`document.querySelectorAll('details').forEach((d) => d.open = true)`);
await sleep(400);
await shoot('client-everything-open', 'Printer adjustment');
await go('#/');
await shoot('home-with-clients', 'Pick up where you left off');
await go('#/paste');
await shoot('paste-empty', 'Choose a file');
await typeInto('textarea', 'LIMITED BY SHARES REGISTRATION\nFull Name: Afua Serwaa Ofori\nDate of Birth: 4th June 1992\nTelephone Number: 0207000333\nGhana Card Number: GHA-300400500-6\nEmail: afua@mailbox\nDigital Address (Home): AK-101-2020\nBusiness Name: Ridge Crafts\nI will send the rest later');
await click('Read the details');
await sleep(800);
await shoot('paste-summary', 'things to check');
await click('Review or edit details');
await sleep(500);
await shoot('paste-review', 'Review or edit details');
// "See the printouts" saves the draft and opens its print step, where the whole pack is put together by itself.
await click('See the printouts');
if (!(await waitFor(`location.hash.endsWith('/print')`, 8000))) throw new Error('"See the printouts" did not open the printouts');
const packBuilt = await waitFor(`!!document.querySelector('iframe[title="Pack preview"]')`, 30000);
console.log(`printouts built after "See the printouts": ${packBuilt}`);
if (!packBuilt) throw new Error('The printouts were not built');
await shoot('printouts', 'Saved in');
await go('#/settings');
await shoot('settings', 'Backup');
await go('#/settings/import');
await shoot('settings-import', 'Import clients');
await go('#/settings/calibrate');
await sleep(2500);
await shoot('settings-calibrate');

// ---- installability and offline ----
console.log('\n== Install and offline ==');
const manifest = await send('Page.getAppManifest').catch((e) => ({ errors: [{ message: String(e) }] }));
console.log(`manifest: ${manifest.url || '(none)'}; errors: ${JSON.stringify(manifest.errors ?? [])}`);
const install = await send('Page.getInstallabilityErrors').catch((e) => ({ installabilityErrors: [{ errorId: String(e) }] }));
console.log(`installability errors: ${JSON.stringify(install.installabilityErrors ?? [])}`);
const sw = await waitFor(`navigator.serviceWorker && navigator.serviceWorker.ready.then((r) => !!r.active)`, 15000);
await go('#/');
const controlled = await waitFor(`!!navigator.serviceWorker.controller`, 10000);
const cached = await evaluate(`(async () => { const out = []; for (const k of await caches.keys()) { const c = await caches.open(k); for (const r of await c.keys()) out.push(new URL(r.url).pathname); } return out; })()`);
const mustCache = ['pdf.worker', '/forms/form-3.pdf', '/forms/tin.mapping.json', 'index.html', 'icon-512.png', 'apple-touch-icon.png'];
const icons = await evaluate(`(async () => { const m = await (await fetch(document.querySelector('link[rel=manifest]').href)).json(); return m.icons.map((i) => i.src + ' ' + i.sizes + ' ' + (i.purpose || 'any')); })()`);
console.log(`manifest icons: ${icons.join('; ')}`);
console.log(`apple-touch-icon: ${await evaluate(`document.querySelector('link[rel=apple-touch-icon]')?.getAttribute('href') ?? 'missing'`)}`);
console.log(`service worker active: ${sw}; page controlled: ${controlled}; cached files: ${cached.length}`);
for (const m of mustCache) console.log(`  cached ${m}: ${cached.some((p) => p.includes(m))}`);
await send('Network.enable');
await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
await go('#/');
const offlineHome = await waitFor(`document.body.innerText.includes('BizReg Filler')`, 6000);
await go('#/settings/calibrate');
const offlinePdf = await waitFor(`!!document.querySelector('canvas') && document.querySelector('canvas').width > 0`, 10000);
console.log(`offline: home loads: ${offlineHome}; calibration shows a PDF page: ${offlinePdf}`);
await shoot('offline-calibrate');

writeFileSync(join(outDir, 'report.json'), JSON.stringify({ base, report, manifest, install, sw, controlled, cached, offlineHome, offlinePdf }, null, 2));
console.log(`\nScreenshots and report.json in ${outDir}`);
ws.close();
browser.kill();
process.exit(0);
