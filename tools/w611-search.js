// 枠 611 段2「探しと証し」：B の表の上で最強・強いを探し、最強1が「本当の一番」か分枝限定法で証しを取りに行く（読むだけ・本体は書き替えない）。
//   ＊入力：reports/w611-table.json（段1が書く表・d100）。出力：reports/w611-search.json・reports/w611-search.md。
//   ＊登り（607 と同じ座標上り・始まり＝全員5・一人ずつ10・残りは種つきの乱数）を worker で時間いっぱい回し、登り先を「線 d100 以上」と「線より下」に分けて持つ。
//     最強1〜3＝線以上で差の大きい順・形の違う3つ（12の目のうち 2つ以上が違う・大元は 0 か 1以上かだけで比べる・B の差も違う）。強い1〜3＝線の 99% より下（99点以下）で同じ決め方。
//   ＊証し（615）：重みは 12の目とも 0〜10 の整数（大元は 0 か 1以上かだけが効くので 0／1 の二通りに畳む）。箱（各目の下限〜上限）の上で、judgeDecide の式を上界に入れる
//     （訳は tools/w611-lib.js の makeFast の中の注：各まとまりの s＝票の合計＋同じ側の上乗せ（重みの積の平方根）は、攻めの票の審判の数に対し増え・守りの票の審判の数に対し減るので、
//      箱の角の値が最大・最小。決まらないまとまりは攻め／守りを自由に選べるとみなし、攻めの平均点棒の最大−守りの平均点棒の最小を取る＝本物の差以上）。
//      大元の関所（大元が入ると固定手は元の攻守のまま）・際どい手の決め直し・猫の気まぐれ・票の無い手は上界の中で正確に扱い、一人だけ・全員0 は式が別なので 13 通りを個別に数える。
//      最良優先で箱を割り、今の一番以下の上界の箱は刈る。時間内に刈り切れなければ「証しは未」と、残りの枝の数・上界と今の一番の開きを出す。
//   ＊内側の上限（作法35）：登り --climb 秒（既定 360）・分枝限定 --bb 秒（既定 540）・全体 1350秒。worker_threads で並べる（空きの数まで・最大4）。
//   使い方：node tools/w611-search.js [--in <dir>] [--out <dir>]
//           手元の試し：node tools/w611-search.js --in <dir> --climb 5 --bb 10 --out <dir>
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const L = require('./w611-lib.js');
const { KEYS, NAMES, rng, scoreOf, U, ALL, STRONG, sgn, wstr, nDiff, makeFast, spawn, ROOT } = L;
const T0 = Date.now(), TOTAL_MS = 1350 * 1000;
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const elapsed = () => Math.round((Date.now() - T0) / 1000);

