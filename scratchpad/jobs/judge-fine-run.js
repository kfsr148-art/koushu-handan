// 雲で：審判の数を細かくして（今の数の同点を、その審判が既に持つ値で割って）半々の線を引き直した時の数（枠 577 の段1）。
//   ＊二回目（12-09）：w577-fine.js にお嬢様（[今の数, baseShanten]）を足して回し直す。
//   ＊三回目（12-09・枠 580）：届かなかった5人（ずんだ・先生・兎・マダム・一姫）を、数えている物の一つ一つを牌の数だけで細かい点にした並べで回し直す（w580-a／b／c）。
//   ＊judge-solo-run.js（枠 576）の写し。元は変えない。皿・物差し・決め直しの式は 576 と同じ：
//       皿 reports/cloud-shinpan-omomi-rec-20261123-104345.tsv（2,706局・10,824手）。回し直さない。
//       偶数局＝線を決める用／奇数局＝確かめる用。当たり＝その局で点が増えた手は攻め・減った手は守りが正解（増減0は数えない）。
//       analyze は core-probe.js の makeAnalyze（本体の字面）で、席・風なし（'E','E'）・ドラ0。票は本体の tenLeans（字面で読む）。
//   ＊細かくする値（並べる数）：
//       11人 … 同じ置き場（scratchpad/jobs/）の w577-fine.js を require する。形は
//              module.exports = { keys:[...], fine:{ <key>:(ctx) => [今の数, 細かい値…] }, note:{ <key>:'…' } }
//              ctx = { a（analyze の返り）, h（handStats）, catN, tiles, v（tenLeans の票）, m（576 と同じ今の数の表） }
//              w577-fine.js が無い・その審判が無い時は、今の数だけ（[今の数]）で回る。
//       大元 … この台本の中に持つ（key 'oomoto'）。analyze が判定に使う値だけで、判定と同じ向きに辞書順で並べる：
//              [判定（攻1／守0）, 判定の中の段, 良形−必要数, 受けの広さ（acceptTiles）, ドラの値（doraValue）, −向聴（baseShanten）]
//              判定の中の段：攻め＝国士・役満の芽で攻め 2／形が足りて攻め 1／形は足りぬが広さで攻め（borderline）0
//                            守り＝形は足りるが狭くて守り（borderline）2／形が足りず守り 1／九種九牌で守り 0
//              判定が先頭なので、攻めの手はどれも守りの手より上（今の判定の境は動かない・境の内側の順を細かくするだけ）。
//              576 の「仮の物差し」（（良形−必要数）×1000＋受けの広さ）は使わない。
//   ＊出すもの（標準出力＝job.yml が reports/cloud-judge-fine-run-<刻>.md に綴る）：
//       審判ごと（11人＋大元）に、引いた線・攻めの割合（決める用／確かめる用）・48〜52% に入ったか・線ちょうどの手の数（前／後）・
//       今の線との突き合わせ（0 のはず）・半々の線の動き（攻→守／守→攻）・大元との一致・当たり（決める用／確かめる用）・576 ②との差。
//       加えて「全員5」（REVOTE_W／REVOTE_K は本体のまま・決め直しの範囲も今のまま）の本体 revoteVerdict と今の判定の食い違い（0 のはず）。
//   ＊本体（koushu-handan.html）・声・重みは書き替えない。読むだけ。書くのは標準出力だけ。1300秒を越えたら自分から止める。
//   使い方：node scratchpad/jobs/judge-fine-run.js              … 雲（全部の局。job.yml の only=judge-fine-run.js）
//           node scratchpad/jobs/judge-fine-run.js --limit 20   … 手元の試し（頭から20局だけ。数に意味は無い）
//           node scratchpad/jobs/judge-fine-run.js --tsv <記録> … 別の記録で
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const BODY = path.join(ROOT, 'koushu-handan.html');
const PLATE = path.join(ROOT, 'reports', 'cloud-shinpan-omomi-rec-20261123-104345.tsv');
const FINE_FILE = path.join(__dirname, 'w577-fine.js');
const T0 = Date.now(), LIMIT_MS = 1300 * 1000;   /* job.yml の上限 1500秒より手前で自分から止める */

