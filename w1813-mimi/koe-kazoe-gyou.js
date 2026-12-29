#!/usr/bin/env node
/* koe-kazoe-gyou.js — 紙 1813 の 3 の数え直し：直した後の表 shiage-gyou.tsv（1,134 行）で、新しく要る声の本数を出す。
   替の行＝［牌］の前と後に割る（牌は今の牌の声 advt- を挟む）。固の行＝牌ごと一本。同じ字は一本にまとめる。
   大きさは koe-kazoe.md の式（bytes = 5057 + 374 × 字数・12-29 の 263 本に当てた物）。 */
'use strict';
const fs = require('fs'), path = require('path');
const L = fs.readFileSync(path.join(__dirname, 'shiage-gyou.tsv'), 'utf8').split(/\r?\n/).filter(Boolean);
const h = L.shift().split('\t'), iK = h.indexOf('kae'), iT = h.indexOf('text');
const set = new Set(); let pieces = 0;
L.forEach(l => { const c = l.split('\t'), t = c[iT];
  if (c[iK] === '固') { set.add(t.replace(/[［］]/g, '')); pieces++; return; }
  const m = t.split(/［[^］]*］/); m.forEach(x => { if (x) { set.add(x); pieces++; } }); });
let ch = 0, by = 0; set.forEach(x => { ch += x.length; by += 5057 + 374 * x.length; });
console.log('行 ' + L.length + '／片 ' + pieces + '／同じ字をまとめて ' + set.size + '本・' + ch + '字／見込み ' + (by / 1048576).toFixed(1) + 'MB');
