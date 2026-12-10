// 雲で：枠 607。審判の重み（11人＋大元・各 0〜10）に「全員5より強い組み合わせ」が有るかを探す（読むだけ・本体は書き替えない）。
//   ＊皿：core-battle-log-10k.tsv（10000局×4席＝40000手・v1516 で測り直した機械打ちの記録）。実戦的中-2（09-14・40000手）と同じ母集団の作り。
//     ＊09-14 の数（AI +1967・本判定 +1169）は古い記録（v1515 まで）の物。11-23 に中身を v1516 の測り直しへ置き換えたので、ここで出る数とは一致しない。
//     --tsv <記録> で別の記録（例 reports/cloud-shinpan-omomi-rec-20261123-104345.tsv）でも回せる。
//   ＊物差し：実戦的中-2 と同じ「攻めと言った手の平均点棒 − 守りと言った手の平均点棒」（＝差）。的中の率は使わない。攻めの割合も並べる。
//   ＊analyze は core-probe.js の makeAnalyze（本体の字面）で、席・風なし（'E','E'）・ドラ0 のまま当て直す（judge-solo-run.js と同じ）。
//   ＊判定は本体の judgeDecide（字面をそのまま読む・localStorage の judgeWeights を偽の入れ物で渡す）。
//     探す時は速く回すために同じ式を票の形ごとにまとめて数える（fastDecide）。両者の食い違いを、乱数の重み 30通り×手 で数えて出す（0 のはず）。
//     猫の気まぐれ（全員0・票が割れて同点で大元0）は Math.random でなく、手ごとに決まった種の硬貨で決める（両方とも同じ硬貨）。
//   ＊半分け：局ごとに決まった種（SEED=607）で混ぜて半分ずつ（同じ局の4席は同じ半分）。探す半分（A）で重みを探し、確かめる半分（B）にそのまま当てる。
//   ＊探し方：0〜10 の整数・12人。座標上り（一人ずつ 0〜10 を全部試して良い方へ・動かなくなるまで）を、
//     全員5・一人ずつ10・乱数の始まりから何本も回す（時間の許す限り）。上位は「探す半分で同じ判定になる組」をまとめてから3つ。
//   ＊出すもの：reports/w607-weights.md（途中でも書く）と標準出力（job.yml が reports/cloud-w607-weights-<刻>.md に綴る）。
//   ＊内側の上限（作法35）：全体 1350秒で探しを切り、そこまでの所を書く（job.yml の外側は 1500秒）。子の命令は使わない。一時ディレクトリも作らない。
//   使い方：node scratchpad/jobs/w607-weights.js                 … 雲（全部）
//           node scratchpad/jobs/w607-weights.js --limit 20 --search 5 … 手元の試し（頭から20局・探し5秒。数に意味は無い）
//           node scratchpad/jobs/w607-weights.js --tsv <記録>
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const BODY = path.join(ROOT, 'koushu-handan.html');
const PLATE = path.join(ROOT, 'core-battle-log-10k.tsv');
const OUT = path.join(ROOT, 'reports', 'w607-weights.md');
const T0 = Date.now(), LIMIT_MS = 1350 * 1000, SEED = 607;
const KEYS = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei', 'cat', 'eda', 'ai', 'usagi', 'oomoto'];
const J11 = KEYS.slice(0, 11);
const NAMES = { butler: '執事', strategist: '軍師', blunt: 'ずんだ', lady: 'お嬢様', french: 'マダム', ichihime: '一姫', sensei: '先生', cat: '現場猫', eda: '枝豆', ai: '紳士（AI）', usagi: '兎', oomoto: '大元' };

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const limitGames = argv.includes('--limit') ? Math.max(1, Number(arg('--limit')) || 20) : 0;
const SEARCH_S = Number(arg('--search', 0)) || 0;
const FILE = argv.includes('--tsv') ? path.resolve(arg('--tsv')) : PLATE;
const elapsed = () => Math.round((Date.now() - T0) / 1000);

