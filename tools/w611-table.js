// 枠 611 段1「表と分布」：審判の重みの採点の表を作り、100点の線を決める（読むだけ・本体は書き替えない）。雲で：scratchpad/jobs/w611-table.js が呼ぶ。
//   ＊表：確かめる半分 B の手 20000 を全部使い、judgeDecide に渡る材料（票の三進数・札）が同じ手を「まとまり」にして、まとまりごとに手の数と点棒の合計を持つ。
//     探しに使わない半分 A も同じ形にして reports/w611-groups-a.json へ（段2・段3が使う）。皿・当て直し・半分け（局ごと・種 607）は w609-table.js／w607-weights.js と同じ。
//   ＊100点の線 d100（612）：ランダムの重み（12の目を各 0〜10 の一様・全員0 は引き直し）100万組の B の差のうち、上から 5万組に1組（上位 0.002%）の所（小数第2位で切り捨て）。
//     0点＝差0・間はまっすぐ・0〜100 で止める（jw609Score の式のまま）。線を決めたのと別の種のランダム 20万組で、100点が 1〜10組になる事と、90・95・99点以上の割合を出す。
//   ＊突き合わせ：手ごとの judgeDecide／まとまりごとの judgeDecide（本体の字面）／速い数え方／本物の tenLeans で当て直した差、の四つが全部ぴったり同じ事を数える。
//   ＊内側の上限（作法35）：当て直しは 650秒で切る。全体 1350秒（job.yml の外側は 1500秒）。重い段（100万組）は worker_threads で並べる（空きの数まで・最大4）。子の命令は使わない。
//   ＊出すもの：reports/w611-table.json（表・d100・分布の要約）・reports/w611-groups-a.json・reports/w611-table.md（段1の要約）。
//   使い方：node tools/w611-table.js
//           node tools/w611-table.js --limit 13 --dist 20000 --check 5000 --out <dir>   … 手元の試し（頭から13局＝数に意味は無い）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const L = require('./w611-lib.js');
const { KEYS, J11, NAMES, SEED, CHUNK, rng, randU, scoreOf, U, ALL, STRONG, GROUPS, sgn, makeFast, spawn, ROOT, BODY } = L;
const PLATE = path.join(ROOT, 'core-battle-log-10k.tsv');
const T0 = Date.now(), DIST_SEED = 611, CHECK_SEED = 6110, PREP_MS = 650 * 1000;
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const elapsed = () => Math.round((Date.now() - T0) / 1000);

