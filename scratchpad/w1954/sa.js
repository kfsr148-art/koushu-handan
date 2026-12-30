// 紙 1954：読みの関門で外れた本の、字（台本のカナ）と声のカナの違う所を全部並べる（関門は最初の一語しか出さないため）。
//   node scratchpad/w1954/sa.js <yomi-gate.tsv> <名の一覧>
'use strict';
const fs = require('fs');
const G = require('../../tools/voice-yomi-gate.js');
const [, , ygP, namesP] = process.argv;
const want = new Set(fs.readFileSync(namesP, 'utf8').split(/\r?\n/).filter(Boolean));
const rows = fs.readFileSync(ygP, 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => l.split('\t'));
for (const r of rows) {
  const n = r[0].replace(/[.]wav[.]wav$/, '');
  if (!want.has(n)) continue;
  const a = G.canon(r[1]), b = G.canon(r[2]);
  // 字の並びの LCS で違う所を拾う
  const m = a.length, k = b.length, D = Array.from({ length: m + 1 }, () => new Int32Array(k + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = k - 1; j >= 0; j--) D[i][j] = a[i] === b[j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
  let i = 0, j = 0; const out = []; let cur = null;
  const flush = () => { if (cur) { out.push(a.slice(Math.max(0, cur.i0 - 3), cur.i0) + '[' + cur.x + '→' + cur.y + ']' + a.slice(i, i + 3)); cur = null; } };
  while (i < m || j < k) {
    if (i < m && j < k && a[i] === b[j]) { flush(); i++; j++; continue; }
    if (!cur) cur = { i0: i, x: '', y: '' };
    if (j < k && (i >= m || D[i][j + 1] >= D[i + 1][j])) { cur.y += b[j]; j++; } else { cur.x += a[i]; i++; }
  }
  flush();
  console.log(n + '\t' + out.join(' ｜ '));
}
