// dainyu-1996.js — 紙 1996：kumi-1996.json（頭に代入の付いた 6 組）を ato/kugiri.js に渡し、分けた頭と台本を並べる（字を渡すだけ・何も走らせない）。
//   node dainyu-1996.js [mae] … mae を付けると mae/kugiri-1985.js（紙 1985 の字）で見る
'use strict';
const path = require('path');
const which = process.argv[2] === 'mae' ? path.join(__dirname, '..', 'mae', 'kugiri-1985.js') : path.join(__dirname, '..', 'ato', 'kugiri.js');
const { kugiru } = require(which);
const k96 = require(path.join(__dirname, 'kumi-1996.json')).kumi;
for (const k of k96) {
  const r = kugiru(k.command);
  const got = r.fumei ? 'fumei（' + r.why + '）' : r.runs.map(x => x.head + (x.code.length ? '[code]' : '') + (x.script.length ? ':' + x.script.join(',') : '')).join(';') + (r.mae && r.mae.length ? '  前置き ' + r.mae.join(',') : '');
  console.log('#' + k.id + ' ' + got);
}
