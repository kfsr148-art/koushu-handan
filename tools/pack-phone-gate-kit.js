// pack-phone-gate-kit.js -- phone-gate-kit/ から配る zip（phone-gate-kit.zip）を組む。node の標準だけ。
//   使い方：node tools/pack-phone-gate-kit.js [出力先.zip]   （既定は リポジトリ直下の phone-gate-kit.zip）
//   外す物：data/（合言葉・記録など自分の物）・node/・node-dist/（取った Node）・cloudflared*（取った抜け道）・config.json（自分の設定）・.gitattributes
//   .command は実行の印（0755）を付ける。中身は読んだままのバイト列。ただし .gitattributes と同じに .command は LF・.cmd は CRLF にそろえる。
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..'), KIT = path.join(ROOT, 'phone-gate-kit');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'phone-gate-kit.zip'));
const SKIP_TOP = new Set(['data', 'node', 'node-dist', 'config.json', '.gitattributes']);
const skip = rel => { const top = rel.split('/')[0]; return SKIP_TOP.has(top) || /^cloudflared/i.test(top); };
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function walk(dir, rel, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
    const r = rel ? rel + '/' + e.name : e.name; if (skip(r)) continue;
    if (e.isDirectory()) { out.push({ rel: r + '/', dir: true }); walk(path.join(dir, e.name), r, out); }
    else if (e.isFile()) out.push({ rel: r, abs: path.join(dir, e.name) });
  }
  return out;
}
function dosTime(d) { return { t: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), d: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() }; }
const items = walk(KIT, '', []);
const parts = [], central = []; let off = 0;
const top = 'phone-gate-kit/';
[{ rel: '', dir: true }, ...items].forEach(it => {
  const name = Buffer.from(top + it.rel, 'utf8');
  let data = it.dir ? Buffer.alloc(0) : fs.readFileSync(it.abs);
  if (/\.command$/.test(it.rel)) data = Buffer.from(data.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');   // .gitattributes と同じ：.command は LF
  else if (/\.cmd$/.test(it.rel)) data = Buffer.from(data.toString('utf8').replace(/\r?\n/g, '\r\n'), 'utf8');   // .cmd は CRLF
  const st = it.dir ? fs.statSync(KIT) : fs.statSync(it.abs);
  const comp = it.dir ? data : zlib.deflateRawSync(data, { level: 9 });
  const useDef = !it.dir && comp.length < data.length;
  const body = useDef ? comp : data, method = useDef ? 8 : 0;
  const { t, d } = dosTime(st.mtime), crc = it.dir ? 0 : crc32(data);
  const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x0800, 6); lh.writeUInt16LE(method, 8);
  lh.writeUInt16LE(t, 10); lh.writeUInt16LE(d, 12); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(body.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(name.length, 26); lh.writeUInt16LE(0, 28);
  parts.push(lh, name, body);
  const mode = it.dir ? (0o40755) : (/\.command$/.test(it.rel) ? 0o100755 : 0o100644);
  const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE((3 << 8) | 20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x0800, 8); ch.writeUInt16LE(method, 10);
  ch.writeUInt16LE(t, 12); ch.writeUInt16LE(d, 14); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(body.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(name.length, 28);
  ch.writeUInt32LE(((mode << 16) | (it.dir ? 0x10 : 0)) >>> 0, 38); ch.writeUInt32LE(off, 42);
  central.push(ch, name);
  off += 30 + name.length + body.length;
});
const cd = Buffer.concat(central), n = items.length + 1;
const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(n, 8); end.writeUInt16LE(n, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
fs.writeFileSync(OUT, Buffer.concat([...parts, cd, end]));
console.log('wrote ' + OUT + ' (' + n + ' entries)');
