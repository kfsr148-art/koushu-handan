#!/usr/bin/env node
/* 枠 548（2026-12-08）：執事×青森の「一組たないで」→「一組、」の直しで新しくなる声1本を声の台本に足し、
   voice-user-dict.json に足した三語（ジキョク・オチトオシュ・タチュ）を読みに含む既存の声を voice-plan/redo.txt に入れて雲で作り直す。
   使い方（リポジトリ直下で・本体を直した後）: node tools/w548-plan.js
   ＊声は作らない（作るのは雲の voice-m4a.yml）。redo.txt は前の作り直し（枠 519 の 1本・済み）を置き換える。 */
'use strict';
const fs = require('fs');
const { say } = require('../voice-advice-persona.js');
const h = fs.readFileSync('koushu-handan.html', 'utf8');
const i = h.indexOf('function advHash(s)'); let d = 0, k = h.indexOf('{', i);
for (;; k++) { if (h[k] === '{') d++; else if (h[k] === '}') { d--; if (!d) break; } }
const advHash = Function(h.slice(i, k + 1) + ';return advHash')();
const D = JSON.parse(fs.readFileSync('voice-advice-dial.json', 'utf8'));
const OLD = 'の対子を一組たないで、出ましたらポンして危ない時は引きます。', NEW = 'の対子が一組、出ましたらポンして、危ない時は引きます。';
const add = {};
for (const [n, t] of Object.entries(D)) if (t.includes(OLD) && t.includes('「果報は寝て待て」')) { const nt = t.replace(OLD, () => NEW); const nn = 'advy-' + advHash(nt); if (!D[nn] && !fs.existsSync(nn + '.m4a')) add[nn] = nt; }
const plan = fs.readFileSync('voice-plan/dial.txt', 'utf8'), plan2 = fs.readFileSync('voice-advice-dial.txt', 'utf8');
const lines = Object.keys(add).sort().map(n => n + '.wav.wav\t' + say(add[n]));
const app = (s) => { const eol = /\r\n/.test(s) ? '\r\n' : '\n'; return s + (/\n$/.test(s) ? '' : eol) + lines.join(eol) + (lines.length ? eol : ''); };
fs.writeFileSync('voice-plan/w548-add.json', JSON.stringify(add));
fs.writeFileSync('voice-plan/dial.txt', app(plan));
fs.writeFileSync('voice-advice-dial.txt', app(plan2));
Object.assign(D, add); const S = {}; Object.keys(D).sort().forEach(x => { S[x] = D[x]; });
fs.writeFileSync('voice-advice-dial.json', JSON.stringify(S));
const W = ['ジキョク', 'オチトオシュ', 'タチュ'];
const redo = plan.split(/\r?\n/).filter(l => l && l[0] !== '#' && l.includes('\t') && W.some(w => l.split('\t')[1].includes(w)) && fs.existsSync(l.split('\t')[0].replace(/[.]wav[.]wav$/, '') + '.m4a'));
fs.writeFileSync('voice-plan/redo.txt', redo.join('\n') + (redo.length ? '\n' : ''));
console.log('足した ' + lines.length + '本 ' + Object.keys(add).join(',') + '・作り直し ' + redo.length + '本');
