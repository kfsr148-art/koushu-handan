// 雲で：審判を一人だけにして判定した時の数（枠 576 の段1・審判の重みを本人が1〜10で動かす遊びの前の下見）。
//   ＊皿は v1523 と同じ：reports/cloud-shinpan-omomi-rec-20261123-104345.tsv（2,706局・10,824手・雲で回した記録）。回し直さない。
//   ＊物差しも v1523（scratchpad/jobs/shinpan-omomi.js）と同じ：
//       偶数局＝線を決める用／奇数局＝確かめる用。当たり＝その局で点が増えた手は攻め・減った手は守りが正解（増減0は数えない）。
//       analyze は core-probe.js の makeAnalyze（本体の字面を差し込む）で、席・風なし（'E','E'）・ドラ0 のまま当て直す。
//       審判の票は本体の tenLeans()（字面で読む・写しを持たない）。決め直しは本体の revoteVerdict と同じ式（REVOTE_W／REVOTE_K も本体から読む）。
//   ＊出すもの（標準出力＝job.yml が reports/cloud-judge-solo-run-<刻>.md に綴る）：
//       ① 審判ごとに「今の線のまま一人だけ」：口を開いた割合・その中の攻めの割合・大元（analyze の判定）／今の判定（決め直し後）との一致・当たり。
//       ② 審判ごとに「半々になる線を引き直して一人だけ」：引いた線・攻めの割合（決める用／確かめる用）・大元／今の判定との一致・当たり（決める用／確かめる用）・
//          攻めの平均点／守りの平均点・今の判定の当たりからどれだけ落ちるか。
//       ③ 参考：今の判定（全員5に当たる形）・大元だけ・11人の票を全部の手に当てた形（11-14 の②＝攻め46.3% と同じ形）の攻めの割合と当たり。
//   ＊線を引き直す物差し（各審判の「攻めに寄るほど大きい数」）は、今の線（tenLeans の字面）をそのまま一本の数に並べた物。
//     並べた数で今の線を引くと tenLeans と同じ票になるかを全部の手で突き合わせ、食い違いの数を出す（0 のはず）。
//     数が飛び飛び（ドラの枚数など）の審判は、ちょうど半々にはならない。届いた割合をそのまま出す。
//   ＊本体（koushu-handan.html）・声・重みは書き替えない。読むだけ。書くのは標準出力だけ。
//   使い方：node scratchpad/jobs/judge-solo-run.js              … 雲（全部の局。job.yml の only=judge-solo-run.js）
//           node scratchpad/jobs/judge-solo-run.js --limit 20   … 手元の試し（頭から20局だけ。数に意味は無い）
//           node scratchpad/jobs/judge-solo-run.js --tsv <記録> … 別の記録で
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const BODY = path.join(ROOT, 'koushu-handan.html');
const PLATE = path.join(ROOT, 'reports', 'cloud-shinpan-omomi-rec-20261123-104345.tsv');
const T0 = Date.now(), LIMIT_MS = 1300 * 1000;   /* job.yml の上限 1500秒より手前で自分から止める */

/* ---------- 本体から字面で読み出す（shinpan-omomi.js と同じ読み方） ---------- */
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
  const src = ['  function usagiLean(', '  function tenLeans(', '  function edaVoteLean(', '  function countIsolatedRealTiles(']
    .map(h => readBlock(lines, h, '{', '}')).join('\n');
  const W = readBlock(lines, '  const REVOTE_W = ', '{', '}'), K = readBlock(lines, '  const REVOTE_K = ', '{', '}');
  const f = new Function('localStorage', 'var hand=null;\n' + src + '\n' + W + '\n' + K +
    '\nreturn { setHand:function(h){hand=h;}, tenLeans:tenLeans, countIso:countIsolatedRealTiles, W:REVOTE_W, K:REVOTE_K };');
  return f({ getItem: function () { return null; } });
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

/* ---------- 審判ごとの「攻めに寄るほど大きい数」 ----------
   now＝今の線：m >= a なら攻め・m <= d なら守り・間は黙る（a・d は tenLeans の字面を並べ直した値）。
   ここに無い者：判定獣（今の判定の顔・自分の票を持たない）。 */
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
  /* 大元（analyze の判定）は点数を持たない（形の足り・受けの広さ・ドラで分ける決まり）。線を引き直すための「仮の物差し」：
     国士・役満の芽は最上・あとは（良形−必要数）を先に、受けの広さを次に並べる。今の線＝analyze の判定そのもの（この数では引かない）。 */
  { key: 'base', name: '大元（analyze）', m: (a, h) => ((a.kokushiSeen || a.yakumanReach) ? BIG : 0) + (a.goodShapes - a.shapeNeeded) * 1000 + (a.acceptTiles || 0), now: null }
];
const leanBy = (j, x) => (x.m >= j.now.a ? 'a' : (x.m <= j.now.d ? 'd' : ''));

