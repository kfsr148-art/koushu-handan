// 紙 1998：nagasu-1994.js の組を n 束に分けた i 番目だけを流せるように、一時の木 R の下に束の木を作る（台本と前・後の字は一字も変えずに写す・組の JSON だけ i 番目の束に絞る）。
//   node taba27.js <R> <組の名（kumi-1994・41・1992・1996・1828）> <i/n>   → 束の木の nagasu-1994.js の道を出す
'use strict';
const fs = require('fs'), path = require('path');
const [R, na, tb] = process.argv.slice(2);
const [i, n] = tb.split('/').map(Number);
const B = path.join(R, 'taba', na + '-' + i + 'of' + n);
const cpd = (a, b) => { fs.mkdirSync(b, { recursive: true }); for (const e of fs.readdirSync(a, { withFileTypes: true })) { const s = path.join(a, e.name), d = path.join(b, e.name); if (e.isDirectory()) cpd(s, d); else fs.copyFileSync(s, d); } };
cpd(path.join(R, 'w1994-touroku'), path.join(B, 'w1994-touroku'));
fs.mkdirSync(path.join(B, 'w1985-kugiri', 'ato'), { recursive: true });
fs.copyFileSync(path.join(R, 'w1985-kugiri', 'ato', 'kugiri.js'), path.join(B, 'w1985-kugiri', 'ato', 'kugiri.js'));
cpd(path.join(R, 'w1985-kugiri', 'tameshi'), path.join(B, 'w1985-kugiri', 'tameshi'));
cpd(path.join(R, 'w1828'), path.join(B, 'w1828'));
const F = { 'kumi-1994': ['w1994-touroku/tameshi/kumi-1994.json', 'kumi'], '41': ['w1985-kugiri/tameshi/kumi-41.json', 'kumi'], '1992': ['w1985-kugiri/tameshi/kumi-1992.json', 'kumi'], '1996': ['w1985-kugiri/tameshi/kumi-1996.json', 'kumi'], '1828': ['w1828/tsukurine.json', 'cases'] }[na];
if (!F) throw new Error('組の名が分からない：' + na);
const f = path.join(B, F[0]);
const j = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
j[F[1]] = j[F[1]].filter((_, k) => k % n === i - 1);
fs.writeFileSync(f, JSON.stringify(j, null, 1));
process.stdout.write(path.join(B, 'w1994-touroku', 'tameshi', 'nagasu-1994.js'));
