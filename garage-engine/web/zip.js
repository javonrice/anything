// Just enough zip to hand someone one file with everything in it, and to read a build back out of it.
const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = b => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const head = (sig, size, fields) => { const v = new DataView(new ArrayBuffer(size)); v.setUint32(0, sig, true); for (const [at, bytes, x] of fields) bytes === 2 ? v.setUint16(at, x, true) : v.setUint32(at, x, true); return new Uint8Array(v.buffer); };
// files: [name, string | Blob]. Pictures are already packed tight, so everything is stored as it is.
export async function zip(files, when = new Date()) {
  const out = [], list = [], day = (when.getFullYear() - 1980) << 9 | (when.getMonth() + 1) << 5 | when.getDate(), time = when.getHours() << 11 | when.getMinutes() << 5 | when.getSeconds() >> 1; let at = 0, dir = 0;
  for (const [name, data] of files) {
    const n = new TextEncoder().encode(name), b = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(await data.arrayBuffer()), c = crc32(b);
    const same = o => [[o, 2, 20], [o + 2, 2, 0x800], [o + 6, 2, time], [o + 8, 2, day], [o + 10, 4, c], [o + 14, 4, b.length], [o + 18, 4, b.length], [o + 22, 2, n.length]];
    out.push(head(0x04034b50, 30, same(4)), n, b); list.push(head(0x02014b50, 46, [[4, 2, 20], ...same(6), [42, 4, at]]), n); at += 30 + n.length + b.length; dir += 46 + n.length;
  }
  return new Blob([...out, ...list, head(0x06054b50, 22, [[8, 2, files.length], [10, 2, files.length], [12, 4, dir], [16, 4, at]])], { type: 'application/zip' });
}
// The text of the first file whose name passes `want`, from a zip made here or zipped again by a computer.
export async function unzipText(buf, want) {
  const v = new DataView(buf), b = new Uint8Array(buf); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) return null;
  for (let p = v.getUint32(e + 16, true), k = v.getUint16(e + 10, true); k--;) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true), name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + n));
    if (want(name)) { const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = new Blob([b.subarray(s, s + size)]); return how ? new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).text() : raw.text(); }
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return null;
}
