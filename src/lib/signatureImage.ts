export interface Rgba {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/**
 * Turn a photo or scan of a signature into ink on a transparent background:
 * light pixels become transparent, dark pixels stay opaque, and the result is cropped to the ink.
 * Returns undefined when the picture has no ink at all (a blank page).
 */
export function cleanSignature(src: Rgba, opts: { lo?: number; hi?: number; margin?: number } = {}): Rgba | undefined {
  const { lo = 120, hi = 215, margin = 3 } = opts;
  const { width: w, height: h } = src;
  const out = new Uint8ClampedArray(src.data);
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const lum = 0.299 * src.data[i]! + 0.587 * src.data[i + 1]! + 0.114 * src.data[i + 2]!;
      const a = lum >= hi ? 0 : lum <= lo ? 255 : Math.round(((hi - lum) / (hi - lo)) * 255);
      const sourceAlpha = src.data[i + 3]!;
      out[i + 3] = Math.round((a * sourceAlpha) / 255);
      if (out[i + 3]! > 40) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return undefined;
  const x0 = Math.max(0, minX - margin);
  const y0 = Math.max(0, minY - margin);
  const x1 = Math.min(w - 1, maxX + margin);
  const y1 = Math.min(h - 1, maxY + margin);
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;
  const cropped = new Uint8ClampedArray(cw * ch * 4);
  for (let y = 0; y < ch; y++) {
    cropped.set(out.subarray(((y0 + y) * w + x0) * 4, ((y0 + y) * w + x1 + 1) * 4), y * cw * 4);
  }
  return { data: cropped, width: cw, height: ch };
}

/** Turn the picture by quarter turns clockwise (phone photos often come out sideways). */
export function rotateRgba(src: Rgba, quarterTurns: number): Rgba {
  const q = ((quarterTurns % 4) + 4) % 4;
  if (q === 0) return src;
  const { width: w, height: h, data } = src;
  const ow = q === 2 ? w : h;
  const oh = q === 2 ? h : w;
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const [nx, ny] = q === 1 ? [h - 1 - y, x] : q === 2 ? [w - 1 - x, h - 1 - y] : [y, w - 1 - x];
      out.set(data.subarray((y * w + x) * 4, (y * w + x) * 4 + 4), (ny * ow + nx) * 4);
    }
  }
  return { data: out, width: ow, height: oh };
}

export interface Trim {
  /** Fraction of the width or height cut off each edge, 0 to 0.45. */
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export const NO_TRIM: Trim = { left: 0, right: 0, top: 0, bottom: 0 };

/** Cut a fraction off each edge, e.g. to drop a pen, a shadow or other writing from the photo. */
export function cropRgba(src: Rgba, t: Trim): Rgba {
  const f = (v: number) => Math.min(0.45, Math.max(0, v));
  const x0 = Math.round(src.width * f(t.left));
  const x1 = Math.max(x0 + 1, src.width - Math.round(src.width * f(t.right)));
  const y0 = Math.round(src.height * f(t.top));
  const y1 = Math.max(y0 + 1, src.height - Math.round(src.height * f(t.bottom)));
  if (x0 === 0 && y0 === 0 && x1 === src.width && y1 === src.height) return src;
  const w = x1 - x0;
  const out = new Uint8ClampedArray(w * (y1 - y0) * 4);
  for (let y = y0; y < y1; y++) out.set(src.data.subarray((y * src.width + x0) * 4, (y * src.width + x1) * 4), (y - y0) * w * 4);
  return { data: out, width: w, height: y1 - y0 };
}

/**
 * The cleaning strength the user sets (0 = keep faint marks, 100 = remove more background) as the
 * light/dark limits for cleanSignature. 50 gives the original defaults (lo 120, hi 215).
 */
export function cleaningLevels(strength: number, paper = 255): { lo: number; hi: number } {
  const s = Math.min(100, Math.max(0, strength));
  // "Normal" sits just under the paper's own brightness (white paper: the original 215), so grey paper in a
  // dim photo is still treated as paper; the slider moves 25 either way from there.
  const normal = Math.min(215, Math.round(paper) - 12);
  const hi = Math.max(60, Math.min(250, Math.round(normal + (50 - s) * 0.5)));
  return { lo: Math.max(0, hi - 95), hi };
}

/**
 * How bright the paper is: the 60th percentile of brightness over a sample of pixels. The ink is a small part of
 * a signature photo, so this lands on the paper even when part of it is in shadow.
 */
export function paperLevel(src: Rgba): number {
  const lums: number[] = [];
  const step = Math.max(1, Math.floor((src.width * src.height) / 20000));
  for (let p = 0; p < src.width * src.height; p += step) {
    const i = p * 4;
    lums.push(0.299 * src.data[i]! + 0.587 * src.data[i + 1]! + 0.114 * src.data[i + 2]!);
  }
  lums.sort((a, b) => a - b);
  return lums[Math.floor(lums.length * 0.6)] ?? 255;
}

/** Browser only: decode an image file to pixels on white, at most `maxWidth` wide. */
export async function decodeImage(file: Blob, maxWidth = 1200): Promise<Rgba> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxWidth / bmp.width);
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff'; // transparent PNGs are flattened on white first, so the same rule applies to every upload
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  return { data: ctx.getImageData(0, 0, w, h).data, width: w, height: h };
}

/** Browser only: draw pixels onto a canvas (resizing it). */
export function drawRgba(canvas: HTMLCanvasElement, img: Rgba): void {
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext('2d')!.putImageData(new ImageData(img.data as Uint8ClampedArray<ArrayBuffer>, img.width, img.height), 0, 0);
}

/** Browser only: pixels as PNG bytes. */
export async function rgbaToPng(img: Rgba): Promise<Uint8Array> {
  const out = document.createElement('canvas');
  drawRgba(out, img);
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/png'));
  if (!blob) throw new Error('Could not encode the signature');
  return new Uint8Array(await blob.arrayBuffer());
}

export const NO_INK = 'No signature found in that picture: use a clear photo of dark ink on light paper';

/** Browser only: decode an image file, clean it with the default settings, and return PNG bytes (max 900 px wide). */
export async function fileToSignaturePng(file: Blob): Promise<Uint8Array> {
  const img = await decodeImage(file, 900);
  const cleaned = cleanSignature(img, cleaningLevels(50, paperLevel(img)));
  if (!cleaned) throw new Error(NO_INK);
  return rgbaToPng(cleaned);
}
