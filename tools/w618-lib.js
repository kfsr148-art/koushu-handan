// 枠 618 の共通部品（読むだけ・本体は書き替えない）。tools/w618-table.js・w618-search.js・w618-nested.js・w618-explain.js が使う。
//   ＊40000手を局ごとに10の束に分ける（foldOf）。束ごとの表（まとまり）を持ち、「10束それぞれで測った差」の一番弱い束の値（minFold）で強さを付ける。
//   ＊登り（climbMin）：611 と同じ座標上り（始まり＝全員5・一人ずつ10・残りは種つきの乱数）。目的は「一番弱い束の差」（611 の全体の差でなく）。
//     途中で一つの束が今の最良以下と分かれば残りの束を数えずに捨てる（結果は同じ・速いだけ）。登りの本数は時間でなく数で決める（入れ子の10回と本番で同じ手順にするため）。
//   ＊worker は このファイル自身（w618 'climb'）。w611-lib.js の worker とは task を持たないので混ざらない。
'use strict';
const L = require('./w611-lib.js');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const { KEYS, SEED, rng, nDiff, makeFast } = L;
const NFOLD = 10, FOLD_SEED = 618;

/* 局ごとに10の束へ（局の並びを種つきの乱数で混ぜて、並びの番号を10で割った余り＝同じ局は同じ束）。games は局の名の配列。 */
function foldMap(games) {
  const r = rng(FOLD_SEED); const order = games.map(g => ({ g, x: r() })).sort((p, q) => p.x - q.x || (p.g < q.g ? -1 : 1));
  const m = new Map(); order.forEach((o, i) => m.set(o.g, i % NFOLD)); return m;
}
/* まとまりの平たい並び [n,s,vi,m,…] を足し合わせる */
function mergeG(list) {
  const mp = new Map();
  for (const g of list) { for (let i = 0; i < g.length; i += 4) { const k = g[i + 2] * 32768 + g[i + 3]; let e = mp.get(k); if (!e) { e = [0, 0, g[i + 2], g[i + 3]]; mp.set(k, e); } e[0] += g[i]; e[1] += g[i + 1]; } }
  const arr = [...mp.values()].sort((p, q) => q[0] - p[0] || p[2] - q[2] || p[3] - q[3]);
  const out = []; arr.forEach(e => out.push(e[0], e[1], e[2], e[3])); return out;
}
const finiteOr = d => (isFinite(d) ? d : -Infinity);

/* 束ごとの差：folds＝束ごとの g の並び。戻り {mins, min, diffs[]} */
function foldDiffs(Fs, u) { const diffs = Fs.map(F => finiteOr(F.diff(u))); return { diffs, min: Math.min.apply(null, diffs) }; }

function pickDistinct(list, n) {
  const picks = [];
  for (const o of list) { if (picks.length >= n) { break; } if (picks.every(p => nDiff(p.u, o.u) >= 2 && Math.abs(p.best - o.best) > 1e-9)) { picks.push(o); } }
  return picks;
}

function spawn618(W) { return new Promise((res, rej) => { const w = new Worker(__filename, { workerData: W }); w.once('message', res); w.once('error', rej); }); }
/* 登りを NW 本の worker で回す。戻り {climbs, finished, list:[{u,best}](強い順・上位だけ)} */
async function runClimb(folds, C, nClimbs, endAt, NW) {
  const rs = await Promise.all(Array.from({ length: NW }, (_, w) => spawn618({ w618: 'climb', folds, C, w, step: NW, endAt, nClimbs })));
  const m = new Map(); rs.forEach(r => r.top.forEach(([b, k]) => { if (!m.has(k) || m.get(k) < b) { m.set(k, b); } }));
  const list = [...m.entries()].map(([k, b]) => ({ u: k.split(',').map(Number), best: b })).filter(o => isFinite(o.best)).sort((p, q) => q.best - p.best);
  return { climbs: rs.reduce((s, r) => s + r.climbs, 0), finished: rs.reduce((s, r) => s + r.finished, 0), cut: rs.some(r => r.cut), list };
}

function workerRun618() {
  const W = workerData; const Fs = W.folds.map(g => makeFast(g, W.C)); const K = Fs.length;
  const memo = new Map(); const ord = Array.from({ length: K }, (_, i) => i);
  const evalU = (u, thr) => {
    const key = u.join(','); const c = memo.get(key); if (c !== undefined) { return c; }
    let m = Infinity;
    for (let j = 0; j < K; j++) {
      const f = ord[j]; const d = finiteOr(Fs[f].diff(u)); if (d < m) { m = d; }
      if (m <= thr) { if (j > 0) { ord.splice(j, 1); ord.unshift(f); } return m; }   /* 今の最良を越えられない＝残りは数えない（値は覚えない） */
    }
    if (memo.size > 300000) { memo.clear(); }
    memo.set(key, m); return m;
  };
  const starts = [KEYS.map(() => 5)].concat(KEYS.map((k, q) => KEYS.map((_, i) => (i === q ? 10 : 0))));
  let climbs = 0, finished = 0, cut = false; const ends = new Map();
  for (let ci = W.w; ci < W.nClimbs; ci += W.step) {
    if (Date.now() > W.endAt) { cut = true; break; }
    const rs = rng(SEED + 3 + ci * 7919);
    let u = ci < starts.length ? starts[ci].slice() : KEYS.map(() => Math.floor(rs() * 11));
    let best = evalU(u, -Infinity), done = false;
    outer: for (let sweep = 0; sweep < 40; sweep++) {
      let moved = false;
      for (const i of KEYS.map((k, i) => i).sort(() => rs() - 0.5)) {
        for (let v = 0; v <= 10; v++) { if (v === u[i]) { continue; } const t = u.slice(); t[i] = v; const s = evalU(t, best + 1e-9); if (s > best + 1e-9) { best = s; u = t; moved = true; } }
        if (Date.now() > W.endAt) { cut = true; break outer; }
      }
      if (!moved) { done = true; break; }
    }
    climbs++; if (done) { finished++; }
    if (isFinite(best)) { ends.set(u.join(','), best); if (ends.size > 4000) { const kept = [...ends.entries()].sort((p, q) => q[1] - p[1]).slice(0, 1000); ends.clear(); kept.forEach(([a, b]) => ends.set(a, b)); } }
  }
  const top = [...ends.entries()].sort((p, q) => q[1] - p[1]).slice(0, 400).map(([k, b]) => [b, k]);
  parentPort.postMessage({ climbs, finished, cut, top });
}
if (!isMainThread && workerData && workerData.w618 === 'climb') { workerRun618(); }
module.exports = Object.assign({}, L, { NFOLD, foldMap, mergeG, foldDiffs, pickDistinct, runClimb, finiteOr });
