#!/usr/bin/env node
// matome.js — 紙 1897：kime-A/B/C.tsv を一つの kime.tsv に繋ぎ、種・分けの数を数え、五つの和が決めの総数と合うかを見る（読むだけ・kime.tsv だけ書く）。
//   node w1897-jidake/matome.js <w1897-jidake の道>
'use strict';
const fs = require('fs'), path = require('path');
const D = process.argv[2];
const KINDS = ['止める', '知らせる', '効いていない', '字だけ', '見られない'];
let head = null; const rows = [];
for (const f of ['kime-A.tsv', 'kime-B.tsv', 'kime-C.tsv']) {
  const ls = fs.readFileSync(path.join(D, f), 'utf8').split(/\r?\n/).filter(l => l.trim());
  if (!head) head = ls[0];
  // 下請けの表には、空の列を落とした行（5 列）や空の列を一つ多く足した行（10 列）が在る。足りない列は空で埋め、多い列は空の物だけを除いて 9 に揃える。
  for (const l of ls.slice(1)) {
    let c = l.split('\t');
    while (c.length > 9 && c.slice(5).some(x => x === '')) { const i = c.slice(5).indexOf('') + 5; c.splice(i, 1); }
    if (c.length > 9) c = c.slice(0, 8).concat([c.slice(8).join(' ')]);
    while (c.length < 9) c.push('');
    rows.push(c);
  }
}
const bad = rows.filter(r => r.length !== 9);
const shu = {}, wake = {}, ichi = {}, byFile = {};
let kime = 0, odd = [];
for (const r of rows) {
  const s = r[3].trim(); shu[s] = (shu[s] || 0) + 1;
  if (s !== '決め') continue;
  kime++;
  const w = r[5].trim();
  if (!KINDS.includes(w)) odd.push(r[0] + ':' + w);
  wake[w] = (wake[w] || 0) + 1;
  const i = r[7].trim().replace(/[（(].*$/, ''); ichi[i] = (ichi[i] || 0) + 1;
  const f = r[1].replace(/:[0-9]+.*$/, ''); byFile[f] = byFile[f] || {}; byFile[f][w] = (byFile[f][w] || 0) + 1;
}
fs.writeFileSync(path.join(D, 'kime.tsv'), [head].concat(rows.map(r => r.join('\t'))).join('\n') + '\n');
const sum = KINDS.reduce((a, k) => a + (wake[k] || 0), 0);
console.log('行 ' + rows.length + '（列が 9 でない行 ' + bad.length + '）');
console.log('種：' + JSON.stringify(shu));
console.log('決めの総数 ' + kime + '・五つの和 ' + sum + '・' + (sum === kime && odd.length === 0 ? '合う' : '合わない ' + odd.join(' ')));
console.log('分け（二台目）：' + KINDS.map(k => k + ' ' + (wake[k] || 0)).join('・'));
console.log('一台目の列：' + JSON.stringify(ichi));
for (const f in byFile) console.log('  ' + f + '：' + KINDS.map(k => k + ' ' + (byFile[f][k] || 0)).join('・'));
