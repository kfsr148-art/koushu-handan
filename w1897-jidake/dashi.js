#!/usr/bin/env node
// dashi.js — 紙 1897：決めの書きの箇条（「- 」「* 」「1. 」で始まる行）を一行ずつ抜いて gyou.tsv に出す（読むだけ・元は変えない）。
//   node w1897-jidake/dashi.js <倉の道> <出し先>
//   抜く所：CLAUDE.md・.claude/rules/*.md・.claude/skills/*/SKILL.md。frontmatter（--- の間）とコードの囲い（```）の中は抜かない。
//   列：番号・ファイル・行・字（タブと改行は空白へ）
'use strict';
const fs = require('fs'), path = require('path');
const root = process.argv[2], out = process.argv[3];
if (!root || !out) { console.error('使い方：node dashi.js <倉の道> <出し先>'); process.exit(2); }
const files = ['CLAUDE.md'];
for (const f of fs.readdirSync(path.join(root, '.claude/rules')).sort()) if (f.endsWith('.md')) files.push('.claude/rules/' + f);
for (const d of fs.readdirSync(path.join(root, '.claude/skills')).sort()) {
  const p = '.claude/skills/' + d + '/SKILL.md';
  if (fs.existsSync(path.join(root, p))) files.push(p);
}
const rows = ['番号\tファイル\t行\t字'];
let n = 0;
for (const f of files) {
  const lines = fs.readFileSync(path.join(root, f), 'utf8').split(/\r?\n/);
  let fm = lines[0] === '---', fence = false;
  lines.forEach((l, i) => {
    if (fm) { if (i > 0 && l === '---') fm = false; return; }
    if (/^\s*```/.test(l)) { fence = !fence; return; }
    if (fence) return;
    if (/^\s*([-*]|[0-9]+[.)])\s+/.test(l)) rows.push('G' + String(++n).padStart(3, '0') + '\t' + f + '\t' + (i + 1) + '\t' + l.trim().replace(/\t/g, ' '));
  });
}
fs.writeFileSync(out, rows.join('\n') + '\n');
console.log('箇条 ' + n + ' 行・ファイル ' + files.length + ' 本 → ' + out);