/* ---------- 種つきの乱数 ---------- */
function rng(seed) { let s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- 本体から字面で読む（judge-solo-run.js と同じ読み方） ---------- */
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
  const funcs = ['  function usagiLean(', '  function tenLeans(', '  function edaVoteLean(', '  function countIsolatedRealTiles(', '  function toneBlocksOneSuit(']
    .map(h => readBlock(lines, h, '{', '}')).join('\n');
  /* REVOTE_W の頭から judgeDecide の尾まで（重みの表・半々の線・細かい並べ・judgeDecide）をそのまま */
  const a = lines.findIndex(l => l.startsWith('  const REVOTE_W = '));
  const dh = lines.findIndex(l => l.startsWith('  function judgeDecide('));
  if (a < 0 || dh < 0 || dh < a) { throw new Error('本体に REVOTE_W／judgeDecide が見つからない'); }
  const dec = readBlock(lines.slice(dh), '  function judgeDecide(', '{', '}');
  const region = lines.slice(a, dh).join('\n') + '\n' + dec;
  const store = { w: '{}' };
  const ls = { getItem: function (k) { return k === 'judgeWeights' ? store.w : null; }, setItem: function () { } };
  const coin = { v: 0.5 };
  const M = Object.create(Math); M.random = function () { return coin.v; };
  const f = new Function('localStorage', 'Math', 'var hand=null;\n' + funcs + '\n' + region +
    '\nreturn { setHand:function(h){hand=h;}, tenLeans:tenLeans, countIso:countIsolatedRealTiles, judgeDecide:judgeDecide, W:REVOTE_W, K:REVOTE_K, KEYS:JUDGE_W_KEYS, SOLO:JUDGE_SOLO_LINE };');
  const B = f(ls, M);
  B.setWeights = u => { store.w = JSON.stringify(u); };
  B.setCoin = c => { coin.v = c; };
  return B;
}

/* ---------- 記録 ---------- */
function readRows(file, lim) {
  const ls = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#');
  if (!ls.length) { return []; }
  const head = ls[0].split('\t'); const out = []; const seen = new Set();
  for (const l of ls.slice(1)) {
    const c = l.split('\t'); if (c.length < head.length - 8) { continue; }
    const o = {}; head.forEach((h, i) => { o[h] = c[i]; });
    if (lim) { seen.add(o['局']); if (seen.size > lim) { break; } }
    out.push(o);
  }
  return out;
}

/* ---------- 当て直し：手ごとに票・大元の扱い・一人ずつの判定を控える ---------- */
function prepare(rows, B) {
  const { makeAnalyze, parseHand } = require(path.join(ROOT, 'core-probe.js'));
  const analyze = makeAnalyze(BODY);
  const games = [...new Set(rows.map(r => r['局']))];
  const r0 = rng(SEED); const order = games.map(g => ({ g, x: r0() })).sort((p, q) => p.x - q.x);
  const halfOf = new Map(); order.forEach((o, i) => halfOf.set(o.g, i < order.length / 2 ? 0 : 1));
  const rc = rng(SEED * 7 + 1);
  const hands = []; let failed = 0, mismatch = 0, cut = false;
  const solo = u => { const o = {}; KEYS.forEach(k => { o[k] = 0; }); o[u] = 10; return o; };
  for (const r of rows) {
    if (Date.now() - T0 > LIMIT_MS * 0.5) { cut = true; break; }
    const pts = Number(r['点棒']); if (r['点棒'] === '' || !isFinite(pts)) { continue; }
    const tiles = parseHand(r['配牌']);
    let a; try { a = analyze(tiles, 'E', 'E', 0); } catch (e) { failed++; continue; }
    if (!a || a.tooMany) { continue; }
    if (a.verdict !== r['verdict']) { mismatch++; }
    const catN = tiles.filter(t => t.suit === 'cat').length + B.countIso(tiles.filter(t => t.suit !== 'cat'));
    B.setHand(tiles);
    const v = {}; B.tenLeans(a, catN).forEach(x => { if (B.W[x.key]) { v[x.key] = x.lean || ''; } });
    const h = {
      pts, half: halfOf.get(r['局']), a, tiles, catN, base: a.verdict,
      votes: J11.map(k => v[k] || '-').join(''),
      fixed: !!(a.kokushiSeen || a.yakumanReach) || !(a.borderline || a.goodShapes - a.shapeNeeded === -1),
      coin: rc() < 0.5 ? 0.25 : 0.75, solo: {}
    };
    B.setCoin(h.coin);
    KEYS.forEach(k => { B.setWeights(solo(k)); const d = B.judgeDecide(a, catN, tiles); h.solo[k] = (d.rv ? d.rv.to : a.verdict); });
    hands.push(h);
  }
  return { hands, failed, mismatch, cut };
}

