#!/usr/bin/env node
/* w706-kazoe-hyaku.js — 枠 706（#43）：場面×人格×方言の文が何件か／100語に届かない組がどれかを、正式に数える。読むだけ。
   使い方： node tools/w706-kazoe-hyaku.js [--list]      （リポジトリ直下で。数秒）
   読む物： koushu-handan.html の ADV_W477（文）／reports/y1201-w456-<人格>.json（人格の語 837）／reports/y1202-w461-<方言>.json（方言の語 883）
   出す物： reports/w706-kazoe-hyaku.tsv（組＝方言9×人格7 の63行：文の数・人格の語・方言の語・掛け合わせの語・文に入った語・100語に届くか）
   「組」：方言（標準を含む9）×人格（7）の63通り。標準の7組は人格の語だけ、方言の56組は人格の語＋方言の語（12-03 の決め：新しく集め直さず、今ある語の掛け合わせで済とする）。
   「100語に届く」を三通りで数える：
     ア 語の表の数（人格の語＋方言の語。重なりは数えない）が 100 以上
     イ 方言の語・人格の語それぞれが単独で 100 以上（人格7＝108〜134／方言8＝100〜123）
     ウ その組の文（96文）に字がそのまま入った語の数が 100 以上（括弧の読み添えを外し「/」で割った形。3字未満の形は偶然の一致を避けて数えない。活用・言い換えは拾わない＝少なめに出る）
   場面の数：ADV_W477 の場面の鍵（48）×案2＝一人の一方言の文が96。 */
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./w706-kazoe-lib.js');
const rows = L.rowsOf(L.loadW477());
const P = Object.keys(L.PERSONA_JA), D = L.DIALS;
function words(file) { const j = JSON.parse(fs.readFileSync(path.join(L.ROOT, 'reports', file), 'utf8')); return (j.entries || []).map(e => e.word); }
const forms = w => String(w).replace(/（[^）]*）/g, '').split('／').map(s => s.trim()).filter(s => s.length >= 3);
const W456 = {}, W461 = {};
P.forEach(p => { W456[p] = words('y1201-w456-' + p + '.json'); });
D.filter(d => d !== 'std').forEach(d => { W461[d] = words('y1202-w461-' + d + '.json'); });
const scenes = new Set(rows.map(r => r.scene));
const T = [['方言', '人格', '文の数', '場面の数', '人格の語（456）', '方言の語（461）', '語の表の計（ア）', '単独で100以上（イ）', '文に入った人格の語', '文に入った方言の語', '文に入った語の計（ウ）', 'アに届く', 'イに届く', 'ウに届く']];
const short = { ア: [], イ: [], ウ: [] }; const cnt = {};
D.forEach(d => P.forEach(p => {
  const rs = rows.filter(r => r.dial === d && r.persona === p); const txt = rs.map(r => r.text).join('\n');
  const a = W456[p], b = d === 'std' ? [] : W461[d];
  const inTxt = ws => new Set(ws.filter(w => forms(w).some(f => txt.indexOf(f) >= 0))).size;
  const ia = inTxt(a), ib = inTxt(b);
  const A = a.length + b.length, I = a.length >= 100 && (d === 'std' || b.length >= 100), U = ia + ib;
  T.push([L.DIAL_JA[d], L.PERSONA_JA[p], rs.length, new Set(rs.map(r => r.scene)).size, a.length, d === 'std' ? '-' : b.length, A, I ? '○' : '×', ia, d === 'std' ? '-' : ib, U, A >= 100 ? '○' : '×', I ? '○' : '×', U >= 100 ? '○' : '×']);
  const nm = L.DIAL_JA[d] + '×' + L.PERSONA_JA[p];
  if (A < 100) short.ア.push(nm); if (!I) short.イ.push(nm); if (U < 100) short.ウ.push(nm);
  cnt[d] = (cnt[d] || 0) + rs.length;
}));
fs.writeFileSync(L.outPath('w706-kazoe-hyaku.tsv'), L.tsv(T), 'utf8');
const total = rows.length;
console.log('文：場面の鍵 ' + scenes.size + ' × 人格 ' + P.length + ' × 方言 ' + D.length + '（標準＋8） × 案2 ＝ ' + total + '文（一方言 ' + cnt.std + '・一人の一方言 ' + cnt.std / P.length + '）');
console.log('語の表：人格 ' + P.map(p => L.PERSONA_JA[p] + W456[p].length).join('・') + '（計 ' + P.reduce((s, p) => s + W456[p].length, 0) + '）／方言 ' + Object.keys(W461).map(d => L.DIAL_JA[d] + W461[d].length).join('・') + '（計 ' + Object.keys(W461).reduce((s, d) => s + W461[d].length, 0) + '）');
console.log('組 ' + (T.length - 1) + '（標準7＋方言56）で 100語に届かない組：ア（語の表の計）' + short.ア.length + '／イ（人格・方言それぞれ単独）' + short.イ.length + '／ウ（文に字がそのまま入った語）' + short.ウ.length + '（最大 ' + Math.max.apply(null, T.slice(1).map(r => r[10])) + '語）');
if (short.イ.length) console.log('  イで届かない：' + short.イ.join('・'));
if (process.argv.includes('--list')) { console.log('  ウで届かない（先頭20）：' + short.ウ.slice(0, 20).join('・')); }
console.log('→ reports/w706-kazoe-hyaku.tsv');
