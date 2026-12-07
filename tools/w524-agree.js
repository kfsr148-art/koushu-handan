#!/usr/bin/env node
/* 枠 524：見本の130局（tools/advice-hands.json の100局＋決まった30局）で、本体の助言が言う切る牌が、
   majiang-ai（@kobalab/majiang-ai）の打牌とどれだけ揃うかを数える。本体（koushu-handan.html）には触らない（読んで node の vm で回す）。
   使い方（リポジトリ直下で）: node tools/w524-agree.js [--limit N] [--out reports/w524-agree.md]
   ＊本体の切る牌 C（13枚）：判定の手順は advice-sample.js の judgeText と同じ（analyze → revoteVerdict）。
       攻め … adviceFor と同じく watchSortHand した13枚で flushBlocked ? advFloatCut(pickCutTile) : pickCutTile
       守り … adviceFor が言う advFloat（浮き牌のいちばん先）。浮き牌が無ければ pickCutTile へ落とし、表に「(予備)」と書く
   ＊相手：残りのある34種それぞれを一枚引かせた14枚で select_dapai。引いた牌と同じ種を切った引きは数えない。
       揃い＝残り枚数で重みをつけた、相手の打牌が C と同じ引きの割合（赤五は五）。局ごとに 0.5 以上で「揃う」。
   ＊相手の場：東場・東家・ドラ表示牌は「ドラが手に無い字牌」になる表示牌（本体の判定はドラ無しなので、なるべく効かせない）。 */
'use strict';
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = path.resolve(__dirname, '..') + path.sep;
let Majiang, AI;
try { Majiang = require(R + 'node_modules/@kobalab/majiang-core'); AI = require(R + 'node_modules/@kobalab/majiang-ai'); }
catch (e) { console.error('node_modules に @kobalab/majiang-core・majiang-ai が無い'); process.exit(2); }
const args = process.argv.slice(2);
function opt(name, def) { const i = args.indexOf(name); return i < 0 ? def : args[i + 1]; }
const LIMIT = Number(opt('--limit', 0)) || 0;
const OUT = path.resolve(R, opt('--out', 'reports/w524-agree.md'));

/* ---- 本体を vm で読む（w500-count.js と同じ包み方。書き出し口だけ替える） ---- */
const L = fs.readFileSync(R + 'koushu-handan.html', 'utf8').split('\n');
const ST = L.findIndex(l => l.startsWith("document.addEventListener('DOMContentLoaded', function () {")), EN = L.findIndex((l, i) => i > ST && l.startsWith('</script>'));
if (ST < 0 || EN < 0) { console.error('本体の包みが見つからない'); process.exit(3); }
const body = L.slice(ST, EN);
body.splice(1, 0, '  globalThis.__X=()=>({analyze,revoteVerdict,pickCutTile,flushBlocked,advFloatCut,advFloat,watchSortHand,parseDigits,countIsolatedRealTiles,setHand:function(h){hand=h;}});');
function P() { const f = function () { return p; }; const p = new Proxy(f, { get(t, k) { if (k === Symbol.toPrimitive) return () => ''; if (k === 'length') return 0; if (k === 'then') return undefined; return p; }, set() { return true; }, apply() { return p; }, construct() { return p; }, has() { return true; } }); return p; }
const st0 = P(); const st = new Proxy(st0, { get(t, k) { if (k === 'addEventListener') return (ev, cb) => { if (ev === 'DOMContentLoaded') { try { cb(); } catch (e) { console.error('CBERR', String(e.stack).slice(0, 400)); } } }; return st0[k]; } });
const store = {};
const g = { console, Math, JSON, Date, Object, Array, String, Number, RegExp, Error, Promise, Map, Set, Symbol, parseInt, parseFloat, isNaN, isFinite, Proxy, Reflect, Int16Array, Uint8Array, Float32Array, ArrayBuffer, DataView, encodeURIComponent, decodeURIComponent,
  setTimeout: () => 0, clearTimeout: () => 0, setInterval: () => 0, clearInterval: () => 0, requestAnimationFrame: () => 0,
  localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
  document: st, navigator: st, location: st, fetch: () => new Promise(() => {}), Image: function () { return st; }, Audio: function () { return st; }, CustomEvent: function () {}, addEventListener: () => {}, dispatchEvent: () => {}, matchMedia: () => st, getComputedStyle: () => st, performance: { now: () => 0 }, URL: st, Blob: function () {}, AudioContext: function () { return st; }, screen: st, history: st, innerWidth: 400, innerHeight: 800 };
