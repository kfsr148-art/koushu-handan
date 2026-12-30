#!/usr/bin/env node
/* tehon.js（紙 1868 の写し）— 元は w1840-mimi2/tehon.js。元の段は一字も変えずにそのまま動かし、紙 1868 の 4 の段（三つとも替える決め・下の「段 8」）を足した。
   読むだけで、何も書かない（元の tehon.md は書かない）。元の置き場の物（kata.js・tatoe.tsv・tehon.tsv・kaeri/）は w1840-mimi2/ から読む。
   元の説明：手本（紙 1840 の 8）の行が kaki-kata.md の決めに沿うかを数える。
   見る物：型（kata.js の H／P／E）が一人の一場面で二度出ないか／型の寄り（今の 1,089 行と比べる）／
           役の名（キ＝平和）・攻め守りの言葉・牌の差し込みが一つ／長さ（本体の advEst と同じ式・40-advice-text.js.part:1653。
           牌は二字で数える）／たとえの句が今の耳打ち（tatoe.tsv）や手本の中で重ならないか。
   使い方：node w1868-mimi3/tehon.js [表.tsv]   … 既定は w1840-mimi2/tehon.tsv。決めに外れる行があれば exit 1
   段 8（紙 1868）：同じ方言・同じ人物・同じ場面の中で、出だし 6 字（牌の所は一字の □）・たとえ（kata.js の tatoe()）・骨組み（kata.js の H／P／E）の
     どれかが 2 本以上の値に、調べる表の行が入っていれば外れ。比べる「前の行」は 今の耳打ち（w1825-mimi/tooru.tsv・エ は E7）・紙 1840 の返り
     （w1840-mimi2/kaeri/）・紙 1868 の返り（w1868-mimi3/kaeri/）のうち調べる表でない物。前の行どうしの重なりは外れにせず数だけ出す（その行は変えない決め）。 */
'use strict';
const fs = require('fs'), path = require('path');
const D40 = path.join(__dirname, '..', 'w1840-mimi2');
const K = require(path.join(D40, 'kata.js'));
const ROOT = path.resolve(__dirname, '..');
const F = path.resolve(process.argv[2] || path.join(D40, 'tehon.tsv'));
const read = f => { const L = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean); const H = L[0].split('\t'); return L.slice(1).map(l => { const c = l.split('\t'); const o = {}; H.forEach((h, i) => { o[h] = c[i]; }); return o; }); };
const rows = read(F);
const old = read(path.join(ROOT, 'w1825-mimi', 'tooru.tsv'));
const oldTatoe = new Set(read(path.join(D40, 'tatoe.tsv')).map(r => r.tatoe));
/* 手本と、ほかの紙が返した表（kaeri/*.tsv）のたとえも「もう使った物」に入れる（調べている表そのものは除く） */
const KD = path.join(D40, 'kaeri'), KD3 = path.join(__dirname, 'kaeri');
const tsvs = d => (fs.existsSync(d) ? fs.readdirSync(d).filter(f => /\.tsv$/.test(f)).sort().map(f => path.join(d, f)) : []);
/* 手本をそのまま写した行（人・方言・場面・番・字が同じ）は、写し元と重なっても「重なり」に数えない（std の表は手本 60 行を写す・紙 1843） */
const rowKey = r => [r.persona, r.dial, r.scene, r.no, r.tmpl].join('|');
const copied = new Set(rows.map(rowKey));
[path.join(D40, 'tehon.tsv')].concat(tsvs(KD), tsvs(KD3))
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
/* ---- 段 8（紙 1868）：三つとも替える ---- */
const head6 = t => [...String(t || '').replace(/\{(?:cut|keep)\}/g, '□').replace(/^[\s　]+/, '')].slice(0, 6).join('');
const hone = t => { const k = K.kata(t); return k.H.split(' ')[0] + '／' + k.P + '／' + k.E; };
const gk = r => r.dial + '|' + r.persona + '|' + r.scene;
const mae = {};   // 群 → 前の行
const addMae = (r, src) => { if (!r.tmpl) return; const x = Object.assign({}, r, { scene: r.scene === 'エ' ? 'E7' : r.scene }); if (copied.has(rowKey(x))) return; (mae[gk(x)] = mae[gk(x)] || []).push({ no: src + x.no, t: x.tmpl }); };
read(path.join(ROOT, 'w1825-mimi', 'tooru.tsv')).forEach(r => addMae(r, '今'));
tsvs(KD).concat(tsvs(KD3)).filter(f => path.resolve(f) !== F).forEach(f => read(f).forEach(r => addMae(r, (path.dirname(f) === KD ? '1840:' : '1868:'))));
const bad8 = []; let maeDup = 0;
const G8 = {}; rows.forEach(r => { (G8[gk(r)] = G8[gk(r)] || []).push(r); });
Object.keys(G8).forEach(key => {
  const olds = mae[key] || [];
  [['出だし', head6], ['たとえ', K.tatoe], ['骨組み', hone]].forEach(([nm, fn]) => {
    const m = {}; olds.forEach(o => { const v = fn(o.t); (m[v] = m[v] || { o: [], n: [] }).o.push(o.no); });
    G8[key].forEach(r => { const v = fn(r.tmpl); (m[v] = m[v] || { o: [], n: [] }).n.push(r.no); });
    Object.keys(m).forEach(v => { const x = m[v]; if (x.o.length + x.n.length < 2) return; if (!x.n.length) { maeDup++; return; }
      x.n.forEach(no => bad8.push(key + ' ' + no + '：' + nm + 'が同じ「' + v + '」（' + x.o.concat(x.n.filter(y => y !== no)).join('・') + '）')); });
  });
});
bad8.forEach(b => bad.push('段8 ' + b));
console.log('段8 群 ' + Object.keys(G8).length + '・外れ ' + bad8.length + '・前の行どうしの重なり（外れにしない）' + maeDup);
console.log('tehon ' + rows.length + '行 外れ ' + bad.length + ' 組 ' + cb.length + '種 一番 ' + cb[0][2] + '（今 ' + ca[0][2] + '）');
bad.forEach(b => console.log('  ' + b));
process.exit(bad.length ? 1 : 0);