/* 576 ② の大元の当たり（仮の物差しで引いた線・reports/cloud-judge-solo-run-20261209-062855.md）。差を出すためだけに置く。 */
const OOMOTO_576 = { line: '-972（仮の物差し）', atkFit: 0.499, atkChk: 0.498, hitFit: 0.562, hitChk: 0.562 };

/* ---------- 本体から字面で読み出す（judge-solo-run.js と同じ読み方＋revoteVerdict） ---------- */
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
function loadJudges() {
  const lines = fs.readFileSync(BODY, 'utf8').split(/\r?\n/);
  const src = ['  function usagiLean(', '  function tenLeans(', '  function edaVoteLean(', '  function countIsolatedRealTiles(', '  function revoteVerdict(']
    .map(h => readBlock(lines, h, '{', '}')).join('\n');
  const W = readBlock(lines, '  const REVOTE_W = ', '{', '}'), K = readBlock(lines, '  const REVOTE_K = ', '{', '}');
  const f = new Function('localStorage', 'var hand=null;\n' + W + '\n' + K + '\n' + src +
    '\nreturn { setHand:function(h){hand=h;}, tenLeans:tenLeans, countIso:countIsolatedRealTiles, revoteVerdict:revoteVerdict, W:REVOTE_W, K:REVOTE_K };');
  return f({ getItem: function () { return null; } });
}
function loadFine() {
  if (!fs.existsSync(FINE_FILE)) { return { ok: false, why: 'w577-fine.js が無い（今の数だけで回した）', keys: [], fine: {}, note: {} }; }
  try {
    const m = require(FINE_FILE);
    return { ok: true, why: 'w577-fine.js を読んだ', keys: m.keys || Object.keys(m.fine || {}), fine: m.fine || {}, note: m.note || {} };
  } catch (e) { return { ok: false, why: 'w577-fine.js が読めない（' + String(e && e.message || e).slice(0, 120) + '）・今の数だけで回した', keys: [], fine: {}, note: {} }; }
}

/* ---------- 記録 ---------- */
function readRows(file, limitGames) {
  const ls = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#');
  if (!ls.length) { return []; }
  const head = ls[0].split('\t'); const out = []; const seen = new Set();
  for (const l of ls.slice(1)) {
    const c = l.split('\t'); if (c.length < head.length - 8) { continue; }
    const o = {}; head.forEach((h, i) => { o[h] = c[i]; });
    if (limitGames) { seen.add(o['局']); if (seen.size > limitGames) { break; } }
    out.push(o);
  }
  return out;
}

