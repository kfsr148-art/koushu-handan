#!/usr/bin/env node
/* ============================================================
   tools/w729-refit.js — 枠 729 の A（717 の甲・段 3）：打ち比べの差を正解にして、審判の数を出し直す
   ============================================================
   ＊皿：tools/w729-push-fold.js の書いた tsv（一本でも、区切りの何本でも）。正解＝「差（押しの点 − オリの点）> 0 なら攻め・< 0 なら守り・0 は数えない」。
   ＊偶数局（山の番号が偶数）で決め、奇数局で確かめる（v1523 と同じ割り方。同じ山の四席は同じ側に入る）。
   ＊決め直す数：
       REVOTE_W・REVOTE_K … scratchpad/jobs/shinpan-omomi.js と同じ式（的中の対数オッズの差 × 重なりの割引・二人ずつの偶然を引いた一致）。
                            的中の数えだけを「その局で点が増えた」から「押しの点 − オリの点」に替えた。
       JUDGE_SOLO_LINE   … 審判ごとの並べる数（本体の judgeSoloNumber をそのまま読む）に引く線。今の線は「攻めが半々になる線」。
                            ここでは決める用で「当たりが一番高い線」（同じなら平均の得が高い線）を引き直す。半々の線も並べて出す。
   ＊並べる形：今の判定（大元＋決め直し・本体の今の重み）／決め直した重みの判定／analyze だけ／11 人と大元を一人ずつ（今の線・引き直した線）／
     いつも守り／いつも攻め。数：当たり（点が動いた手）・攻めの割合・平均の得（一手あたり。攻めと言った手は差を足し・守りは 0＝いつも守りと比べた得）。
   ＊本体（koushu-handan.html）は読むだけ。tenLeans・REVOTE_W・REVOTE_K・JUDGE_SOLO_LINE・judgeSoloNumber とその下回りを字面で読む（写しを持たない）。
     analyze は core-probe.js（本体の字面を差し込む）で、風は東・東・ドラ 0（v1523 の当て方と同じ）。
   ＊段 4（本体への差し替え）はしない。出すのは表と、差し替える時の数の表（貼れる形）だけ。差し替えてよいかの目安（確かめる用で当たりも得も今より良いか）も書く。

   使い方
     node tools/w729-refit.js --tsv reports/w729-pf-0-5.tsv                        … 一本の皿で表を標準出力へ
     node tools/w729-refit.js --tsv a.tsv b.tsv --md reports/w729-refit.md --json reports/w729-refit.json
     node tools/w729-refit.js --merge parts/ --out reports/w729-pf-all.tsv --md … … 区切りの tsv を一本に繋いでから（手の番号で並べ・重ねは一つに）
   ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const BODY = path.join(ROOT, 'koushu-handan.html');
const MIN_N = 20;   /* shinpan-omomi.js と同じ：票がこれに満たない側の精度は 0・共に口を開いた手がこれに満たない一致は 0 */

/* ---------- 引数 ---------- */
const argv = process.argv.slice(2);
function many(name) { const i = argv.indexOf(name); if (i < 0) { return []; } const out = []; for (let j = i + 1; j < argv.length && !argv[j].startsWith('--'); j++) { out.push(argv[j]); } return out; }
function one(name, def) { const v = many(name); return v.length ? v[0] : def; }

