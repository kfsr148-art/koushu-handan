// 枠 618 段5「説明と点の一覧・まとめ」：段1〜3 の結果を集めて、6組の説明・入れ子の集計・点の一覧・本体に貼る表の JSON を作る（読むだけ・本体は書き替えない）。
//   ＊入力（--in の dir）：w618-table.json・w618-folds.json（段1）・w618-search.json（段2）・w618-nested-*.json（段3＝束 0〜9 が揃っている事）と、それぞれの .md。
//   ＊出力：w618-body.json（本体に貼る {keys,n,d100,g,s6:[{name,u:{キー:重み},expl}]}・止まりの時は flag を足す）・w618-detail.json（束ごとの差・入れ子・点の全部）・w618-report.md（全段をつなげた報告）。
//   ＊入れ子の集計：順位（最強1〜強い3）ごとに「抜いた束で全員5を越えた回数／越えた差の平均（越えた回だけ・全部の回）」。越えた回数 6以上＝「確かに強い」。確かに強い組が一つも無ければ md の頭に「公開しない：確かに強い組 0」・json にも flag。
//   ＊説明は 615 の根っこのまま：全員5と攻守が変わる手の数・攻めに変えた手／守りに変えた手の型と平均点棒・効いている審判（重みを5に戻すと入れ替わりが戻る数の多い2人）。
//     効いている審判の重みが 5 未満（0 か小さい＝全員5より下）なら「〇〇を外した事」、5 以上なら「〇〇の重み」と読む。そこへ「10束のうち N束で全員5より強い」「選ぶのに使っていない手で測った差」の行を足す。証しの行は無い。
//   ＊9 本体の採点の形は変えない：表の大きさ（バイト）と 一回の採点の ms（node・本体の形のまま）を出す。
//   使い方：node tools/w618-explain.js [--in <dir>] [--out <dir>]
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./w618-lib.js');
const { KEYS, NAMES, scoreOf, U, ALL, STRONG, GROUPS, sgn, wstr, makeFast, ROOT } = L;
const T0 = Date.now();
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const elapsed = () => Math.round((Date.now() - T0) / 1000);

/* 表の元のまとまりごとの攻守：1＝全部攻め／-1＝全部守り／0＝硬貨側だけ攻め。judgeDecide と同じ式（611 の w611-explain.js と同じ）。 */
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
const atk2 = c => (c === 1 ? [1, 1] : (c === -1 ? [0, 0] : [1, 0]));
function diffOfDecisions(g, c) {
  let na = 0, sa = 0, nd = 0, sd = 0;
  for (let gi = 0; gi < c.length; gi++) {
    const n = g[gi * 4], s = g[gi * 4 + 1], m = g[gi * 4 + 3]; const coin = (m & 4) ? 1 : 0;
    const cn = coin ? n : 0, cs = coin ? s : 0; const a = atk2(c[gi]);
    if (a[0]) { na += cn; sa += cs; } else { nd += cn; sd += cs; }
    if (a[1]) { na += n - cn; sa += s - cs; } else { nd += n - cn; sd += s - cs; }
  }
  return (na && nd) ? sa / na - sd / nd : NaN;
}
function patOf(vi, m) { let a = 0, d = 0, x = vi; for (let j = 0; j < 11; j++) { const t = x % 3; x = (x - t) / 3; if (t === 1) { a++; } else if (t === 2) { d++; } } return { a, d, key: '攻め' + a + '票・守り' + d + '票' + ((m & 1) ? '' : 'の際どい手') }; }
const mean = (n, s) => (n ? s / n : NaN);
const r0 = x => (isFinite(x) ? ((x >= 0 ? '+' : '') + Math.round(x)) : '—');
const P = x => (Math.round(x * 1000) / 10) + '%';