/* ---------- 審判ごとの「今の数」（judge-solo-run.js と同じ） ---------- */
function handStats(tiles, a) {
  const c = {};
  tiles.forEach(x => { if (x.suit !== 'cat') { c[x.code] = (c[x.code] || 0) + 1; } });
  const pairKinds = Object.keys(c).filter(k => c[k] >= 2).length;
  const om = tiles.filter(x => x.suit === 'honor' && c[x.code] === 1).length;
  const yaochu = tiles.filter(x => x.suit === 'honor' || x.num === 1 || x.num === 9).length;
  const used = {};
  (a.shapeTiles || []).forEach(x => { const k = (x.suit === 'honor') ? ('h' + x.code) : (x.suit + x.num); used[k] = (used[k] || 0) + (x.n || 1); });
  let fl = 0;
  tiles.forEach(x => {
    if (x.suit === 'cat') { return; }
    const k = (x.suit === 'honor') ? ('h' + x.code) : (x.suit + x.num);
    if (used[k] > 0) { used[k]--; return; }
    if (x.suit !== 'honor' && x.num >= 2 && x.num <= 8) { fl++; }
  });
  const sn = { man: 0, pin: 0, sou: 0 };
  tiles.forEach(x => { if (sn[x.suit] !== undefined) { sn[x.suit]++; } });
  return { pairKinds, om, yaochu, fl, oneSuitMax: Math.max(sn.man, sn.pin, sn.sou), def: (a.defHonors || 0) + (a.defTerminals || 0) };
}
const BIG = 1e6;
const JUDGES = [
  { key: 'butler', name: '執事', m: (a, h) => a.doraValue, now: { a: 1, d: 0 } },
  { key: 'strategist', name: '軍師', m: (a, h) => { const sh = a.baseShanten, acc = a.acceptTiles || 0; return sh <= 2 ? BIG + acc : (sh === 3 ? acc - 30 : (sh === 4 ? acc - 70 : -BIG + acc)); }, now: { a: 0, d: -1 } },
  { key: 'blunt', name: 'ずんだ', m: (a, h) => a.goodShapes, now: { a: 4, d: 1 } },
  { key: 'lady', name: 'お嬢様', m: (a, h) => ((a.baseShanten <= 3) ? 5 : 6) - h.def, now: { a: 1, d: 0 } },
  { key: 'french', name: 'マダム', m: (a, h) => -h.fl, now: { a: -1, d: -5 } },
  { key: 'ichihime', name: '一姫', m: (a, h) => ((a.yakumanReach || a.kokushiSeen) ? 100 : 0) + (a.yakuhaiPair ? 10 : 0) + h.pairKinds, now: { a: 4, d: -Infinity } },
  { key: 'sensei', name: '先生', m: (a, h) => h.oneSuitMax, now: { a: 6, d: -Infinity } },
  { key: 'cat', name: '現場猫', m: (a, h, catN) => -catN, now: { a: 0, d: -4 } },
  { key: 'eda', name: '枝豆', m: (a, h) => h.pairKinds, now: { a: 2, d: 1 } },
  { key: 'ai', name: '紳士（AI）', m: (a, h) => -(h.om * 20 + h.yaochu), now: { a: -2, d: -60 } },
  { key: 'usagi', name: '兎', m: (a, h) => (a.fillWeak === 0 ? 0 : -(a.fillWeak * 2 + ((a.fillGood >= 3 && a.goodShapes <= 3) ? 1 : 0))), now: { a: 0, d: -3 } },
  /* 大元：今の数＝判定（攻1／守0）。今の線＝1（＝analyze の判定そのもの）。 */
  { key: 'oomoto', name: '大元（analyze）', m: (a) => (a.verdict === 'attack' ? 1 : 0), now: { a: 1, d: 0 } }
];

/* 大元の細かい並べ方（analyze の判定の決まりの中の値だけ・判定と同じ向き）。 */
function oomotoKey(a) {
  const atk = a.verdict === 'attack' ? 1 : 0;
  const shapeOK = a.goodShapes >= a.shapeNeeded;
  let tier;
  if (atk) { tier = (a.kokushiSeen || a.yakumanReach) ? 2 : (shapeOK ? 1 : 0); }
  else { tier = (a.kyushu && !a.kokushiSeen && !a.yakumanReach) ? 0 : (shapeOK ? 2 : 1); }
  return [atk, tier, a.goodShapes - a.shapeNeeded, a.acceptTiles || 0, a.doraValue || 0, -(a.baseShanten)];
}

/* ---------- 辞書順 ---------- */
const num = x => (typeof x === 'number' && !isNaN(x) ? x : -Infinity);
function cmp(x, y) {
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) { const p = num(x[i]), q = num(y[i]); if (p < q) { return -1; } if (p > q) { return 1; } }
  return 0;
}
const keyStr = k => k.map(x => (x === -Infinity ? '-∞' : (Math.abs(x) >= BIG / 2 ? (x > 0 ? 'BIG+' + Math.round(x - BIG) : '-BIG+' + Math.round(x + BIG)) : String(x)))).join(',');

