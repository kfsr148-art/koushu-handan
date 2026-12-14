#!/usr/bin/env node
/* w706-kazoe-onaji.js — 枠 706：全部の人格×全部の方言で「方言どうし同じ字になる文」を数える（済みの条件は 0）。読むだけ。
   使い方： node tools/w706-kazoe-onaji.js [本体の html]      （リポジトリ直下で。数秒。既定は koushu-handan.html）
   見る表（本体の中の）：
     一 ADV_W477（書いた助言の文）：方言→人格→場面→[案1,案2]。同じ人格・場面・案で、方言8つ（宮崎・博多・大阪・京都・青森・沖縄・武士・幼児）のうち二つ以上が同じ字で、かつ標準の字とは違う物を数える
     二 TONE_WORDS×DIALECT_WORDS（判定の一言）：方言ごとの全部の葉（v と byTone の人格7つ）。tools/w520-same.js は DW[方言][人格].v という道を読んでいて何も見ていなかったので、道を直して数える（4字未満の短い字は数えない）
   出す物： reports/w706-kazoe-onaji.tsv（同じ字の組の一覧。0 件なら見出しだけ）／標準出力に「何枠を見て何件」。
   数えていない物：ADV_OMO（引き出し）・ADV_DIALECT・ADV_WORDS（麻雀の言葉の題）は方言ごとの字を持たないか別の道なので見ていない。 */
'use strict';
const fs = require('fs');
const L = require('./w706-kazoe-lib.js');
const html = fs.readFileSync(process.argv[2] || L.HTML, 'utf8');
const T = [['表', '人格', '場所', '同じ字の方言', '字']];
/* 一 ADV_W477 */
const w = L.loadW477(html); const ds = L.DIALS.filter(d => d !== 'std' && w[d]);
let slots = 0, same1 = 0; const per = {};
Object.keys(L.PERSONA_JA).forEach(p => {
  const scenes = Object.keys((w.std || {})[p] || {});
  scenes.forEach(s => [0, 1].forEach(k => {
    const base = ((w.std[p] || {})[s] || [])[k]; const m = {}; slots++;
    ds.forEach(d => { const t = ((w[d][p] || {})[s] || [])[k]; if (t && t !== base) (m[t] = m[t] || []).push(d); });
    Object.keys(m).forEach(t => { if (m[t].length > 1) { same1++; per[p] = (per[p] || 0) + 1; T.push(['ADV_W477', L.PERSONA_JA[p], s + ' 案' + (k + 1), m[t].map(d => L.DIAL_JA[d]).join('・'), t]); } });
  }));
});
/* 二 TONE_WORDS×DIALECT_WORDS（w520-same.js と同じ） */
const obj = name => { const a = html.indexOf('const ' + name + ' = {'); let dp = 0, i = html.indexOf('{', a); for (; i < html.length; i++) { if (html[i] === '{') dp++; else if (html[i] === '}') { dp--; if (!dp) break; } } return Function('return ' + html.slice(html.indexOf('{', a), i + 1))(); };
const TW = obj('TONE_WORDS'), DW = obj('DIALECT_WORDS');
const leaves = (o, p, out) => { if (typeof o === 'string') { out[p] = o; return out; } if (Array.isArray(o)) { o.forEach((x, j) => leaves(x, p + '[' + j + ']', out)); return out; } if (o && typeof o === 'object') { for (const k in o) leaves(o[k], p ? p + '.' + k : k, out); } return out; };
/* DIALECT_WORDS[方言] は v（人格に依らない一言）と byTone[人格]（人格ごとの一言）を持つ（w520-same.js は DW[方言][人格].v を見ていて、何も見ない＝いつも0になっていた）。
   葉の道（v.a・byTone.butler.v.a[0] など）が同じで、二つ以上の方言が同じ字、かつ標準（TONE_WORDS）のどの字とも違う物を数える */
const dk = Object.keys(DW); let leafN = 0, same2 = 0; const stdSet = new Set(); Object.keys(TW).forEach(pk => Object.values(leaves(TW[pk], '', {})).forEach(x => stdSet.add(x)));
const LV = {}; dk.forEach(d => { LV[d] = leaves(DW[d], '', {}); }); const paths = new Set(); dk.forEach(d => Object.keys(LV[d]).forEach(x => paths.add(x)));
paths.forEach(p => { const m = {}; dk.forEach(d => { const t = LV[d][p]; if (t) leafN++; if (t && !stdSet.has(t) && t.length >= 4) (m[t] = m[t] || []).push(d); }); for (const t in m) if (m[t].length > 1) { same2++; const mm = /^byTone\.([a-z]+)\./.exec(p); T.push(['判定の一言', mm ? (L.PERSONA_JA[mm[1]] || mm[1]) : '（共通）', p, m[t].map(d => L.DIAL_JA[d] || d).join('・'), t]); } });
fs.writeFileSync(L.outPath('w706-kazoe-onaji.tsv'), L.tsv(T), 'utf8');
console.log('一 ADV_W477：人格7×場面×案2＝' + slots + '枠 × 方言' + ds.length + '（' + ds.map(d => L.DIAL_JA[d]).join('・') + '）を見て、方言どうし同じ字の組 ' + same1 + ' 件' + (same1 ? ' ' + JSON.stringify(per) : ''));
console.log('二 判定の一言（TONE_WORDS×DIALECT_WORDS）：人格' + Object.keys(TW).length + '・方言' + dk.length + '・方言の文の枠 ' + leafN + ' 枠（道の数 ' + paths.size + '×方言）を見て、方言どうし同じ字の組 ' + same2 + ' 件');
console.log('合わせて ' + (same1 + same2) + ' 件（済みの条件は 0）→ reports/w706-kazoe-onaji.tsv');
