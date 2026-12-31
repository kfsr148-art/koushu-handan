#!/usr/bin/env node
'use strict';
// sha-ume.js（紙 2012）：ireru31.ps1 の $FILES の SHA256 を、この倉の今の字で埋め直す（行の終わりは LF に揃えて数える＝GitHub が出す字・core.autocrlf の写しでも同じ）。--check は埋め直さずに合うかだけ見る（違えば終わりの番号 1）。
//   node w2012-matome/sha-ume.js [--check]   （倉の頭で打つ）
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const top = path.join(__dirname, '..');
const f = path.join(__dirname, 'ireru31.ps1');
const s = fs.readFileSync(f, 'utf8');
let bad = 0;
const t = s.replace(/@\('([^']+)',\s*'([^']+)',\s*'([^']*)'\)/g, (all, na, rel, old) => {
  const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(top, rel), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
  if (h !== old) { bad++; console.log((process.argv.includes('--check') ? '違う：' : '埋めた：') + rel + ' ' + h.slice(0, 12)); }
  return all.slice(0, all.lastIndexOf("'", all.length - 3)) + "'" + h + "')";
});
if (process.argv.includes('--check')) { console.log(bad ? 'SHA256 の表が古い ' + bad + ' つ' : 'SHA256 の表は今の字と合う'); process.exit(bad ? 1 : 0); }
if (bad) fs.writeFileSync(f, t);
console.log('埋め直し ' + bad + ' つ');
