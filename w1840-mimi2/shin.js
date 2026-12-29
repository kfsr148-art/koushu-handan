#!/usr/bin/env node
/* shin.js — 書き手が芯にする「今の本体の書いた文」（ADV_W477）を、耳打ちの場面ごとに抜き出す（紙 1840 の 5・7）。
   読むだけ：parts/koushu-handan/40-advice-text.js.part の ADV_W477 の一行（本体は変えない）。
   書く物：w1840-mimi2/shin.tsv（dial・persona・scene・key・no・text）。
   使い方：node w1840-mimi2/shin.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const L = fs.readFileSync(path.join(ROOT, 'parts', 'koushu-handan', '40-advice-text.js.part'), 'utf8').split('\n');
const line = L.find(l => /^\s*const ADV_W477 = /.test(l));
if (!line) { console.error('ADV_W477 の行が無い'); process.exit(2); }
const W = JSON.parse(line.replace(/^\s*const ADV_W477 = /, '').replace(/;\s*$/, ''));
/* 場面 → ADV_W477 の鍵（advWScene・advWLines が使う名） */
const MAP = { キ: ['pinfu'], ク: ['warui'], ケ: ['yakuhai1', 'yakuhai2'], コ: ['some'], サ: ['chiitoi'], シ: ['chanta'], ス: ['nashi'], セ: ['tsujo-cut'], ソ: ['toitoi'], タ: ['tanyao'],
  チ: ['kyu'], ツ: ['kokushi'], テ: ['shosangen'], ト: ['ikk'], ナ: ['ipeko', 'tsuiso', 'churen'],
  E1: ['jihai', 'cutkeep'], E2: ['cutkeep', 'jihaio'], E3: ['far', 'cutkeep'], E4: ['pair', 'cutkeep'], E5: ['cutkeep', 'honor'], E6: ['honor', 'cutkeep'], E7: ['cutkeep', 'jihaio'] };
const out = ['dial\tpersona\tscene\tkey\tno\ttext'];
const DIALS = ['std'].concat(Object.keys(W).filter(d => d !== 'std').sort());
let n = 0;
DIALS.forEach(d => Object.keys(W[d] || {}).sort().forEach(p => Object.keys(MAP).forEach(s => MAP[s].forEach(k => {
  const v = (W[d][p] || {})[k] || ((W.std[p] || {})[k]); if (!v) return;
  (Array.isArray(v) ? v : [v]).forEach((t, i) => { out.push([d, p, s, k, i + 1, String(t).replace(/\t/g, ' ')].join('\t')); n++; });
}))));
fs.writeFileSync(path.join(__dirname, 'shin.tsv'), out.join('\n') + '\n', 'utf8');
console.log('shin ' + n + '行・方言 ' + DIALS.length);