g.window = g; g.globalThis = g; g.self = g;
vm.createContext(g);
try { vm.runInContext(body.join('\n'), g, { filename: 'main.js' }); } catch (e) { console.error('ERR', e && e.stack && e.stack.split('\n').slice(0, 3).join(' | ')); }
if (typeof g.__X !== 'function') { console.error('本体の関数を取り出せない'); process.exit(3); }
const X = g.__X();

/* ---- 130局 ---- */
const hands = JSON.parse(fs.readFileSync(R + 'tools/advice-hands.json', 'utf8')).map(h => ({ n: h.n, set: '100', tiles: h.tiles }));
{
  const { FIXED_JS } = require('./advice-common.js');
  const fc = { Math: Object.create(Math) }; fc.Math.random = Math.random; vm.createContext(fc);
  vm.runInContext(FIXED_JS, fc);
  const H = { E: '東', S: '南', W: '西', N: '北', P: '白', F: '發', C: '中' };
  for (let k = 0; k < 30; k++) {
    const f = vm.runInContext('khFixed(' + k + ', ["x"], [""])', fc);
    const grp = { man: [], pin: [], sou: [] }, hon = [];
    f.tiles.forEach(t => { if (t.suit === 'honor') hon.push(H[t.code]); else grp[t.suit].push(t); });
    const parts = [];
    [['man', 'm'], ['pin', 'p'], ['sou', 's']].forEach(([s, c]) => { if (grp[s].length) parts.push(grp[s].sort((a, b) => a.num - b.num || (a.red ? 1 : 0) - (b.red ? 1 : 0)).map(t => t.red ? '0' : String(t.num)).join('') + c); });
    hon.sort((a, b) => '東南西北白發中'.indexOf(a) - '東南西北白發中'.indexOf(b));
    if (hon.length) parts.push(hon.join(''));
    hands.push({ n: k + 1, set: '30', tiles: parts.join(' ') });
  }
}
const todo = LIMIT ? hands.slice(0, LIMIT) : hands;

/* ---- 牌の書き替え ---- */
const HZ = { E: 1, S: 2, W: 3, N: 4, P: 5, F: 6, C: 7 }, ZH = ['', 'E', 'S', 'W', 'N', 'P', 'F', 'C'];
const KINDS = []; ['m', 'p', 's'].forEach(s => { for (let n = 1; n <= 9; n++) KINDS.push(s + n); }); for (let z = 1; z <= 7; z++) KINDS.push('z' + z);
const codeToKind = c => /^[ESWNPFC]$/.test(c) ? 'z' + HZ[c] : c;   // 本体の code（m1・E）→ 種（m1・z1）
const kindToCode = k => k[0] === 'z' ? ZH[+k[1]] : k;
const ZJ = { E: '東', S: '南', W: '西', N: '北', P: '白', F: '發', C: '中' };
const codeJa = c => !c ? '-' : (ZJ[c] || (c[1] + c[0]));
function engineHand(tiles) {   // 本体の牌の並び → majiang の字（m1230p…z12）
  const b = { m: '', p: '', s: '', z: '' };
  tiles.forEach(t => { if (t.suit === 'honor') b.z += HZ[t.code]; else b[t.suit[0]] += t.red ? '0' : String(t.num); });
  return ['m', 'p', 's', 'z'].map(k => b[k] ? k + b[k] : '').join('');
}

