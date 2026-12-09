#!/usr/bin/env node
/* 枠 507：総なめ（tools/w507-enum.js）で見つかった前から声の無い方言の部品を声の台本に足す（tools/w502-plan.js の写し）。元の頭書き：枠 502：(予)になる方言の部品の声（w501-miss.json と w502 の all.json を合わせた物）を声の台本に足す。
   使い方（リポジトリ直下で）: node tools/w507-plan.js <欠けのjson>...
   ＊voice-plan/w507-add.json（名→字）を書き、voice-plan/dial.txt の末尾へ「名.wav.wav<TAB>読み」を足す（読みは voice-advice-persona.js の say()）。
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
  if (require('./voice-path.js').voiceExists('.', k + '.m4a') || have.has(k)) return;   // 枠 586：voice/… か古い直下
  add[k] = all[k]; lines.push(k + '.wav.wav\t' + say(all[k])); ch += all[k].length;
});
fs.writeFileSync('voice-plan/w507-add.json', JSON.stringify(add));
const eol = /\r\n/.test(plan) ? '\r\n' : '\n';
fs.writeFileSync('voice-plan/dial.txt', plan + (/\n$/.test(plan) ? '' : eol) + lines.join(eol) + (lines.length ? eol : ''));
console.log('足した ' + lines.length + '本・字 ' + ch + '・見込み ' + (ch * 0.559 / 1024).toFixed(1) + 'MB');
