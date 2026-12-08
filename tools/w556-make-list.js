#!/usr/bin/env node
/* 枠 556 一の前半：今使う声（voice-used.txt）のうち、voice-plan/dial.txt・parts.txt に字（読み）が無く、
   カナの台帳 reports/voice-kana.tsv にも無い名を数え、声に渡す字を voice-advice-dial.txt・voice-advice.txt から拾う。
   出す物：reports/w556-305-ji.tsv（名<TAB>字<TAB>どこから）
   --plan <道> を付けると、voice-m4a.js の kind=kana が読める形（名.wav.wav<TAB>字）の名簿も書く（置く場所は窓が決める）。
   使い方（リポジトリ直下）: node tools/w556-make-list.js [--plan voice-plan/kana-extra.txt] */
'use strict';
const fs = require('fs');
const TAB = String.fromCharCode(9), NL = /\r?\n/;
const st = n => n.trim().replace(/[.]wav[.]wav$/, '').replace(/[.]m4a$/, '');
const rows = f => fs.readFileSync(f, 'utf8').split(NL).filter(l => l && l[0] !== '#').map(l => l.split(TAB));
const used = fs.readFileSync('voice-used.txt', 'utf8').split(NL).map(st).filter(Boolean);
const plan = new Set();
for (const f of ['voice-plan/dial.txt', 'voice-plan/parts.txt']) rows(f).forEach(c => { if (c[1]) plan.add(st(c[0])); });
const kana = new Set(rows('reports/voice-kana.tsv').map(c => st(c[0])));
const src = new Map();   // 名 → [字, どこから]（先に見つけた方）
for (const f of ['voice-advice-dial.txt', 'voice-advice.txt']) rows(f).forEach(c => { const n = st(c[0]); if (c[1] && !src.has(n)) src.set(n, [c[1], f]); });
const miss = used.filter(n => !plan.has(n) && !kana.has(n));
const out = [], none = [];
miss.forEach(n => { const s = src.get(n); if (s) out.push([n, s[0].replace(/[\t\r\n]/g, ' '), s[1]]); else none.push(n); });
fs.writeFileSync('reports/w556-305-ji.tsv', '# 枠 556 一の前半：今使う声のうち dial/parts の名簿にも カナの台帳にも無い名。名<TAB>声に渡す字<TAB>どこから（tools/w556-make-list.js が作る）\n' + out.map(r => r.join(TAB)).join('\n') + '\n');
const pi = process.argv.indexOf('--plan');
if (pi > 0 && process.argv[pi + 1]) fs.writeFileSync(process.argv[pi + 1], '# 枠 556：dial/parts に無い今使う声の名簿（kind=kana で読む）。名<TAB>読み。tools/w556-make-list.js が作る\n' + out.map(r => r[0] + '.wav.wav' + TAB + r[1]).join('\n') + '\n');
const by = {}; out.forEach(r => { by[r[2]] = (by[r[2]] || 0) + 1; });
console.log(JSON.stringify({ miss: miss.length, found: out.length, none: none.length, noneEx: none.slice(0, 5), by }));
