#!/usr/bin/env node
/* 枠 555（2026-12-08）：判定の言葉の声の読み違い（物差し tools/voice-yomi-gate.js で雲の kana 全件から拾った 450本・reports/w555-yomi-kouho.tsv）を直す。
   voice-yomi-fix.json に読みの直しを足し（字は変えない・声に渡す読みだけ）、同じ直しを、物差しが拾った名の声の名簿の読みの欄
   （voice-plan/dial.txt・parts.txt・voice-advice-dial.txt・voice-advice.txt）へ当て、読みが変わって直下に声がある物を voice-plan/redo.txt に入れる
   （雲の voice-m4a kind=dial が作り直す）。読み違い以外の声は作り直さない。
   使い方（リポジトリ直下）: node tools/w555-plan.js [--dry]
   ＊小さいャュョを大きく読む 64本は入れない（548 で辞書にジキョクを入れても雲のカナは変わらなかったので、片仮名に替えて直る見込みが立たない）。 */
'use strict';
const fs = require('fs');
const DRY = process.argv.includes('--dry');
const K = '(?<![一-龯々])';
const ADD = [
  ['(?<!暗)槓し', 'カンし'],
  ['槓っ', 'カンっ'],
  [K + 'お引き', 'おヒキ'],
  [K + '引き', 'ヒキ'],
  [K + '引い', 'ヒイ'],
  ['戦が', 'イクサが'],
  ['(?<=[しきせ])所', 'ドコロ'],
  ['お守り', 'おマモリ'],
  [K + '攻め', 'セメ'],
  ['二五八', 'ニーウーパー'],
  ['喧嘩', 'ケンカ'],
  ['清老頭', 'チンロウトウ']
];
const FIX = JSON.parse(fs.readFileSync('voice-yomi-fix.json', 'utf8'));
const have = new Set(FIX.map(p => p[0]));
const added = ADD.filter(p => !have.has(p[0]));
const RX = ADD.map(p => [new RegExp(p[0], 'g'), p[1]]);
const fixRead = (s) => RX.reduce((t, [r, v]) => t.replace(r, v), s);
const NL = /\r?\n/;
const TAB = String.fromCharCode(9);
const stemOf = (n) => n.replace(/[.]wav[.]wav$/, '');
// 物差しが拾った名だけに当てる（読み違い以外の声は作り直さない・枠の「やらない事」）
const PICK = new Set(fs.readFileSync('reports/w555-yomi-kouho.tsv', 'utf8').split(NL).filter(l => l && l[0] !== '#').map(l => stemOf(l.split(TAB)[0])));
const redo = new Map();
const stat = {};
for (const f of ['voice-plan/dial.txt', 'voice-plan/parts.txt', 'voice-advice-dial.txt', 'voice-advice.txt']) {
  if (!fs.existsSync(f)) continue;
  const src = fs.readFileSync(f, 'utf8'); const eol = /\r\n/.test(src) ? '\r\n' : '\n';
  let n = 0;
  const out = src.split(NL).map(l => {
    if (!l || l[0] === '#' || !l.includes(TAB)) return l;
    const c = l.split(TAB);
    if (!PICK.has(stemOf(c[0]))) return l;
    const nr = fixRead(c[1]);
    if (nr === c[1]) return l;
    n++; c[1] = nr;
    if (f.startsWith('voice-plan/') && fs.existsSync(stemOf(c[0]) + '.m4a')) redo.set(c[0], nr);
    return c.join(TAB);
  }).join(eol);
  stat[f] = n;
  if (!DRY) fs.writeFileSync(f, out);
}
if (!DRY) {
  // 足した物は表の後ろに置く（前の細かい決めが先に効き、名簿の読みへ後から当てたのと同じ順になる）
  fs.writeFileSync('voice-yomi-fix.json', JSON.stringify(FIX.concat(added)));
  fs.writeFileSync('voice-plan/redo.txt', [...redo].map(([n, t]) => n + TAB + t).join('\n') + (redo.size ? '\n' : ''));
}
console.log(JSON.stringify({ picked: PICK.size, added: added.length, table: FIX.length + added.length, changed: stat, redo: redo.size, dry: DRY }));
