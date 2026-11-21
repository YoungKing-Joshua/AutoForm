/**
 * Just enough of the ZIP format to read one file out of a Word document (.docx), using the browser's own
 * deflate support (DecompressionStream), so no extra library is needed. No ZIP64, no encryption.
 */

export class ZipError extends Error {}

const u16 = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8);
const u32 = (b: Uint8Array, i: number) => (b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24)) >>> 0;

interface Entry {
  name: string;
  method: number;
  flags: number;
  compressedSize: number;
  localOffset: number;
}

function entries(b: Uint8Array): Entry[] {
  // End of central directory: signature 0x06054b50, within the last 64 KiB + 22 bytes.
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 65557); i--) {
    if (u32(b, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new ZipError('Not a ZIP file');
  const count = u16(b, eocd + 10);
  let p = u32(b, eocd + 16);
  const out: Entry[] = [];
  const dec = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (p + 46 > b.length || u32(b, p) !== 0x02014b50) throw new ZipError('Damaged ZIP directory');
    const nameLen = u16(b, p + 28);
    out.push({
      flags: u16(b, p + 8),
      method: u16(b, p + 10),
      compressedSize: u32(b, p + 20),
      localOffset: u32(b, p + 42),
      name: dec.decode(b.subarray(p + 46, p + 46 + nameLen)),
    });
    p += 46 + nameLen + u16(b, p + 30) + u16(b, p + 32);
  }
  return out;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The names of all files in the archive. */
export const zipNames = (bytes: Uint8Array): string[] => entries(bytes).map((e) => e.name);

/** One file from the archive, or undefined if it is not there. */
export async function readZipFile(bytes: Uint8Array, name: string): Promise<Uint8Array | undefined> {
  const e = entries(bytes).find((x) => x.name === name);
  if (!e) return undefined;
  if (e.flags & 1) throw new ZipError('The file is password-protected');
  const p = e.localOffset;
  if (u32(bytes, p) !== 0x04034b50) throw new ZipError('Damaged ZIP entry');
  const start = p + 30 + u16(bytes, p + 26) + u16(bytes, p + 28);
  const data = bytes.subarray(start, start + e.compressedSize);
  if (e.method === 0) return data.slice();
  if (e.method === 8) return inflateRaw(data);
  throw new ZipError(`Unsupported compression (${e.method})`);
}
