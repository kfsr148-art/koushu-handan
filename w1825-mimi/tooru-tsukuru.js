#!/usr/bin/env node
/* w1825-mimi/tooru-tsukuru.js — 紙 1825 の 1・2：通った行だけの表 tooru.tsv を作る
   元：w1813-mimi/shiage-gyou.tsv（1,134 行）と、九枚の返り（紙 1815〜1823）の表で「落ちる」の行の印 ochi.txt（ochi-hiroi.js が拾った物・45 行）。
   出す欄：persona・dial・scene・no・kae（替／固）・text（字・一字も変えない）・kana（声に渡すかな・w1813 の物のまま）・
           pai（固の行だけ：焼き込みの牌の符号。その場面の切る牌＝エは残す牌が同じ時だけ使える。替の行は空）・
           tmpl（［牌］を {cut}（エは {keep}）にした字。本体の advWSegs と同じ切り方で割る元）
   見る数：落ちた数の足し算＝表から抜けた数／63 人×六場面のどれも 0 行にならない（替の行だけでも見る）。
   使い方：node w1825-mimi/tooru-tsukuru.js          … tooru.tsv を書き、数を出す
           node w1825-mimi/tooru-tsukuru.js --check  … 書かずに、今の tooru.tsv が作り直した物と同じかを見る（違えば終了 1） */
'use strict';
const fs = require('fs'), path = require('path');
const D = __dirname, SRC = path.join(D, '..', 'w1813-mimi', 'shiage-gyou.tsv');
const KEKKA = { std: 9, osaka: 8, kyoto: 3, hakata: 7, miyazaki: 3, aomori: 3, okinawa: 3, bushi: 4, yoji: 5 };   // 九枚の返りの本文に書かれた「落ちた数」（紙 1815〜1823）
const CODE = { '東': 'E', '南': 'S', '西': 'W', '北': 'N', '白': 'P', '發': 'F', '中': 'C' };
const KAN = ['一', '二', '三', '四', '五', '六', '七', '八', '九'], SUIT = { '萬': 'm', '筒': 'p', '索': 's' };
function code(nm) { if (CODE[nm]) { return CODE[nm]; } const i = KAN.indexOf(nm.charAt(0)), s = SUIT[nm.charAt(1)]; return (nm.length === 2 && i >= 0 && s) ? s + (i + 1) : ''; }
const L = fs.readFileSync(SRC, 'utf8').split(/\r?\n/).filter(Boolean);
const head = L.shift().split('\t'), ix = k => head.indexOf(k);
const iP = ix('persona'), iD = ix('dial'), iS = ix('scene'), iN = ix('no'), iK = ix('kae'), iT = ix('text'), iA = ix('kana');
const ochi = new Set(fs.readFileSync(path.join(D, 'ochi.txt'), 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean));
const out = [['persona', 'dial', 'scene', 'no', 'kae', 'text', 'kana', 'pai', 'tmpl'].join('\t')];
const seenId = new Set(), cnt = {}, cntKae = {}, bad = [];
let drop = 0; const dropBy = {};
L.forEach(l => {
  const c = l.split('\t'), id = c[iD] + '-' + c[iS] + '-' + c[iP] + '-' + c[iN];
  seenId.add(id);
  const key = c[iD] + '|' + c[iP] + '|' + c[iS];
  cnt[key] = cnt[key] || 0; cntKae[key] = cntKae[key] || 0;
  if (ochi.has(id)) { drop++; dropBy[c[iD]] = (dropBy[c[iD]] || 0) + 1; return; }
  const t = c[iT], m = t.match(/［([^］]*)］/g) || [];
  if (m.length !== 1) { bad.push(id + ' ［］が ' + m.length + ' 個'); return; }
  const nm = m[0].slice(1, -1), cd = code(nm);
  if (!cd) { bad.push(id + ' 牌の名が読めない ' + nm); return; }
  const tmpl = t.replace(/［[^］]*］/, c[iS] === 'エ' ? '{keep}' : '{cut}');
  out.push([c[iP], c[iD], c[iS], c[iN], c[iK], t, c[iA], c[iK] === '固' ? cd : '', tmpl].join('\t'));
  cnt[key]++; if (c[iK] === '替') { cntKae[key]++; }
});
const lackId = [...ochi].filter(x => !seenId.has(x));
const sumK = Object.values(KEKKA).reduce((a, b) => a + b, 0);
const zero = Object.keys(cnt).filter(k => !cnt[k]), zeroKae = Object.keys(cntKae).filter(k => !cntKae[k]);
const people = new Set(Object.keys(cnt).map(k => k.split('|').slice(0, 2).join('|')));
const txt = out.join('\n') + '\n', dst = path.join(D, 'tooru.tsv');
console.log('元 ' + L.length + ' 行／落ちた印 ' + ochi.size + '（表に無い印 ' + lackId.length + '）／返りの本文の足し算 ' + sumK + '／表から抜けた ' + drop + '／通った ' + (out.length - 1) + ' 行（読めない ' + bad.length + '）');
console.log('方言ごとの抜け ' + JSON.stringify(dropBy) + '／返りの本文 ' + JSON.stringify(KEKKA));
console.log('人 ' + people.size + '×六場面＝' + Object.keys(cnt).length + ' 組／0 行の組 ' + zero.length + '／替の行が 0 の組 ' + zeroKae.length + (zeroKae.length ? '（' + zeroKae.join(' ') + '）' : ''));
bad.forEach(b => console.log('  読めない：' + b));
const okNum = drop === sumK && lackId.length === 0 && Object.keys(KEKKA).every(k => (dropBy[k] || 0) === KEKKA[k]) && zero.length === 0 && bad.length === 0;
if (process.argv.includes('--check')) { const same = fs.existsSync(dst) && fs.readFileSync(dst, 'utf8') === txt; console.log(same ? '今の tooru.tsv と同じ' : 'tooru.tsv が作り直した物と違う'); process.exit(same && okNum ? 0 : 1); }
fs.writeFileSync(dst, txt);
console.log('→ ' + path.relative(path.join(D, '..'), dst) + (okNum ? '（数が合った）' : '（数が合わない）'));
process.exit(okNum ? 0 : 1);