/* ---------- 本体から字面で読む ---------- */
function readBlock(lines, head, open, close) {
  const i = lines.findIndex(l => l.startsWith(head));
  if (i < 0) { throw new Error('本体に見つからない: ' + head.trim()); }
  let depth = 0, started = false; const out = [];
  for (let j = i; j < lines.length; j++) {
    out.push(lines[j]);
    for (const ch of lines[j]) { if (ch === open) { depth++; started = true; } else if (ch === close) { depth--; } }
    if (started && depth <= 0) { break; }
  }
  return out.join('\n');
}
function loadBody() {
  const lines = fs.readFileSync(BODY, 'utf8').split(/\r?\n/);
  const src = ['  function usagiLean(', '  function tenLeans(', '  function edaVoteLean(', '  function countIsolatedRealTiles(',
    '  function toneBlocksOneSuit(', '  function judgeLexCmp(', '  function judgeSoloNumber(']
    .map(h => readBlock(lines, h, '{', '}')).join('\n');
  const W = readBlock(lines, '  const REVOTE_W = ', '{', '}'), K = readBlock(lines, '  const REVOTE_K = ', '{', '}');
  const lineIx = lines.findIndex(l => l.startsWith('  const JUDGE_SOLO_LINE = '));
  if (lineIx < 0) { throw new Error('本体に見つからない: JUDGE_SOLO_LINE'); }
  const solo = lines[lineIx];
  /* JUDGE_FINE580（細かい並べの5人）は「const JUDGE_FINE580 = {};」から judgeSoloNumber の手前まで一続き */
  const f0 = lines.findIndex(l => l.startsWith('  const JUDGE_FINE580 = {};'));
  const f1 = lines.findIndex(l => l.startsWith('  function judgeSoloNumber('));
  if (f0 < 0 || f1 < 0 || f1 <= f0) { throw new Error('本体に見つからない: JUDGE_FINE580 の一続き'); }
  const fine = lines.slice(f0, f1).join('\n');
  const f = new Function('localStorage', 'var hand=null;\n' + src + '\n' + W + '\n' + K + '\n' + solo + '\n' + fine +
    '\nreturn { setHand:function(h){hand=h;}, tenLeans:tenLeans, countIso:countIsolatedRealTiles, W:REVOTE_W, K:REVOTE_K, SOLO:JUDGE_SOLO_LINE, soloNum:judgeSoloNumber, lex:judgeLexCmp };');
  return f({ getItem: function () { return null; } });
}

/* ---------- 皿 ---------- */
function readTsv(file) {
  const ls = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#');
  if (!ls.length) { return { head: null, rows: [] }; }
  const head = ls[0].split('\t'); const rows = [];
  ls.slice(1).forEach(l => { const c = l.split('\t'); if (c.length !== head.length) { return; } const o = {}; head.forEach((h, i) => { o[h] = c[i]; }); rows.push(o); });
  return { head, rows };
}
function listTsv(args) {
  const out = [];
  args.forEach(a => {
    const p = path.resolve(a);
    if (fs.existsSync(p) && fs.statSync(p).isDirectory()) {
      fs.readdirSync(p).filter(n => n.endsWith('.tsv')).sort().forEach(n => out.push(path.join(p, n)));
    } else if (fs.existsSync(p)) { out.push(p); }
  });
  return out;
}
function mergeTsv(files, outFile) {
  let head = null; const byNo = new Map();
  files.forEach(f => { const t = readTsv(f); if (!t.head) { return; } if (!head) { head = t.head; } t.rows.forEach(r => byNo.set(Number(r['手']), r)); });
  if (!head) { throw new Error('繋ぐ tsv に行が無い'); }
  const nos = [...byNo.keys()].sort((x, y) => x - y);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, head.join('\t') + '\n' + nos.map(n => head.map(h => byNo.get(n)[h]).join('\t')).join('\n') + '\n');
  return nos.length;
}

/* ---------- 当て直し ---------- */
function judgeAll(rows, J) {
  const { makeAnalyze, parseHand } = require(path.join(ROOT, 'core-probe.js'));
  const analyze = makeAnalyze(BODY);
  const keys = Object.keys(J.SOLO);
  const out = []; let failed = 0, mismatch = 0;
  rows.forEach(r => {
    const d = Number(r['差']); if (!isFinite(d) || r['差'] === '') { return; }
    const tiles = parseHand(r['配牌']);
    let a; try { a = analyze(tiles, 'E', 'E', 0); } catch (e) { failed++; return; }
    if (!a || a.tooMany) { return; }
    if (r['verdict'] && a.verdict !== r['verdict']) { mismatch++; }
    const catN = tiles.filter(t => t.suit === 'cat').length + J.countIso(tiles.filter(t => t.suit !== 'cat'));
    J.setHand(tiles);
    const v = {};
    J.tenLeans(a, catN).forEach(x => { if (J.W[x.key]) { v[x.key] = x.lean || ''; } });
    const sn = {};
    keys.forEach(k => { try { sn[k] = J.soloNum(k, a, tiles, catN); } catch (e) { sn[k] = null; } });
    out.push({ half: (Number(r['局']) % 2 === 0) ? 'fit' : 'chk', d, a, v, sn, seat: Number(r['席']) });
  });
  return { rows: out, failed, mismatch };
}

