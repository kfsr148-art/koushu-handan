#!/usr/bin/env node
// ireru1305.js - the first machine (ichidaime) has no nidaime-shigoto.ps1 (its runner is idle-wake.js and the window),
//   so ireru1302.js stops there by design (both or none). This runs the SAME ireru1302.js with the SAME kakari.js hunks,
//   only for kakari.js (the copy kakari.js.w1302-mae, node --check, CRLF kept, ALREADY / PUT / DRY / STOP / FAIL as there).
//   node ireru1305.js [--dry] [--home <dir>]   (ireru1302.js is read from ../w1302-kanarazu/ next to this folder)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const src = path.join(__dirname, '..', 'w1302-kanarazu', 'ireru1302.js');
let t = fs.readFileSync(src, 'utf8').replace(/^#![^\n]*\n/, '');
const from = 'for (const sp of SPEC) {';
if (t.split(from).length !== 2) { console.log('STOP: ireru1302.js is not the one this was made for'); process.exit(1); }
t = t.split(from).join("for (const sp of SPEC.filter(s => s.file === 'kakari.js')) {");
vm.runInThisContext('(function (require, process, console) {' + t + '\n})', { filename: 'ireru1302-kakari-only.js' })(require, process, console);
