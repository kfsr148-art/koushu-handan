#!/usr/bin/env node
'use strict';
// ume.js — 紙 2028：ireru.ps1 の表（$HOOKS・$TOOLS）の NEW の SHA256 を、今の w2028-ana の中のファイルから埋め直す（何度打っても同じ字になる）。
//   使い方：node ume.js   （w2028-ana の中で）。書くのは ireru.ps1 だけ。埋めた表を出す。
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const D = __dirname, F = path.join(D, 'ireru.ps1');
let s = fs.readFileSync(F, 'utf8');
const sha = p => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
let n = 0;
s = s.split('\n').map(l => {
  const m = l.match(/^(\s*@\('[^']+',\s*'(w2028-ana\/[^']+)',\s*(?:'[0-9a-f]*',\s*)?)'([^']*)'(\)[,]?\s*)$/);
  if (!m) return l;
  const h = sha(path.join(D, m[2].replace(/^w2028-ana\//, '')));
  n++; console.log(h.slice(0, 12) + '  ' + m[2]);
  return m[1] + "'" + h + "'" + m[4];
}).join('\n');
fs.writeFileSync(F, s);
console.log('filled ' + n);