/* ---------- 重み（shinpan-omomi.js の measure と同じ式・正解だけ差に替えた） ---------- */
const logit = p => { p = Math.min(1 - 1e-3, Math.max(1e-3, p)); return Math.log(p / (1 - p)); };
function measure(fit, keys) {
  const nz = fit.filter(x => x.d !== 0);
  const baseA = nz.length ? nz.filter(x => x.d > 0).length / nz.length : 0.5;
  const W = {}, info = {};
  keys.forEach(k => {
    const o = info[k] = { open: 0, na: 0, nd: 0, hitA: 0, hitD: 0, accA: NaN, accD: NaN, wAccA: 0, wAccD: 0 };
    nz.forEach(x => { const l = x.v[k]; if (!l) { return; } o.open++; if (l === 'a') { o.na++; if (x.d > 0) { o.hitA++; } } else { o.nd++; if (x.d < 0) { o.hitD++; } } });
    if (o.na >= MIN_N) { o.accA = o.hitA / o.na; o.wAccA = Math.max(0, logit(o.accA) - logit(baseA)); }
    if (o.nd >= MIN_N) { o.accD = o.hitD / o.nd; o.wAccD = Math.max(0, logit(o.accD) - logit(1 - baseA)); }
  });
  const K = {}; keys.forEach(i => { K[i] = {}; });
  const ovl = {}; keys.forEach(i => { ovl[i] = 0; });
  const openAll = {}; keys.forEach(k => { openAll[k] = fit.filter(x => x.v[k]).length; });
  for (let x = 0; x < keys.length; x++) {
    for (let y = x + 1; y < keys.length; y++) {
      const i = keys[x], j = keys[y]; let n = 0, ag = 0, ai = 0, aj = 0;
      fit.forEach(r => { const li = r.v[i], lj = r.v[j]; if (li && lj) { n++; if (li === lj) { ag++; } if (li === 'a') { ai++; } if (lj === 'a') { aj++; } } });
      let kap = 0;
      if (n >= MIN_N) { const po = ag / n, pi = ai / n, pj = aj / n, pe = pi * pj + (1 - pi) * (1 - pj); kap = pe >= 1 ? 1 : Math.max(0, Math.min(1, (po - pe) / (1 - pe))); }
      K[i][j] = kap; K[j][i] = kap;
      if (openAll[i]) { ovl[i] += kap * n / openAll[i]; }
      if (openAll[j]) { ovl[j] += kap * n / openAll[j]; }
    }
  }
  keys.forEach(k => { const disc = 1 / (1 + ovl[k]); info[k].disc = disc; W[k] = { a: info[k].wAccA * disc, d: info[k].wAccD * disc }; });
  return { W, K, info, baseA, nz: nz.length };
}

/* 本体の revoteVerdict と同じ式 */
function revote(r, W, K) {
  const a = r.a;
  if (a.kokushiSeen || a.yakumanReach) { return a.verdict; }
  if (!(a.borderline || a.goodShapes - a.shapeNeeded === -1)) { return a.verdict; }
  const J = Object.keys(W); let s = 0;
  J.forEach(j => { if (r.v[j] === 'a') { s += W[j].a; } else if (r.v[j] === 'd') { s -= W[j].d; } });
  for (let x = 0; x < J.length; x++) {
    for (let y = x + 1; y < J.length; y++) {
      const i = J[x], j = J[y]; if (!r.v[i] || r.v[i] !== r.v[j]) { continue; }
      const side = r.v[i], b = (1 - ((K[i] || {})[j] || 0)) * Math.sqrt(W[i][side] * W[j][side]); s += side === 'a' ? b : -b;
    }
  }
  return s > 0 ? 'attack' : (s < 0 ? 'defend' : a.verdict);
}