function explain(g, C, u) {
  const c5 = decideTable(g, C, ALL(5)), cu = decideTable(g, C, u);
  const flips = { toA: { n: 0, s: 0, pat: new Map() }, toD: { n: 0, s: 0, pat: new Map() } };
  const refs = KEYS.map(() => 0); let totalN = 0, totalS = 0, atkU = 0, atk5 = 0;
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
  const refList = refs.map((n, i) => ({ k: KEYS[i], i, n })).filter(o => o.n > 0).sort((p, q) => q.n - p.n).slice(0, 2);
  return { totalN, flipN, toA: { n: flips.toA.n, mean: mean(flips.toA.n, flips.toA.s), pats: topPat(flips.toA) }, toD: { n: flips.toD.n, mean: mean(flips.toD.n, flips.toD.s), pats: topPat(flips.toD) }, allMean: mean(totalN, totalS), refs: refList, atk: atkU / totalN, atk5: atk5 / totalN };
}
/* 効いている審判の字：重みが 5 未満（0 か小さい）は「〇〇を外した事」、5 以上は「〇〇の重み」 */
function refsText(ex, u) {
  if (!ex.refs.length) { return ''; }
  return '効いているのは' + ex.refs.map(o => (u[o.i] < 5 ? NAMES[o.k] + 'を外した事' : NAMES[o.k] + 'の重み')).join('と') + '。';
}
function textOf(ex, u, st) {
  const patS = o => o.pats.length ? '「' + o.pats[0].key + '」' + (o.pats[1] ? '「' + o.pats[1].key + '」' : '') : '';
  const l1 = '全員5と攻守が変わる手は ' + ex.flipN + '手（' + P(ex.flipN / ex.totalN) + '）。守りを攻めに ' + ex.toA.n + '手、攻めを守りに ' + ex.toD.n + '手。';
  const l2 = (ex.toA.n ? '攻めに変えた手は' + patS(ex.toA) + 'が多く、平均点棒 ' + r0(ex.toA.mean) + '（全体は ' + r0(ex.allMean) + '）。' : '') + (ex.toD.n ? '守りに変えた手は' + patS(ex.toD) + 'が多く、平均 ' + r0(ex.toD.mean) + '。' : '') + refsText(ex, u);
  const l3 = '攻めと言う割合は ' + P(ex.atk) + '（全員5は ' + P(ex.atk5) + '）。10束のうち ' + st.nStronger + '束で全員5より強い（一番弱い束の差 ' + r0(st.minFold) + '・全員5の一番弱い束は ' + r0(st.min5) + '）。';
  const nes = st.nested;
  const l4 = nes && nes.valid ? '選ぶのに使っていない手で測った差：その束を抜いて選び直し、抜いた束で測ると全員5との違いは平均 ' + r0(nes.meanAll) + '（10回のうち ' + nes.wins + '回で全員5を越えた' + (nes.wins ? '・越えた回の平均 ' + r0(nes.meanWins) : '') + '）。' + (nes.wins >= 6 ? 'だから全員5より確かに強い。' : '全員5より確かに強いとは言えない。') : '';
  return [l1, l2, l3, l4].filter(x => x).join('\n');
}

