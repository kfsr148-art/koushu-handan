// 枠 609：本体に持たせる「採点の表」を作る（読むだけ・本体は書き替えない）。雲で：scratchpad/jobs/w609-table.js が呼ぶ。
//   ＊皿・当て直し・半分け（局ごと・種 607）は枠 607（scratchpad/jobs/w607-weights.js）と同じ。確かめる半分 B の局から、種 609 で混ぜた順に手を選ぶ（局ごと・4席まとめて）。
//   ＊手の数は 2000・3000・4000 を試し、全員5・最強・ずんだだけ1 の差の順が B 全体と同じで、最強−全員5 の開きが B の半分以上残る一番小さい数を選ぶ。
//   ＊攻守は本体の judgeDecide（tools/w609-score-draft.js が字面で読んで呼ぶ）。当て直した側も同じ judgeDecide（本物の tenLeans）。
//   ＊出すもの：reports/w609-table.json（本体に貼る表）・reports/w609-table.md（要約）。
//   使い方：node tools/w609-table.js                 … 雲（全部）
//           node tools/w609-table.js --limit 13       … 手元の試し（頭から13局＝約50手。数に意味は無い・reports/ へは書かない）
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BODY = path.join(ROOT, 'koushu-handan.html'), PLATE = path.join(ROOT, 'core-battle-log-10k.tsv');
const { KEYS, J11, loadJudge, decode, diffOf, scoreOf } = require('./w609-score-draft.js');
const T0 = Date.now(), LIMIT_MS = 800 * 1000, SEED = 607, PICK_SEED = 609;
const NAMES = { butler: '執事', strategist: '軍師', blunt: 'ずんだ', lady: 'お嬢様', french: 'マダム', ichihime: '一姫', sensei: '先生', cat: '現場猫', eda: '枝豆', ai: '紳士（AI）', usagi: '兎', oomoto: '大元' };
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const limitGames = argv.includes('--limit') ? Math.max(1, Number(arg('--limit')) || 13) : 0;
const elapsed = () => Math.round((Date.now() - T0) / 1000);
function rng(seed) { let s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---- 607 と同じ読み方の本物の側（本物の tenLeans で当て直す） ---- */
function readBlock(lines, head, open, close) {
  const i = lines.findIndex(l => l.startsWith(head)); if (i < 0) { throw new Error('本体に見つからない: ' + head.trim()); }
  let depth = 0, started = false; const out = [];
  for (let j = i; j < lines.length; j++) { out.push(lines[j]); for (const ch of lines[j]) { if (ch === '{') { depth++; started = true; } else if (ch === '}') { depth--; } } if (started && depth <= 0) { break; } }
  return out.join('\n');
}
function loadReal() {
  const lines = fs.readFileSync(BODY, 'utf8').split(/\r?\n/);
  const funcs = ['  function usagiLean(', '  function tenLeans(', '  function edaVoteLean(', '  function countIsolatedRealTiles(', '  function toneBlocksOneSuit('].map(h => readBlock(lines, h)).join('\n');
  const a = lines.findIndex(l => l.startsWith('  const REVOTE_W = ')), dh = lines.findIndex(l => l.startsWith('  function judgeDecide('));
  const region = lines.slice(a, dh).join('\n') + '\n' + readBlock(lines.slice(dh), '  function judgeDecide(');
  const store = { w: '{}' }, coin = { v: 0.5 };
  const ls = { getItem: k => (k === 'judgeWeights' ? store.w : null), setItem: () => { } };
  const M = Object.create(Math); M.random = () => coin.v;
  const f = new Function('localStorage', 'Math', 'var hand=null;\n' + funcs + '\n' + region + '\nreturn { setHand:function(h){hand=h;}, tenLeans:tenLeans, countIso:countIsolatedRealTiles, judgeDecide:judgeDecide, W:REVOTE_W };');
  const B = f(ls, M);
  B.setWeights = u => { const o = {}; KEYS.forEach((k, i) => { o[k] = u[i]; }); store.w = JSON.stringify(o); };
  B.setCoin = c => { coin.v = c; };
  return B;
}
function readRows(file, lim) {
  const ls = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#');
  const head = ls[0].split('\t'); const out = []; const seen = new Set();
  for (const l of ls.slice(1)) { const c = l.split('\t'); if (c.length < head.length - 8) { continue; } const o = {}; head.forEach((h, i) => { o[h] = c[i]; }); if (lim) { seen.add(o['局']); if (seen.size > lim) { break; } } out.push(o); }
  return out;
}

/* ---- 当て直し（半分 B の手だけ）。607 と同じ種で半分け・同じ順で硬貨を引く（A の手も硬貨だけは引いて並びを合わせる） ---- */
function prepareB(rows, B) {
  const { makeAnalyze, parseHand } = require(path.join(ROOT, 'core-probe.js'));
  const analyze = makeAnalyze(BODY);
  const games = [...new Set(rows.map(r => r['局']))];
  const r0 = rng(SEED); const order = games.map(g => ({ g, x: r0() })).sort((p, q) => p.x - q.x);
  const halfOf = new Map(); order.forEach((o, i) => halfOf.set(o.g, i < order.length / 2 ? 0 : 1));
  const rc = rng(SEED * 7 + 1);
  const hands = []; let cut = false;
  const solo = u => { const o = KEYS.map(() => 0); o[KEYS.indexOf(u)] = 10; return o; };
  for (const r of rows) {
    const pts = Number(r['点棒']); if (r['点棒'] === '' || !isFinite(pts)) { continue; }
    const tiles = parseHand(r['配牌']);
    let a; try { a = analyze(tiles, 'E', 'E', 0); } catch (e) { continue; }
    if (!a || a.tooMany) { continue; }
    const coin = rc() < 0.5 ? 0.25 : 0.75;   /* 607 と同じ並びで 1 手に 1 回 */
    const half = halfOf.get(r['局']); if (half !== 1) { continue; }
    if (Date.now() - T0 > LIMIT_MS * 0.5) { cut = true; break; }
    const catN = tiles.filter(t => t.suit === 'cat').length + B.countIso(tiles.filter(t => t.suit !== 'cat'));
    B.setHand(tiles);
    const vv = {}; B.tenLeans(a, catN).forEach(x => { if (B.W[x.key]) { vv[x.key] = x.lean || ''; } });
    const h = { pts, game: r['局'], a, tiles, catN, base: a.verdict, v: J11.map(k => vv[k] || ''), fixed: !!(a.kokushiSeen || a.yakumanReach) || !(a.borderline || a.goodShapes - a.shapeNeeded === -1), coin, solo: [] };
    B.setCoin(coin);
    KEYS.forEach(k => { B.setWeights(solo(k)); const d = B.judgeDecide(a, catN, tiles); h.solo.push((d.rv ? d.rv.to : a.verdict) === 'attack'); });
    hands.push(h);
  }
  return { hands, cut };
}
function realDecide(B, h, u) { B.setWeights(u); B.setCoin(h.coin); B.setHand(h.tiles); const d = B.judgeDecide(h.a, h.catN, h.tiles); return d.rv ? d.rv.to : h.base; }
function realDiff(B, hands, u) {
  let na = 0, sa = 0, nd = 0, sd = 0;
  for (const h of hands) { if (realDecide(B, h, u) === 'attack') { na++; sa += h.pts; } else { nd++; sd += h.pts; } }
  return (na && nd) ? sa / na - sd / nd : NaN;
}
/* ---- 形 ---- */
const U = o => KEYS.map(k => (o[k] || 0));
const ALL = v => KEYS.map(() => v);
const STRONG = U({ butler: 10, strategist: 5, blunt: 10, lady: 1, french: 5, ichihime: 0, sensei: 0, cat: 2, eda: 0, ai: 9, usagi: 7, oomoto: 10 });
const GROUPS = [
  ['ヨシ！組（現場猫10）', U({ cat: 10 })], ['石橋組（執事と兎5）', U({ butler: 5, usagi: 5 })], ['イケイケ組（先生と現場猫5）', U({ sensei: 5, cat: 5 })],
  ['AIに丸投げ組（紳士10）', U({ ai: 10 })], ['動物園組（現場猫と兎5）', U({ cat: 5, usagi: 5 })], ['お茶会組（お嬢様・マダム・執事5）', U({ lady: 5, french: 5, butler: 5 })],
  ['人間だけ組（人柄7人5）', U({ butler: 5, strategist: 5, blunt: 5, lady: 5, french: 5, ichihime: 5, sensei: 5 })]
];
const HEADLINE = [['全員5', ALL(5)], ['最強', STRONG], ['強い（ずんだだけ1）', U({ blunt: 1 })]];
const NAMED = HEADLINE.concat(GROUPS, [['全員0', ALL(0)]], KEYS.map((k, i) => ['一人だけ ' + NAMES[k], U({ [k]: 10 })]));
const rank = vals => vals.map((x, i) => i).sort((p, q) => vals[q] - vals[p] || p - q);   /* 大きい順の並び */
const sgn = x => (isFinite(x) ? ((x >= 0 ? '+' : '') + Math.round(x)) : '—');

function encode(hands, d100) {
  const h = [];
  for (const x of hands) {
    let vi = 0, p = 1; x.v.forEach(c => { vi += p * (c === 'a' ? 1 : (c === 'd' ? 2 : 0)); p *= 3; });
    let m = (x.fixed ? 1 : 0) | (x.base === 'attack' ? 2 : 0) | (x.coin < 0.5 ? 4 : 0);
    x.solo.forEach((b, q) => { if (b) { m |= (8 << q); } });
    h.push(x.pts, vi, m);
  }
  return { keys: KEYS, n: hands.length, d100: Math.round(d100 * 100) / 100, h };
}

function main() {
  const lines = []; const say = s => { lines.push(s); console.log(s); };
  const B = loadReal();
  const rows = readRows(PLATE, limitGames);
  say('皿 … core-battle-log-10k.tsv（' + rows.length + '行・局数 ' + new Set(rows.map(r => r['局'])).size + (limitGames ? '・頭から ' + limitGames + '局だけの試し＝数に意味は無い' : '') + '）');
  const P = prepareB(rows, B);
  const BH = P.hands;
  say('確かめる半分 B（局ごと・種 ' + SEED + '）の当て直した手 ' + BH.length + '・' + elapsed() + '秒' + (P.cut ? '　＊上限の半分で切った' : ''));
  /* B 全体の差（本物の judgeDecide） */
  const diffB = NAMED.map(([l, u]) => realDiff(B, BH, u));
  const gapB = diffB[1] - diffB[0];
  say('B 全体：全員5 ' + sgn(diffB[0]) + '・最強 ' + sgn(diffB[1]) + '・ずんだだけ1 ' + sgn(diffB[2]) + '（最強−全員5＝' + sgn(gapB) + '）・' + elapsed() + '秒');
  /* 手の選び：B の局を種 609 で混ぜた順に、4席まとめて */
  const gm = [...new Set(BH.map(h => h.game))]; const rp = rng(PICK_SEED);
  const gorder = gm.map(g => ({ g, x: rp() })).sort((p, q) => p.x - q.x).map(o => o.g);
  const byGame = new Map(); BH.forEach(h => { if (!byGame.has(h.game)) { byGame.set(h.game, []); } byGame.get(h.game).push(h); });
  const pick = n => { const out = []; for (const g of gorder) { for (const h of byGame.get(g)) { if (out.length < n) { out.push(h); } } if (out.length >= n) { break; } } return out; };
  const sizes = limitGames ? [20, 40] : [2000, 3000, 4000];
  const trial = [];
  say('');
  say('## 手の数を選ぶ（B 全体と、全員5・最強・ずんだだけ1 の差の順が同じで、最強−全員5 の開きが B の半分以上残る一番小さい数）');
  say('');
  say('| 手の数 | 全員5 | 最強 | ずんだ1 | 最強−全員5 | 順（B と同じか） | 開きが残る割合 | 名前つき全 ' + NAMED.length + ' 形の差のずれ（平均／最大） | 順位が動いた形 |');
  say('|---|---|---|---|---|---|---|---|---|');
  let chosen = null;
  for (const n of sizes) {
    const sub = pick(n); const d = NAMED.map(([l, u]) => realDiff(B, sub, u));
    const sameOrder = rank(d.slice(0, 3)).join() === rank(diffB.slice(0, 3)).join();
    const gap = d[1] - d[0], keep = gapB > 0 ? gap / gapB : NaN;
    const dev = d.map((x, i) => Math.abs(x - diffB[i])).filter(isFinite);
    const rk = rank(d), rb = rank(diffB); const moved = d.filter((x, i) => rk.indexOf(i) !== rb.indexOf(i)).length;
    trial.push({ n: sub.length, d });
    say('| ' + sub.length + ' | ' + sgn(d[0]) + ' | ' + sgn(d[1]) + ' | ' + sgn(d[2]) + ' | ' + sgn(gap) + ' | ' + (sameOrder ? '同じ' : '違う') + ' | ' + (isFinite(keep) ? Math.round(keep * 100) + '%' : '—') + ' | ' + Math.round(dev.reduce((s, x) => s + x, 0) / dev.length) + '／' + Math.round(Math.max.apply(null, dev)) + ' | ' + moved + ' |');
    if (!chosen && sameOrder && keep >= 0.5) { chosen = sub; }
  }
  const noFit = !chosen; if (noFit) { chosen = pick(sizes[sizes.length - 1]); }
  say('');
  say('選んだ手の数：' + chosen.length + (noFit ? '（どれも条件に届かず一番大きい数を採った）' : ''));
  /* 表 */
  const dStrong = realDiff(B, chosen, STRONG);
  const table = encode(chosen, dStrong);
  const json = JSON.stringify(table);
  say('表 JSON の大きさ ' + Buffer.byteLength(json) + 'バイト・最強の差（100点の物差し）d100 = ' + table.d100);
  say('');
  /* 点 */
  const J = loadJudge(); const hands = decode(table);
  say('## 点（表の手で。差 0 を 0点・最強 ' + table.d100 + ' を 100点）');
  say('');
  say('| 形 | 差 | 点 | 攻めの割合 |');
  say('|---|---|---|---|');
  [...HEADLINE, ...GROUPS, ['全員0', ALL(0)]].forEach(([l, u]) => { const r = diffOf(J, hands, u); say('| ' + l + ' | ' + sgn(r.diff) + ' | ' + scoreOf(r.diff, table.d100) + ' | ' + (r.atk * 100).toFixed(1) + '% |'); });
  /* 表の手での食い違い：表の材料から judgeDecide した攻守 vs 当て直しの攻守 */
  say('');
  const rr = rng(PICK_SEED + 5); const forms = [['全員5', ALL(5)]].concat(GROUPS.map(g => [g[0], g[1]]), [['最強', STRONG], ['全員0', ALL(0)]]);
  for (let t = 0; t < 50; t++) { forms.push(['乱数' + (t + 1), KEYS.map(() => Math.floor(rr() * 11))]); }
  const mis = { all5: 0, groups: 0, random: 0, other: 0 }, ex = []; let total = 0;
  forms.forEach(([l, u], fi) => {
    J.setWeights(u);
    hands.forEach((h, i) => {
      total++;
      const t = J.decide(h), real = realDecide(B, chosen[i], u);
      if (t !== real) { const k = l === '全員5' ? 'all5' : (l.startsWith('乱数') ? 'random' : (GROUPS.some(g => g[0] === l) ? 'groups' : 'other')); mis[k]++; if (ex.length < 5) { ex.push(l + ' 手' + i + ' 表 ' + t + '／当て直し ' + real); } }
    });
  });
  say('## 表の手での食い違い（表の材料から judgeDecide で出した攻守 vs 当て直しの攻守）');
  say('');
  say('全員5：' + mis.all5 + '／各組（7組）：' + mis.groups + '／最強・全員0：' + mis.other + '／種つきランダム 50組：' + mis.random + '（延べ ' + total + ' 判定）＝全部 0 のはず' + (ex.length ? '　例：' + ex.join('｜') : ''));
  say('');
  say('＊猫の気まぐれ（全員0・大元0で票が割れて同点）は、手ごとに決まった種の硬貨を表に持たせて決める（本体は毎回の乱数）。');
  say('＊大元は 0 か 1以上かだけが効く。一人だけの時は、その人の半々の線で全部の手を決める（数の大きさは効かない）。');
  say('かかった時間 ' + elapsed() + '秒');
  const OUTD = arg('--out', ''); if (limitGames && !OUTD) { return; }   /* 手元の試しは --out の先だけに書く */
  const outDir = OUTD ? path.resolve(OUTD) : path.join(ROOT, 'reports');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'w609-table.json'), json);
  fs.writeFileSync(path.join(outDir, 'w609-table.md'), '# 枠 609：採点の表\n\n手の数 ' + table.n + '・JSON ' + Buffer.byteLength(json) + ' バイト\n\n' + lines.join('\n') + '\n');
}
main();