/* ---------- 速い判定：票の形ごとにまとめる ---------- */
function groupHands(hands) {
  const m = new Map();
  hands.forEach(h => {
    const key = h.votes + (h.fixed ? 'F' : 'R') + (h.base === 'attack' ? 'a' : 'd');
    let g = m.get(key);
    if (!g) { g = { votes: h.votes.split('').map(c => (c === 'a' ? 1 : (c === 'd' ? -1 : 0))), fixed: h.fixed, base: h.base, n: [0, 0], s: [0, 0], cn: [0, 0], cs: [0, 0] }; m.set(key, g); }
    g.n[h.half]++; g.s[h.half] += h.pts;
    if (h.coin < 0.5) { g.cn[h.half]++; g.cs[h.half] += h.pts; }
  });
  return [...m.values()];
}
/* judgeDecide と同じ式（重みの数 u は 12人分・一人だけの時は控えた solo を使う） */
function groupCall(g, u, Wa, Wd, Kf, oomotoOn) {
  if (oomotoOn && g.fixed) { return g.base === 'attack' ? 1 : -1; }
  let s = 0; const v = g.votes;
  for (let i = 0; i < 11; i++) { if (!u[i]) { continue; } if (v[i] === 1) { s += Wa[i]; } else if (v[i] === -1) { s -= Wd[i]; } }
  for (let i = 0; i < 11; i++) {
    if (!u[i] || !v[i]) { continue; }
    for (let j = i + 1; j < 11; j++) {
      if (!u[j] || v[j] !== v[i]) { continue; }
      const b = v[i] === 1 ? Kf[i][j] * Math.sqrt(Wa[i] * Wa[j]) : Kf[i][j] * Math.sqrt(Wd[i] * Wd[j]);
      s += v[i] === 1 ? b : -b;
    }
  }
  if (s === 0 && !oomotoOn) { return 0; }   /* 猫の気まぐれ */
  return s > 0 ? 1 : (s < 0 ? -1 : (g.base === 'attack' ? 1 : -1));
}
function makeEval(B, groups, hands) {
  const Kf = J11.map(i => J11.map(j => (i === j ? 0 : 1 - B.K[i][j])));
  return function evalW(u) {   /* u: 12 の配列 → 半分ごとの { n, atk, atkSum, defSum } */
    const on = u.filter(x => x > 0).length;
    const st = [{ na: 0, sa: 0, nd: 0, sd: 0 }, { na: 0, sa: 0, nd: 0, sd: 0 }];
    if (on === 1) {
      const k = KEYS[u.findIndex(x => x > 0)];
      hands.forEach(h => { const t = st[h.half]; if (h.solo[k] === 'attack') { t.na++; t.sa += h.pts; } else { t.nd++; t.sd += h.pts; } });
      return st;
    }
    const Wa = J11.map((k, i) => B.W[k].a * u[i] / 5), Wd = J11.map((k, i) => B.W[k].d * u[i] / 5);
    const oomotoOn = u[11] > 0;
    for (const g of groups) {
      const c = on === 0 ? 0 : groupCall(g, u, Wa, Wd, Kf, oomotoOn);
      for (let hf = 0; hf < 2; hf++) {
        const t = st[hf];
        if (c === 1) { t.na += g.n[hf]; t.sa += g.s[hf]; }
        else if (c === -1) { t.nd += g.n[hf]; t.sd += g.s[hf]; }
        else { t.na += g.cn[hf]; t.sa += g.cs[hf]; t.nd += g.n[hf] - g.cn[hf]; t.sd += g.s[hf] - g.cs[hf]; }
      }
    }
    return st;
  };
}
const summ = t => ({ n: t.na + t.nd, atk: (t.na + t.nd) ? t.na / (t.na + t.nd) : NaN, ma: t.na ? t.sa / t.na : NaN, md: t.nd ? t.sd / t.nd : NaN, diff: (t.na && t.nd) ? t.sa / t.na - t.sd / t.nd : NaN });
const both = st => { const a = st[0], b = st[1]; return [summ(a), summ(b), summ({ na: a.na + b.na, sa: a.sa + b.sa, nd: a.nd + b.nd, sd: a.sd + b.sd })]; };

