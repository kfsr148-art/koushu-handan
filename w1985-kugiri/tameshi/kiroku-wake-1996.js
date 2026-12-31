// kiroku-wake-1996.js — 紙 1996：%TEMP%/w1996-kiroku/ の束の JSON を読み、後の止め・通しを kugiri（ato/kugiri.js）の分け方で分ける。
//   node kiroku-wake-1996.js narabe [字数] … 分けを命令の頭つきで並べる（窓が目で見るため・倉には書かない）
//   node kiroku-wake-1996.js kazu          … 数だけ（倉の kekka-kiroku-1996.md に書く数）
//   分け：
//     後止・名を走らせる  … kugiri が分けた頭か台本が名の決めに当たる（正しい止め）
//     後止・切れ          … kugiri が「閉じていない引用・ヒアドキュメント」で分からない、かつ記録の字が 115 字以上（記録が 120 字で切ったせい）
//     後止・分からない    … ほかの「分からない」（頭が変数など）・コードが命令を起こす形。字全体で見て止めた
//     後通・前止          … 前は止め、後は通す
//     後通・前通          … 前も後も通す
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const K = require(path.join(__dirname, '..', 'ato', 'kugiri.js'));
const OUT = path.join(os.tmpdir(), 'w1996-kiroku');
const mode = process.argv[2] || 'kazu', w = Number(process.argv[3] || 100);
const items = [];
for (const f of fs.readdirSync(OUT)) if (/-na-taba[0-9]+of[0-9]+\.json$/.test(f)) items.push(...JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')).items);
function wake(x) {
  if (!x.ato.tome) return x.mae.tome ? '後通・前止' : '後通・前通';
  const r = K.kugiru(x.c);
  if (r.fumei) return /閉じていない/.test(r.why) && x.c.length >= 115 ? '後止・切れ' : '後止・分からない';
  if (r.runs.some(u => u.code.length && K.kodoTsukau(u.code.join('\n')))) return '後止・分からない';
  return '後止・名を走らせる';
}
const kazu = {};
const rows = items.map(x => ({ x, k: wake(x) }));
for (const { x, k } of rows) { kazu[k] = kazu[k] || { ji: 0, gyou: 0, maeTome: 0 }; kazu[k].ji++; kazu[k].gyou += x.n; if (x.mae.tome) kazu[k].maeTome += x.n; }
if (mode === 'narabe') for (const { x, k } of rows.sort((a, b) => a.k < b.k ? -1 : a.k > b.k ? 1 : 0)) { const r = K.kugiru(x.c); console.log(k + '\t' + x.n + '\t' + (x.mae.tome ? '前止' : '前通') + '\t' + (r.fumei ? '?' + r.why : r.runs.map(u => u.head + (u.script.length ? ':' + u.script.join(',') : '')).join(';')).slice(0, 50) + '\t' + x.c.replace(/\s+/g, ' ').slice(0, w)); }
console.log(JSON.stringify({ gyou: items.reduce((a, x) => a + x.n, 0), ji: items.length, kazu }));
