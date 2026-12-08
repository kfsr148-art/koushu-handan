#!/usr/bin/env node
/* 枠 556（2026-12-09）：小さいャュョを大きく読む 64本（reports/w556-yoon64.tsv）と、片仮名の語の読み違い 21本（スーシー→スウスィイ・reports/w556-kata-kouho.tsv）を直す。
   w555-plan.js と同じ形：voice-yomi-fix.json に読みの直しを足し（字は変えない・声に渡す読みだけ）、拾った名の声の名簿の読みの欄
   （voice-plan/dial.txt・parts.txt・kana-extra.txt・voice-advice-dial.txt・voice-advice.txt）へ当て、読みが変わって直下に声がある物を voice-plan/redo.txt に入れる。
   小さいャュョは、小書きの字の手前で平仮名と片仮名を切り替えて、エンジンの語の切れ目（ぐび|ょん）を防ぐ（hataraki-2 の見立て）。効くかは雲の kind=kana で確かめる。
   使い方（リポジトリ直下）: node tools/w556-plan.js [--dry] */
'use strict';
const fs = require('fs');
const DRY = process.argv.includes('--dry');
const ADD = [
  ['ぐびょん', 'グびょん'],
  ['押しゅ', 'おシュ'],
  ['流しゅ', 'ながシュ'],
  ['プリュダンス', 'ぷリュダンス'],
  ['だびょんより', 'だビョンより'],
  ['(?<=、)だびょん(?=。)', 'だビョン'],
  ['待ちゅ', 'まチュ'],
  ['べんじゅ', 'ベンじゅ'],
  ['ちたちゅめ', 'ちたチュめ'],
  ['穿ちゅ', 'うがチュ'],
  ['オロシゅ', 'オロシュ'],
  ['ぷりゅだんしゅ', 'ぷリュダンシュ'],
  ['ぷらしゅの', 'ぷらシュの'],
  ['てらしゅしぇき', 'てらシュしぇき'],
  ['じきゅー', 'じキュー'],
  ['かわしゅ', 'かわシュ'],
  ['いたちまちゅ', 'いたちまチュ'],
  ['^まんじゅ$', 'マンじゅ'],
  ['スーシー', 'すーしー']
];
const FIX = JSON.parse(fs.readFileSync('voice-yomi-fix.json', 'utf8'));
const have = new Set(FIX.map(p => p[0]));
const added = ADD.filter(p => !have.has(p[0]));
const RX = ADD.map(p => [new RegExp(p[0], 'g'), p[1]]);
const fixRead = (s) => RX.reduce((t, [r, v]) => t.replace(r, () => v), s);
const NL = /\r?\n/;
const TAB = String.fromCharCode(9);
const stemOf = (n) => n.replace(/[.](wav[.]wav|m4a)$/, '');
const pickOf = (f) => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(NL).filter(l => l && l[0] !== '#').map(l => stemOf(l.split(TAB)[0])) : [];
// 拾った名だけに当てる（読み違い以外の声は作り直さない・枠の「やらない事」）
const PICK = new Set(pickOf('reports/w556-yoon64.tsv').concat(pickOf('reports/w556-kata-kouho.tsv')).concat(pickOf('reports/w556-gate-extra.tsv')));   // gate-extra＝表を足した後に物差しが拾った追い（待ちゅ→マチチュ 等）
const redo = new Map(fs.existsSync('voice-plan/redo.txt') ? fs.readFileSync('voice-plan/redo.txt', 'utf8').split(NL).filter(Boolean).map(l => l.split(TAB)) : []);   // 前の回の作り直しの名簿に足す
const stat = {};
for (const f of ['voice-plan/dial.txt', 'voice-plan/parts.txt', 'voice-plan/kana-extra.txt', 'voice-advice-dial.txt', 'voice-advice.txt']) {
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
const left = [...PICK].filter(p => ![...redo.keys()].some(k => stemOf(k) === p));
if (!DRY) {
  fs.writeFileSync('voice-yomi-fix.json', JSON.stringify(FIX.concat(added)));
  fs.writeFileSync('voice-plan/redo.txt', [...redo].map(([n, t]) => n + TAB + t).join('\n') + (redo.size ? '\n' : ''));
}
console.log(JSON.stringify({ picked: PICK.size, added: added.length, table: FIX.length + added.length, changed: stat, redo: redo.size, notChanged: left.length, notChangedEx: left.slice(0, 8), dry: DRY }));
