#!/usr/bin/env node
/* 印 y1204-1215：枠 504 より前から声の無かった部品（デレ・ツン等）を声の台本に足す（w504-plan.js の写し・出し先だけ w504g-add.json）。
   使い方（リポジトリ直下で）: node tools/w502-plan.js <欠けのjson>...
   ＊voice-plan/w504g-add.json（名→字）を書き、voice-plan/dial.txt の末尾へ「名.wav.wav<TAB>読み」を足す（読みは voice-advice-persona.js の say()）。
   ＊直下に .m4a がある名・dial.txt に既にある名は足さない。声は作らない（作るのは雲の voice-m4a.yml）。 */
'use strict';
const fs = require('fs');
const { say } = require('../voice-advice-persona.js');
const all = {};
process.argv.slice(2).forEach(f => Object.assign(all, JSON.parse(fs.readFileSync(f, 'utf8'))));
const plan = fs.readFileSync('voice-plan/dial.txt', 'utf8');
const have = new Set(plan.split(/\r?\n/).map(l => l.split('\t')[0].replace(/[.]wav[.]wav$/, '')));
const add = {}; const lines = []; let ch = 0;
Object.keys(all).sort().forEach(k => {
  if (!/^advy-[0-9a-f]{8}$/.test(k)) return;
  if (fs.existsSync(k + '.m4a') || have.has(k)) return;
  add[k] = all[k]; lines.push(k + '.wav.wav\t' + say(all[k])); ch += all[k].length;
});
fs.writeFileSync('voice-plan/w504g-add.json', JSON.stringify(add));
const eol = /\r\n/.test(plan) ? '\r\n' : '\n';
fs.writeFileSync('voice-plan/dial.txt', plan + (/\n$/.test(plan) ? '' : eol) + lines.join(eol) + (lines.length ? eol : ''));
console.log('足した ' + lines.length + '本・字 ' + ch + '・見込み ' + (ch * 0.559 / 1024).toFixed(1) + 'MB');
