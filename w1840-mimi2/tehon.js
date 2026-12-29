#!/usr/bin/env node
/* tehon.js — 手本（紙 1840 の 8）の行が kaki-kata.md の決めに沿うかを数える。読むだけ・書くのは tehon.md だけ。
   見る物：型（kata.js の H／P／E）が一人の一場面で二度出ないか／型の寄り（今の 1,089 行と比べる）／
           役の名（キ＝平和）・攻め守りの言葉・牌の差し込みが一つ／長さ（本体の advEst と同じ式・40-advice-text.js.part:1653。
           牌は二字で数える）／たとえの句が今の耳打ち（tatoe.tsv）や手本の中で重ならないか。
   使い方：node w1840-mimi2/tehon.js [表.tsv]   … 既定は w1840-mimi2/tehon.tsv。決めに外れる行があれば exit 1 */
'use strict';
const fs = require('fs'), path = require('path');
const K = require('./kata.js');
const ROOT = path.resolve(__dirname, '..');
const F = path.resolve(process.argv[2] || path.join(__dirname, 'tehon.tsv'));
const read = f => { const L = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean); const H = L[0].split('\t'); return L.slice(1).map(l => { const c = l.split('\t'); const o = {}; H.forEach((h, i) => { o[h] = c[i]; }); return o; }); };
const rows = read(F);
const old = read(path.join(ROOT, 'w1825-mimi', 'tooru.tsv'));
const oldTatoe = new Set(read(path.join(__dirname, 'tatoe.tsv')).map(r => r.tatoe));
/* 手本と、ほかの紙が返した表（kaeri/*.tsv）のたとえも「もう使った物」に入れる（調べている表そのものは除く） */
const KD = path.join(__dirname, 'kaeri');
/* 手本をそのまま写した行（人・方言・場面・番・字が同じ）は、写し元と重なっても「重なり」に数えない（std の表は手本 60 行を写す・紙 1843） */
const rowKey = r => [r.persona, r.dial, r.scene, r.no, r.tmpl].join('|');
const copied = new Set(rows.map(rowKey));
[path.join(__dirname, 'tehon.tsv')].concat(fs.existsSync(KD) ? fs.readdirSync(KD).filter(f => /\.tsv$/.test(f)).map(f => path.join(KD, f)) : [])
  .filter(f => path.resolve(f) !== F).forEach(f => read(f).forEach(r => { if (r.tmpl && !copied.has(rowKey(r))) oldTatoe.add(K.tatoe(r.tmpl)); }));
const YAKU = { キ: /平和/, ケ: /役牌|対子/, コ: /染め|混一色|一色/, サ: /七対子|チートイ/, シ: /チャンタ/, ス: /役が無|役なし|役無し/, ソ: /対々|トイトイ/, タ: /タンヤオ/, テ: /小三元/, ツ: /国士/, チ: /九種九牌/, ト: /一向聴|イーシャンテン/ };
const SIDE_A = /攻め|攻め|押す|押し|押せ|押そ|行け|行く|いこう|進め|払|切れ|リーチ/;
const SIDE_D = /守|降り|引け|引く|退|下が/;
const DEF = { E1: 1, E2: 1, E3: 1, E4: 1, E5: 1, E6: 1, E7: 1, オ: 1, ク: 1, チ: 1 };
const est = t => { const s = t.replace(/\{(?:cut|keep)\}/g, '九萬'); return 0.19 * s.replace(/[、。！？]/g, '').length + 0.12 * (s.match(/[。！？]/g) || []).length + 0.25 * (s.match(/まず|巡目までに/g) || []).length; };
const bad = [];
const seenT = {};
rows.forEach(r => {
  const t = r.tmpl, k = K.kata(t); r.k = k; r.sec = est(t); r.tt = K.tatoe(t);
  const tiles = (t.match(/\{(?:cut|keep)\}/g) || []);
  const want = DEF[r.scene] ? (r.scene === 'ク' || r.scene === 'オ' ? '{cut}' : '{keep}') : '{cut}';
  if (r.scene === 'チ') { if (tiles.length) bad.push(r.persona + ' チ' + r.no + '：九種九牌は牌を言わない'); }
  else if (tiles.length !== 1 || tiles[0] !== want) bad.push(r.persona + ' ' + r.scene + r.no + '：牌は ' + want + ' を一つ（' + tiles.join('') + '）');
  if (r.scene === 'ク' && !/降り|降ら|まだ|リーチ(が来|の後|を見)|は後/.test(t)) bad.push(r.persona + ' ク' + r.no + '：「まだ降りない／降りるのはリーチの後」が無い');
  if (YAKU[r.scene] && !YAKU[r.scene].test(t)) bad.push(r.persona + ' ' + r.scene + r.no + '：役の名が無い');
  if (!(DEF[r.scene] ? SIDE_D : SIDE_A).test(t)) bad.push(r.persona + ' ' + r.scene + r.no + '：攻め／守りの言葉が無い');
  if (r.sec > 7) bad.push(r.persona + ' ' + r.scene + r.no + '：長さ ' + r.sec.toFixed(1) + ' 秒');
  if (oldTatoe.has(r.tt)) bad.push(r.persona + ' ' + r.scene + r.no + '：たとえが今の耳打ちと同じ「' + r.tt + '」');
  if (seenT[r.tt]) bad.push(r.persona + ' ' + r.scene + r.no + '：たとえが手本の中で重なる「' + r.tt + '」（' + seenT[r.tt] + '）'); seenT[r.tt] = r.persona + ' ' + r.scene + r.no;
});
const g = {}; rows.forEach(r => { const key = r.persona + '|' + r.dial + '|' + r.scene; (g[key] = g[key] || []).push(r); });
let dupG = 0;
Object.keys(g).forEach(key => { const s = {}; g[key].forEach(r => { const c = r.k.H + '/' + r.k.P + '/' + r.k.E; if (s[c]) { bad.push(key + '：同じ型が二度 ' + c + '（' + s[c] + '・' + r.no + '）'); dupG++; } s[c] = s[c] || r.no; }); });
const share = (xs, f) => { const o = {}; xs.forEach(x => { const k = f(x); o[k] = (o[k] || 0) + 1; }); return Object.keys(o).sort((a, b) => o[b] - o[a]).map(k => [k, o[k], (100 * o[k] / xs.length).toFixed(1) + '%']); };
old.forEach(r => { r.k = K.kata(r.tmpl); });
const md = ['# 手本の型の散らばり（紙 1840 の 8）', '',
  '- 元：`w1840-mimi2/tehon.tsv`（標準の 軍師・お嬢様・一姫 × 一番多い三場面 キ 平和 8 本・E1 字牌の対子を残す 6 本・ク 悪い配牌 6 本 ＝ ' + rows.length + ' 行）。数え直し：`node w1840-mimi2/tehon.js`。',
  '- 型は `kata.js` の H（頭）／P（牌を言う所）／E（終わり方）。比べる相手は今の耳打ち 1,089 行（w1825-mimi/tooru.tsv）。', '',
  '## 決めに外れた行：' + bad.length, ''];