/* ---------- 決め直し（本体の revoteVerdict と同じ式・576 と同じ） ---------- */
function revote(r, W, K, everyHand) {
  const a = r.a;
  if (a.kokushiSeen || a.yakumanReach) { return a.verdict; }
  if (!everyHand && !(a.borderline || a.goodShapes - a.shapeNeeded === -1)) { return a.verdict; }
  const J = Object.keys(W); let s = 0;
  J.forEach(j => { if (r.v[j] === 'a') { s += W[j].a; } else if (r.v[j] === 'd') { s -= W[j].d; } });
  for (let x = 0; x < J.length; x++) {
    for (let y = x + 1; y < J.length; y++) {
      const i = J[x], j = J[y]; if (!r.v[i] || r.v[i] !== r.v[j]) { continue; }
      const side = r.v[i], b = (1 - K[i][j]) * Math.sqrt(W[i][side] * W[j][side]); s += side === 'a' ? b : -b;
    }
  }
  return s > 0 ? 'attack' : (s < 0 ? 'defend' : a.verdict);
}

/* ---------- 当て直し ---------- */
function judgeAll(rows, J, F) {
  const { makeAnalyze, parseHand } = require(path.join(ROOT, 'core-probe.js'));
  const analyze = makeAnalyze(BODY);
  const out = []; let mismatch = 0, failed = 0, cut = false, five = 0, fineErr = {}, headDiff = {};
  for (const r of rows) {
    if (Date.now() - T0 > LIMIT_MS) { cut = true; break; }
    const pts = Number(r['点棒']); if (!isFinite(pts) || r['点棒'] === '') { continue; }
    const tiles = parseHand(r['配牌']);
    let a; try { a = analyze(tiles, 'E', 'E', 0); } catch (e) { failed++; continue; }
    if (!a || a.tooMany) { continue; }
    if (a.verdict !== r['verdict']) { mismatch++; }
    const catN = tiles.filter(t => t.suit === 'cat').length + J.countIso(tiles.filter(t => t.suit !== 'cat'));
    J.setHand(tiles);
    const v = {};
    J.tenLeans(a, catN).forEach(x => { if (J.W[x.key]) { v[x.key] = x.lean || ''; } });
    const h = handStats(tiles, a);
    const m = {};
    JUDGES.forEach(j => { m[j.key] = j.m(a, h, catN); });
    const row = { half: (Number(r['局']) % 2 === 0) ? 'fit' : 'chk', pts, a, v, m, base: a.verdict };
    row.now = revote(row, J.W, J.K, false);
    /* 全員5：本体の revoteVerdict（重み・範囲とも本体のまま）を当てた判定と、今の判定を突き合わせる */
    J.setHand(tiles);
    const rv = J.revoteVerdict(a, catN);
    if ((rv ? rv.to : a.verdict) !== row.now) { five++; }
    /* 細かい並べ方 */
    const k = {};
    const ctx = { a, h, catN, tiles, v, m };
    JUDGES.forEach(j => {
      if (j.key === 'oomoto') { k[j.key] = oomotoKey(a); return; }
      const fn = F.fine[j.key];
      if (typeof fn !== 'function') { k[j.key] = [m[j.key]]; return; }
      let arr;
      try { arr = fn(ctx); } catch (e) { fineErr[j.key] = (fineErr[j.key] || 0) + 1; arr = null; }
      if (!Array.isArray(arr) || !arr.length) { fineErr[j.key] = (fineErr[j.key] || 0) + (arr === null ? 0 : 1); arr = [m[j.key]]; }
      if (arr[0] !== m[j.key]) { headDiff[j.key] = (headDiff[j.key] || 0) + 1; }
      k[j.key] = arr;
    });
    row.k = k;
    out.push(row);
  }
  return { rows: out, mismatch, failed, cut, five, fineErr, headDiff };
}