/* ---- 相手の打牌 ---- */
const RULE = Majiang.rule();
function engineDiscard(hand13, draw, baopai) {
  const p = new AI();
  p.kaiju({ id: 0, rule: RULE, title: '', player: ['', '', '', ''], qijia: 0 });
  p.qipai({ zhuangfeng: 0, jushu: 0, changbang: 0, lizhibang: 0, defen: [25000, 25000, 25000, 25000], baopai: baopai, shoupai: [hand13, '', '', ''] });
  p.zimo({ l: 0, p: draw });
  const d = String(p.select_dapai() || '');
  return d.slice(0, 2).replace('0', '5');
}

/* ---- 本体の切る牌（advice-sample.js の judgeText と同じ順） ---- */
function gameCut(tilesStr) {
  const parsed = X.parseDigits(tilesStr).tiles;
  X.setHand(parsed.slice());
  const a = X.analyze();
  const eff = X.countIsolatedRealTiles(parsed);
  const rv = X.revoteVerdict(a, eff);
  if (rv) { a.revote = rv; a.verdict = rv.to; }
  const attack = a.verdict === 'attack';
  const sorted = X.watchSortHand(parsed.slice());
  let code = null, src = '';
  if (attack) {
    const FB = X.flushBlocked(a, sorted);
    const c = FB ? X.advFloatCut(a, sorted, X.pickCutTile(a, sorted)) : X.pickCutTile(a, sorted);
    code = c && c.code ? c.code : null; src = FB ? 'advFloatCut' : 'pickCutTile';
  } else {
    const fl = X.advFloat(a, sorted);
    if (fl) { code = fl; src = 'advFloat'; }
    else { const c = X.pickCutTile(a, sorted); code = c && c.code ? c.code : null; src = 'pickCutTile(予備)'; }
  }
  return { parsed, attack, code, src };
}

const T0 = Date.now(), rows = [], skipped = [];
for (const h of todo) {
  const t1 = Date.now();
  let G;
  try { G = gameCut(h.tiles); } catch (e) { skipped.push({ h, why: '本体の誤り：' + String(e && e.message || e).slice(0, 80) }); continue; }
  if (G.parsed.length !== 13) { skipped.push({ h, why: '13枚でない（' + G.parsed.length + '）' }); continue; }
  if (!G.code) { skipped.push({ h, why: '切る牌が出ない（' + G.src + ' が null）' }); continue; }
  const C = codeToKind(G.code);
  const cnt = {}; G.parsed.forEach(t => { const k = t.suit === 'honor' ? 'z' + HZ[t.code] : t.suit[0] + t.num; cnt[k] = (cnt[k] || 0) + 1; });
  const h13 = engineHand(G.parsed);
  const doraIdx = [7, 6, 5, 4, 3, 2, 1].find(z => !cnt['z' + z]) || 1;   // ドラにする字牌（手に無い物）
  const indZ = { 1: 4, 2: 1, 3: 2, 4: 3, 5: 7, 6: 5, 7: 6 }[doraIdx];
  const baopai = 'z' + indZ;
  const reds = {}; G.parsed.forEach(t => { if (t.red) reds[t.suit[0]] = true; });
  let wAll = 0, wAgree = 0, wSkip = 0; const tally = {};
  for (const k of KINDS) {
    const left = 4 - (cnt[k] || 0); if (left <= 0) continue;
    let draw = k;
    if (k[0] !== 'z' && k[1] === '5' && !reds[k[0]] && left === 1) draw = k[0] + '0';   // 普通の五が手に三枚あれば、残りは赤
    let d;
    try { d = engineDiscard(h13, draw, baopai); } catch (e) { d = ''; }
    if (!d || d === k) { wSkip += left; continue; }
    wAll += left; tally[d] = (tally[d] || 0) + left;
    if (d === C) wAgree += left;
  }
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  const share = wAll ? wAgree / wAll : null;
  rows.push({ n: h.n, set: h.set, tiles: h.tiles, attack: G.attack, cut: G.code, src: G.src, top: top ? kindToCode(top[0]) : null, topShare: top && wAll ? top[1] / wAll : 0, share, wAll, wSkip, ms: Date.now() - t1 });
  process.stderr.write('.');
}
process.stderr.write('\n');
const sec = (Date.now() - T0) / 1000;