function readRows(file, lim) {
  const ls = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#');
  const head = ls[0].split('\t'); const out = []; const seen = new Set();
  for (const l of ls.slice(1)) { const c = l.split('\t'); if (c.length < head.length - 8) { continue; } const o = {}; head.forEach((h, i) => { o[h] = c[i]; }); if (lim) { seen.add(o['局']); if (seen.size > lim) { break; } } out.push(o); }
  return out;
}
/* A・B の両半分を当て直す（607 と同じ種で半分け・同じ順で硬貨）。B は本物の側の突き合わせ用に手牌も持つ。 */
function prepare(rows, B) {
  const { makeAnalyze, parseHand } = require(path.join(ROOT, 'core-probe.js'));
  const analyze = makeAnalyze(BODY);
  const games = [...new Set(rows.map(r => r['局']))];
  const r0 = rng(SEED); const order = games.map(g => ({ g, x: r0() })).sort((p, q) => p.x - q.x);
  const halfOf = new Map(); order.forEach((o, i) => halfOf.set(o.g, i < order.length / 2 ? 0 : 1));
  const rc = rng(SEED * 7 + 1);
  const HA = [], HB = []; let cut = false;
  const solo = u => { const o = KEYS.map(() => 0); o[KEYS.indexOf(u)] = 10; return o; };
  for (const r of rows) {
    const pts = Number(r['点棒']); if (r['点棒'] === '' || !isFinite(pts)) { continue; }
    const tiles = parseHand(r['配牌']);
    let a; try { a = analyze(tiles, 'E', 'E', 0); } catch (e) { continue; }
    if (!a || a.tooMany) { continue; }
    const coin = rc() < 0.5 ? 0.25 : 0.75;
    const half = halfOf.get(r['局']);
    if (Date.now() - T0 > PREP_MS) { cut = true; break; }
    const catN = tiles.filter(t => t.suit === 'cat').length + B.countIso(tiles.filter(t => t.suit !== 'cat'));
    B.setHand(tiles);
    const vv = {}; B.tenLeans(a, catN).forEach(x => { if (B.W[x.key]) { vv[x.key] = x.lean || ''; } });
    const h = { pts, game: r['局'], base: a.verdict, v: J11.map(k => vv[k] || ''), fixed: !!(a.kokushiSeen || a.yakumanReach) || !(a.borderline || a.goodShapes - a.shapeNeeded === -1), coin, solo: [] };
    B.setCoin(coin);
    KEYS.forEach(k => { B.setWeights(solo(k)); const d = B.judgeDecide(a, catN, tiles); h.solo.push((d.rv ? d.rv.to : a.verdict) === 'attack'); });
    if (half === 1) { h.a = a; h.tiles = tiles; h.catN = catN; HB.push(h); } else { HA.push(h); }
  }
  return { HA, HB, cut };
}
function realDecide(B, h, u) { B.setWeights(u); B.setCoin(h.coin); B.setHand(h.tiles); const d = B.judgeDecide(h.a, h.catN, h.tiles); return d.rv ? d.rv.to : h.base; }
function realDiff(B, hands, u) {
  let na = 0, sa = 0, nd = 0, sd = 0;
  for (const h of hands) { if (realDecide(B, h, u) === 'attack') { na++; sa += h.pts; } else { nd++; sd += h.pts; } }
  return (na && nd) ? sa / na - sd / nd : NaN;
}
function materialOf(h) {
  let vi = 0, p = 1; h.v.forEach(c => { vi += p * (c === 'a' ? 1 : (c === 'd' ? 2 : 0)); p *= 3; });
  let m = (h.fixed ? 1 : 0) | (h.base === 'attack' ? 2 : 0) | (h.coin < 0.5 ? 4 : 0);
  h.solo.forEach((b, q) => { if (b) { m |= (8 << q); } });
  return [vi, m];
}
function group(hands) {
  const mp = new Map();
  for (const h of hands) { const [vi, m] = materialOf(h); const k = vi * 32768 + m; let g = mp.get(k); if (!g) { g = { n: 0, s: 0, vi, m }; mp.set(k, g); } g.n++; g.s += h.pts; }
  return [...mp.values()].sort((p, q) => q.n - p.n || p.vi - q.vi || p.m - q.m);
}
const flat = gs => { const g = []; gs.forEach(x => g.push(x.n, x.s, x.vi, x.m)); return g; };
const handView = h => ({ pts: h.pts, v: h.v, fixed: h.fixed, base: h.base, coin: h.coin, solo: h.solo });