function main() {
  const lines = []; const say = s => { lines.push(s); console.log(s); };
  const inDir = path.resolve(arg('--in', path.join(ROOT, 'reports'))), outDir = path.resolve(arg('--out', path.join(ROOT, 'reports')));
  const rd = f => fs.readFileSync(path.join(inDir, f), 'utf8'), has = f => fs.existsSync(path.join(inDir, f));
  const need = ['w618-table.json', 'w618-folds.json', 'w618-search.json'];
  const nestedFiles = fs.readdirSync(inDir).filter(f => /^w618-nested-\d+-\d+\.json$/.test(f)).sort((a, b) => Number(a.split('-')[2]) - Number(b.split('-')[2]));
  const miss = need.filter(f => !has(f)); if (miss.length || !nestedFiles.length) { console.log('入力が無い：' + miss.concat(nestedFiles.length ? [] : ['w618-nested-*.json']).join('、') + '。先に段1〜3を回す。'); process.exit(2); }
  const table = JSON.parse(rd(need[0])), fj = JSON.parse(rd(need[1])), S = JSON.parse(rd(need[2])), NS = nestedFiles.map(f => JSON.parse(rd(f)));
  const d100 = table.d100;
  const B = L.loadReal(); const C = L.makeC(B);
  const Fall = makeFast(table.g, C), Fs = fj.g.map(g => makeFast(g, C));
  const runs = []; NS.forEach(x => x.runs.forEach(r => runs.push(r))); runs.sort((a, b) => a.k - b.k);
  const ks = runs.map(r => r.k);
  const names = ['最強1', '最強2', '最強3', '強い1', '強い2', '強い3'];
  /* ---- 入れ子の集計 ---- */
  const nest = names.map((nm, j) => {
    const v = runs.map(r => r.picks[j]).filter(p => p && isFinite(p.held) && isFinite(p.held5));
    const wins = v.filter(p => p.over), dl = p => p.held - p.held5;
    return { name: nm, valid: v.length, wins: wins.length, meanAll: v.length ? v.reduce((s, p) => s + dl(p), 0) / v.length : NaN, meanWins: wins.length ? wins.reduce((s, p) => s + dl(p), 0) / wins.length : NaN };
  });
  const sure = nest.filter((x, j) => S.picks[j] && x.wins >= 6);
  const complete = ks.length === 10 && ks.every((k, i) => k === i);
  /* 判定の写しの突き合わせ */
  let okc = 0, nc = 0; [['全員5', ALL(5)], ['607 の最強', STRONG]].concat(S.picks.map(p => [p.name, p.u]), GROUPS).forEach(([l, u]) => { nc++; const a = diffOfDecisions(table.g, decideTable(table.g, C, u)), b = Fall.diff(u); if (a === b || (!isFinite(a) && !isFinite(b))) { okc++; } });

  const head = sure.length ? '確かに強い組 ' + sure.length + '（' + sure.map(x => x.name).join('・') + '＝入れ子10回のうち 6回以上で抜いた束の差が全員5を越えた）' : '公開しない：確かに強い組 0';
  say('# 枠 618：審判の重みの採点（40000手・10束・入れ子の確かめ）');
  say('');
  say('**' + head + '**' + (complete ? '' : '　＊入れ子が10回そろっていない（束 ' + ks.join('・') + ' だけ）'));
  say('');
  say('手 ' + table.n + '・10束（' + fj.n.join('／') + '）・d100 ' + d100 + '・登り ' + S.climbs + '本（段2）。強さ＝10束それぞれで測った差の一番弱い束の値（登りの目的も同じ物にした）。');
  say('');
  say('## 入れ子の確かめ（1束を抜いた9束で選び直し、抜いた束で全員5と比べる・10回）');
  say('');
  say('| 順位 | 回数 | 抜いた束で全員5を越えた回数 | 越えた差の平均（越えた回だけ） | 全部の回の平均の違い | 確かに強い（6回以上） |'); say('|---|---|---|---|---|---|');
  nest.forEach(x => say('| ' + x.name + ' | ' + x.valid + ' | ' + x.wins + '／' + x.valid + ' | ' + sgn(x.meanWins) + ' | ' + sgn(x.meanAll) + ' | ' + (x.wins >= 6 ? '○' : '×') + ' |'));
  say('');
  say('（順位ごとに、各回の同じ順位の組を抜いた束で測った。本番の最強1 と入れ子の各回の最強1 は同じ手順で選んだ別々の組。）');
  say('');
  say('## 6組：重み・束ごとの差・一番弱い束・点');
  say('');
  say('| 組 | 重み | 点 | 全部の差 | 一番弱い束 | 全員5より強い束 | 入れ子 |'); say('|---|---|---|---|---|---|---|');
  S.picks.forEach((p, j) => say('| ' + p.name + ' | ' + p.u.join(' ') + '（' + wstr(p.u) + '） | ' + p.score + ' | ' + sgn(p.diffAll) + ' | ' + sgn(p.minFold) + '（束' + p.weakFold + '） | ' + p.nStronger + '／10 | ' + nest[j].wins + '／' + nest[j].valid + ' |'));
  say('');
  say('束ごとの差（束0〜9）：');
  say('');
  say('| 組 | ' + fj.g.map((x, i) => '束' + i).join(' | ') + ' |'); say('|---|' + fj.g.map(() => '---').join('|') + '|');
  say('| 全員5 | ' + S.all5.foldDiffs.map(sgn).join(' | ') + ' |');
  S.picks.forEach(p => say('| ' + p.name + ' | ' + p.foldDiffs.map(sgn).join(' | ') + ' |'));
  say('');
  /* ---- 点の一覧 ---- */
  const STRONG_Z1 = STRONG.slice(); STRONG_Z1[2] = 1;
  const list = [['全員5', ALL(5)]].concat(S.picks.map(p => [p.name, p.u]), [['607 の最強', STRONG], ['608 の強い（607 の最強のずんだを1に）', STRONG_Z1]], GROUPS, [['ずんだと現場猫組（ずんだ10・現場猫10・他0）', U({ blunt: 10, cat: 10 })], ['全員0', ALL(0)]]);
  say('## 点の一覧（' + table.n + '手・差 0 を 0点・d100 ' + d100 + ' を 100点）');
  say('');
  say('| 形 | 差 | 点 | 攻めの割合 | 一番弱い束の差 | 全員5より強い束 |'); say('|---|---|---|---|---|---|');
  const f5 = Fs.map(F => L.finiteOr(F.diff(ALL(5))));
  const pointRows = list.map(([l, u]) => {
    const r = Fall.full(u), d = Fall.diffOf(r), fd = L.foldDiffs(Fs, u);
    const row = { name: l, u, diff: d, score: scoreOf(d, d100), atk: (r.na + r.nd) ? r.na / (r.na + r.nd) : NaN, minFold: fd.min, nStronger: fd.diffs.filter((x, k) => x > f5[k]).length };
    say('| ' + l + ' | ' + sgn(d) + ' | ' + row.score + ' | ' + (row.atk * 100).toFixed(1) + '% | ' + sgn(fd.min) + ' | ' + row.nStronger + '／10 |');
    return row;
  });
  say('');
  /* ---- 説明 ---- */
  say('## 6つの釦の説明');
  say('');
  const s6 = [];
  S.picks.forEach((p, j) => {
    const ex = explain(table.g, C, p.u);
    const expl = textOf(ex, p.u, { nStronger: p.nStronger, minFold: p.minFold, min5: S.all5.min, nested: nest[j] });
    const uo = {}; KEYS.forEach((k, i) => { uo[k] = p.u[i]; });
    s6.push({ name: p.name, u: uo, expl });
    say('### ' + p.name + '（' + wstr(p.u) + '）');
    say('');
    expl.split('\n').forEach(x => say('> ' + x));
    say('');
  });
  /* ---- 本体に貼る表 ---- */
  const body = { keys: table.keys, n: table.n, d100, g: table.g, s6 };
  if (!sure.length) { body.flag = '公開しない：確かに強い組 0'; }
  const bodyJson = JSON.stringify(body);
  const L2 = require('./w611-score-draft.js'); const J = L2.loadJudge(); J.setTable(body); J.calc(ALL(5));
  const ts = []; for (let t = 0; t < 30; t++) { const u = KEYS.map((k, i) => (i * 3 + t * 7) % 11); const a = process.hrtime.bigint(); J.calc(u); ts.push(Number(process.hrtime.bigint() - a) / 1e6); }
  ts.sort((p, q) => p - q);
  say('## 本体に貼る表の大きさと一回の採点');
  say('');
  say('表 JSON（w618-body.json）' + Buffer.byteLength(bodyJson) + ' バイト（まとまり ' + table.g.length / 4 + '・手 ' + body.n + '・s6 ' + s6.length + '組・説明入り）。611 の表は 10821 まとまり・20000手。');
  say('一回の採点（本体の形のまま＝まとまりごとに judgeDecide を呼ぶ・node・この機械）：30回の中央値 ' + ts[15].toFixed(1) + 'ms／最大 ' + ts[29].toFixed(1) + 'ms。釦1回の条件は 0.5秒（500ms）以内。＊ブラウザ・携帯は node より遅い事があるので、本体の側で実測する。');
  say('塊ごとの攻守から出した差と fast の差が同じ：' + okc + '／' + nc + '（全部同じのはず）');
  say('');
  say('## 段ごとのかかった時間');
  say('');
  const secs = { table: table.secs, search: S.secs, nested: NS.map(x => [x.from + '-' + x.to, x.secs]), explain: elapsed() };
  say('段1 表・束・分布 ' + table.secs + '秒／段2 探し ' + S.secs + '秒（登り ' + S.climbs + '本' + (S.cut ? '・＊時間で切った' : '') + '）／段3 入れ子 ' + NS.map(x => '束' + x.from + '〜' + x.to + '＝' + x.secs + '秒（本数 ' + x.nClimbs + '）').join('・') + '／段5 まとめ ' + secs.explain + '秒');
  const cutN = runs.filter(r => r.cut).length; if (S.cut || cutN) { say('＊時間の上限で切った登りがある（段2 ' + (S.cut ? 'あり' : 'なし') + '・入れ子 ' + cutN + '回）。切れた回は本数が足りず、本番と入れ子で手順が揃わない。'); }
  say('');
  const prevMd = ['w618-table.md', 'w618-search.md'].concat(nestedFiles.map(f => f.replace('.json', '.md'))).filter(has).map(rd).join('\n');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'w618-body.json'), bodyJson);
  fs.writeFileSync(path.join(outDir, 'w618-detail.json'), JSON.stringify({ head, sure: sure.map(x => x.name), complete, nest, picks: S.picks, all5: S.all5, points: pointRows, secs, bytes: Buffer.byteLength(bodyJson), msMedian: ts[15], msMax: ts[29], nested: runs }));
  fs.writeFileSync(path.join(outDir, 'w618-report.md'), lines.join('\n') + '\n\n---\n\n# 段ごとの記録\n' + prevMd + '\n');
}
main();
