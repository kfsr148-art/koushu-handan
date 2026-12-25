// 枠 611 段3「説明と点の一覧」：最強1〜3・強い1〜3 の6組を、B の表の手で全員5と比べて説明の字を作り、点の一覧と最終の表 JSON を書く（読むだけ・本体は書き替えない）。
//   ＊入力：reports/w611-table.json（段1）・reports/w611-groups-a.json（段1）・reports/w611-search.json（段2）。出力：reports/w611-table.json（s6＝6組の重みと説明を足して上書き）・reports/w611-table.md（段1＋段2＋段3の要約）。
//   ＊説明の材料：表のまとまりを「硬貨側の手」と「それ以外の手」の二つの塊にし、塊ごとの攻守を全員5と今の組で出して、入れ替わった手を数える。
//     どんな手＝票の割れ方（攻め何票・守り何票）と、際どい手か（札の bit0 が 0＝大元が入れば決め直す手）。どの審判の重みが起こしたか＝その審判だけ重みを 5 に戻した時に、入れ替わった手がもとの攻守に戻る数（多い順）。
//     攻めと言う割合は全員5と比べ、A の手（探しに使っていない半分）でも全員5より強いかを差で見る。数は札と同じ物（B の表・A の表・同じ d100）。
//   使い方：node tools/w611-explain.js [--in <dir>] [--out <dir>]
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./w611-lib.js');
const { KEYS, J11, NAMES, scoreOf, U, ALL, STRONG, GROUPS, sgn, wstr, makeFast, ROOT } = L;
const T0 = Date.now();
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const elapsed = () => Math.round((Date.now() - T0) / 1000);

/* 表の元のまとまりごとの攻守：1＝全部攻め／-1＝全部守り／0＝硬貨側だけ攻め。judgeDecide と同じ式（fast と同じ並びで足す）。 */
function decideTable(g, C, u) {
  const out = new Int8Array(g.length / 4);
  let on = 0, q1 = -1; for (let i = 0; i < 12; i++) { if (u[i] > 0) { on++; q1 = i; } }
  const Wa = [], Wd = []; for (let i = 0; i < 11; i++) { Wa.push(C.Wa0[i] * u[i] / 5); Wd.push(C.Wd0[i] * u[i] / 5); }
  const om = u[11] > 0;
  for (let gi = 0; gi < out.length; gi++) {
    const vi = g[gi * 4 + 2], m = g[gi * 4 + 3];
    if (on === 0) { out[gi] = 0; continue; }
    if (on === 1 && C.soloOK[q1]) { out[gi] = (m & (8 << q1)) ? 1 : -1; continue; }
    const fixed = m & 1, base = (m & 2) ? 1 : -1;
    if (om && fixed) { out[gi] = base; continue; }
    const idx = [], side = []; let x = vi; for (let j = 0; j < 11; j++) { const d = x % 3; x = (x - d) / 3; if (d) { idx.push(j); side.push(d === 1 ? 1 : -1); } }
    let s = 0; for (let p = 0; p < idx.length; p++) { if (side[p] === 1) { s += Wa[idx[p]]; } else { s -= Wd[idx[p]]; } }
    for (let p = 0; p < idx.length; p++) for (let q = p + 1; q < idx.length; q++) {
      if (side[q] !== side[p]) { continue; }
      const i = idx[p], j = idx[q];
      if (side[p] === 1) { s += C.Kf[i][j] * Math.sqrt(Wa[i] * Wa[j]); } else { s += -(C.Kf[i][j] * Math.sqrt(Wd[i] * Wd[j])); }
    }
    out[gi] = (s === 0 && !om) ? 0 : (s > 0 ? 1 : (s < 0 ? -1 : base));
  }
  return out;
}
const atk2 = c => (c === 1 ? [1, 1] : (c === -1 ? [0, 0] : [1, 0]));   /* [硬貨側, それ以外] が攻めか */
function diffOfDecisions(g, c) {
  let na = 0, sa = 0, nd = 0, sd = 0;
  for (let gi = 0; gi < c.length; gi++) {
    const n = g[gi * 4], s = g[gi * 4 + 1], m = g[gi * 4 + 3]; const coin = (m & 4) ? 1 : 0;   /* 硬貨が攻めの手は、その塊全部が硬貨側 */
    const cn = coin ? n : 0, cs = coin ? s : 0; const a = atk2(c[gi]);
    /* 硬貨が攻め（0.25）の手＝硬貨側・そうでない手＝それ以外 */
    if (a[0]) { na += cn; sa += cs; } else { nd += cn; sd += cs; }
    if (a[1]) { na += n - cn; sa += s - cs; } else { nd += n - cn; sd += s - cs; }
  }
  return (na && nd) ? sa / na - sd / nd : NaN;
}
function patOf(vi, m) { let a = 0, d = 0, x = vi; for (let j = 0; j < 11; j++) { const t = x % 3; x = (x - t) / 3; if (t === 1) { a++; } else if (t === 2) { d++; } } return { a, d, key: '攻め' + a + '票・守り' + d + '票' + ((m & 1) ? '' : 'の際どい手') }; }
const mean = (n, s) => (n ? s / n : NaN);
const r0 = x => (isFinite(x) ? ((x >= 0 ? '+' : '') + Math.round(x)) : '—');

