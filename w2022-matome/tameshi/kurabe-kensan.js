#!/usr/bin/env node
'use strict';
// w2022-matome/tameshi/kurabe-kensan.js — 紙 2022 の続き：縮める前の kensan.js（A）と縮めた物（B）を、同じ返り・同じ場で交互に打ち、
//   出た JSON（ms の欄を除く）がちょうど同じか、一回の秒がどうかを並べる（--kiroku 無し・読むだけ）。
//   node kurabe-kensan.js <A> <B> <場> <回> <返り>…
const cp = require('child_process');
const [A, B, ba, n0, ...kaeri] = process.argv.slice(2);
const N = +n0 || 3;
const run = (k, f) => { const t = Date.now(); const r = cp.spawnSync(process.execPath, [k, f, '--dir', ba, '--json'], { encoding: 'utf8', windowsHide: true, timeout: 25000 }); let j = null; try { j = JSON.parse(r.stdout); delete j.ms; } catch { } return { ms: Date.now() - t, code: r.status, j: JSON.stringify(j) }; };
let onaji = 0, chigau = 0; const ma = [], mb = [];
for (const f of kaeri) for (let i = 0; i < N; i++) {
  const a = i % 2 ? run(B, f) : run(A, f), b = i % 2 ? run(A, f) : run(B, f);
  const [x, y] = i % 2 ? [b, a] : [a, b];
  if (x.j === y.j && x.code === y.code && x.j !== 'null') onaji++; else { chigau++; console.log('違う：' + f + '\n A ' + x.code + ' ' + x.j + '\n B ' + y.code + ' ' + y.j); }
  ma.push(x.ms); mb.push(y.ms);
}
const st = a => { const s = a.slice().sort((p, q) => p - q); return '中 ' + s[s.length >> 1] + '・最小 ' + s[0] + '・最大 ' + s[s.length - 1] + ' ms'; };
console.log('同じ ' + onaji + '・違う ' + chigau + '\n前（A） ' + st(ma) + '\n後（B） ' + st(mb));