/* ---- 書き出し ---- */
const pct = x => (x * 100).toFixed(1) + '%';
const valid = rows.filter(r => r.share !== null);
function summary(rs) {
  if (!rs.length) return '0局';
  const ag = rs.filter(r => r.share >= 0.5).length, mean = rs.reduce((s, r) => s + r.share, 0) / rs.length;
  return rs.length + '局・揃う ' + ag + '局（' + pct(ag / rs.length) + '）・重みつきの揃いの平均 ' + pct(mean);
}
const out = [];
out.push('# 枠 524：本体の切る牌と majiang-ai の打牌の揃い');
out.push('');
out.push('- 局：' + todo.length + '（100局の見本 ' + todo.filter(h => h.set === '100').length + '・決まった30局 ' + todo.filter(h => h.set === '30').length + '）・数えた ' + valid.length + '・外した ' + (skipped.length + rows.length - valid.length) + '・秒 ' + sec.toFixed(1));
out.push('- 相手：@kobalab/majiang-ai ' + require(R + 'node_modules/@kobalab/majiang-ai/package.json').version + ' の select_dapai（東場・東家・ドラは手に無い字牌）');
out.push('- 揃い＝残りのある34種を一枚ずつ引かせ、引いた種を切った引きを除いて、相手の打牌が本体の切る牌と同じ割合（残り枚数の重み・赤五は五）。0.5 以上で「揃う」');
out.push('- 本体の切る牌：攻め＝flushBlocked ? advFloatCut : pickCutTile／守り＝advFloat（助言が言う浮き牌。無ければ pickCutTile を予備に）');
out.push('');
out.push('## まとめ');
out.push('- 全体：' + summary(valid));
out.push('- 攻め：' + summary(valid.filter(r => r.attack)));
out.push('- 守り：' + summary(valid.filter(r => !r.attack)));
out.push('- 100局：' + summary(valid.filter(r => r.set === '100')) + '／30局：' + summary(valid.filter(r => r.set === '30')));
out.push('');
out.push('## 揃わない局（揃い < 0.5）');
out.push('');
out.push('| 番 | 組 | 配牌 | 判定 | 本体の切る牌 | 相手の一番多い打牌 | 揃い |');
out.push('|---|---|---|---|---|---|---|');
valid.filter(r => r.share < 0.5).sort((a, b) => a.share - b.share).forEach(r => out.push('| ' + r.n + ' | ' + r.set + ' | ' + r.tiles + ' | ' + (r.attack ? '攻' : '守') + ' | ' + codeJa(r.cut) + (/予備/.test(r.src) ? '(予備)' : '') + ' | ' + codeJa(r.top) + '（' + pct(r.topShare) + '） | ' + pct(r.share) + ' |'));
if (skipped.length || rows.length > valid.length) {
  out.push(''); out.push('## 外した局');
  skipped.forEach(s => out.push('- ' + s.h.set + '・' + s.h.n + '：' + s.h.tiles + ' — ' + s.why));
  rows.filter(r => r.share === null).forEach(r => out.push('- ' + r.set + '・' + r.n + '：' + r.tiles + ' — どの引きでも相手が引いた牌を切った'));
}
out.push('');
out.push('## 全局');
out.push('');
out.push('| 番 | 組 | 判定 | 本体 | 出所 | 相手の一番 | 揃い | 秒 |');
out.push('|---|---|---|---|---|---|---|---|');
rows.forEach(r => out.push('| ' + r.n + ' | ' + r.set + ' | ' + (r.attack ? '攻' : '守') + ' | ' + codeJa(r.cut) + ' | ' + r.src + ' | ' + codeJa(r.top) + ' | ' + (r.share === null ? '-' : pct(r.share)) + ' | ' + (r.ms / 1000).toFixed(1) + ' |'));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out.join('\n') + '\n', 'utf8');
console.log('書いた：' + OUT + '（' + todo.length + '局・' + sec.toFixed(1) + '秒）');