/* ---------- 物差し ---------- */
const pct = x => (isFinite(x) ? (x * 100).toFixed(1) + '%' : '—');
const pp = x => (isFinite(x) ? ((x >= 0 ? '+' : '') + (x * 100).toFixed(1)) : '—');
function score(rows, call) {
  const s = { n: 0, atk: 0, agBase: 0, nz: 0, hit: 0 };
  rows.forEach(r => {
    s.n++; const c = call(r);
    if (c === 'attack') { s.atk++; }
    if (c === r.base) { s.agBase++; }
    if (r.pts !== 0) { s.nz++; if ((c === 'attack') === (r.pts > 0)) { s.hit++; } }
  });
  return { atk: s.atk / Math.max(1, s.n), agBase: s.agBase / Math.max(1, s.n), hit: s.hit / Math.max(1, s.nz) };
}
/* 決める用で、攻めの割合（key >= 線）がいちばん50%に近い線。keyOf(row) は配列。 */
function fitLine(rows, keyOf) {
  const ks = rows.map(keyOf).sort(cmp);
  if (!ks.length) { return { t: null, share: NaN, tie: 0 }; }
  let best = null, i = 0;
  while (i < ks.length) {
    let j = i; while (j + 1 < ks.length && cmp(ks[j + 1], ks[i]) === 0) { j++; }
    const share = (ks.length - i) / ks.length;   /* key >= ks[i] の割合 */
    if (!best || Math.abs(share - 0.5) < Math.abs(best.share - 0.5)) { best = { t: ks[i], share, tie: j - i + 1 }; }
    i = j + 1;
  }
  return best;
}
const in4852 = x => (x >= 0.48 && x <= 0.52 ? '入った' : '外れ');