/* ---------- 速い判定と本体の judgeDecide の突き合わせ ---------- */
function crossCheck(B, hands, evalOne) {
  const r = rng(SEED + 99); let n = 0, diff = 0; const shapes = [];
  for (let t = 0; t < 30; t++) {
    const u = KEYS.map(() => Math.floor(r() * 11));
    if (t === 0) { KEYS.forEach((k, i) => { u[i] = 5; }); }
    if (t === 1) { KEYS.forEach((k, i) => { u[i] = 0; }); u[9] = 7; u[2] = 3; }   /* 大元0・二人 */
    if (t === 2) { KEYS.forEach((k, i) => { u[i] = 0; }); }                          /* 全員0 */
    const uo = {}; KEYS.forEach((k, i) => { uo[k] = u[i]; }); B.setWeights(uo);
    const step = Math.max(1, Math.floor(hands.length / 1500));
    for (let i = 0; i < hands.length; i += step) {
      const h = hands[i]; B.setCoin(h.coin); B.setHand(h.tiles);
      const d = B.judgeDecide(h.a, h.catN, h.tiles); const body = d.rv ? d.rv.to : h.a.verdict;
      const mine = evalOne(h, u);
      n++; if (body !== mine) { diff++; if (shapes.length < 5) { shapes.push(u.join(',') + ' 手' + i + ' 本体 ' + body + '／速い ' + mine); } }
    }
  }
  return { n, diff, shapes };
}

/* ---------- 書き出し ---------- */
const sgn = x => (isFinite(x) ? ((x >= 0 ? '+' : '') + Math.round(x)) : '—');
const pct = x => (isFinite(x) ? (x * 100).toFixed(1) + '%' : '—');
const wstr = u => KEYS.map((k, i) => NAMES[k] + u[i]).join('・');
const lines = [];
const say = s => { lines.push(s); console.log(s); };
function flush(tail) {
  if (limitGames) { return; }   /* 手元の試しは reports/ に書かない */
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, '# 枠 607：審判の重みに「全員5より強い組み合わせ」は有るか\n\n' + lines.join('\n') + '\n' + (tail || '') + '\n'); } catch (e) { console.log('書けなかった: ' + e.message); }
}