async function main() {
  const lines = []; const say = s => { lines.push(s); console.log(s); };
  const limitGames = argv.includes('--limit') ? Math.max(1, Number(arg('--limit')) || 13) : 0;
  const NDIST = Number(arg('--dist', 1000000)), NCHECK = Number(arg('--check', 200000));
  const NW = Math.max(1, Math.min(Number(arg('--workers', 0)) || os.cpus().length, 4));
  const OUTD = arg('--out', '');
  const { loadJudge } = require('./w611-score-draft.js');
  const B = L.loadReal();
  const rows = readRows(PLATE, limitGames);
  say('皿 … core-battle-log-10k.tsv（' + rows.length + '行・局数 ' + new Set(rows.map(r => r['局'])).size + (limitGames ? '・頭から ' + limitGames + '局だけの試し＝数に意味は無い' : '') + '）・並べる手 ' + NW);
  const P = prepare(rows, B);
  const BH = P.HB, AH = P.HA;
  say('当て直した手：確かめる半分 B ' + BH.length + '（全部使う）／探しに使わない半分 A ' + AH.length + '（半分け＝局ごと・種 ' + SEED + '）・' + elapsed() + '秒' + (P.cut ? '　＊上限で切った' : ''));
  const gsB = group(BH), gsA = group(AH);
  const gB = flat(gsB), gA = flat(gsA);
  say('まとまり：B ' + gsB.length + '（1まとまり平均 ' + (BH.length / gsB.length).toFixed(1) + ' 手）・A ' + gsA.length);
  const J = loadJudge();
  const C = L.makeC(B);
  const tableB = { keys: KEYS, n: BH.length, d100: 1, g: gB }; J.setTable(tableB);
  const FB = makeFast(gB, C);
  say('');

  /* ---- 突き合わせ ---- */
  const forms = [['全員5', ALL(5)], ['607 の最強', STRONG], ['ずんだだけ1', U({ blunt: 1 })], ['全員0', ALL(0)]].concat(GROUPS);
  KEYS.forEach(k => forms.push(['一人だけ ' + NAMES[k], U({ [k]: 10 })]));
  const nFixed = forms.length; const rr = rng(DIST_SEED + 5);
  for (let t = 0; t < 50; t++) { forms.push(['乱数' + (t + 1), randU(rr)]); }
  const hv = BH.map(handView);
  const same = (x, y) => (isFinite(x) ? x === y : !isFinite(y));
  let ok1 = 0, ok2 = 0; const bad = []; let msHand = 0, msGrp = 0, msFast = 0;
  forms.forEach(([l, u]) => {
    let t = process.hrtime.bigint(); const a = J.calcHands(hv, u); msHand += Number(process.hrtime.bigint() - t) / 1e6;
    t = process.hrtime.bigint(); const b = J.calc(u); msGrp += Number(process.hrtime.bigint() - t) / 1e6;
    t = process.hrtime.bigint(); const c = FB.full(u); msFast += Number(process.hrtime.bigint() - t) / 1e6;
    if (same(a.diff, b.diff) && a.atk === b.atk) { ok1++; } else { bad.push('まとめ ' + l + '：手ごと ' + a.diff + '／まとめ ' + b.diff); }
    if (same(a.diff, FB.diffOf(c)) && a.atk === (c.na / (c.na + c.nd))) { ok2++; } else { bad.push('fast ' + l + '：手ごと ' + a.diff + '／fast ' + FB.diffOf(c)); }
  });
  say('## 突き合わせ（B の 20000手）');
  say('');
  say('名前つき ' + nFixed + ' 形＋種つきランダム 50組＝' + forms.length + ' 形：手ごとに judgeDecide を呼んだ差・攻めの割合と、①まとまりごとに judgeDecide を呼んだ数が一致 ' + ok1 + '／' + forms.length + '、②速い数え方（fast）が一致 ' + ok2 + '／' + forms.length + (bad.length ? '　＊食い違い：' + bad.slice(0, 5).join('｜') : '＝全部一致'));
  const rx = rng(DIST_SEED + 9); let ok3 = 0; const bad3 = [];
  for (let t = 0; t < 300; t++) { const u = randU(rx); const b = J.calc(u), c = FB.full(u); if (same(b.diff, FB.diffOf(c)) && b.atk === c.na / (c.na + c.nd)) { ok3++; } else if (bad3.length < 3) { bad3.push(u.join(',')); } }
  say('さらにランダム 300組（別の種）で、まとまりごとの judgeDecide と fast の差・攻めの割合が一致：' + ok3 + '／300' + (bad3.length ? '　＊' + bad3.join('｜') : ''));
  say('数え方の速さ（' + forms.length + ' 形の合計）：手ごと ' + Math.round(msHand) + 'ms／まとまりごと judgeDecide ' + Math.round(msGrp) + 'ms／fast ' + Math.round(msFast) + 'ms');
  const rforms = forms.slice(0, 4).concat(GROUPS, forms.slice(nFixed, nFixed + 10)); const rbad = [];
  rforms.forEach(([l, u]) => { const real = realDiff(B, BH, u), a = J.calcHands(hv, u); if (!same(real, a.diff)) { rbad.push(l + '：本物 ' + real + '／材料 ' + a.diff); } });
  say('本物（当て直しの tenLeans・本物の judgeDecide）で数えた差との突き合わせ：' + rforms.length + ' 形のうち食い違い ' + rbad.length + '（0 のはず）' + (rbad.length ? '　' + rbad.slice(0, 5).join('｜') : '') + '・' + elapsed() + '秒');
  say('');

  /* ---- 100点の線 ---- */
  const chunksOf = (N, w) => { const nc = Math.ceil(N / CHUNK), a = []; for (let i = w; i < nc; i += NW) { a.push(i); } return a; };
  const runDist = async (N, seed) => {
    const rs = await Promise.all(Array.from({ length: NW }, (_, w) => spawn({ task: 'dist', g: gB, C, seed, count: N, chunks: chunksOf(N, w) })));
    const all = new Float64Array(N); let o = 0; rs.forEach(r => { all.set(r.diffs, o); o += r.diffs.length; });
    return all;
  };
  const tD0 = Date.now();
  const dd = await runDist(NDIST, DIST_SEED);
  const sorted = Float64Array.from(dd).sort().reverse();
  const rank = frac => sorted[Math.max(0, Math.min(sorted.length - 1, Math.round(NDIST * frac) - 1))];
  const d100Raw = rank(1 / 50000), d100 = Math.floor(d100Raw * 100) / 100;
  say('## ① 100点の線（ランダムの重み ' + NDIST + '組・種 ' + DIST_SEED + '・各目 0〜10・全員0 は引き直し・B の 20000手の差・' + Math.round((Date.now() - tD0) / 1000) + '秒）');
  say('');
  let finiteN = 0; for (let i = 0; i < dd.length; i++) { if (isFinite(dd[i])) { finiteN++; } }
  const quant = { r1000: rank(1 / 1000), r10000: rank(1 / 10000), r50000: d100Raw, top: sorted[0], median: sorted[Math.floor(NDIST / 2)] };
  say('差が出る組 ' + finiteN + '／' + NDIST + '。差の分布の上から：1/1000 ＝ ' + sgn(quant.r1000) + '・1/10000 ＝ ' + sgn(quant.r10000) + '・1/50000 ＝ ' + sgn(d100Raw) + '（上から ' + Math.max(1, Math.round(NDIST / 50000)) + ' 番目）・一番上 ' + sgn(quant.top) + '・中央値 ' + sgn(quant.median) + '。');
  say('**100点の線 d100 ＝ ' + d100 + '（1/50000 の差の小数第2位で切り捨て）**');
  const hist = new Array(11).fill(0); for (let i = 0; i < dd.length; i++) { hist[Math.min(10, Math.floor(scoreOf(dd[i], d100) / 10))]++; }
  say('');
  say('| 点 | ' + hist.map((x, i) => (i === 10 ? '100' : (i * 10) + '〜' + (i * 10 + 9))).join(' | ') + ' |');
  say('|---|' + hist.map(() => '---').join('|') + '|');
  say('| 組数 | ' + hist.join(' | ') + ' |');
  say('');
  say('## ② 確かめ（線を決めたのと別の種 ' + CHECK_SEED + '・ランダム ' + NCHECK + '組）');
  say('');
  const dc = await runDist(NCHECK, CHECK_SEED);
  const cnt = th => { let c = 0; for (let i = 0; i < dc.length; i++) { if (scoreOf(dc[i], d100) >= th) { c++; } } return c; };
  const c100 = cnt(100), c99 = cnt(99), c95 = cnt(95), c90 = cnt(90);
  const pc = c => c + '組（' + (c / NCHECK * 100).toFixed(3) + '%）';
  say('100点：' + pc(c100) + '／99点以上：' + pc(c99) + '／95点以上：' + pc(c95) + '／90点以上：' + pc(c90) + '。' + (c100 >= 1 && c100 <= 10 ? '**100点は 1〜10組に収まった（合格）**' : '**100点が 1〜10組に収まらなかった（' + c100 + '組）**') + '・' + elapsed() + '秒');
  say('');
  const table = { keys: KEYS, n: BH.length, d100, g: gB, quant, check: { n: NCHECK, c100, c99, c95, c90 } };
  const json = JSON.stringify(table);
  say('## 表');
  say('');
  say('表 JSON（段1の分。最強・説明は段2・3 が足す）' + Buffer.byteLength(json) + 'バイト・まとまり ' + gsB.length + '・手 ' + table.n + '・d100 ' + d100);
  J.setTable(table); J.calc(ALL(5));
  const ts = []; for (let t = 0; t < 20; t++) { const u = KEYS.map((k, i) => (i * 3 + t * 7) % 11); const a = process.hrtime.bigint(); J.calc(u); ts.push(Number(process.hrtime.bigint() - a) / 1e6); }
  ts.sort((p, q) => p - q);
  say('一回の採点（本体の形＝まとまりごとに judgeDecide を呼ぶ・node・この機械）：20回の中央値 ' + ts[10].toFixed(1) + 'ms／最大 ' + ts[19].toFixed(1) + 'ms');
  say('段1のかかった時間 ' + elapsed() + '秒');
  if (limitGames && !OUTD) { return; }
  const outDir = OUTD ? path.resolve(OUTD) : path.join(ROOT, 'reports');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'w611-table.json'), json);
  fs.writeFileSync(path.join(outDir, 'w611-groups-a.json'), JSON.stringify({ n: AH.length, g: gA }));
  fs.writeFileSync(path.join(outDir, 'w611-table.md'), '# 枠 611：採点の表（B の手全部・まとめた表・線は上位 1/50000）\n\n## 段1：表と分布\n\n手の数 ' + table.n + '・まとまり ' + gsB.length + '・d100 ' + d100 + '\n\n' + lines.join('\n') + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