/* ---------- 物差し ---------- */
function score(rows, call) {
  let n = 0, atk = 0, nz = 0, hit = 0, gain = 0, atkD = 0;
  rows.forEach(r => {
    const c = call(r); n++;
    if (c === 'attack') { atk++; gain += r.d; atkD += r.d; }
    if (r.d !== 0) { nz++; if ((c === 'attack') === (r.d > 0)) { hit++; } }
  });
  return { n, atk: atk / Math.max(1, n), hit: nz ? hit / nz : NaN, gain: n ? gain / n : NaN, atkAvg: atk ? atkD / atk : NaN, nz };
}
/* 線を引き直す：決める用で、並べる数 ≧ 線 を攻めにした時の当たりが一番高い線（同じなら平均の得が高い方）。半々の線も出す。 */
function fitLines(fit, key, lex) {
  const rs = fit.filter(r => r.sn[key]);
  if (!rs.length) { return null; }
  const sorted = rs.slice().sort((x, y) => lex(x.sn[key], y.sn[key]));
  /* 線 t = sorted[i].sn（i 番目から上が攻め）。同じ値の頭だけを候補にする */
  const n = sorted.length;
  const sufHitA = new Array(n + 1).fill(0), sufGain = new Array(n + 1).fill(0), preHitD = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) { sufHitA[i] = sufHitA[i + 1] + (sorted[i].d > 0 ? 1 : 0); sufGain[i] = sufGain[i + 1] + sorted[i].d; }
  for (let i = 0; i < n; i++) { preHitD[i + 1] = preHitD[i] + (sorted[i].d < 0 ? 1 : 0); }
  const nzAll = sorted.filter(r => r.d !== 0).length || 1;
  let best = null, half = null;
  for (let i = 0; i <= n; i++) {
    if (i > 0 && i < n && lex(sorted[i].sn[key], sorted[i - 1].sn[key]) === 0) { continue; }
    const t = i < n ? sorted[i].sn[key] : null;   /* null＝全部守り */
    const hit = (sufHitA[i] + preHitD[i]) / nzAll, gain = sufGain[i] / n, share = (n - i) / n;
    const c = { t, hit, gain, share };
    if (!best || hit > best.hit + 1e-12 || (Math.abs(hit - best.hit) <= 1e-12 && gain > best.gain)) { best = c; }
    if (!half || Math.abs(share - 0.5) < Math.abs(half.share - 0.5)) { half = c; }
  }
  return { best, half };
}
const callLine = (key, t, lex) => r => (t === null || !r.sn[key]) ? 'defend' : (lex(r.sn[key], t) >= 0 ? 'attack' : 'defend');

/* ---------- 書き出し ---------- */
const pct = x => (isFinite(x) ? (x * 100).toFixed(1) + '%' : '—');
const sgn = x => (isFinite(x) ? ((x >= 0 ? '+' : '') + Math.round(x)) : '—');
const r6 = x => Math.round(x * 1e6) / 1e6;
const NAMES = { butler: '執事', strategist: '軍師', blunt: 'ずんだ', lady: 'お嬢様', french: 'マダム', ichihime: '一姫', sensei: '先生', cat: '現場猫', eda: '枝豆', ai: '紳士（AI）', usagi: '兎', oomoto: '大元（点数の判定）' };
function wText(W) { return '  const REVOTE_W = {\n' + Object.keys(W).map(k => '    ' + k + ': { a: ' + r6(W[k].a) + ', d: ' + r6(W[k].d) + ' }').join(',\n') + '\n  };'; }
function kText(K, keys) { return '  const REVOTE_K = {\n' + keys.map(i => '    ' + i + ': { ' + keys.filter(j => j !== i).map(j => j + ': ' + r6(K[i][j] || 0)).join(', ') + ' }').join(',\n') + '\n  };'; }
function soloText(S) { return '  const JUDGE_SOLO_LINE = { ' + Object.keys(S).map(k => k + ': ' + JSON.stringify(S[k])).join(', ') + ' };'; }