/* 一組の説明の材料と字 */
function explain(g, C, u, FA, FBall5A) {
  const c5 = decideTable(g, C, ALL(5)), cu = decideTable(g, C, u);
  const flips = { toA: { n: 0, s: 0, pat: new Map() }, toD: { n: 0, s: 0, pat: new Map() } };
  const refs = KEYS.map(() => 0); let totalN = 0, totalS = 0, atkU = 0, atk5 = 0;
  /* 重みを 5 に戻した判定（5 と違う目だけ） */
  const back = KEYS.map((k, i) => { if (u[i] === 5) { return null; } const v = u.slice(); v[i] = 5; return decideTable(g, C, v); });
  for (let gi = 0; gi < cu.length; gi++) {
    const n = g[gi * 4], s = g[gi * 4 + 1], vi = g[gi * 4 + 2], m = g[gi * 4 + 3]; const coin = (m & 4) ? 1 : 0;
    const cn = coin ? n : 0, cs = coin ? s : 0, atoms = [[cn, cs], [n - cn, s - cs]];
    const A5 = atk2(c5[gi]), AU = atk2(cu[gi]); const pt = patOf(vi, m);
    totalN += n; totalS += s;
    for (let k = 0; k < 2; k++) {
      const [an, as] = atoms[k]; if (!an) { continue; }
      if (AU[k]) { atkU += an; } if (A5[k]) { atk5 += an; }
      if (AU[k] === A5[k]) { continue; }
      const side = AU[k] ? flips.toA : flips.toD;
      side.n += an; side.s += as; const e = side.pat.get(pt.key) || { n: 0, s: 0 }; e.n += an; e.s += as; side.pat.set(pt.key, e);
      back.forEach((b, i) => { if (b && atk2(b[gi])[k] === A5[k]) { refs[i] += an; } });
    }
  }
  const flipN = flips.toA.n + flips.toD.n;
  const topPat = side => [...side.pat.entries()].sort((p, q) => q[1].n - p[1].n).slice(0, 2).map(([k, e]) => ({ key: k, n: e.n, mean: mean(e.n, e.s) }));
  const refList = refs.map((n, i) => ({ k: KEYS[i], n })).filter(o => o.n > 0).sort((p, q) => q.n - p.n).slice(0, 2);
  const out = { totalN, flipN, toA: { n: flips.toA.n, mean: mean(flips.toA.n, flips.toA.s), pats: topPat(flips.toA) }, toD: { n: flips.toD.n, mean: mean(flips.toD.n, flips.toD.s), pats: topPat(flips.toD) }, allMean: mean(totalN, totalS), refs: refList, atk: atkU / totalN, atk5: atk5 / totalN };
  return out;
}
function textOf(ex, da, d5a) {
  const P = (x) => (Math.round(x * 1000) / 10) + '%';
  const patS = o => o.pats.length ? '「' + o.pats[0].key + '」' + (o.pats[1] ? '「' + o.pats[1].key + '」' : '') : '';
  const l1 = '全員5と攻守が変わる手は ' + ex.flipN + '手（' + P(ex.flipN / ex.totalN) + '）。守りを攻めに ' + ex.toA.n + '手、攻めを守りに ' + ex.toD.n + '手。';
  const l2 = (ex.toA.n ? '攻めに変えた手は' + patS(ex.toA) + 'が多く、平均点棒 ' + r0(ex.toA.mean) + '（全体は ' + r0(ex.allMean) + '）。' : '') + (ex.toD.n ? '守りに変えた手は' + patS(ex.toD) + 'が多く、平均 ' + r0(ex.toD.mean) + '。' : '') + (ex.refs.length ? '効いているのは' + ex.refs.map(o => NAMES[o.k]).join('と') + 'の重み。' : '');
  const l3 = '攻めと言う割合は ' + P(ex.atk) + '（全員5は ' + P(ex.atk5) + '）。探しに使っていない半分でも差は ' + r0(da) + '（全員5は ' + r0(d5a) + '）で、全員5より' + (da > d5a ? '強い。' : '強くない。');
  return [l1, l2, l3].filter(x => x).join('\n');
}