function report(file, tag, limitGames) {
  const J = loadJudges();
  const F = loadFine();
  const rows = readRows(file, limitGames);
  console.log('皿 … ' + tag + '（' + rows.length + '行・局数 ' + new Set(rows.map(r => r['局'])).size + (limitGames ? '・頭から ' + limitGames + '局だけの試し' : '') + '）');
  console.log('細かい値 … ' + F.why + (F.ok ? '（審判 ' + F.keys.length + '人：' + F.keys.join('・') + '）' : ''));
  const j = judgeAll(rows, J, F);
  console.log('当て直した手 ' + j.rows.length + '（analyze が落ちた ' + j.failed + '／記録の判定と合わなかった ' + j.mismatch + '）' + (j.cut ? '　＊上限 ' + LIMIT_MS / 1000 + '秒で当て直しを切った' : ''));
  console.log('全員5（REVOTE_W／REVOTE_K は本体のまま・決め直しの範囲も今のまま・本体の revoteVerdict）で今の判定と食い違う手：' + j.five + '＝0 のはず');
  const he = Object.keys(j.headDiff), fe = Object.keys(j.fineErr);
  console.log('w577-fine.js の先頭（今の数）が 576 の今の数と違った手：' + (he.length ? he.map(k => k + ' ' + j.headDiff[k]).join('・') : 'なし') + '＝0 のはず／細かい値が組めなかった手：' + (fe.length ? fe.map(k => k + ' ' + j.fineErr[k]).join('・') : 'なし'));
  const fit = j.rows.filter(r => r.half === 'fit'), chk = j.rows.filter(r => r.half === 'chk');
  console.log('決める用（偶数局）' + fit.length + '手／確かめる用（奇数局）' + chk.length + '手');
  const refC = score(chk, r => r.now), refF = score(fit, r => r.now);
  console.log('今の判定の当たり：決める用 ' + pct(refF.hit) + '／確かめる用 ' + pct(refC.hit));
  console.log('');

  console.log('### 半々の線を細かい並べ方で引き直して一人だけ（線は決める用で引き、確かめる用にそのまま当てる・全部の手で口を開く）');
  console.log('');
  console.log('| 審判 | 引いた線（攻め＝並び≧線） | 攻めの割合 決める用／確かめる用 | 48〜52% 決める用／確かめる用 | 線ちょうどの手（決める用・前→後） | 今の線との突き合わせ（0 のはず） | 半々の線の動き 攻→守／守→攻（全部の手） | 大元と同じ | 当たり 決める用／確かめる用 | 576 ②との差（確かめる用・ポイント） | 今の判定との差（確かめる用・ポイント） |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  const notes = [];
  JUDGES.forEach(jd => {
    /* 細かくする前（今の数だけ）＝ 576 ② と同じ線 */
    const L0 = fitLine(fit, r => [r.m[jd.key]]);
    const call0 = r => (cmp([r.m[jd.key]], L0.t) >= 0 ? 'attack' : 'defend');
    /* 細かくした後 */
    const L1 = fitLine(fit, r => r.k[jd.key]);
    const call1 = r => (cmp(r.k[jd.key], L1.t) >= 0 ? 'attack' : 'defend');
    /* 突き合わせ：細かい並べ方で線を（今の線, -∞…）に置くと、今の線（tenLeans の攻めの線・大元は analyze の判定）と同じ攻めになるか */
    const nowLine = [jd.now.a];
    let incons = 0;
    j.rows.forEach(r => { const c0 = r.m[jd.key] >= jd.now.a, c1 = cmp(r.k[jd.key], nowLine) >= 0; if (c0 !== c1) { incons++; } });
    let a2d = 0, d2a = 0;
    j.rows.forEach(r => { const x = call0(r), y = call1(r); if (x === 'attack' && y === 'defend') { a2d++; } else if (x === 'defend' && y === 'attack') { d2a++; } });
    const f1 = score(fit, call1), c1 = score(chk, call1), s1 = score(j.rows, call1);
    const c0 = score(chk, call0);
    const base576 = jd.key === 'oomoto' ? OOMOTO_576.hitChk : c0.hit;
    console.log('| ' + jd.name + ' | ' + (L1.t ? keyStr(L1.t) : '—') + ' | ' + pct(f1.atk) + '／' + pct(c1.atk) + ' | ' + in4852(f1.atk) + '／' + in4852(c1.atk) +
      ' | ' + L0.tie + '→' + L1.tie + ' | ' + incons + ' | ' + a2d + '／' + d2a + ' | ' + pct(s1.agBase) + ' | ' + pct(f1.hit) + '／' + pct(c1.hit) +
      ' | ' + pp(c1.hit - base576) + ' | ' + pp(c1.hit - refC.hit) + ' |');
    if (jd.key === 'oomoto') { notes.push('大元：576 ②の線は仮の物差しで ' + OOMOTO_576.line + '・攻めの割合 ' + pct(OOMOTO_576.atkFit) + '／' + pct(OOMOTO_576.atkChk) + '・当たり ' + pct(OOMOTO_576.hitFit) + '／' + pct(OOMOTO_576.hitChk) + '。「576 ②との差」はこの確かめる用の当たりから。今の数（判定だけ）の線は ' + keyStr(L0.t) + '・攻め ' + pct(score(fit, call0).atk) + '・当たり 確かめる用 ' + pct(c0.hit) + '。'); }
    else if (F.note[jd.key]) { notes.push(jd.name + '：' + F.note[jd.key]); }
  });
  console.log('');
  console.log('＊大元の並べ方（この台本の中・analyze の判定の値だけ）：[判定（攻1／守0）, 判定の中の段, 良形−必要数, acceptTiles, doraValue, −baseShanten]。段＝攻め：国士・役満の芽 2／形が足りる 1／広さで格上げ 0・守り：形は足りるが狭い 2／形が足りない 1／九種九牌 0。');
  console.log('＊「線ちょうどの手」＝決める用で、並びが引いた線とちょうど同じ手の数（前＝今の数だけ／後＝細かくした並び）。');
  console.log('＊「今の線との突き合わせ」＝細かい並びで線を（今の攻めの線, -∞…）に置いた時、今の線（tenLeans の攻め・大元は analyze の判定）と攻めが食い違う手（全部の手）。0 でなければ並べ方が今の数と向きを違えている。');
  console.log('＊「半々の線の動き」＝今の数だけで引いた半々の線（576 ②の線）で攻めだった手が、細かくして引き直した線で守りに落ちた数（攻→守）と逆（守→攻）。半々の線が今の数の同点の塊を割ると攻→守が出る（大元は判定が先頭なので 0 のはず）。');
  notes.forEach(n => console.log('＊' + n));
  console.log('');
  console.log('かかった時間 ' + Math.round((Date.now() - T0) / 1000) + '秒');
}

const argv = process.argv.slice(2);
const ia = argv.indexOf('--limit'), it = argv.indexOf('--tsv');
const limitGames = ia >= 0 ? Math.max(1, Number(argv[ia + 1]) || 20) : 0;
const file = it >= 0 ? path.resolve(argv[it + 1]) : PLATE;
report(file, path.relative(ROOT, file).replace(/\\/g, '/'), limitGames);
