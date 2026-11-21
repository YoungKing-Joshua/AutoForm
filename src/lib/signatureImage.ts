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

/** Browser only: decode an image file, clean it, and return PNG bytes (max 900 px wide). */
export async function fileToSignaturePng(file: Blob): Promise<Uint8Array> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 900 / bmp.width);
  const w = Math.max(1, Math.round(bmp.width * k));
  const h = Math.max(1, Math.round(bmp.height * k));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#fff'; // transparent PNGs are flattened on white first, so the same rule applies to every upload
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  const cleaned = cleanSignature({ data: ctx.getImageData(0, 0, w, h).data, width: w, height: h });
  if (!cleaned) throw new Error('No signature found in that picture: use a clear photo of dark ink on light paper');
  const out = document.createElement('canvas');
  out.width = cleaned.width;
  out.height = cleaned.height;
  out.getContext('2d')!.putImageData(new ImageData(cleaned.data as Uint8ClampedArray<ArrayBuffer>, cleaned.width, cleaned.height), 0, 0);
  const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/png'));
  if (!blob) throw new Error('Could not encode the signature');
  return new Uint8Array(await blob.arrayBuffer());
}
