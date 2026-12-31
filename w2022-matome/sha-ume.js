#!/usr/bin/env node
'use strict';
// w2022-matome/sha-ume.js — ireru33.ps1 の表の ireru.js・kawari.json の SHA256 を、倉の字（CR を抜いた LF）で埋め直す。--check は比べるだけ（違えば 1）。
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const D = __dirname, ps = path.join(D, 'ireru33.ps1');
const h = n => crypto.createHash('sha256').update(fs.readFileSync(path.join(D, n), 'utf8').replace(/\r/g, '')).digest('hex');
let s = fs.readFileSync(ps, 'utf8'), bad = 0;
for (const n of ['ireru.js', 'kawari.json']) {
  const re = new RegExp("(@\\('" + n.replace('.', '\\.') + "',\\s+'w2022-matome/" + n.replace('.', '\\.') + "',\\s+')([^']*)('\\))");
  const m = s.match(re); if (!m) { console.log(n + '：表に無い'); process.exit(2); }
  const want = h(n);
  if (m[2] !== want) { bad++; console.log(n + '：表 ' + m[2].slice(0, 12) + ' → 字 ' + want.slice(0, 12)); s = s.replace(re, (x, p, q, r) => p + want + r); } else console.log(n + '：合う ' + want.slice(0, 12));
}
if (process.argv.includes('--check')) process.exit(bad ? 1 : 0);
if (bad) fs.writeFileSync(ps, s);