function main() {
  const lines = []; const say = s => { lines.push(s); console.log(s); };
  const inDir = path.resolve(arg('--in', path.join(ROOT, 'reports'))), outDir = path.resolve(arg('--out', path.join(ROOT, 'reports')));
  const need = ['w611-table.json', 'w611-groups-a.json', 'w611-search.json'].map(f => path.join(inDir, f));
  const miss = need.filter(f => !fs.existsSync(f)); if (miss.length) { console.log('入力が無い：' + miss.join('、') + '。先に段1・段2を回す。'); process.exit(2); }
  const table = JSON.parse(fs.readFileSync(need[0], 'utf8')), A = JSON.parse(fs.readFileSync(need[1], 'utf8')), S = JSON.parse(fs.readFileSync(need[2], 'utf8'));
  const d100 = table.d100;
  const B = L.loadReal(); const C = L.makeC(B);
  const FB = makeFast(table.g, C), FA = makeFast(A.g, C);
  const atkOf = (F, u) => { const r = F.full(u); return (r.na / (r.na + r.nd) * 100).toFixed(1) + '%'; };
  const forms6 = S.strong.map((o, i) => ['最強' + (i + 1), o.u]).concat(S.mid.map((o, i) => ['強い' + (i + 1), o.u]));
  /* 判定の写しの突き合わせ：入れ替わりの数え方が使う塊ごとの攻守から出した差＝fast の差 */
  let okc = 0, nc = 0; [['全員5', ALL(5)], ['607 の最強', STRONG]].concat(forms6, GROUPS).forEach(([l, u]) => { nc++; const a = diffOfDecisions(table.g, decideTable(table.g, C, u)), b = FB.diff(u); if (a === b || (!isFinite(a) && !isFinite(b))) { okc++; } });
  say('## 段3：説明の数え方の突き合わせ');
  say('');
  say('塊ごとの攻守から出した B の差と fast の差が同じ：' + okc + '／' + nc + '（全部同じのはず）');
  say('');
  const all5A = FA.diff(ALL(5)), all5B = FB.diff(ALL(5)), strongA = FA.diff(STRONG), strongB = FB.diff(STRONG);
  /* ---- ⑤ 点の一覧 ---- */
  say('## ⑤ 点の一覧（B の表・差 0 を 0点・d100 ' + d100 + ' を 100点）');
  say('');
  say('| 形 | 差 B | 点 | 攻めの割合 B | 差 A | 点（A の差・同じ線） |'); say('|---|---|---|---|---|---|');
  const STRONG_Z1 = STRONG.slice(); STRONG_Z1[2] = 1;
  const list = [['全員5', ALL(5)]].concat(forms6, [['607 の最強', STRONG], ['強い（607 の最強のずんだを1に・608 の釦の組）', STRONG_Z1]], GROUPS, [['ずんだと現場猫組（ずんだ10・現場猫10・他0）', U({ blunt: 10, cat: 10 })], ['全員0', ALL(0)]]);
  list.forEach(([l, u]) => { const d = FB.diff(u), a = FA.diff(u); say('| ' + l + ' | ' + sgn(d) + ' | ' + scoreOf(d, d100) + ' | ' + atkOf(FB, u) + ' | ' + sgn(a) + ' | ' + scoreOf(a, d100) + ' |'); });
  say('');
  /* ---- 説明 ---- */
  say('## ③④ 6組：重み・差（B と A）・点・説明');
  say('');
  const s6 = [];
  forms6.forEach(([name, u]) => {
    const ex = explain(table.g, C, u), dB = FB.diff(u), dA = FA.diff(u);
    const expl = textOf(ex, dA, all5A);
    s6.push({ name, u, diffB: Math.round(dB * 100) / 100, diffA: Math.round(dA * 100) / 100, score: scoreOf(dB, d100), expl });
    say('### ' + name + '（' + wstr(u) + '）');
    say('');
    say('重み ' + u.join(' ') + '／差 B ' + sgn(dB) + '・差 A ' + sgn(dA) + '（全員5：B ' + sgn(all5B) + '・A ' + sgn(all5A) + '／607 の最強：B ' + sgn(strongB) + '・A ' + sgn(strongA) + '）／点 ' + scoreOf(dB, d100) + '／A の手でも全員5より' + (dA > all5A ? '強い' : '強くない') + '・607 の最強より' + (dA > strongA ? '強い' : '強くない'));
    say('');
    expl.split('\n').forEach(x => say('> ' + x));
    say('');
  });
  const pr = S.proof;
  say('## ② 最強1の証し（段2の結果）');
  say('');
  say(pr.done ? '**証しが取れた**（残りの枝 0・今の一番 ' + sgn(pr.inc) + '）。' : '**証しは未**：箱 ' + pr.nodes + '・刈った ' + pr.pruned + '・残りの枝 ' + pr.open + '・残りの最大の上界 ' + sgn(pr.topUB) + '・今の一番 ' + sgn(pr.inc) + '・開き ' + sgn(pr.topUB - pr.inc) + (pr.overflow ? '（枝が多すぎて打ち切り）' : '（時間で切った）'));
  say('');
  say('段3のかかった時間 ' + elapsed() + '秒');
  const final = Object.assign({}, table, { s6, proof: { done: pr.done, open: pr.open, topUB: pr.topUB, inc: pr.inc } });
  const json = JSON.stringify(final);
  const prev = fs.existsSync(path.join(inDir, 'w611-table.md')) ? fs.readFileSync(path.join(inDir, 'w611-table.md'), 'utf8') : '';
  const prev2 = fs.existsSync(path.join(inDir, 'w611-search.md')) ? fs.readFileSync(path.join(inDir, 'w611-search.md'), 'utf8') : '';
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'w611-table.json'), json);
  fs.writeFileSync(path.join(outDir, 'w611-table.md'), prev + prev2 + '\n## 段3：説明と点の一覧\n\n最終の表 JSON ' + Buffer.byteLength(json) + ' バイト（s6＝6組の重み・差・点・説明 を含む）・まとまり ' + (table.g.length / 4) + '\n\n' + lines.join('\n') + '\n');
}
main();