/* ---------- 決め直し（本体の revoteVerdict と同じ式） ---------- */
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
function judgeAll(rows, J) {
  const { makeAnalyze, parseHand } = require(path.join(ROOT, 'core-probe.js'));
  const analyze = makeAnalyze(BODY);
  const out = []; let mismatch = 0, failed = 0, leanDiff = 0, cut = false;
  const leanDiffBy = {};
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
    JUDGES.forEach(j => { if (!j.now) { return; } const l = leanBy(j, { m: m[j.key] }); if (l !== (v[j.key] || '')) { leanDiff++; leanDiffBy[j.key] = (leanDiffBy[j.key] || 0) + 1; } });
    const row = { half: (Number(r['局']) % 2 === 0) ? 'fit' : 'chk', pts, a, v, m, base: a.verdict };
    row.now = revote(row, J.W, J.K, false);
    row.all = revote(row, J.W, J.K, true);
    out.push(row);
  }
  return { rows: out, mismatch, failed, leanDiff, leanDiffBy, cut };
}

/* ---------- 物差し ---------- */
const pct = x => (isFinite(x) ? (x * 100).toFixed(1) + '%' : '—');
const sgn = x => (isFinite(x) ? ((x >= 0 ? '+' : '') + Math.round(x)) : '—');
const pp = x => (isFinite(x) ? ((x >= 0 ? '+' : '') + (x * 100).toFixed(1)) : '—');
/* call(row) → 'attack'／'defend'／''（黙る＝数えない） */
function score(rows, call) {
  const s = { n: 0, spoke: 0, atk: 0, agBase: 0, agNow: 0, nz: 0, hit: 0, atkPts: 0, defPts: 0 };
  rows.forEach(r => {
    s.n++; const c = call(r); if (!c) { return; }
    s.spoke++; if (c === 'attack') { s.atk++; s.atkPts += r.pts; } else { s.defPts += r.pts; }
    if (c === r.base) { s.agBase++; } if (c === r.now) { s.agNow++; }
    if (r.pts !== 0) { s.nz++; if ((c === 'attack') === (r.pts > 0)) { s.hit++; } }
  });
  return {
    speak: s.spoke / Math.max(1, s.n), atk: s.atk / Math.max(1, s.spoke), agBase: s.agBase / Math.max(1, s.spoke), agNow: s.agNow / Math.max(1, s.spoke),
    hit: s.hit / Math.max(1, s.nz), atkAvg: s.atk ? s.atkPts / s.atk : NaN, defAvg: (s.spoke - s.atk) ? s.defPts / (s.spoke - s.atk) : NaN, nz: s.nz
  };
}
/* 決める用の手で、攻めの割合がいちばん50%に近くなる線 t（m >= t で攻め）を選ぶ */
function fitLine(rows, key) {
  const ms = rows.map(r => r.m[key]).sort((x, y) => x - y);
  if (!ms.length) { return { t: NaN, share: NaN }; }
  const uniq = [...new Set(ms)];
  let best = null;
  uniq.forEach(t => {
    let lo = 0, hi = ms.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (ms[mid] < t) { lo = mid + 1; } else { hi = mid; } }
    const share = (ms.length - lo) / ms.length;   /* m >= t の割合 */
    if (!best || Math.abs(share - 0.5) < Math.abs(best.share - 0.5)) { best = { t, share }; }
  });
  return best;
}
const showT = t => (Math.abs(t) >= BIG / 2 ? (t > 0 ? 'BIG+' + Math.round(t - BIG) : '-BIG+' + Math.round(t + BIG)) : String(t));

