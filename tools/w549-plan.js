#!/usr/bin/env node
/* 枠 549・550（2026-12-08）：tools/w549-reach.js が数えた「本体が呼びうるのに声の無い名」（全人格×全方言・650本）を声の台本に足し、
   voice-plan/redo.txt に全部を入れて雲の voice-m4a で一度だけ作る（台本に既にある名・外した名も、直下に声が無いので作る）。
   使い方（リポジトリ直下で）: node tools/w549-plan.js <名→字の json> [記録の名（既定 w549）]
   ＊voice-plan/w549-add.json（名→字）を書く。dial.txt・voice-advice-dial.txt・voice-advice-dial.json に無い名を足す。
   ＊voice-archived.txt に載っている名は、呼ばれるので台帳から外す（作った声を公開の荷に戻す）。
   ＊redo.txt は前の作り直し（枠 548 の 21本・済み）を置き換える。 */
'use strict';
const fs = require('fs');
const { say } = require('../voice-advice-persona.js');
const M = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const names = Object.keys(M).filter(n => /^advy-[0-9a-f]{8}$/.test(n)).sort();
const D = JSON.parse(fs.readFileSync('voice-advice-dial.json', 'utf8'));
const plan = fs.readFileSync('voice-plan/dial.txt', 'utf8'), plan2 = fs.readFileSync('voice-advice-dial.txt', 'utf8');
const inPlan = new Set(plan.split(/\r?\n/).map(l => l.split('\t')[0].replace(/[.]wav[.]wav$/, '')));
const add = {}; names.forEach(n => { add[n] = M[n]; });
const lines = names.filter(n => !inPlan.has(n)).map(n => n + '.wav.wav\t' + say(M[n]));
const app = (s) => { const eol = /\r\n/.test(s) ? '\r\n' : '\n'; return s + (/\n$/.test(s) ? '' : eol) + lines.join(eol) + (lines.length ? eol : ''); };
const TAG = process.argv[3] || 'w549';   // 二回目以降は w549b など（前の記録を上書きしない）
fs.writeFileSync('voice-plan/' + TAG + '-add.json', JSON.stringify(add));
fs.writeFileSync('voice-plan/dial.txt', app(plan));
fs.writeFileSync('voice-advice-dial.txt', app(plan2));
names.forEach(n => { if (!D[n]) D[n] = M[n]; }); const S = {}; Object.keys(D).sort().forEach(x => { S[x] = D[x]; });
fs.writeFileSync('voice-advice-dial.json', JSON.stringify(S));
const redo = names.map(n => n + '.wav.wav\t' + say(M[n]));
fs.writeFileSync('voice-plan/redo.txt', redo.join('\n') + '\n');
const arcTxt = fs.readFileSync('voice-archived.txt', 'utf8'); const eolA = /\r\n/.test(arcTxt) ? '\r\n' : '\n'; const set = new Set(names);
let un = 0; const kept = arcTxt.split(/\r?\n/).filter(l => { const k = l.trim().replace(/[.]m4a$/, ''); if (set.has(k)) { un++; return false; } return true; });
fs.writeFileSync('voice-archived.txt', kept.join(eolA));
let ch = 0; names.forEach(n => { ch += M[n].length; });
console.log('名 ' + names.length + '・台本に足した ' + lines.length + '・作る（redo） ' + redo.length + '・外した台帳から戻した ' + un + '・字 ' + ch + '・見込み ' + (ch * 0.559 / 1024).toFixed(1) + 'MB');