function report(files) {
  const T0 = Date.now();
  const J = loadBody();
  const keys = Object.keys(J.W);
  const rows = [];
  files.forEach(f => readTsv(f).rows.forEach(r => rows.push(r)));
  const seen = new Set(); const uniq = rows.filter(r => { const k = r['手']; if (seen.has(k)) { return false; } seen.add(k); return true; });
  const j = judgeAll(uniq, J);
  const fit = j.rows.filter(r => r.half === 'fit'), chk = j.rows.filter(r => r.half === 'chk');
  const m = measure(fit, keys);
  const L = [];
  const p = s => L.push(s);
  p('# 枠 729 の A：打ち比べ（押し／完全オリ）を正解にした出し直し（段 3）');
  p('');
  p('- 皿：' + files.map(f => path.relative(ROOT, f).replace(/\\/g, '/')).join('・') + '（' + uniq.length + '手・山 ' + new Set(uniq.map(r => r['局'])).size + '）');
  p('- 当て直した手 ' + j.rows.length + '（analyze が落ちた ' + j.failed + '／皿の verdict と合わなかった ' + j.mismatch + '＝今の本体で回した皿なら 0）');
  p('- 決める用（偶数局）' + fit.length + '手・確かめる用（奇数局）' + chk.length + '手。決める用で差が 0 でない ' + m.nz + '手のうち攻めが正解 ' + pct(m.baseA));
  const dz = j.rows.filter(r => r.d === 0).length;
  p('- 差が 0（押しもオリも同じ点）の手：' + dz + '（' + pct(dz / Math.max(1, j.rows.length)) + '）＝当たりに数えない。平均の得には 0 として入る');
  p('- 正解：差（押しの点 − 完全オリの点）> 0 なら攻め・< 0 なら守り。平均の得＝一手あたり（攻めと言った手は差・守りと言った手は 0）＝いつも守りと比べた得');
  p('');

  const newW = m.W, newK = m.K;
  const forms = [
    ['今の判定（大元＋決め直し・本体の今の重み）', r => revote(r, J.W, J.K)],
    ['決め直した重みでの判定（同じ式・重みだけ新）', r => revote(r, newW, newK)],
    ['analyze だけ（決め直さない）', r => r.a.verdict],
    ['いつも守り', () => 'defend'],
    ['いつも攻め', () => 'attack']
  ];
  p('## 1. 判定の形ごとの当たりと平均の得');
  p('');
  p('| 形 | 攻めの割合（全部） | 当たり 決める用／確かめる用 | 平均の得 決める用／確かめる用 | 攻めと言った手の平均差 |');
  p('|---|---|---|---|---|');
  const sc = {};
  forms.forEach(([name, call]) => {
    const s = score(j.rows, call), f = score(fit, call), c = score(chk, call); sc[name] = { f, c };
    p('| ' + name + ' | ' + pct(s.atk) + ' | ' + pct(f.hit) + '／' + pct(c.hit) + ' | ' + sgn(f.gain) + '／' + sgn(c.gain) + ' | ' + sgn(s.atkAvg) + ' |');
  });
  p('');
  const nowC = sc[forms[0][0]].c, newC = sc[forms[1][0]].c;
  const wOk = newC.hit > nowC.hit && newC.gain > nowC.gain;
  p('**目安（REVOTE_W・REVOTE_K）**：確かめる用で 当たり ' + pct(nowC.hit) + '→' + pct(newC.hit) + '・平均の得 ' + sgn(nowC.gain) + '→' + sgn(newC.gain) + ' ＝ ' + (wOk ? '**どちらも今より良い（差し替えの候補）**' : '**どちらかが今より良くない（入れない側）**'));
  p('');

  p('## 2. 審判ごとの的中と重み（決める用）');
  p('');
  p('| 審判 | 口を開いた | 攻めの的中 | 守りの的中 | 重なりの割引 | 新 攻め／守り | 本体の今 攻め／守り |');
  p('|---|---|---|---|---|---|---|');
  keys.forEach(k => {
    const o = m.info[k];
    p('| ' + (NAMES[k] || k) + ' | ' + o.open + ' | ' + (isNaN(o.accA) ? '—' : pct(o.accA) + '（' + o.na + '）') + ' | ' + (isNaN(o.accD) ? '—' : pct(o.accD) + '（' + o.nd + '）') +
      ' | ×' + o.disc.toFixed(2) + ' | ' + r6(newW[k].a) + '／' + r6(newW[k].d) + ' | ' + r6(J.W[k].a) + '／' + r6(J.W[k].d) + ' |');
  });
  p('');

  p('## 3. 一人だけ（JUDGE_SOLO_LINE）：今の線と引き直した線');
  p('');
  p('| 審判 | 今の線 | 今の線 当たり 決／確 | 今の線 得 決／確 | 引き直した線（当たり最大） | 新 当たり 決／確 | 新 得 決／確 | 新の攻めの割合 | 半々の線 | 目安 |');
  p('|---|---|---|---|---|---|---|---|---|---|');
  const newSolo = {}, soloOk = {};
  Object.keys(J.SOLO).forEach(k => {
    const cur = J.SOLO[k];
    const cf = score(fit, callLine(k, cur, J.lex)), cc = score(chk, callLine(k, cur, J.lex));
    const fl = fitLines(fit, k, J.lex);
    if (!fl) { p('| ' + (NAMES[k] || k) + ' | ' + JSON.stringify(cur) + ' | — | — | 引けない | — | — | — | — | — |'); newSolo[k] = cur; return; }
    const t = fl.best.t;
    const nf = score(fit, callLine(k, t, J.lex)), nc = score(chk, callLine(k, t, J.lex));
    const ok = nc.hit > cc.hit && nc.gain > cc.gain;
    soloOk[k] = ok;
    newSolo[k] = (ok && t !== null) ? t : cur;
    p('| ' + (NAMES[k] || k) + ' | ' + JSON.stringify(cur) + ' | ' + pct(cf.hit) + '／' + pct(cc.hit) + ' | ' + sgn(cf.gain) + '／' + sgn(cc.gain) +
      ' | ' + (t === null ? '（全部守り）' : JSON.stringify(t)) + ' | ' + pct(nf.hit) + '／' + pct(nc.hit) + ' | ' + sgn(nf.gain) + '／' + sgn(nc.gain) + ' | ' + pct(nf.atk) +
      ' | ' + (fl.half.t === null ? '（全部守り）' : JSON.stringify(fl.half.t)) + '（' + pct(fl.half.share) + '） | ' + (ok ? '良い' : '入れない') + ' |');
  });
  p('');
  p('＊引き直した線が「全部守り」になった審判は、一人だけにすると全部の手を守りにするのが一番当たる、という意味。その時は今の線を残す（貼る表では今の線のまま）。');
  p('＊目安「良い」＝確かめる用で当たりも平均の得も今の線より上。「入れない」審判は貼る表で今の線のまま。');
  p('');

  p('## 4. 差し替える時の数の表（段 4 で窓が使う。ここでは本体に入れていない）');
  p('');
  p('REVOTE_W・REVOTE_K：' + (wOk ? '差し替えの候補' : '入れない側（下は参考）'));
  p('');
  p('```js');
  p(wText(newW));
  p(kText(newK, keys));
  p('```');
  p('');
  p('JUDGE_SOLO_LINE（「良い」審判だけ引き直した線・他は今の線のまま）：');
  p('');
  p('```js');
  p(soloText(newSolo));
  p('```');
  p('');
  p('かかった時間 ' + Math.round((Date.now() - T0) / 1000) + '秒');
  return { md: L.join('\n') + '\n', json: { hands: j.rows.length, fit: fit.length, chk: chk.length, baseA: m.baseA, revote: { ok: wOk, now: nowC, next: newC, W: newW, K: newK }, solo: { ok: soloOk, line: newSolo } } };
}

function main() {
  const merge = many('--merge');
  let files = listTsv(many('--tsv'));
  if (merge.length) {
    const out = path.resolve(one('--out', path.join(ROOT, 'reports', 'w729-pf-all.tsv')));
    const n = mergeTsv(listTsv(merge), out);
    console.error('繋いだ：' + n + '手 → ' + out);
    files = [out];
  }
  if (!files.length) { console.error('皿が無い（--tsv か --merge）'); process.exit(2); }
  const r = report(files);
  const md = one('--md', ''), js = one('--json', '');
  if (md) { fs.mkdirSync(path.dirname(path.resolve(md)), { recursive: true }); fs.writeFileSync(path.resolve(md), r.md); console.error('書いた：' + md); }
  if (js) { fs.writeFileSync(path.resolve(js), JSON.stringify(r.json, null, 1) + '\n'); console.error('書いた：' + js); }
  if (!md) { process.stdout.write(r.md); }
}
if (require.main === module) { main(); }
