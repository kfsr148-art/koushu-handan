// 枠 611 の共通部品（読むだけ・本体は書き替えない）。tools/w611-table.js（表と分布）・w611-search.js（探しと証し）・w611-explain.js（説明）が使う。
//   ＊速い数え方 makeFast：まとまり（judgeDecide に渡る材料＝票の三進数・札 が同じ手）ごとに、judgeDecide と同じ式で攻守を数える。
//   ＊上界 makeBound：重みの箱（各目の下限〜上限）の上で、どの組もこの値を越えられない上界を返す（分枝限定法用）。
//   ＊worker（並べる）：分布（dist）・座標上り（climb）・分枝限定（bb）。このファイル自身を Worker として起こす。
'use strict';
const fs = require('fs'), path = require('path');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const ROOT = path.join(__dirname, '..');
const BODY = path.join(ROOT, 'koushu-handan.html');
const KEYS = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei', 'cat', 'eda', 'ai', 'usagi', 'oomoto'];
const J11 = KEYS.slice(0, 11);
const SEED = 607, CHUNK = 10000;
const NAMES = { butler: '執事', strategist: '軍師', blunt: 'ずんだ', lady: 'お嬢様', french: 'マダム', ichihime: '一姫', sensei: '先生', cat: '現場猫', eda: '枝豆', ai: '紳士（AI）', usagi: '兎', oomoto: '大元' };
function rng(seed) { let s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const randU = r => { let u; do { u = KEYS.map(() => Math.floor(r() * 11)); } while (u.every(x => x === 0)); return u; };
const scoreOf = (diff, d100) => (!isFinite(diff) || !(d100 > 0)) ? 0 : Math.max(0, Math.min(100, Math.round(diff / d100 * 100)));
const U = o => KEYS.map(k => (o[k] || 0));
const ALL = v => KEYS.map(() => v);
const STRONG = U({ butler: 10, strategist: 5, blunt: 10, lady: 1, french: 5, ichihime: 0, sensei: 0, cat: 2, eda: 0, ai: 9, usagi: 7, oomoto: 10 });
const GROUPS = [
  ['ヨシ！組（現場猫10）', U({ cat: 10 })], ['石橋組（執事と兎5）', U({ butler: 5, usagi: 5 })], ['イケイケ組（先生と現場猫5）', U({ sensei: 5, cat: 5 })],
  ['AIに丸投げ組（紳士10）', U({ ai: 10 })], ['動物園組（現場猫と兎5）', U({ cat: 5, usagi: 5 })], ['お茶会組（お嬢様・マダム・執事5）', U({ lady: 5, french: 5, butler: 5 })],
  ['人間だけ組（人柄7人5）', U({ butler: 5, strategist: 5, blunt: 5, lady: 5, french: 5, ichihime: 5, sensei: 5 })]
];
const sgn = x => (isFinite(x) ? ((x >= 0 ? '+' : '') + (Math.round(x * 100) / 100)) : '—');
const wstr = u => KEYS.map((k, i) => NAMES[k] + u[i]).join('・');
/* 形が違うか：12の目のうち2つ以上が違う（大元は 0 か 1以上かだけで比べる） */
const canon = u => u.map((x, i) => (i === 11 ? (x > 0 ? 1 : 0) : x));
const nDiff = (p, q) => { const a = canon(p), b = canon(q); let n = 0; for (let i = 0; i < 12; i++) { if (a[i] !== b[i]) { n++; } } return n; };

function readBlock(lines, head) {
  const i = lines.findIndex(l => l.startsWith(head)); if (i < 0) { throw new Error('本体に見つからない: ' + head.trim()); }
  let depth = 0, started = false; const out = [];
  for (let j = i; j < lines.length; j++) { out.push(lines[j]); for (const ch of lines[j]) { if (ch === '{') { depth++; started = true; } else if (ch === '}') { depth--; } } if (started && depth <= 0) { break; } }
  return out.join('\n');
}
/* 本体の judgeDecide（字面）。当て直し（tenLeans）も使う版。W・K・SOLO を返す。 */
function loadReal() {
  const lines = fs.readFileSync(BODY, 'utf8').split(/\r?\n/);
  const funcs = ['  function usagiLean(', '  function tenLeans(', '  function edaVoteLean(', '  function countIsolatedRealTiles(', '  function toneBlocksOneSuit('].map(h => readBlock(lines, h)).join('\n');
  const a = lines.findIndex(l => l.startsWith('  const REVOTE_W = ')), dh = lines.findIndex(l => l.startsWith('  function judgeDecide('));
  const region = lines.slice(a, dh).join('\n') + '\n' + readBlock(lines.slice(dh), '  function judgeDecide(');
  const store = { w: '{}' }, coin = { v: 0.5 };
  const ls = { getItem: k => (k === 'judgeWeights' ? store.w : null), setItem: () => { } };
  const M = Object.create(Math); M.random = () => coin.v;
  const f = new Function('localStorage', 'Math', 'var hand=null;\n' + funcs + '\n' + region + '\nreturn { setHand:function(h){hand=h;}, tenLeans:tenLeans, countIso:countIsolatedRealTiles, judgeDecide:judgeDecide, W:REVOTE_W, K:REVOTE_K, SOLO:JUDGE_SOLO_LINE };');
  const B = f(ls, M);
  B.setWeights = u => { const o = {}; KEYS.forEach((k, i) => { o[k] = u[i]; }); store.w = JSON.stringify(o); };
  B.setCoin = c => { coin.v = c; };
  return B;
}
function makeC(B) {
  return { Wa0: J11.map(k => B.W[k].a), Wd0: J11.map(k => B.W[k].d), Kf: J11.map(i => J11.map(j => (i === j ? 0 : 1 - B.K[i][j]))), soloOK: KEYS.map(k => !!B.SOLO[k]) };
}

/* ================= 速い数え方と上界 ================= */
function makeFast(g, C) {
  const mp = new Map(); const soloN = new Float64Array(12), soloS = new Float64Array(12);
  let totN = 0, totS = 0, CN = 0, CS = 0;
  for (let i = 0; i < g.length; i += 4) {
    const n = g[i], s = g[i + 1], vi = g[i + 2], m = g[i + 3];
    const fixed = m & 1, base = (m & 2) ? 1 : 0, ca = (m & 4) !== 0;
    const key = vi * 4 + fixed * 2 + base; let e = mp.get(key);
    if (!e) { e = { vi, fixed, base, n: 0, s: 0, cn: 0, cs: 0 }; mp.set(key, e); }
    e.n += n; e.s += s; if (ca) { e.cn += n; e.cs += s; CN += n; CS += s; }
    totN += n; totS += s;
    for (let q = 0; q < 12; q++) { if (m & (8 << q)) { soloN[q] += n; soloS[q] += s; } }
  }
  const E = [...mp.values()], G = E.length;
  const off = new Int32Array(G + 1), idx = [], side = [];
  E.forEach((e, gi) => { let x = e.vi; for (let j = 0; j < 11; j++) { const d = x % 3; x = (x - d) / 3; if (d) { idx.push(j); side.push(d === 1 ? 1 : -1); } } off[gi + 1] = idx.length; });
  const IDX = Int8Array.from(idx), SIDE = Int8Array.from(side);
  const gn = Float64Array.from(E.map(e => e.n)), gs = Float64Array.from(E.map(e => e.s)), gcn = Float64Array.from(E.map(e => e.cn)), gcs = Float64Array.from(E.map(e => e.cs));
  const gfixed = Uint8Array.from(E.map(e => e.fixed)), gbase = Uint8Array.from(E.map(e => e.base));
  const Wa = new Float64Array(11), Wd = new Float64Array(11), PA = new Float64Array(121), PD = new Float64Array(121);
  function full(u) {
    let on = 0, q1 = -1; for (let i = 0; i < 12; i++) { if (u[i] > 0) { on++; q1 = i; } }
    if (on === 0) { return { na: CN, sa: CS, nd: totN - CN, sd: totS - CS }; }
    if (on === 1 && C.soloOK[q1]) { return { na: soloN[q1], sa: soloS[q1], nd: totN - soloN[q1], sd: totS - soloS[q1] }; }
    for (let i = 0; i < 11; i++) { Wa[i] = C.Wa0[i] * u[i] / 5; Wd[i] = C.Wd0[i] * u[i] / 5; }
    for (let i = 0; i < 11; i++) { for (let j = i + 1; j < 11; j++) { PA[i * 11 + j] = C.Kf[i][j] * Math.sqrt(Wa[i] * Wa[j]); PD[i * 11 + j] = C.Kf[i][j] * Math.sqrt(Wd[i] * Wd[j]); } }
    const om = u[11] > 0;
    let na = 0, sa = 0, nd = 0, sd = 0;
    for (let gi = 0; gi < G; gi++) {
      let c;
      if (om && gfixed[gi]) { c = gbase[gi] ? 1 : -1; }
      else {
        let s = 0; const a0 = off[gi], a1 = off[gi + 1];
        for (let p = a0; p < a1; p++) { const i = IDX[p]; if (SIDE[p] === 1) { s += Wa[i]; } else { s -= Wd[i]; } }
        for (let p = a0; p < a1; p++) {
          const i = IDX[p], sp = SIDE[p];
          for (let q = p + 1; q < a1; q++) {
            if (SIDE[q] !== sp) { continue; }
            const j = IDX[q];
            if (sp === 1) { s += PA[i * 11 + j]; } else { s += -PD[i * 11 + j]; }
          }
        }
        if (s === 0 && !om) { c = 0; } else { c = s > 0 ? 1 : (s < 0 ? -1 : (gbase[gi] ? 1 : -1)); }
      }
      if (c === 1) { na += gn[gi]; sa += gs[gi]; }
      else if (c === -1) { nd += gn[gi]; sd += gs[gi]; }
      else { na += gcn[gi]; sa += gcs[gi]; nd += gn[gi] - gcn[gi]; sd += gs[gi] - gcs[gi]; }
    }
    return { na, sa, nd, sd };
  }
  const diffOf = r => ((r.na && r.nd) ? r.sa / r.na - r.sd / r.nd : NaN);

  /* ---- 上界：箱 lo[0..10]・hi[0..10]（各 0〜10）・大元の状態 om（0＝0／1＝1以上）。
     どの点（二人以上が 1以上の組）の差もこの値以下になる事の訳：
       ①各まとまりの s（票の合計＋同じ側の上乗せ）は、攻めの票の審判の数が増えるほど増え、守りの票の審判の数が増えるほど減る（重みの積の平方根も増える一方）。
         だから箱の中の s の最大は「攻めの審判を上限・守りの審判を下限」、最小は逆の角の値で、どの点の s もその間に入る。
       ②最小が正なら箱の中の全部の点で攻め、最大が負なら全部守り（誤差の余裕 1e-7 を取る）。残りは「決まらない」まとまり。票の無いまとまり・大元が入っての固定手は決まっている。
       ③決まらないまとまりは、猫の硬貨が攻めの手（硬貨側）とそうでない手（残り）の二つの塊にし、塊ごとに攻め／守りを自由に選べるとみなす（本物の攻守は塊ごとに全部攻め・全部守り・硬貨側だけ攻め、のどれかなので、これで全部含む）。
       ④そのうえで攻めの平均点棒の最大（決まった攻めに、平均の高い塊から足していく）−守りの平均点棒の最小（決まった守りに、平均の低い塊から足していく）を返す。
          攻めと守りで同じ塊を両方に使ってよい事にしているので、本物の差以上になる。 -----*/
  const atoms = [];   /* [gi, 0=硬貨側／1=残り, n, s] を平均の高い順に */
  for (let gi = 0; gi < G; gi++) { if (gcn[gi] > 0) { atoms.push([gi, 0, gcn[gi], gcs[gi]]); } if (gn[gi] - gcn[gi] > 0) { atoms.push([gi, 1, gn[gi] - gcn[gi], gs[gi] - gcs[gi]]); } }
  atoms.sort((p, q) => q[3] / q[2] - p[3] / p[2]);
  const AG = Int32Array.from(atoms.map(a => a[0])), AN = Float64Array.from(atoms.map(a => a[2])), AS = Float64Array.from(atoms.map(a => a[3])), NA_ = atoms.length;
  const undet = new Uint8Array(G);
  const WaL = new Float64Array(11), WaH = new Float64Array(11), WdL = new Float64Array(11), WdH = new Float64Array(11);
  function bound(lo, hi, om) {
    for (let i = 0; i < 11; i++) { WaL[i] = C.Wa0[i] * lo[i] / 5; WaH[i] = C.Wa0[i] * hi[i] / 5; WdL[i] = C.Wd0[i] * lo[i] / 5; WdH[i] = C.Wd0[i] * hi[i] / 5; }
    let na0 = 0, sa0 = 0, nd0 = 0, sd0 = 0;
    for (let gi = 0; gi < G; gi++) {
      undet[gi] = 0;
      const a0 = off[gi], a1 = off[gi + 1];
      if (om && gfixed[gi]) { if (gbase[gi]) { na0 += gn[gi]; sa0 += gs[gi]; } else { nd0 += gn[gi]; sd0 += gs[gi]; } continue; }
      if (a0 === a1) {
        if (om) { if (gbase[gi]) { na0 += gn[gi]; sa0 += gs[gi]; } else { nd0 += gn[gi]; sd0 += gs[gi]; } }
        else { na0 += gcn[gi]; sa0 += gcs[gi]; nd0 += gn[gi] - gcn[gi]; sd0 += gs[gi] - gcs[gi]; }
        continue;
      }
      let smax = 0, smin = 0;
      for (let p = a0; p < a1; p++) { const i = IDX[p]; if (SIDE[p] === 1) { smax += WaH[i]; smin += WaL[i]; } else { smax -= WdL[i]; smin -= WdH[i]; } }
      for (let p = a0; p < a1; p++) {
        const i = IDX[p], sp = SIDE[p];
        for (let q = p + 1; q < a1; q++) {
          if (SIDE[q] !== sp) { continue; }
          const j = IDX[q], k = C.Kf[i < j ? i : j][i < j ? j : i];
          if (sp === 1) { smax += k * Math.sqrt(WaH[i] * WaH[j]); smin += k * Math.sqrt(WaL[i] * WaL[j]); }
          else { smax -= k * Math.sqrt(WdL[i] * WdL[j]); smin -= k * Math.sqrt(WdH[i] * WdH[j]); }
        }
      }
      if (smin > 1e-7) { na0 += gn[gi]; sa0 += gs[gi]; }
      else if (smax < -1e-7) { nd0 += gn[gi]; sd0 += gs[gi]; }
      else { undet[gi] = 1; }
    }
    let nA = na0, sA = sa0;
    for (let a = 0; a < NA_; a++) { if (!undet[AG[a]]) { continue; } const m = AS[a] / AN[a]; if (nA === 0 || m > sA / nA) { nA += AN[a]; sA += AS[a]; } else { break; } }
    let nD = nd0, sD = sd0;
    for (let a = NA_ - 1; a >= 0; a--) { if (!undet[AG[a]]) { continue; } const m = AS[a] / AN[a]; if (nD === 0 || m < sD / nD) { nD += AN[a]; sD += AS[a]; } else { break; } }
    if (nA === 0 || nD === 0) { return -Infinity; }
    return sA / nA - sD / nD;
  }
  return { full, diff: u => diffOf(full(u)), diffOf, groups: G, bound, atomsN: NA_ };
}

/* ================= worker ================= */
function spawn(W) { return new Promise((res, rej) => { const w = new Worker(__filename, { workerData: W }); w.once('message', res); w.once('error', rej); }); }
function workerRun() {
  const W = workerData; const F = makeFast(W.g, W.C);
  if (W.task === 'dist') {
    const out = new Float64Array(W.chunks.length * CHUNK); let o = 0;
    for (const c of W.chunks) {
      const r = rng(W.seed * 100003 + c);
      for (let t = 0; t < CHUNK; t++) { if (c * CHUNK + t >= W.count) { break; } const d = F.diff(randU(r)); out[o++] = isFinite(d) ? d : -Infinity; }
    }
    parentPort.postMessage({ diffs: out.subarray(0, o) });
    return;
  }
  if (W.task === 'climb') {
    const found = new Map();
    const evalU = u => { const k = u.join(','); let s = found.get(k); if (s === undefined) { const d = F.diff(u); s = isFinite(d) ? d : -Infinity; found.set(k, s); if (found.size > 300000) { const kept = [...found.entries()].sort((p, q) => q[1] - p[1]).slice(0, 5000); found.clear(); kept.forEach(([a, b]) => found.set(a, b)); } } return s; };
    const starts = [KEYS.map(() => 5)].concat(KEYS.map((k, q) => KEYS.map((_, i) => (i === q ? 10 : 0))));
    let climbs = 0, finished = 0; const up = new Map(), down = new Map();
    const trim = (m, desc) => { if (m.size > 4000) { const kept = [...m.entries()].sort((p, q) => (desc ? q[1] - p[1] : q[1] - p[1])).slice(0, 1000); m.clear(); kept.forEach(([a, b]) => m.set(a, b)); } };
    for (let ci = W.w; Date.now() < W.endAt; ci += W.step) {
      const rs = rng(SEED + 3 + ci * 7919);
      let u = ci < starts.length ? starts[ci].slice() : KEYS.map(() => Math.floor(rs() * 11));
      let best = evalU(u), done = false;
      outer: for (let sweep = 0; sweep < 40; sweep++) {
        let moved = false;
        for (const i of KEYS.map((k, i) => i).sort(() => rs() - 0.5)) {
          for (let v = 0; v <= 10; v++) { if (v === u[i]) { continue; } const t = u.slice(); t[i] = v; const s = evalU(t); if (s > best + 1e-9) { best = s; u = t; moved = true; } }
          if (Date.now() > W.endAt) { break outer; }
        }
        if (!moved) { done = true; break; }
      }
      climbs++; if (done) { finished++; }
      if (best >= W.d100) { up.set(u.join(','), best); trim(up); } else if (Math.round(best / W.d100 * 100) <= 99) { down.set(u.join(','), best); trim(down); }   /* 枠 615：強い1〜3 は 99点以下だけを持つ（線の下でも 100 に丸まる物で上位が埋まり、強いが 0 組になった） */
    }
    const top = m => [...m.entries()].sort((p, q) => q[1] - p[1]).slice(0, 400).map(([k, b]) => [b, k]);
    parentPort.postMessage({ climbs, finished, up: top(up), down: top(down) });
    return;
  }
  if (W.task === 'bb') {
    /* 最良優先の分枝限定。regions：[ [lo(11), hi(11), om], … ]。incumbent 以下になる枝は刈る。 */
    let inc = W.inc, incU = null; const heap = [];
    const push = n => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].ub >= heap[i].ub) { break; } [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) { break; } if (c + 1 < heap.length && heap[c + 1].ub > heap[c].ub) { c++; } if (heap[c].ub <= heap[i].ub) { break; } [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    let nodes = 0, pruned = 0, leaves = 0, overflow = false;
    const mk = (lo, hi, om) => {
      let pos = 0; for (let i = 0; i < 11; i++) { if (hi[i] > 0) { pos++; } } if (om && 1) { pos++; }
      if (pos < 2) { pruned++; return; }
      const ub = F.bound(lo, hi, om); nodes++;
      if (!(ub > inc + 1e-9)) { pruned++; return; }
      push({ lo, hi, om, ub });
    };
    W.regions.forEach(r => mk(Int8Array.from(r[0]), Int8Array.from(r[1]), r[2]));
    while (heap.length && Date.now() < W.endAt) {
      if (heap.length > W.maxOpen) { overflow = true; break; }
      const n = pop();
      if (!(n.ub > inc + 1e-9)) { pruned++; continue; }
      let bi = -1, bw = 0; for (let i = 0; i < 11; i++) { const w = n.hi[i] - n.lo[i]; if (w > bw) { bw = w; bi = i; } }
      if (bi < 0) {   /* 一点 */
        leaves++; const u = Array.from(n.hi); u.push(n.om ? 10 : 0); const d = F.diff(u); if (isFinite(d) && d > inc) { inc = d; incU = u; } continue;
      }
      const mid = (n.lo[bi] + n.hi[bi]) >> 1;
      const h1 = Int8Array.from(n.hi); h1[bi] = mid; const l2 = Int8Array.from(n.lo); l2[bi] = mid + 1;
      mk(Int8Array.from(n.lo), h1, n.om); mk(l2, Int8Array.from(n.hi), n.om);
    }
    const open = heap.length; let topUB = -Infinity; for (const n of heap) { if (n.ub > topUB) { topUB = n.ub; } }
    parentPort.postMessage({ nodes, pruned, leaves, open, topUB, inc, incU, done: open === 0 && !overflow, overflow });
    return;
  }
}
if (!isMainThread && workerData && workerData.task) { workerRun(); }
module.exports = { KEYS, J11, NAMES, SEED, CHUNK, rng, randU, scoreOf, U, ALL, STRONG, GROUPS, sgn, wstr, canon, nDiff, readBlock, loadReal, makeC, makeFast, spawn, ROOT, BODY };