bad.forEach(b => md.push('- ' + b));
if (!bad.length) md.push('- 無し（牌の差し込み一つ・役の名・攻め守りの言葉・7 秒まで・たとえの重なり無し・一人の一場面で同じ型が二度無し）。');
md.push('', '## 寄りの比べ', '', '| 欄 | 今の 1,089 行で一番多い型 | 手本 ' + rows.length + ' 行で一番多い型 |', '|---|---|---|');
[['H', '頭'], ['P', '牌を言う所'], ['E', '終わり方']].forEach(x => { const a = share(old, r => r.k[x[0]])[0], b = share(rows, r => r.k[x[0]])[0]; md.push('| ' + x[1] + ' | ' + a[0] + ' ' + a[2] + ' | ' + b[0] + ' ' + b[2] + ' |'); });
const ca = share(old, r => r.k.H + '／' + r.k.P + '／' + r.k.E), cb = share(rows, r => r.k.H + '／' + r.k.P + '／' + r.k.E);
md.push('| 組（H／P／E） | ' + ca[0][0] + ' ' + ca[0][2] + '（' + ca.length + ' 種）| ' + cb[0][0] + ' ' + cb[0][2] + '（' + cb.length + ' 種）|');
const og = {}; old.forEach(r => { const key = r.persona + '|' + r.dial + '|' + r.scene; (og[key] = og[key] || []).push(r.k.H + '/' + r.k.P + '/' + r.k.E); });
const ok2 = Object.keys(og).filter(k => og[k].length >= 2), od = ok2.filter(k => new Set(og[k]).size < og[k].length).length;
md.push('| 一人の一場面で同じ型が二度出る組 | ' + od + '/' + ok2.length + '（' + (100 * od / ok2.length).toFixed(1) + '%） | ' + dupG + '/' + Object.keys(g).length + ' |', '');
['H', 'P', 'E'].forEach(x => { md.push('### ' + x + ' の分かれ（手本）', ''); share(rows, r => r.k[x]).forEach(v => md.push('- ' + v[0] + '：' + v[1] + '（' + v[2] + '）')); md.push(''); });
md.push('## 行ごと', '', '| 人 | 場面 | 番 | 字 | 型 H／P／E | 長さ | たとえ |', '|---|---|---:|---|---|---:|---|');
rows.forEach(r => md.push('| ' + r.persona + ' | ' + r.scene + ' | ' + r.no + ' | ' + r.tmpl + ' | ' + r.k.H.split(' ')[0] + '／' + r.k.P + '／' + r.k.E + ' | ' + r.sec.toFixed(1) + ' 秒 | ' + r.tt + ' |'));
if (F === path.join(__dirname, 'tehon.tsv')) fs.writeFileSync(path.join(__dirname, 'tehon.md'), md.join('\n') + '\n', 'utf8');
console.log('tehon ' + rows.length + '行 外れ ' + bad.length + ' 組 ' + cb.length + '種 一番 ' + cb[0][2] + '（今 ' + ca[0][2] + '）');
bad.forEach(b => console.log('  ' + b));
process.exit(bad.length ? 1 : 0);