function report(file, tag, limitGames) {
  const J = loadJudges();
  const rows = readRows(file, limitGames);
  console.log('皿 … ' + tag + '（' + rows.length + '行・局数 ' + new Set(rows.map(r => r['局'])).size + (limitGames ? '・頭から ' + limitGames + '局だけの試し' : '') + '）');
  const j = judgeAll(rows, J);
  console.log('当て直した手 ' + j.rows.length + '（analyze が落ちた ' + j.failed + '／記録の判定と合わなかった ' + j.mismatch + '）' + (j.cut ? '　＊上限 ' + LIMIT_MS / 1000 + '秒で当て直しを切った' : ''));
  console.log('並べた数で今の線を引いた票と tenLeans の票の食い違い：' + j.leanDiff + '（' + (Object.keys(j.leanDiffBy).map(k => k + ' ' + j.leanDiffBy[k]).join('・') || 'なし') + '）＝0 のはず');
  const fit = j.rows.filter(r => r.half === 'fit'), chk = j.rows.filter(r => r.half === 'chk');
  const nz = fit.filter(r => r.pts !== 0);
  console.log('決める用（偶数局）' + fit.length + '手／確かめる用（奇数局）' + chk.length + '手。決める用で点が動いた ' + nz.length + '手のうち攻めが正解 ' + pct(nz.filter(r => r.pts > 0).length / Math.max(1, nz.length)));
  console.log('');

  const refNow = score(j.rows, r => r.now), refNowF = score(fit, r => r.now), refNowC = score(chk, r => r.now);
  console.log('### ③ 参考（全部の手）');
  console.log('');
  console.log('| 形 | 攻めの割合 | 当たり（全部／決める用／確かめる用） | 攻めの平均点 | 守りの平均点 |');
  console.log('|---|---|---|---|---|');
  const ref = (label, call) => { const s = score(j.rows, call), f = score(fit, call), c = score(chk, call); console.log('| ' + label + ' | ' + pct(s.atk) + ' | ' + pct(s.hit) + '／' + pct(f.hit) + '／' + pct(c.hit) + ' | ' + sgn(s.atkAvg) + ' | ' + sgn(s.defAvg) + ' |'); };
  ref('今の判定（大元＋際どい手の決め直し＝全員5に当たる形）', r => r.now);
  ref('大元だけ（analyze の判定・決め直さない）', r => r.base);
  ref('11人の票を全部の手に当てた（11-14 の②の形）', r => r.all);
  ref('いつも攻め', r => 'attack');
  ref('いつも守り', r => 'defend');
  console.log('');

  console.log('### ① 今の線のまま一人だけ（黙る手は数えない）');
  console.log('');
  console.log('| 審判 | 口を開いた割合 | その中の攻め | 大元と同じ | 今の判定と同じ | 当たり（点が動いた手） | 攻めの平均点 | 守りの平均点 |');
  console.log('|---|---|---|---|---|---|---|---|');
  JUDGES.forEach(jd => {
    const call = jd.now ? (r => { const l = leanBy(jd, { m: r.m[jd.key] }); return l === 'a' ? 'attack' : (l === 'd' ? 'defend' : ''); }) : (r => r.base);
    const s = score(j.rows, call);
    console.log('| ' + jd.name + ' | ' + pct(s.speak) + ' | ' + pct(s.atk) + ' | ' + pct(s.agBase) + ' | ' + pct(s.agNow) + ' | ' + pct(s.hit) + '（' + s.nz + '）| ' + sgn(s.atkAvg) + ' | ' + sgn(s.defAvg) + ' |');
  });
  console.log('');

  console.log('### ② 半々になる線を引き直して一人だけ（線は決める用で引き、確かめる用にもそのまま当てる・全部の手で口を開く）');
  console.log('');
  console.log('| 審判 | 引いた線（攻め＝数≧線） | 攻めの割合 決める用／確かめる用 | 大元と同じ | 今の判定と同じ | 当たり 決める用／確かめる用 | 今の判定の当たりとの差（確かめる用・ポイント） | 攻めの平均点 | 守りの平均点 |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  JUDGES.forEach(jd => {
    const L = fitLine(fit, jd.key);
    const call = r => (r.m[jd.key] >= L.t ? 'attack' : 'defend');
    const f = score(fit, call), c = score(chk, call), s = score(j.rows, call);
    console.log('| ' + jd.name + ' | ' + showT(L.t) + ' | ' + pct(f.atk) + '／' + pct(c.atk) + ' | ' + pct(s.agBase) + ' | ' + pct(s.agNow) + ' | ' + pct(f.hit) + '／' + pct(c.hit) + ' | ' + pp(c.hit - refNowC.hit) + ' | ' + sgn(s.atkAvg) + ' | ' + sgn(s.defAvg) + ' |');
  });
  console.log('');
  console.log('＊今の判定の当たり：決める用 ' + pct(refNowF.hit) + '／確かめる用 ' + pct(refNowC.hit) + '。点が動いた手では攻めが正解の方が少ないので、攻めを半々まで増やすと当たりは下がりやすい（いつも守り＝地の値の当たり）。');
  console.log('＊数が飛び飛び（執事＝ドラの枚数、枝豆＝対子の種類 など）の審判は、ちょうど半々の線が無い。届いた割合をそのまま出している。');
  console.log('＊大元の線は「仮の物差し」（国士・役満の芽＞（良形−必要数）×1000＋受けの広さ）で引いた。本体の analyze は点数を持たない。');
  console.log('＊判定獣は表に無い：自分の票を持たず、今の判定の顔（虎・龍・鳥／羊・鼠）として出るだけ。');
  console.log('');
  console.log('かかった時間 ' + Math.round((Date.now() - T0) / 1000) + '秒');
}

const argv = process.argv.slice(2);
const ia = argv.indexOf('--limit'), it = argv.indexOf('--tsv');
const limitGames = ia >= 0 ? Math.max(1, Number(argv[ia + 1]) || 20) : 0;
const file = it >= 0 ? path.resolve(argv[it + 1]) : PLATE;
report(file, path.relative(ROOT, file).replace(/\\/g, '/'), limitGames);
