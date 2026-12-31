// 紙 1930：偽の omosa-kazoe.js（試しだけ）。--out <道> に v 1 の空の数を一度だけ書き、呼ばれた刻を --home の kazoe-calls.txt に一行足す。
//   本物の記録は読まない・外へは出ない。
'use strict';
const fs = require('fs');
const path = require('path');
const a = process.argv.slice(2);
const val = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const out = val('--out');
const home = val('--home');
if (home) fs.appendFileSync(path.join(home, 'kazoe-calls.txt'), new Date().toISOString() + '\n');
if (out) fs.writeFileSync(out, JSON.stringify({ v: 1, dai: 2, rows: [] }) + '\n');
