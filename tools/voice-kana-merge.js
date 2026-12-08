#!/usr/bin/env node
/* 枠 555（2026-12-08）：声のカナの台帳 reports/voice-kana.tsv（名<TAB>声に渡した読みの字<TAB>VOICEVOX のカナ）に、作った声のカナ（kana-made-s*.tsv）を名で差し替え・書き足す。
   雲の check.yml（声の漏れの std の段）が、この台帳を tools/voice-yomi-gate.js に掛け、読み違い1本で配信を止める（VOICEVOX は check.yml に無いので、カナは声を作った時の物を貯めておく）。
   使い方: node tools/voice-kana-merge.js <台帳> <kana-made の tsv> [...]  */
'use strict';
const fs = require('fs');
const [led, ...src] = process.argv.slice(2);
if (!led || !src.length) { console.error('使い方: node tools/voice-kana-merge.js <台帳> <kana の tsv> [...]'); process.exit(2); }
const NL = /\r?\n/; const TAB = String.fromCharCode(9);
const key = (n) => n.replace(/[.](wav[.]wav|m4a)$/, '');
const rows = new Map();
const head = [];
if (fs.existsSync(led)) fs.readFileSync(led, 'utf8').split(NL).forEach(l => { if (!l) return; if (l[0] === '#') { head.push(l); return; } rows.set(key(l.split(TAB)[0]), l); });
let put = 0, add = 0;
for (const f of src) {
  if (!fs.existsSync(f)) continue;
  fs.readFileSync(f, 'utf8').split(NL).forEach(l => {
    if (!l || l[0] === '#') return; const c = l.split(TAB); if (c.length < 3 || !c[2]) return;
    const k = key(c[0]); if (rows.has(k)) put++; else add++; rows.set(k, c.slice(0, 3).join(TAB));
  });
}
if (!head.length) head.push('# 声のカナの台帳（枠 555）：名<TAB>声に渡した読みの字<TAB>VOICEVOX のカナ。雲の voice-m4a が声を作るたびに tools/voice-kana-merge.js で差し替える');
const out = head.concat([...rows.keys()].sort().map(k => rows.get(k)));
fs.writeFileSync(led, out.join('\n') + '\n');
console.log('声のカナの台帳 ' + rows.size + '行（差し替え ' + put + '・足した ' + add + '）');
