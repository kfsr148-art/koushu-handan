#!/usr/bin/env node
// build1291.js - makes ireru1291.js (ASCII only) from src/ireru-tpl.js and the edits below. Run: node build1291.js
'use strict';
const fs = require('fs'), path = require('path');
const H = __dirname;
const A = s => JSON.stringify(s).replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const EDITS = [
  // 1. the stall list (tomariOtosu): every tier goes into the box (tier 3 was kept out)
  { old: "    if (x.sumi || x.tomariOchi || tierOf(x) >= 3 || !tn[String(Number(x.waku))]) continue;\n",
    neu: "    if (x.sumi || x.tomariOchi || !tn[String(Number(x.waku))]) continue;   // w1291: every tier goes into the box (no tier kept out)\n" },
  { old: "//   A frame the other machine holds is left to that machine. Tier 3 stays. A frame put back by modosu (tomariOchi) is not dropped again.\n",
    neu: "//   A frame the other machine holds is left to that machine. Every tier goes (w1291). A frame put back by modosu (tomariOchi) is not dropped again.\n" },
  // 1. a frame neither machine can do (toru-na): into the box on every tier (tier 3 was kept out)
  { old: "    if (!y.ok && y.hakoE && tierOf(x) < 3) {",
    neu: "    if (!y.ok && y.hakoE) {   /* w1291: every tier */" },
  // 1. the flag of the top tier does not stay on a frame in the box (it would stop both machines); modosu puts it back as ireru does
  { old: "  x.taken = null; x.hakoIri = { at: nowS(), by: who };\n",
    neu: "  x.taken = null; x.hakoIri = { at: nowS(), by: who };\n  if (hataOf(d) === String(x.waku)) d.saisaki = tsugiSaisaki(d);   // w1291: the flag goes to the next top-tier frame (or down)\n" },
  { old: "    d.items.push(h);\n    hakoKazu(d, 'modoshi');\n",
    neu: "    d.items.push(h);\n    if (tierOf(h) === 3 && !d.saisaki) d.saisaki = { waku: w, at: nowS() };   // w1291: the same as ireru\n    hakoKazu(d, 'modoshi');\n" },
  // 2. a path neither machine has is not "a thing to make" any more: not taken, into the box (hakoE)
  { old: "  if (h && Array.isArray(h.nai) && naiA.every(p => h.nai.includes(p))) return { ok: true, ikkaNai: naiA };\n",
    neu: "  if (h && Array.isArray(h.nai) && naiA.every(p => h.nai.includes(p))) return { ok: false, nai: naiA, hakoE: true };   // w1291: neither machine has it -> not taken, into the box\n" },
  { old: "  if (h && Array.isArray(h.nai) && (c.nai || []).every(p => h.nai.includes(p))) return false;\n",
    neu: "  // w1291: no exception when the other machine lacks the same paths (that frame goes into the box, it is not taken)\n" },
  { old: "//        どちらの台にも無い＝これから作る物なので、やれる仕事として取る。紙が読めない時は取らない（次の回りで見直す）。\n",
    neu: "//        どちらの台にも無い仕事も取らない（w1291：例外は無し・箱に移す）。紙が読めない時は取らない（次の回りで見直す）。\n" },
  { old: "//   もう一台の控え（x.yarenai[もう一台].nai）に、この台の無い道が全部入っていれば、どちらの台にも無い＝これから作る物なので ok（ikkaNai）。\n",
    neu: "//   もう一台の控え（x.yarenai[もう一台].nai）に、この台の無い道が全部入っていれば、どちらの台にも無いので取らず箱へ（hakoE・w1291）。\n" },
];
const tpl = fs.readFileSync(path.join(H, 'src', 'ireru-tpl.js'), 'utf8').replace(/\r\n/g, '\n')
  .replace('[/*EDITS*/]', () => '[\n' + EDITS.map(e => '  { old: ' + A(e.old) + ',\n    neu: ' + A(e.neu) + ' }').join(',\n') + '\n]');
if (/[^\x00-\x7f]/.test(tpl)) { console.log('NOT ASCII'); process.exit(1); }
fs.writeFileSync(path.join(H, 'ireru1291.js'), tpl);
console.log('ireru1291.js written (' + tpl.length + ' bytes, ASCII, ' + EDITS.length + ' anchors)');
