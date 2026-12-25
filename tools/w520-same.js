#!/usr/bin/env node
/* w520-same.js — 枠 517・520：判定の一言（TONE_WORDS と DIALECT_WORDS）で、方言どうし同じ字になる文を数える（標準と同じ字の文は数えない）。
   使い方：node tools/w520-same.js [本体の html]（既定は koushu-handan.html） */
'use strict';
const fs = require('fs');
const h = fs.readFileSync(process.argv[2] || 'koushu-handan.html', 'utf8');
const obj = name => { const a = h.indexOf('const ' + name + ' = {'); let d = 0, i = h.indexOf('{', a); for (; i < h.length; i++) { if (h[i] === '{') d++; else if (h[i] === '}') { d--; if (!d) break; } } return Function('return ' + h.slice(h.indexOf('{', a), i + 1))(); };
const TW = obj('TONE_WORDS'), DW = obj('DIALECT_WORDS');
const leaves = (o, p, out) => { if (typeof o === 'string') { out[p] = o; return out; } if (Array.isArray(o)) { o.forEach((x, j) => leaves(x, p + '[' + j + ']', out)); return out; } if (o && typeof o === 'object') { for (const k in o) leaves(o[k], p ? p + '.' + k : k, out); } return out; };
const ds = Object.keys(DW); let total = 0; const per = {}; const ex = [];
for (const pk of Object.keys(TW)) {
  const base = leaves(TW[pk], '', {}); const L = {}; ds.forEach(d => { L[d] = DW[d] && DW[d][pk] && DW[d][pk].v ? leaves(DW[d][pk].v, '', {}) : {}; });
  const keys = new Set(); ds.forEach(d => Object.keys(L[d]).forEach(x => keys.add(x)));
  keys.forEach(p => { const m = {}; ds.forEach(d => { const t = L[d][p]; if (t && t !== base[p]) (m[t] = m[t] || []).push(d); }); for (const t in m) if (m[t].length > 1) { total++; per[pk] = (per[pk] || 0) + 1; if (ex.length < 5) ex.push(pk + ' ' + p + ' ' + m[t].join('/') + ' ' + t.slice(0, 30)); } });
}
console.log('方言 ' + ds.join(',') + ' 同じ字の文 ' + total + ' ' + JSON.stringify(per)); ex.forEach(x => console.log(' 例 ' + x));
