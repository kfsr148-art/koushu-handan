// w1909-tomari/kazoeru.js — 紙 1909 の 2：二代目の記録（nidaime-shigoto.log）から、種類ごとのいつもの長さ（真ん中の値）と、
//   切られた回（timeout）のうち後で通った回（早すぎた切り）を数える。読むだけ。
//   使い方：node kazoeru.js <nidaime-shigoto.log の道> [--tsv]
//   種類＝紙の名の番号の後の一語目（1856-mimi2-yoji-2.md → mimi2）。
'use strict';
const fs = require('fs');
const f = process.argv[2];
if (!f) { console.error('使い方：node kazoeru.js <log>'); process.exit(1); }
const kind = p => (p.replace(/\.md$/, '').replace(/^[0-9]+-/, '').split('-')[0] || '?');
const med = a => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const rows = [];
const re = /^(\S+ \S+) pool: worker [0-9]+ ended: ([a-z-]+) (\S+\.md) \(([0-9.]+) min/;
for (const l of fs.readFileSync(f, 'utf8').split(/\r?\n/)) { const m = re.exec(l); if (m) rows.push({ t: m[1], o: m[2], p: m[3], min: Number(m[4]) }); }
const by = {};
for (const r of rows) { const k = kind(r.p); (by[k] = by[k] || { sumi: [], cut: [], cutLater: 0, cutNever: 0, cutMin: [] }); if (r.o === 'sumi') by[k].sumi.push(r.min); }
for (let i = 0; i < rows.length; i++) {
  const r = rows[i]; if (r.o !== 'timeout') continue; const b = by[kind(r.p)];
  b.cut.push(r); b.cutMin.push(r.min);
  if (rows.slice(i + 1).some(x => x.p === r.p && x.o === 'sumi')) b.cutLater++; else b.cutNever++;
}
const all = rows.filter(r => r.o === 'sumi').map(r => r.min);
console.log('数えた元：' + f + '・行 ' + rows.length + '・期間 ' + (rows[0] || {}).t + ' 〜 ' + (rows[rows.length - 1] || {}).t);
console.log('通った回（sumi）全部の真ん中：' + med(all).toFixed(2) + ' 分（' + all.length + ' 回）');
console.log(['種類', '通った回', '真ん中(分)', '2倍(分)', '切られた回', 'うち後で通った', '後で通っていない', '切られた長さ(分)'].join('\t'));
for (const k of Object.keys(by).sort()) {
  const b = by[k]; if (!b.cut.length && b.sumi.length < 5) continue;
  const m = med(b.sumi);
  console.log([k, b.sumi.length, isNaN(m) ? '-' : m.toFixed(2), isNaN(m) ? '-' : (2 * m).toFixed(2), b.cut.length, b.cutLater, b.cutNever, b.cutMin.map(x => x.toFixed(1)).join(',')].join('\t'));
}
console.log('');
console.log('切られた回の一つずつ（刻・紙・切られた長さ・その種類の 2 倍より前か）');
for (const k of Object.keys(by)) for (const r of by[k].cut) {
  const m = med(by[k].sumi); const lim = by[k].sumi.length >= 3 ? 2 * m : 2 * med(all);
  console.log([r.t, r.p, r.min.toFixed(1) + ' 分', '2倍=' + lim.toFixed(1) + ' 分', r.min < lim ? '2倍より前（新しい決めなら切らない）' : '2倍の後（出しが止まっていれば切る）'].join('\t'));
}
