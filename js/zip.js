// Puts several files into one .zip without squeezing them (recordings are compressed already).
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ c >>> 8; return ~c >>> 0; };

/** @param {{name: string, blob: Blob, when?: Date}[]} files */
export async function zip(files) {
  const parts = [], index = []; let at = 0;
  for (const f of files) {
    const data = new Uint8Array(await f.blob.arrayBuffer()), name = new TextEncoder().encode(f.name), d = f.when || new Date();
    const time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(), sum = crc(data);
    const common = v => { v.setUint16(0, 20, true); v.setUint16(2, 0x800, true); v.setUint16(4, 0, true); v.setUint16(6, time, true); v.setUint16(8, date, true); v.setUint32(10, sum, true); v.setUint32(14, data.length, true); v.setUint32(18, data.length, true); v.setUint16(22, name.length, true); };
    const head = new ArrayBuffer(30), a = new DataView(head); a.setUint32(0, 0x04034b50, true); common(new DataView(head, 4)); parts.push(head, name, data);
    const entry = new ArrayBuffer(46), b = new DataView(entry); b.setUint32(0, 0x02014b50, true); b.setUint16(4, 20, true); common(new DataView(entry, 6)); b.setUint32(42, at, true); index.push(entry, name);
    at += 30 + name.length + data.length;
  }
  const size = index.reduce((n, x) => n + (x.byteLength ?? x.length), 0), end = new ArrayBuffer(22), e = new DataView(end);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...index, end], { type: 'application/zip' });
}