function main() {
  const B = loadBody();
  const rows = readRows(FILE, limitGames);
  const tag = path.relative(ROOT, FILE).replace(/\\/g, '/');
  say('皿 … ' + tag + '（' + rows.length + '行・局数 ' + new Set(rows.map(r => r['局'])).size + (limitGames ? '・頭から ' + limitGames + '局だけの試し＝数に意味は無い' : '') + '）');
  const P = prepare(rows, B);
  const hands = P.hands;
  say('当て直した手 ' + hands.length + '（analyze が落ちた ' + P.failed + '／記録の verdict と合わなかった ' + P.mismatch + '＝席・風なし・ドラ0 で当て直したため。判定は当て直した方で数える）' + (P.cut ? '　＊上限の半分で当て直しを切った' : '') + '・' + elapsed() + '秒');
  const nA = hands.filter(h => h.half === 0).length, nB = hands.length - nA;
  say('半分け（局ごと・種 ' + SEED + '）：探す半分 A ' + nA + '手／確かめる半分 B ' + nB + '手');
  say('物差し：差＝攻めと言った手の平均点棒 − 守りと言った手の平均点棒（実戦的中-2 と同じ）。的中の率は使わない。');
  say('');
  const groups = groupHands(hands);
  const evalW = makeEval(B, groups, hands);
  /* 一手ずつの速い判定（突き合わせ用） */
  const Kf = J11.map(i => J11.map(j => (i === j ? 0 : 1 - B.K[i][j])));
  const evalOne = (h, u) => {
    const on = u.filter(x => x > 0).length;
    if (on === 1) { return h.solo[KEYS[u.findIndex(x => x > 0)]]; }
    if (on === 0) { return h.coin < 0.5 ? 'attack' : 'defend'; }
    const g = { votes: h.votes.split('').map(c => (c === 'a' ? 1 : (c === 'd' ? -1 : 0))), fixed: h.fixed, base: h.base };
    const Wa = J11.map((k, i) => B.W[k].a * u[i] / 5), Wd = J11.map((k, i) => B.W[k].d * u[i] / 5);
    const c = groupCall(g, u, Wa, Wd, Kf, u[11] > 0);
    return c === 1 ? 'attack' : (c === -1 ? 'defend' : (h.coin < 0.5 ? 'attack' : 'defend'));
  };
  const X = crossCheck(B, hands, evalOne);
  say('速い判定と本体の judgeDecide の食い違い：' + X.diff + '／' + X.n + '（乱数の重み30通り・全員5・全員0・大元0 を含む）＝0 のはず' + (X.shapes.length ? '　例：' + X.shapes.join('｜') : ''));
  say('票の形のまとまり ' + groups.length + '・' + elapsed() + '秒');
  say('');
  flush('（ここまでで途中）');

  /* ---- 並べる基準 ---- */
  const U = (f) => KEYS.map((k, i) => f(k, i));
  const base = [
    ['全員5（今の判定）', U(() => 5)],
    ['大元だけ', U(k => (k === 'oomoto' ? 10 : 0))],
    ['AI（紳士）だけ', U(k => (k === 'ai' ? 10 : 0))],
    ['全員0（猫の気まぐれ）', U(() => 0)]
  ];
  const row = (label, u) => { const [a, b, all] = both(evalW(u)); return '| ' + label + ' | ' + sgn(a.diff) + ' | ' + sgn(b.diff) + ' | ' + sgn(all.diff) + ' | ' + pct(a.atk) + '／' + pct(b.atk) + ' | ' + sgn(all.ma) + ' | ' + sgn(all.md) + ' |'; };
  const HEAD = '| 形 | 差 A（探す半分） | 差 B（確かめる半分） | 差 全部 | 攻めの割合 A／B | 攻めの平均点 | 守りの平均点 |\n|---|---|---|---|---|---|---|';
  say('## 並べる基準');
  say('');
  say(HEAD);
  base.forEach(([l, u]) => say(row(l, u)));
  say('');
  say('## 一人ずつ（その人だけ10・他0＝本体の「一人だけ」の半々の線で全部の手を決める）');
  say('');
  say(HEAD);
  KEYS.forEach(k => say(row(NAMES[k], U(q => (q === k ? 10 : 0)))));
  say('');
  flush('（ここまでで途中・探しはまだ）');

  /* ---- 探し（A で） ---- */
  const scoreA = u => { const s = summ(evalW(u)[0]); return isFinite(s.diff) ? s.diff : -Infinity; };
  const budgetEnd = SEARCH_S ? Date.now() + SEARCH_S * 1000 : T0 + LIMIT_MS - 90 * 1000;   /* 書き出し・攻めの割合の帯の見直しに残す */
  const found = new Map();   /* 重みの並び → A の差 */
  const keep = (u, s) => {
    found.set(u.join(','), s);
    if (found.size > 300000) {   /* 覚えを上位 5000 組に刈る（雲の空きを食わないように） */
      const kept = [...found.entries()].sort((p, q) => q[1] - p[1]).slice(0, 5000);
      found.clear(); kept.forEach(([k, v]) => found.set(k, v)); pruned++;
    }
  };
  let pruned = 0, lastLog = Date.now();
  function climb(u0) {
    let u = u0.slice(), best = scoreA(u); keep(u, best);
    for (let sweep = 0; sweep < 40; sweep++) {
      let moved = false;
      for (const i of KEYS.map((k, i) => i).sort(() => rs() - 0.5)) {
        for (let v = 0; v <= 10; v++) {
          if (v === u[i]) { continue; }
          const t = u.slice(); t[i] = v; const s = scoreA(t); keep(t, s);
          if (s > best + 1e-9) { best = s; u = t; moved = true; }
        }
        if (Date.now() > budgetEnd) { return { u, best, done: false }; }
      }
      if (!moved) { return { u, best, done: true }; }
    }
    return { u, best, done: true };
  }
  const rs = rng(SEED + 3);
  const starts = [U(() => 5)].concat(KEYS.map(k => U(q => (q === k ? 10 : 0))));
  let climbs = 0, finished = 0, evals0 = 0;
  for (let i = 0; Date.now() < budgetEnd; i++) {
    const u0 = i < starts.length ? starts[i] : U(() => Math.floor(rs() * 11));
    const c = climb(u0); climbs++; if (c.done) { finished++; }
    if (Date.now() - lastLog > 60000) { lastLog = Date.now(); evals0 = found.size; console.log('…探し ' + climbs + '本・覚えている組 ' + evals0 + '・' + elapsed() + '秒'); }
  }
  say('## 探し（A で座標上り）');
  say('');
  say('登り ' + climbs + '本（動かなくなるまで登り切った ' + finished + '本）・覚えている組 ' + found.size + (pruned ? '（上位に刈った ' + pruned + '回）' : '') + '・' + elapsed() + '秒。始まり＝全員5・一人ずつ10・残りは種つきの乱数。');
  say('');
  /* 上位：A で同じ判定（差と攻めの割合が同じ）になる組はまとめる */
  const all = [...found.entries()].map(([k, s]) => ({ u: k.split(',').map(Number), s })).filter(o => isFinite(o.s)).sort((p, q) => q.s - p.s).slice(0, 3000);   /* 見直すのは上位 3000 組まで */
  const top = []; const sig = new Set();
  for (const o of all) {
    const a = summ(evalW(o.u)[0]); const key = Math.round(a.diff * 1000) + '|' + a.n + '|' + Math.round(a.atk * 1e6);
    if (sig.has(key)) { continue; } sig.add(key); top.push(o); if (top.length >= 3) { break; }
  }
  const ref5 = both(evalW(U(() => 5)));
  say('| 順 | 重み（執事・軍師・ずんだ・お嬢様・マダム・一姫・先生・現場猫・枝豆・紳士・兎・大元） | 差 A | 差 B | 全員5から A／B | 攻めの割合 A／B |');
  say('|---|---|---|---|---|---|');
  top.forEach((o, i) => {
    const [a, b] = both(evalW(o.u));
    say('| ' + (i + 1) + ' | ' + o.u.join(' ') + ' | ' + sgn(a.diff) + ' | ' + sgn(b.diff) + ' | ' + sgn(a.diff - ref5[0].diff) + '／' + sgn(b.diff - ref5[1].diff) + ' | ' + pct(a.atk) + '／' + pct(b.atk) + ' |');
  });
  say('');
  /* 攻めの割合を全員5の ±10 ポイントに留めた中の最良（攻めを絞るだけで差が膨らむのを避けた見方） */
  const lo = ref5[0].atk - 0.10, hi = ref5[0].atk + 0.10;
  const band = all.find(o => { const a = summ(evalW(o.u)[0]); return a.atk >= lo && a.atk <= hi; });
  if (band) {
    const [a, b] = both(evalW(band.u));
    say('攻めの割合を全員5（A ' + pct(ref5[0].atk) + '）の ±10ポイントに留めた中の最良：' + band.u.join(' ') + '（' + wstr(band.u) + '）→ 差 A ' + sgn(a.diff) + '／B ' + sgn(b.diff) + '・全員5から A ' + sgn(a.diff - ref5[0].diff) + '／B ' + sgn(b.diff - ref5[1].diff) + '・攻めの割合 ' + pct(a.atk) + '／' + pct(b.atk));
    say('');
  }
  /* 読み */
  if (top.length) {
    const [a, b] = both(evalW(top[0].u));
    const gainA = a.diff - ref5[0].diff, gainB = b.diff - ref5[1].diff;
    const keepRatio = gainA > 0 ? gainB / gainA : NaN;
    say('## 読み');
    say('');
    say('全員5：差 A ' + sgn(ref5[0].diff) + '／B ' + sgn(ref5[1].diff) + '。一番の組：A で ' + sgn(gainA) + '・B で ' + sgn(gainB) + '（B に残った割合 ' + (isFinite(keepRatio) ? Math.round(keepRatio * 100) + '%' : '—') + '）。');
    if (!(gainB > 0) || keepRatio < 0.5) { say('**確かな強い組み合わせは無い**（探す半分で伸びた分が、確かめる半分で半分も残らない）。'); }
    else { say('確かめる半分でも全員5より ' + sgn(gainB) + '点伸びる。攻めの割合（' + pct(b.atk) + '）が全員5（' + pct(ref5[1].atk) + '）と大きく違う時は、攻めを絞った分で差が膨らんでいるだけの事もある。'); }
    say('');
  }
  say('＊大元の数は 0 か 1以上かだけが効く（judgeDecide は大元を「入れるか」にしか使わない）。同じく全員の数を同じ倍にしても判定は変わらない。');
  say('＊一人だけの時（その人だけ1以上）は、その人の半々の線（JUDGE_SOLO_LINE）で全部の手を決める。数の大きさは効かない。');
  say('＊猫の気まぐれ（全員0・大元0で票が割れて同点）は手ごとに決まった種の硬貨で数えた。本体は毎回の乱数。');
  say('');
  say('かかった時間 ' + elapsed() + '秒');
  flush('');
}
main();
