#!/usr/bin/env node
// build1294.js - makes ireru1294.js (ASCII only) from src/ireru-tpl.js and the edits below. Run: node build1294.js
'use strict';
const fs = require('fs'), path = require('path');
const H = __dirname;
const A = s => JSON.stringify(s).replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const EDITS = [
  // the rule: who may give a frame back half done (tochuu). As before the one that holds the mark; also, when the
  //   frame was let go (tebanasu: no mark, nothing running) while the worker ran, the worker of a paper not done yet.
  { old: "function tochuu(st, who, waku, kamiPath, moto) {\n",
    neu: "// w1294: a frame let go (tebanasu / the restart: no mark, nothing running) while a worker ran its paper --moto: that worker's\n" +
         "//   rest paper is still put and --moto goes into kamiSumi (the paper has its answer in kekka/ and is not taken again);\n" +
         "//   sumi <frame> --kami <paper> (MARK: OWARI) the same. The frame is done when all its papers are (w1226).\n" +
         "//   A frame taken since (by either machine) is not this worker's: refused as before.\n" +
         "const tochuuNushi = (x, who, moto) => { if (x.taken) return x.taken.by === who; const mt = String(moto || '').replace(/^.*[\\\\/]/, ''); return !!mt && (x.kami || []).includes(mt) && !(x.kamiSumi || []).includes(mt) && !(x.hashiru || []).length; };\n" +
         "function tochuu(st, who, waku, kamiPath, moto) {\n" },
  { old: "  if (!x0 || x0.sumi || !x0.taken || x0.taken.by !== who) return { dame: true, why: '\u81ea\u5206\u306e\u53d6\u308a\u304b\u3051\u3067\u306f\u306a\u3044' };\n",
    neu: "  if (!x0 || x0.sumi || !tochuuNushi(x0, who, moto)) return { dame: true, why: '\u81ea\u5206\u306e\u53d6\u308a\u304b\u3051\u3067\u306f\u306a\u3044' };   // w1294\n" },
  { old: "    if (!x || x.sumi || !x.taken || x.taken.by !== who) return { kakanai: true, dame: true, why: '\u81ea\u5206\u306e\u53d6\u308a\u304b\u3051\u3067\u306f\u306a\u3044\uff08\u7d19\u306f ' + dir",
    neu: "    if (!x || x.sumi || !tochuuNushi(x, who, moto)) return { kakanai: true, dame: true, why: '\u81ea\u5206\u306e\u53d6\u308a\u304b\u3051\u3067\u306f\u306a\u3044\uff08\u7d19\u306f ' + dir" },
  // the same crossing when the answer is MARK: OWARI (sumi <frame> --kami <paper>): the paper goes into kamiSumi, the frame is done when all are
  { old: "    if (!x || !x.taken || x.taken.by !== who) return { kakanai: true, dame: true, why: '\u81ea\u5206\u306e\u53d6\u3063\u305f\u67a0\u3067\u306f\u306a\u3044' };\n",
    neu: "    if (!x || !(x.taken ? x.taken.by === who : kami && tochuuNushi(x, who, kami))) return { kakanai: true, dame: true, why: '\u81ea\u5206\u306e\u53d6\u3063\u305f\u67a0\u3067\u306f\u306a\u3044' };   // w1294: also a paper of a frame let go while it ran\n" },
];
const tpl = fs.readFileSync(path.join(H, 'src', 'ireru-tpl.js'), 'utf8').replace(/\r\n/g, '\n')
  .replace('[/*EDITS*/]', () => '[\n' + EDITS.map(e => '  { old: ' + A(e.old) + ',\n    neu: ' + A(e.neu) + ' }').join(',\n') + '\n]');
if (/[^\x00-\x7f]/.test(tpl)) { console.log('NOT ASCII'); process.exit(1); }
fs.writeFileSync(path.join(H, 'ireru1294.js'), tpl);
console.log('ireru1294.js written (' + tpl.length + ' bytes, ASCII, ' + EDITS.length + ' anchors)');
