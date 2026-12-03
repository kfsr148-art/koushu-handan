#!/usr/bin/env node
// 枠 四百七十七 段四：書いた助言の文の表（ADV_W477）と、文の中に書いた麻雀の言葉の番号（ADV_W477_WORDS）を組む。
//   使い方： node tools/w477-build-table.js [--apply]
//   読む物： reports/y1203-w477-std.json（標準）・reports/y1203-w477-dia-<方言>.json（方言8つ）
//            上書き（鍵＝file・personaKey・side・scene・variant）： reports/y1203-w481-text.json・y1203-w483-text.json・y1203-w483-yakuman-text.json（無ければ飛ばす）
//   出す物： 一行の `const ADV_W477 = {...};`（方言→人格→場面→[案1,案2]。標準は 'std'）と一行の `const ADV_W477_WORDS = {...};`（同じ並び→[[案1の語],[案2の語]]）
//            ADV_W477_WORDS の語の番号は、本体の ADV_WORDS（百語の表）の語の名が文の中にそのまま在る物（麻雀の言葉の行で同じ語を重ねないため）。
//   --apply： koushu-handan.html の ADV_W477 の二行を置き換える（無ければ ADV_TEXT の行の後ろに入れる）。何度回してもよい。
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const REP = path.join(ROOT, 'reports');
const BODY = path.join(ROOT, 'koushu-handan.html');
const DIALS = ['miyazaki', 'hakata', 'osaka', 'kyoto', 'aomori', 'okinawa', 'bushi', 'yoji'];
const OVERRIDES = ['y1203-w481-text.json', 'y1203-w483-text.json', 'y1203-w483-yakuman-text.json'];
const apply = process.argv.includes('--apply');

const readJson = f => JSON.parse(fs.readFileSync(path.join(REP, f), 'utf8'));
const key = (file, pk, side, scene, v) => [file, pk, side, scene, v].join('|');

/* 元の表：標準と方言8つ */
const rows = new Map();   // 鍵 -> {file, pk, side, scene, v, text}
function addRows(file, arr) {
  arr.forEach(r => {
    const k = key(file, r.personaKey, r.side, r.scene, r.variant);
    rows.set(k, { file: file, pk: r.personaKey, side: r.side, scene: r.scene, v: r.variant, text: r.text });
  });
}
addRows('std', readJson('y1203-w477-std.json'));
DIALS.forEach(d => addRows(d, readJson('y1203-w477-dia-' + d + '.json')));
const baseN = rows.size;

/* 上書き */
let ovN = 0, ovNew = 0;
OVERRIDES.forEach(f => {
  const p = path.join(REP, f);
  if (!fs.existsSync(p)) { console.log('note: ' + f + ' が無いので飛ばした'); return; }
  readJson(f).forEach(r => {
    const k = key(r.file, r.personaKey, r.side, r.scene, r.variant);
    if (!rows.has(k)) ovNew++;
    rows.set(k, { file: r.file, pk: r.personaKey, side: r.side, scene: r.scene, v: r.variant, text: r.text });
    ovN++;
  });
  console.log('上書き ' + f);
});

/* 本体の百語の表（ADV_WORDS）から語の名を取る */
const body = fs.readFileSync(BODY, 'utf8');
const wm = /^const ADV_WORDS = (\[.*\]);/m.exec(body);
if (!wm) { console.error('ADV_WORDS が本体に見つからない'); process.exit(2); }
const WORDS = JSON.parse(wm[1]).map(x => ({ id: x[0], name: x[3] }));
const wordsIn = t => WORDS.filter(w => w.name && t.indexOf(w.name) >= 0).map(w => w.id);

/* 組む：方言→人格→場面→[案1,案2] */
const T = {}, W = {};
let bad = 0;
rows.forEach(r => {
  if (r.v !== 1 && r.v !== 2) { bad++; return; }
  const sc = r.scene;
  T[r.file] = T[r.file] || {}; W[r.file] = W[r.file] || {};
  T[r.file][r.pk] = T[r.file][r.pk] || {}; W[r.file][r.pk] = W[r.file][r.pk] || {};
  T[r.file][r.pk][sc] = T[r.file][r.pk][sc] || ['', ''];
  W[r.file][r.pk][sc] = W[r.file][r.pk][sc] || [[], []];
  T[r.file][r.pk][sc][r.v - 1] = r.text;
  W[r.file][r.pk][sc][r.v - 1] = wordsIn(r.text);
});
/* 欠け（案が一つしか無い）を数える */
let holes = 0;
Object.keys(T).forEach(d => Object.keys(T[d]).forEach(p => Object.keys(T[d][p]).forEach(s => { T[d][p][s].forEach(x => { if (!x) holes++; }); })));
/* 場面の並びを揃える（出力を毎回同じにする） */
const sortObj = o => { const n = {}; Object.keys(o).sort().forEach(k => { n[k] = (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) ? sortObj(o[k]) : o[k]; }); return n; };
const lineT = '  const ADV_W477 = ' + JSON.stringify(sortObj(T)) + ';';
const lineW = '  const ADV_W477_WORDS = ' + JSON.stringify(sortObj(W)) + ';';

console.log('元の行 ' + baseN + '・上書き ' + ovN + '（新しい鍵 ' + ovNew + '）・全部 ' + rows.size + '・欠けた案 ' + holes + '・番号の外れ ' + bad);
console.log('方言 ' + Object.keys(T).length + '・表の大きさ ' + Buffer.byteLength(lineT) + ' バイト・語の表 ' + Buffer.byteLength(lineW) + ' バイト');

if (!apply) { console.log('（試し。--apply で本体へ入れる）'); process.exit(0); }

const eol = body.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
const lines = body.split(eol);
const iT = lines.findIndex(l => l.startsWith('  const ADV_W477 = '));
const iW = lines.findIndex(l => l.startsWith('  const ADV_W477_WORDS = '));
if (iT >= 0 && iW >= 0) {
  lines[iT] = lineT; lines[iW] = lineW;
  console.log('本体の ADV_W477 の二行を置き換えた（' + (iT + 1) + '・' + (iW + 1) + '行目）');
} else if (iT < 0 && iW < 0) {
  const iA = lines.findIndex(l => l.startsWith('  const ADV_TEXT = '));
  if (iA < 0) { console.error('ADV_TEXT の行が見つからない'); process.exit(2); }
  lines.splice(iA + 1, 0, lineT, lineW);
  console.log('ADV_TEXT の行（' + (iA + 1) + '行目）の後ろに二行を入れた');
} else { console.error('ADV_W477 の二行の片方しか無い'); process.exit(2); }
fs.writeFileSync(BODY, lines.join(eol));
