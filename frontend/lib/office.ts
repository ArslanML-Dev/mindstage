/**
 * A PowerPoint, Word or OpenDocument file with its pictures made small enough for a classroom board, and its films and
 * sounds left out. A deck of 60 MB becomes one or two, so it uploads on a school's internet. Everything else inside stays as it is.
 */
const SIDE = 1500, SMALL = 250_000, LIMIT = 10_000_000;
type Entry = { name: string; method: number; crc: number; packed: Blob; size: number };

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crcOf = (data: Uint8Array) => { let c = 0xffffffff; for (const b of data) c = TABLE[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** What is in the zip, from the list at its end. */
async function entries(file: File): Promise<Entry[]> {
  const from = Math.max(0, file.size - 66_000), tail = new DataView(await file.slice(from).arrayBuffer());
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  const many = tail.getUint16(end + 10, true), size = tail.getUint32(end + 12, true), start = tail.getUint32(end + 16, true);
  const list = new DataView(await file.slice(start, start + size).arrayBuffer()), out: Entry[] = [];
  for (let i = 0, at = 0; i < many; i++) {
    if (list.getUint32(at, true) !== 0x02014b50) throw new Error("damaged");
    const packed = list.getUint32(at + 20, true), n = list.getUint16(at + 28, true), offset = list.getUint32(at + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(list.buffer, at + 46, n)), head = new DataView(await file.slice(offset + 26, offset + 30).arrayBuffer());
    const data = offset + 30 + head.getUint16(0, true) + head.getUint16(2, true);
    out.push({ name, method: list.getUint16(at + 10, true), crc: list.getUint32(at + 16, true), packed: file.slice(data, data + packed), size: list.getUint32(at + 24, true) });
    at += 46 + n + list.getUint16(at + 30, true) + list.getUint16(at + 32, true);
  }
  return out;
}

async function smaller(e: Entry): Promise<Entry> {
  try {
    const raw = e.method === 8 ? await new Response(e.packed.stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob() : e.packed;
    const img = await createImageBitmap(raw), s = Math.min(1, SIDE / Math.max(img.width, img.height)), c = document.createElement("canvas");
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((done) => c.toBlob(done, "image/jpeg", 0.84));
    if (!blob || blob.size > e.packed.size) return e;
    return { ...e, method: 0, packed: blob, size: blob.size, crc: crcOf(new Uint8Array(await blob.arrayBuffer())) };
  } catch { return e; } // a kind of picture this browser can't draw
}

function zip(list: Entry[]): Blob {
  const parts: BlobPart[] = [], index: BlobPart[] = [];
  let at = 0, indexSize = 0;
  for (const e of list) {
    const name = new TextEncoder().encode(e.name), head = new DataView(new ArrayBuffer(30)), row = new DataView(new ArrayBuffer(46));
    head.setUint32(0, 0x04034b50, true); row.setUint32(0, 0x02014b50, true); row.setUint16(4, 20, true);
    for (const [v, o] of [[head, 4], [row, 6]] as const) {
      v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 4, e.method, true); v.setUint32(o + 6, 0x00210000, true);
      v.setUint32(o + 10, e.crc, true); v.setUint32(o + 14, e.packed.size, true); v.setUint32(o + 18, e.size, true); v.setUint16(o + 22, name.length, true);
    }
    row.setUint32(42, at, true);
    parts.push(head.buffer, name, e.packed); index.push(row.buffer, name);
    at += 30 + name.length + e.packed.size; indexSize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, list.length, true); end.setUint16(10, list.length, true); end.setUint32(12, indexSize, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...index, end.buffer]);
}

export async function lightOffice(file: File): Promise<File> {
  if (file.size < 1_500_000) return file;
  try {
    const all = (await entries(file)).filter((e) => !e.name.endsWith("/") && !/\.(mp4|mov|avi|wmv|m4v|mkv|mp3|wav|m4a|wma|bin|ttf|odttf|fntdata)$/i.test(e.name)), out: Entry[] = [];
    for (const e of all) out.push(/\.(png|jpe?g|webp|bmp)$/i.test(e.name) && e.packed.size > SMALL ? await smaller(e) : e);
    const light = zip(out);
    return light.size < file.size || file.size > LIMIT ? new File([light], file.name, { type: file.type }) : file;
  } catch { return file; } // the server says what is wrong with it
}
