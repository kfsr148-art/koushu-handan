// 一回きり：nagasu-1980.js の ikkai と mazari を kumiP（割った範囲）に向ける
const fs = require('fs'); const f = process.argv[2]; let s = fs.readFileSync(f, 'utf8');
const rep = (a, b) => { if (s.split(a).length !== 2) throw new Error('一つでない：' + a); s = s.split(a).join(b); };
rep('  return pool(kumi, async (k, i, w) => {', '  return pool(kumiP, async (k, i0, w) => {\n    const i = KARA + i0;');
rep('for (let i = 0; i < kumi.length; i++) { const a = kais[0].rs[i], b = kais[1].rs[i];', 'for (let i = 0; i < kumiP.length; i++) { const a = kais[0].rs[i], b = kais[1].rs[i];');
rep('const res = { kumi: kumi.length,', 'const res = { kumi: kumi.length, kara: KARA, made: MADE,');
fs.writeFileSync(f, s);