async function main() {
  const lines = []; const say = s => { lines.push(s); console.log(s); };
  const inDir = path.resolve(arg('--in', path.join(ROOT, 'reports'))), outDir = path.resolve(arg('--out', path.join(ROOT, 'reports')));
  const CLIMB_S = Number(arg('--climb', 360)), BB_S = Number(arg('--bb', 540));
  const NW = Math.max(1, Math.min(Number(arg('--workers', 0)) || os.cpus().length, 4));
  const tf = path.join(inDir, 'w611-table.json');
  if (!fs.existsSync(tf)) { console.log('段1の表が無い（' + tf + '）。先に tools/w611-table.js（scratchpad/jobs/w611-table.js）を回す。'); process.exit(2); }
  const table = JSON.parse(fs.readFileSync(tf, 'utf8')); const d100 = table.d100;
  const B = L.loadReal(); const C = L.makeC(B); const F = makeFast(table.g, C);
  say('段2 入力：表の手 ' + table.n + '・まとまり ' + F.groups + '（塊 ' + F.atomsN + '）・d100 ' + d100 + '・並べる手 ' + NW);
  say('');

  /* ---- 登り ---- */
  const endAt = Math.min(Date.now() + CLIMB_S * 1000, T0 + TOTAL_MS - (BB_S + 60) * 1000);
  const rs = await Promise.all(Array.from({ length: NW }, (_, w) => spawn({ task: 'climb', g: table.g, C, w, step: NW, endAt, d100 })));
  const climbs = rs.reduce((s, r) => s + r.climbs, 0), finished = rs.reduce((s, r) => s + r.finished, 0);
  const mergeList = key => { const m = new Map(); rs.forEach(r => r[key].forEach(([b, k]) => { if (!m.has(k) || m.get(k) < b) { m.set(k, b); } })); return [...m.entries()].map(([k, b]) => ({ u: k.split(',').map(Number), best: b })).sort((p, q) => q.best - p.best); };
  const up = mergeList('up'), down = mergeList('down');
  const pickDistinct = (list, n, ok) => { const picks = []; for (const o of list) { if (picks.length >= n) { break; } if (ok && !ok(o)) { continue; } if (picks.every(p => nDiff(p.u, o.u) >= 2 && Math.abs(p.best - o.best) > 1e-9)) { picks.push(o); } } return picks; };
  say('## ③ 探し（B の表の上・座標上り）');
  say('');
  say('登り ' + climbs + '本（動かなくなるまで登り切った ' + finished + '本・607 は 6739本）・' + NW + '本の並び・' + elapsed() + '秒。始まり＝全員5・一人ずつ10・残りは種つきの乱数（登り番号ごとの種）。');
  say('登り先：線 ' + d100 + ' 以上 ' + up.length + '組（上位だけ持つ）・線より下 ' + down.length + '組。差の上位：' + up.slice(0, 6).map(o => sgn(o.best)).join('・'));
  /* 一人だけ・全員0 の差（式が別なので個別） */
  const soloForms = [['全員0', ALL(0)]].concat(KEYS.map(k => ['一人だけ ' + NAMES[k], U({ [k]: 10 })]));
  const soloBest = soloForms.map(([l, u]) => [l, F.diff(u), u]).filter(x => isFinite(x[1])).sort((p, q) => q[1] - p[1])[0];
  say('一人だけ・全員0（13通り）の中の一番の差：' + (soloBest ? soloBest[0] + ' ' + sgn(soloBest[1]) : '—'));
  say('');

  /* ---- 上界の自己検査 ---- */
  const rr = rng(61100); let bad = 0, nTest = 0, tightMax = 0;
  for (let t = 0; t < 400; t++) {
    const lo = [], hi = [];
    for (let i = 0; i < 11; i++) { const a = Math.floor(rr() * 11), b = Math.floor(rr() * 11); lo.push(Math.min(a, b)); hi.push(Math.max(a, b)); }
    const om = rr() < 0.5 ? 1 : 0;
    const ub = F.bound(Int8Array.from(lo), Int8Array.from(hi), om);
    for (let k = 0; k < 6; k++) {
      const u = lo.map((l, i) => l + Math.floor(rr() * (hi[i] - l + 1))); u.push(om ? 1 + Math.floor(rr() * 10) : 0);
      if (u.filter(x => x > 0).length < 2) { continue; }
      const d = F.diff(u); if (!isFinite(d)) { continue; }
      nTest++; if (!(ub >= d - 1e-9)) { bad++; }
    }
  }
  /* 一点の箱は本物の差と比べる（上界が一点で本物以上・近いか） */
  let pt = 0, ptBad = 0; for (let t = 0; t < 100; t++) { const u = L.randU(rr); if (u.filter(x => x > 0).length < 2) { continue; } const d = F.diff(u); if (!isFinite(d)) { continue; } const ub = F.bound(Int8Array.from(u.slice(0, 11)), Int8Array.from(u.slice(0, 11)), u[11] > 0 ? 1 : 0); pt++; if (!(ub >= d - 1e-9)) { ptBad++; } tightMax = Math.max(tightMax, ub - d); }
  say('上界の自己検査：ランダムの箱 400 とその中の点 ' + nTest + ' 個で、上界が本物の差を下回った ' + bad + '（0 のはず）／一点の箱 ' + pt + ' 個で下回った ' + ptBad + '（0 のはず・最大の余り ' + tightMax.toFixed(2) + '）');
  say('');

  /* ---- 分枝限定（最強1の証し） ---- */
  let inc = up.length ? up[0].best : -Infinity, incU = up.length ? up[0].u : null;
  if (soloBest && soloBest[1] > inc) { say('＊一人だけ・全員0 の方が登りの一番より上：' + soloBest[0]); }
  const bbEnd = Math.min(Date.now() + BB_S * 1000, T0 + TOTAL_MS - 40 * 1000);
  /* 根：大元 0／1 × 先頭の目を割った箱（本数×2 個以上になるまで最も広い目を割る） */
  let regions = [0, 1].map(om => [Array(11).fill(0), Array(11).fill(10), om]);
  while (regions.length < NW * 4) {
    const next = []; regions.forEach(r => { let bi = 0, bw = -1; for (let i = 0; i < 11; i++) { const w = r[1][i] - r[0][i]; if (w > bw) { bw = w; bi = i; } } const mid = (r[0][bi] + r[1][bi]) >> 1; const h1 = r[1].slice(); h1[bi] = mid; const l2 = r[0].slice(); l2[bi] = mid + 1; next.push([r[0], h1, r[2]], [l2, r[1], r[2]]); }); regions = next;
  }
  const rb = await Promise.all(Array.from({ length: NW }, (_, w) => spawn({ task: 'bb', g: table.g, C, inc, regions: regions.filter((x, i) => i % NW === w), endAt: bbEnd, maxOpen: 600000 })));
  const nodes = rb.reduce((s, r) => s + r.nodes, 0), pruned = rb.reduce((s, r) => s + r.pruned, 0), leaves = rb.reduce((s, r) => s + r.leaves, 0), open = rb.reduce((s, r) => s + r.open, 0);
  const done = rb.every(r => r.done), overflow = rb.some(r => r.overflow);
  const topUB = Math.max.apply(null, rb.map(r => (r.open ? r.topUB : -Infinity)));
  rb.forEach(r => { if (r.incU && r.inc > inc) { inc = r.inc; incU = r.incU; } });
  say('## ② 最強1の証し（分枝限定・B の表・12の目とも 0〜10）');
  say('');
  say('箱の数（上界を出した）' + nodes + '・刈った ' + pruned + '・一点まで割った ' + leaves + '・残りの枝 ' + open + '・根の箱 ' + regions.length + '・' + elapsed() + '秒（' + BB_S + '秒の上限）');
  if (done) { say('**証しが取れた**：残りの枝は 0。今の一番 ' + sgn(inc) + '（' + (incU ? incU.join(' ') : '—') + '）を越える組（二人以上が 1以上）は無い。' + (soloBest && soloBest[1] > inc ? '（一人だけ・全員0 は別・' + soloBest[0] + ' ' + sgn(soloBest[1]) + '）' : '')); }
  else { say('**証しは未**：' + (overflow ? '枝が多すぎて途中で打ち切った（1本あたり 60万枝）。' : '時間で切った。') + '残りの枝 ' + open + '・残りの中の最大の上界 ' + sgn(topUB) + '・今の一番 ' + sgn(inc) + '・開き ' + sgn(topUB - inc) + '（上界は一番より最大でこれだけ上＝本当の一番は今の一番以上で上界以下）。'); }
  say('');

  /* ---- 最強・強い ---- */
  const strong = pickDistinct(up.concat(incU && !up.some(o => o.u.join() === incU.join()) ? [{ u: incU, best: inc }] : []).sort((p, q) => q.best - p.best), 3);
  const mid = pickDistinct(down, 3, o => scoreOf(o.best, d100) <= 99);
  say('## ①③ 最強1〜3・強い1〜3（B の表）');
  say('');
  say('| 組 | 重み（' + KEYS.map(k => NAMES[k]).join('・') + '） | 差 B | 点 | 攻めの割合 B |'); say('|---|---|---|---|---|');
  const atkOf = u => { const r = F.full(u); return (r.na / (r.na + r.nd) * 100).toFixed(1) + '%'; };
  strong.forEach((o, i) => say('| 最強' + (i + 1) + ' | ' + o.u.join(' ') + ' | ' + sgn(o.best) + ' | ' + scoreOf(o.best, d100) + ' | ' + atkOf(o.u) + ' |'));
  mid.forEach((o, i) => say('| 強い' + (i + 1) + ' | ' + o.u.join(' ') + ' | ' + sgn(o.best) + ' | ' + scoreOf(o.best, d100) + ' | ' + atkOf(o.u) + ' |'));
  say('');
  const reach = strong.map((p, i) => '最強' + (i + 1) + (p.best >= d100 ? ' は線以上' : ' は線に届かない（差 ' + sgn(p.best) + '・線 ' + sgn(d100) + '・開き ' + sgn(p.best - d100) + '）'));
  say('線 ' + d100 + ' との比べ：' + (strong.length ? reach.join('／') : '（線以上の登り先が無い）') + (strong.length < 3 ? '　＊形が違う最強が ' + strong.length + ' 組しか無い' : '') + (mid.length < 3 ? '　＊形が違う強いが ' + mid.length + ' 組しか無い（線より下の登り先が足りない）' : ''));
  say('段2のかかった時間 ' + elapsed() + '秒');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'w611-search.json'), JSON.stringify({ d100, climbs, finished, proof: { done, overflow, open, nodes, pruned, leaves, topUB: isFinite(topUB) ? topUB : null, inc, incU }, strong: strong.map(o => ({ u: o.u, diff: o.best })), mid: mid.map(o => ({ u: o.u, diff: o.best })) }));
  fs.writeFileSync(path.join(outDir, 'w611-search.md'), '\n## 段2：探しと証し\n\n' + lines.join('\n') + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
