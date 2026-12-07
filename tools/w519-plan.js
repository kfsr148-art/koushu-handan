#!/usr/bin/env node
/* 枠 519（篩の直し 263件＋博多1件を本体へ入れた後・w520-plan.js の写し）：実機が取りに行くのに台本に無い方言の声（tools/w513-mixreach.js の noScript）を、声の台本に足す（w517-plan.js の写し・出し先だけ w520-add.json）。
   使い方（リポジトリ直下で）: node tools/w520-plan.js <w513-mixreach の出し先.json>
   ＊voice-plan/w519-add.json（名→字）を書き、voice-plan/dial.txt と voice-advice-dial.txt の末尾へ「名.wav.wav<TAB>読み」を足し（読みは say()）、
     voice-advice-dial.json に名→字を足す（鍵の順に並べ直す）。声は作らない（作るのは雲の voice-m4a.yml）。
   ＊直下に .m4a がある名・dial.txt に既にある名・voice-archived.txt の名（外した声は戻さない）は足さない。 */
'use strict';
const fs = require('fs');
const { say } = require('../voice-advice-persona.js');
const mix = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const all = {}; mix.rows.noScript.forEach(r => { all[r.name] = r.text; });
const arc = new Set(fs.readFileSync('voice-archived.txt', 'utf8').split(/\r?\n/).map(s => s.trim().replace(/[.]m4a$/, '')).filter(Boolean));
const plan = fs.readFileSync('voice-plan/dial.txt', 'utf8'), plan2 = fs.readFileSync('voice-advice-dial.txt', 'utf8');
const have = new Set(plan.split(/\r?\n/).map(l => l.split('\t')[0].replace(/[.]wav[.]wav$/, '')));
const D = JSON.parse(fs.readFileSync('voice-advice-dial.json', 'utf8'));
const add = {}; const lines = []; let ch = 0;
Object.keys(all).sort().forEach(k => {
  if (!/^advy-[0-9a-f]{8}$/.test(k)) return;
  if (fs.existsSync(k + '.m4a') || have.has(k) || arc.has(k) || D[k]) return;
  add[k] = all[k]; lines.push(k + '.wav.wav\t' + say(all[k])); ch += all[k].length;
});
fs.writeFileSync('voice-plan/w519-add.json', JSON.stringify(add));
const app = (s) => { const eol = /\r\n/.test(s) ? '\r\n' : '\n'; return s + (/\n$/.test(s) ? '' : eol) + lines.join(eol) + (lines.length ? eol : ''); };
fs.writeFileSync('voice-plan/dial.txt', app(plan));
fs.writeFileSync('voice-advice-dial.txt', app(plan2));
Object.assign(D, add); const S = {}; Object.keys(D).sort().forEach(k => { S[k] = D[k]; });
fs.writeFileSync('voice-advice-dial.json', JSON.stringify(S));
console.log('足した ' + lines.length + '本・字 ' + ch + '・見込み ' + (ch * 0.559 / 1024).toFixed(1) + 'MB');
