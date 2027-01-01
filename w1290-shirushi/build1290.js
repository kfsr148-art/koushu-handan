#!/usr/bin/env node
// build1290.js - makes ireru1290.js (ASCII only) from the blocks in src/. Run: node build1290.js
'use strict';
const fs = require('fs'), path = require('path');
const H = __dirname, rd = n => fs.readFileSync(path.join(H, 'src', n), 'utf8').replace(/\r\n/g, '\n');
const A = s => JSON.stringify(s).replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
const K_FN = rd('k-kansuu.js'), K_NB = rd('k-nobasu.js'), J_SH = rd('j-shirushi.js');
const NB_OLD = "  const k = kawaru(st, P_NARABI, EMPTY_N, d => ({ kakanai: !ikiTsukeru(d, who), iki: d.iki[who].at }));\n" +
               "  return Object.assign({}, r, { kakanai: undefined, iki: k.dame ? null : k.iki });\n";
const CLI_OLD = "    else if (a[0] === 'nobasu') out(nobasu(st, who));\n";
const CLI_NEW = CLI_OLD + "    else if (a[0] === 'shirushi') { const ls = a.slice(1).filter(x => !/^--/.test(x)); out(shirushi(st, who, ls.length ? ls.map(t => /^[0-9]{1,5}$/.test(t) ? { waku: t } : { waku: String(Number(wakuOfKami(t.replace(/^.*[\\\\/]/, ''))) || ''), kami: t.replace(/^.*[\\\\/]/, '') }) : null)); }   // w1290\n";
const EX_OLD = 'module.exports = { ', EX_NEW = 'module.exports = { jibunNoShigoto, shirushiTsukeru, shirushi, ';
const JS_OLD = "process.stdout.write((DRY ?'";
const edK = [{ old: 'function nobasu(st, who) {\n', neu: K_FN }, { old: NB_OLD, neu: K_NB }, { old: CLI_OLD, neu: CLI_NEW }, { old: EX_OLD, neu: EX_NEW }];
const edJ = [{ old: JS_OLD, neu: J_SH + JS_OLD }];
const tpl = fs.readFileSync(path.join(H, 'src', 'ireru-tpl.js'), 'utf8').replace(/\r\n/g, '\n')
  .replace('/*EDITS_K*/', () => '[\n' + edK.map(e => '  { old: ' + A(e.old) + ',\n    neu: ' + A(e.neu) + ' }').join(',\n') + '\n]')
  .replace('/*EDITS_J*/', () => '[\n' + edJ.map(e => '  { old: ' + A(e.old) + ',\n    neu: ' + A(e.neu) + ' }').join(',\n') + '\n]');
if (/[^\x00-\x7f]/.test(tpl)) { console.log('NOT ASCII'); process.exit(1); }
fs.writeFileSync(path.join(H, 'ireru1290.js'), tpl);
console.log('ireru1290.js written (' + tpl.length + ' bytes, ASCII)');
