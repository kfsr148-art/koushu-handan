#!/usr/bin/env node
// kazoe1265.js - paper w1265-zenbu-miru: count the idle hands of the second machine from nidaime-shigoto.log (read only).
//   Usage: node kazoe1265.js <nidaime-shigoto.log> <from YYYY-MM-DDTHH:MM> <to YYYY-MM-DDTHH:MM>
//   Counted, in the window:
//     blocked  = distinct minutes with "pool: listed again, 0 waiting (N not takeable ...)" (papers wait in shigoto/,
//                this machine takes none of them) or a last-tier refusal ("is last-tier and N other job(s) are not done")
//     saigo    = number of last-tier refusals (claim helper, w1176)
//     started  = number of "pool: worker N started"
//   The pool writes "listed again" every few minutes, so "blocked" is a lower bound of the idle minutes.
'use strict';
const fs = require('fs');
const [f, from, to] = process.argv.slice(2);
if (!f || !from || !to) { console.log('usage: node kazoe1265.js <log> <from> <to>'); process.exit(2); }
const a = from.replace('T', ' '), b = to.replace('T', ' ');
const mins = new Set(); let saigo = 0, started = 0, lines = 0;
for (const ln of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
  const ts = ln.slice(0, 19); if (ts < a || ts >= b) continue; lines++;
  if (/pool: listed again, 0 waiting \([0-9]+ not takeable/.test(ln)) mins.add(ts.slice(0, 16));
  if (/is last-tier and [0-9]+ other job\(s\) are not done/.test(ln)) { saigo++; mins.add(ts.slice(0, 16)); }
  if (/pool: worker [0-9]+ started/.test(ln)) started++;
}
console.log(JSON.stringify({ from: a, to: b, lines, blocked: mins.size, saigo, started }));
