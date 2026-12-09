// m4a.js -- pack AAC (ADTS) frames into an .m4a file in memory (frame 433). No external tools.
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32BE(n >>> 0); return b; };
const u16 = n => { const b = Buffer.alloc(2); b.writeUInt16BE(n); return b; };
const zero = n => Buffer.alloc(n);
const str = s => Buffer.from(s, 'latin1');
const box = (type, ...parts) => { const body = Buffer.concat(parts); return Buffer.concat([u32(body.length + 8), str(type), body]); };
const full = (type, flags, ...parts) => box(type, u32(flags), ...parts);
const desc = (tag, body) => Buffer.concat([Buffer.from([tag, body.length]), body]);
const MATRIX = Buffer.concat([u32(0x10000), u32(0), u32(0), u32(0), u32(0x10000), u32(0), u32(0), u32(0), u32(0x40000000)]);
const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000];
module.exports = function m4a(adtsFrames) {
  const h = adtsFrames[0];
  if (!h || h[0] !== 0xff || (h[1] & 0xf0) !== 0xf0) throw new Error('not ADTS');
  const object = ((h[2] >> 6) & 3) + 1, idx = (h[2] >> 2) & 15, ch = ((h[2] & 1) << 2) | ((h[3] >> 6) & 3), rate = RATES[idx];
  const asc = Buffer.from([(object << 3) | (idx >> 1), ((idx & 1) << 7) | (ch << 3)]);
  const raw = adtsFrames.map(f => f.subarray((f[1] & 1) ? 7 : 9));
  const n = raw.length, dur = n * 1024, sizes = raw.map(r => r.length), bytes = sizes.reduce((a, b) => a + b, 0), bps = Math.round(bytes * 8 / (dur / rate));
  const esds = full('esds', 0, desc(0x03, Buffer.concat([u16(0), Buffer.from([0]), desc(0x04, Buffer.concat([Buffer.from([0x40, 0x15, 0, 0, 0]), u32(bps), u32(bps), desc(0x05, asc)])), desc(0x06, Buffer.from([2]))])));
  const mp4a = box('mp4a', zero(6), u16(1), zero(8), u16(ch), u16(16), u32(0), u32(rate * 65536), esds);
  const ftyp = box('ftyp', str('M4A '), u32(0), str('M4A mp42isom'));
  const moov = off => box('moov',
    full('mvhd', 0, u32(0), u32(0), u32(rate), u32(dur), u32(0x10000), u16(0x100), zero(10), MATRIX, zero(24), u32(2)),
    box('trak',
      full('tkhd', 7, u32(0), u32(0), u32(1), u32(0), u32(dur), zero(8), u16(0), u16(0), u16(0x100), u16(0), MATRIX, u32(0), u32(0)),
      box('mdia',
        full('mdhd', 0, u32(0), u32(0), u32(rate), u32(dur), u16(0x55c4), u16(0)),
        full('hdlr', 0, u32(0), str('soun'), zero(12), str('SoundHandler'), zero(1)),
        box('minf',
          full('smhd', 0, u16(0), u16(0)),
          box('dinf', full('dref', 0, u32(1), full('url ', 1))),
          box('stbl',
            full('stsd', 0, u32(1), mp4a),
            full('stts', 0, u32(1), u32(n), u32(1024)),
            full('stsc', 0, u32(1), u32(1), u32(n), u32(1)),
            full('stsz', 0, u32(0), u32(n), ...sizes.map(u32)),
            full('stco', 0, u32(1), u32(off)))))));
  const off = ftyp.length + moov(0).length + 8;
  return Buffer.concat([ftyp, moov(off), box('mdat', ...raw)]);
};
