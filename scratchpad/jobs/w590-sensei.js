// 枠 590（hataraki-1）：先生（sensei）の一人の時の線を、580 と同じ作りで細かくする（読むだけ・雲で回す）。
//   580 の残り：reports/cloud-judge-fine-run-20261209-103208.md で先生だけ確かめる用 47.6%（48〜52% の外）。
//   先生が数えている物＝萬・筒・索のうちいちばん多い色の枚数 oneSuitMax（本体 tenLeans の sensei・oneSuitMax >= 6 で攻め）。
//   その「一色の厚さ」を、牌の数だけの5つの材料で細かい点に割る（性格・手番号・くじは使わない・他の審判の数は混ぜない）：
//     n    … その色の枚数（＝oneSuitMax・先頭のまま。今の線 6 で攻めだった手は攻めのまま）
//     naki … 鳴きが絡むか：a.directions に染め（混一色／清一色／への染め）がある 2 ＋ a.yakuhaiPair（三元牌の対子）1。
//            鳴いても役が付く道がある＝進めやすい＝大きいほど攻め（本体の軍師の naki の材料と同じ二つ）
//     iso  … その色の中で孤立している牌の数（1枚きりで、同じ色の ±1・±2 に牌が無い）。少ないほど攻め（点は −iso）
//     acc  … その色で受け入れられる牌の数（残り枚数込み）：1〜9 のうち、手のその色の牌から ±2 以内にある番号の
//            残り枚数（4 − 手の中の枚数）の和。多いほど攻め
//     sh   … 向聴数 a.baseShanten。近いほど攻め（点は −sh）
//   いちばん多い色が二つ以上ある時は、並べた点が大きい方の色を取る（どちらも oneSuitMax の色）。
//   並べる順は下の ORDERS に先に決めて置く（A が本命）。台本は全部を回し、決める用で線を引き確かめる用に当てる。
//   線は fitLine（同点の塊の頭にしか置かない＝塊を割らない）。真ん中（同点の塊）は割らない。
//   本体へ入れるのは「A から順に、決める用・確かめる用とも 48〜52% で今の線との食い違い 0 の最初の物」。
//     ＊確かめる用を選びに使うことになるので、選んだ物が A でない時は札にそう書く（報告にも出す）。
//   出すもの：標準出力（job.yml が reports/cloud-w590-sensei-<刻>.md に綴る）と reports/w590-sensei.md（同じ中身）、
//            reports/w590-sensei-pick.json（選んだ順・線・本体へ入れる字。tools/w590-sensei-check.js が読む）。
//   本体（koushu-handan.html）・声・重みは書き替えない。読むだけ。1300秒を越えたら自分から止める。
//   使い方：node scratchpad/jobs/w590-sensei.js              … 雲（全部の局。job.yml の only=w590-sensei.js）
//           node scratchpad/jobs/w590-sensei.js --limit 20   … 手元の試し（頭から20局だけ。数に意味は無い・ファイルは書かない）
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const BODY = path.join(ROOT, 'koushu-handan.html');
const PLATE = path.join(ROOT, 'reports', 'cloud-shinpan-omomi-rec-20261123-104345.tsv');
const OUT_MD = path.join(ROOT, 'reports', 'w590-sensei.md');
const OUT_PICK = path.join(ROOT, 'reports', 'w590-sensei-pick.json');
const T0 = Date.now(), LIMIT_MS = 1300 * 1000;

/* ---------- 先に決めた並べ順（A が本命） ---------- */
const ORDERS = {
  A: ['naki', 'iso', 'acc', 'sh'],
  B: ['iso', 'acc', 'sh', 'naki'],
  C: ['acc', 'iso', 'sh', 'naki'],
  D: ['sh', 'acc', 'iso', 'naki'],
  E: ['naki', 'sh', 'acc', 'iso'],
  F: ['iso', 'naki', 'acc', 'sh']
};

/* ---------- 本体へ入れる字（この字を new Function で起こした物を台本でも使う＝字と数が一つ） ----------
   形：function(ctx){ … } を返す。ctx = { a, h, catN, tiles }（本体 judgeSoloNumber が JUDGE_FINE580[k] に渡す物と同じ）。
   返す物：[n, 並べ順の4つ]（naki・acc はそのまま、iso・sh は負にして「大きいほど攻め」に揃える）。 */
function senseiSrc(order) {
  return 'function(ctx){\n' +
    '      /* 枠 590：先生＝いちばん多い色の厚さを、牌の数だけの5つ（枚数・鳴きが絡むか・孤立・受け入れ（残り込み）・向聴）で細かくした並べ。並べ順 ' + JSON.stringify(order) + ' */\n' +
    '      var ORD = ' + JSON.stringify(order) + ';\n' +
    '      var a = ctx.a, tiles = ctx.tiles;\n' +
    '      var cc = { man: [0,0,0,0,0,0,0,0,0,0], pin: [0,0,0,0,0,0,0,0,0,0], sou: [0,0,0,0,0,0,0,0,0,0] };\n' +
    '      tiles.forEach(function(t){ if(cc[t.suit]) cc[t.suit][t.num]++; });\n' +
    '      var tot = {}; ["man","pin","sou"].forEach(function(s){ tot[s] = cc[s].reduce(function(x, y){ return x + y; }, 0); });\n' +
    '      var mx = Math.max(tot.man, tot.pin, tot.sou);\n' +
    '      var naki = ((a.directions || []).some(function(d){ return /混一色|清一色|への染め/.test(d); }) ? 2 : 0) + (a.yakuhaiPair ? 1 : 0);\n' +
    '      var sh = -(a.baseShanten);\n' +
    '      function key(c){\n' +
    '        var iso = 0, acc = 0, n, k;\n' +
    '        for(n = 1; n <= 9; n++){\n' +
    '          if(c[n] === 1){ var near = 0; for(k = n - 2; k <= n + 2; k++){ if(k !== n && k >= 1 && k <= 9 && c[k] > 0) near++; } if(!near) iso++; }\n' +
    '          var reach = 0; for(k = n - 2; k <= n + 2; k++){ if(k >= 1 && k <= 9 && c[k] > 0) reach = 1; }\n' +
    '          if(reach) acc += Math.max(0, 4 - c[n]);\n' +
    '        }\n' +
    '        var v = { naki: naki, iso: -iso, acc: acc, sh: sh };\n' +
    '        return [mx].concat(ORD.map(function(q){ return v[q]; }));\n' +
    '      }\n' +
    '      var best = null;\n' +
    '      ["man","pin","sou"].forEach(function(s){\n' +
    '        if(tot[s] !== mx || mx === 0) return;\n' +
    '        var kk = key(cc[s]);\n' +
    '        if(!best){ best = kk; return; }\n' +
    '        for(var i = 0; i < kk.length; i++){ if(kk[i] !== best[i]){ if(kk[i] > best[i]) best = kk; break; } }\n' +
    '      });\n' +
    '      return best || [0].concat(ORD.map(function(q){ return (q === "naki") ? naki : (q === "sh" ? sh : 0); }));\n' +
    '    }';
}
function makeSensei(order) { return new Function('return ' + senseiSrc(order) + ';')(); }

/* ---------- 本体から字面で読み出す（judge-fine-run.js と同じ） ---------- */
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

/* ---------- 審判ごとの今の数（judge-fine-run.js と同じ・変えない） ---------- */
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
  { key: 'butler', name: '執事', m: (a, h) => a.doraValue, now: 1 },
  { key: 'strategist', name: '軍師', m: (a, h) => { const sh = a.baseShanten, acc = a.acceptTiles || 0; return sh <= 2 ? BIG + acc : (sh === 3 ? acc - 30 : (sh === 4 ? acc - 70 : -BIG + acc)); }, now: 0 },
  { key: 'blunt', name: 'ずんだ', m: (a, h) => a.goodShapes, now: 4 },
  { key: 'lady', name: 'お嬢様', m: (a, h) => ((a.baseShanten <= 3) ? 5 : 6) - h.def, now: 1 },
  { key: 'french', name: 'マダム', m: (a, h) => -h.fl, now: -1 },
  { key: 'ichihime', name: '一姫', m: (a, h) => ((a.yakumanReach || a.kokushiSeen) ? 100 : 0) + (a.yakuhaiPair ? 10 : 0) + h.pairKinds, now: 4 },
  { key: 'sensei', name: '先生', m: (a, h) => h.oneSuitMax, now: 6 },
  { key: 'cat', name: '現場猫', m: (a, h, catN) => -catN, now: 0 },
  { key: 'eda', name: '枝豆', m: (a, h) => h.pairKinds, now: 2 },
  { key: 'ai', name: '紳士（AI）', m: (a, h) => -(h.om * 20 + h.yaochu), now: -2 },
  { key: 'usagi', name: '兎', m: (a, h) => (a.fillWeak === 0 ? 0 : -(a.fillWeak * 2 + ((a.fillGood >= 3 && a.goodShapes <= 3) ? 1 : 0))), now: 0 },
  { key: 'oomoto', name: '大元（analyze）', m: (a) => (a.verdict === 'attack' ? 1 : 0), now: 1 }
];
function oomotoKey(a) {
  const atk = a.verdict === 'attack' ? 1 : 0;
  const shapeOK = a.goodShapes >= a.shapeNeeded;
  let tier;
  if (atk) { tier = (a.kokushiSeen || a.yakumanReach) ? 2 : (shapeOK ? 1 : 0); }
  else { tier = (a.kyushu && !a.kokushiSeen && !a.yakumanReach) ? 0 : (shapeOK ? 2 : 1); }
  return [atk, tier, a.goodShapes - a.shapeNeeded, a.acceptTiles || 0, a.doraValue || 0, -(a.baseShanten)];
}
const num = x => (typeof x === 'number' && !isNaN(x) ? x : -Infinity);
function cmp(x, y) {
  const n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) { const p = num(x[i]), q = num(y[i]); if (p < q) { return -1; } if (p > q) { return 1; } }
  return 0;
}
const keyStr = k => k.map(x => (x === -Infinity ? '-∞' : (Math.abs(x) >= BIG / 2 ? (x > 0 ? 'BIG+' + Math.round(x - BIG) : '-BIG+' + Math.round(x + BIG)) : String(x)))).join(',');
function revote(r, W, K) {
  const a = r.a;
  if (a.kokushiSeen || a.yakumanReach) { return a.verdict; }
  if (!(a.borderline || a.goodShapes - a.shapeNeeded === -1)) { return a.verdict; }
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
function readSoloLine() {
  const l = fs.readFileSync(BODY, 'utf8').split(/\r?\n/).find(x => x.startsWith('  const JUDGE_SOLO_LINE = '));
  if (!l) { return {}; }
  const body = l.slice(l.indexOf('{'), l.lastIndexOf('};') + 1);
  return new Function('return ' + body + ';')();
}
function loadFine() {
  try { return require(path.join(__dirname, 'w577-fine.js')).fine || {}; } catch (e) { return {}; }
}

/* ---------- 当て直し ---------- */
function judgeAll(rows, J, FINE, SEN) {
  const { makeAnalyze, parseHand } = require(path.join(ROOT, 'core-probe.js'));
  const analyze = makeAnalyze(BODY);
  const out = []; let mismatch = 0, failed = 0, cut = false, five = 0, fineErr = 0;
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
    const m = {}; JUDGES.forEach(j => { m[j.key] = j.m(a, h, catN); });
    const row = { half: (Number(r['局']) % 2 === 0) ? 'fit' : 'chk', pts, a, v, m, base: a.verdict };
    row.now = revote(row, J.W, J.K);
    J.setHand(tiles);
    const rv = J.revoteVerdict(a, catN);
    if ((rv ? rv.to : a.verdict) !== row.now) { five++; }
    const ctx = { a, h, catN, tiles, v, m };
    const k = {};
    JUDGES.forEach(j => {
      if (j.key === 'oomoto') { k[j.key] = oomotoKey(a); return; }
      const fn = FINE[j.key];
      let arr = null;
      if (typeof fn === 'function') { try { arr = fn(ctx); } catch (e) { fineErr++; } }
      k[j.key] = (Array.isArray(arr) && arr.length) ? arr : [m[j.key]];
    });
    row.k = k;
    row.s = {};
    Object.keys(SEN).forEach(o => {
      let arr = null; try { arr = SEN[o](ctx); } catch (e) { fineErr++; }
      if (!Array.isArray(arr) || arr[0] !== m.sensei) { fineErr++; arr = [m.sensei]; }
      row.s[o] = arr;
    });
    out.push(row);
  }
  return { rows: out, mismatch, failed, cut, five, fineErr };
}
const pct = x => (isFinite(x) ? (x * 100).toFixed(1) + '%' : '—');
function score(rows, call) {
  const s = { n: 0, atk: 0, nz: 0, hit: 0, ag: 0 };
  rows.forEach(r => {
    s.n++; const c = call(r);
    if (c === 'attack') { s.atk++; }
    if (c === r.base) { s.ag++; }
    if (r.pts !== 0) { s.nz++; if ((c === 'attack') === (r.pts > 0)) { s.hit++; } }
  });
  return { atk: s.atk / Math.max(1, s.n), hit: s.hit / Math.max(1, s.nz), ag: s.ag / Math.max(1, s.n) };
}
function fitLine(rows, keyOf) {
  const ks = rows.map(keyOf).sort(cmp);
  if (!ks.length) { return { t: null, share: NaN, tie: 0 }; }
  let best = null, i = 0;
  while (i < ks.length) {
    let j = i; while (j + 1 < ks.length && cmp(ks[j + 1], ks[i]) === 0) { j++; }
    const share = (ks.length - i) / ks.length;
    if (!best || Math.abs(share - 0.5) < Math.abs(best.share - 0.5)) { best = { t: ks[i], share, tie: j - i + 1 }; }
    i = j + 1;
  }
  return best;
}
const inR = x => x >= 0.48 && x <= 0.52;
const in4852 = x => (inR(x) ? '入った' : '外れ');
function solo(all, fit, chk, keyOf, nowA) {
  const L = fitLine(fit, keyOf);
  const call = r => (L.t && cmp(keyOf(r), L.t) >= 0 ? 'attack' : 'defend');
  let incons = 0;
  all.forEach(r => { const c0 = r.m0 >= nowA, c1 = cmp(keyOf(r), [nowA]) >= 0; if (c0 !== c1) { incons++; } });
  return { L, f: score(fit, call), c: score(chk, call), s: score(all, call), incons };
}

function main() {
  const argv = process.argv.slice(2);
  const ia = argv.indexOf('--limit');
  const limitGames = ia >= 0 ? Math.max(1, Number(argv[ia + 1]) || 20) : 0;
  const lines = [];
  const say = s => { lines.push(s); console.log(s); };
  const J = loadJudges();
  const FINE = loadFine();
  const BODY_LINE = readSoloLine();
  const SEN = {}; Object.keys(ORDERS).forEach(o => { SEN[o] = makeSensei(ORDERS[o]); });
  const rows = readRows(PLATE, limitGames);
  say('# 枠 590：先生の一人の時の線を細かくした（' + (limitGames ? '手元の試し・頭から ' + limitGames + '局だけ・数に意味は無い' : '雲・2,706局') + '）');
  say('');
  say('皿 … reports/cloud-shinpan-omomi-rec-20261123-104345.tsv（' + rows.length + '行）。analyze は core-probe.js の makeAnalyze（席・風なし・ドラ0）。偶数局＝決める用／奇数局＝確かめる用。');
  const j = judgeAll(rows, J, FINE, SEN);
  j.rows.forEach(r => { r.m0 = 0; });
  const fit = j.rows.filter(r => r.half === 'fit'), chk = j.rows.filter(r => r.half === 'chk');
  say('当て直した手 ' + j.rows.length + '（analyze が落ちた ' + j.failed + '／記録の判定と合わなかった ' + j.mismatch + '／細かい値が組めなかった ' + j.fineErr + '）' + (j.cut ? '　＊上限で切った' : ''));
  say('全員5（本体の revoteVerdict）で今の判定と食い違う手：' + j.five + '＝0 のはず');
  say('決める用 ' + fit.length + '手／確かめる用 ' + chk.length + '手');
  say('');

  /* 先生：入れる前（w580-a の並べ・今の本体の JUDGE_FINE580.sensei）と入れた後（ORDERS の各並べ） */
  say('## 先生（一人だけ）：入れる前と入れた後');
  say('');
  say('| 並べ | 並べる数 | 引いた線（攻め＝並び≧線） | 攻めの割合 決める用／確かめる用 | 48〜52% | 線ちょうどの手（決める用） | 今の線（6）との食い違い（0 のはず） | 当たり 決める用／確かめる用 |');
  say('|---|---|---|---|---|---|---|---|');
  j.rows.forEach(r => { r.m0 = r.m.sensei; });
  const now0 = solo(j.rows, fit, chk, r => [r.m.sensei], 6);
  say('| 今の数だけ | [oneSuitMax] | ' + (now0.L.t ? keyStr(now0.L.t) : '—') + ' | ' + pct(now0.f.atk) + '／' + pct(now0.c.atk) + ' | ' + in4852(now0.f.atk) + '／' + in4852(now0.c.atk) + ' | ' + now0.L.tie + ' | ' + now0.incons + ' | ' + pct(now0.f.hit) + '／' + pct(now0.c.hit) + ' |');
  const before = solo(j.rows, fit, chk, r => r.k.sensei, 6);
  say('| 入れる前（w580-a） | [oneSuitMax, 点の和, 大きい順に7つ] | ' + (before.L.t ? keyStr(before.L.t) : '—') + ' | ' + pct(before.f.atk) + '／' + pct(before.c.atk) + ' | ' + in4852(before.f.atk) + '／' + in4852(before.c.atk) + ' | ' + before.L.tie + ' | ' + before.incons + ' | ' + pct(before.f.hit) + '／' + pct(before.c.hit) + ' |');
  const res = {};
  let pick = null;
  Object.keys(ORDERS).forEach(o => {
    const x = solo(j.rows, fit, chk, r => r.s[o], 6); res[o] = x;
    const ok = inR(x.f.atk) && inR(x.c.atk) && x.incons === 0 && x.L.t;
    if (ok && !pick) { pick = o; }
    say('| 入れた後 ' + o + (o === 'A' ? '（本命）' : '') + ' | [n, ' + ORDERS[o].map(q => (q === 'iso' || q === 'sh') ? '−' + q : q).join(', ') + '] | ' + (x.L.t ? keyStr(x.L.t) : '—') + ' | ' + pct(x.f.atk) + '／' + pct(x.c.atk) + ' | ' + in4852(x.f.atk) + '／' + in4852(x.c.atk) + ' | ' + x.L.tie + ' | ' + x.incons + ' | ' + pct(x.f.hit) + '／' + pct(x.c.hit) + ' |');
  });
  say('');
  if (pick) {
    say('**選んだ並べ：' + pick + '** ' + JSON.stringify(ORDERS[pick]) + '・線 [' + keyStr(res[pick].L.t) + ']' + (pick === 'A' ? '（本命のまま）' : '（本命 A が外れたので、先に決めた順で次の物。確かめる用を選びに使ったことになる）'));
  } else {
    let near = null;
    Object.keys(ORDERS).forEach(o => { if (!near || Math.abs(res[o].c.atk - 0.5) < Math.abs(res[near].c.atk - 0.5)) { near = o; } });
    say('**どの並べも 48〜52% に入らなかった**（確かめる用がいちばん近いのは ' + near + ' の ' + pct(res[near].c.atk) + '）。本体へは入れない。');
  }
  say('');

  /* 他の10人と大元：先生を差し替えても変わらない事（同じ並べで線を引き直し、入れる前と後で突き合わせる） */
  say('## 他の10人と大元（変わらない事）');
  say('');
  say('| 審判 | 引いた線 | 攻めの割合 決める用／確かめる用 | 本体の JUDGE_SOLO_LINE と同じ | 本体の線と攻めが食い違う手（0 のはず） |');
  say('|---|---|---|---|---|');
  JUDGES.forEach(jd => {
    if (jd.key === 'sensei') { return; }
    j.rows.forEach(r => { r.m0 = r.m[jd.key]; });
    const x0 = solo(j.rows, fit, chk, r => r.k[jd.key], jd.now);
    /* 本体に今ある線（JUDGE_SOLO_LINE）で同じ手を決めた時と突き合わせる。先生の並べは他の審判の数に入らないので、変わらないはず。 */
    const bl = BODY_LINE[jd.key];
    let diff = 0;
    if (bl) { j.rows.forEach(r => { if ((cmp(r.k[jd.key], x0.L.t) >= 0) !== (cmp(r.k[jd.key], bl) >= 0)) { diff++; } }); }
    say('| ' + jd.name + ' | ' + (x0.L.t ? keyStr(x0.L.t) : '—') + ' | ' + pct(x0.f.atk) + '／' + pct(x0.c.atk) + ' | ' + (bl ? (cmp(x0.L.t || [], bl) === 0 ? '同じ' : '違う（本体 ' + bl.join(',') + '）') : '本体に無い') + ' | ' + (bl ? diff : '—') + ' |');
  });
  say('');
  say('＊他の審判の並べは w577-fine.js（w580-a〜c を含む）のまま。先生の並べは他の審判の数に入らない（ctx を読むだけ）ので、引き直した線は本体の線と同じ・攻めの食い違いは 0 のはず（大元・軍師などの線も同じ）。');
  say('＊「今の線との食い違い」＝並びで線を [6] に置いた時、今の tenLeans（oneSuitMax >= 6 で攻め）と攻めが違う手。先頭が oneSuitMax のままなら 0。');
  say('＊線は決める用で引き（fitLine：同点の塊の頭にだけ置く＝塊を割らない）、確かめる用にそのまま当てる。');
  say('＊鳴きが絡むか＝a.directions に「混一色／清一色／への染め」がある 2 ＋ a.yakuhaiPair 1（本体の軍師の naki の材料と同じ二つ。手の中の値だけ）。');
  say('');
  if (pick) {
    say('## 本体へ入れる字');
    say('');
    say('JUDGE_FINE580 の三つの読み込み（`})(); Object.keys(m.fine).forEach(function(k){ JUDGE_FINE580[k] = m.fine[k]; }); })();` の三つ目）のすぐ後、`  function judgeSoloNumber(` の前に一行：');
    say('');
    say('```');
    say('  JUDGE_FINE580.sensei = ' + senseiSrc(ORDERS[pick]) + ';   /* 枠 590 先生 */');
    say('```');
    say('');
    say('JUDGE_SOLO_LINE に `sensei: [' + res[pick].L.t.join(', ') + ']` を足す（一姫の後ろ・cat の前）。');
  }
  say('');
  say('かかった時間 ' + Math.round((Date.now() - T0) / 1000) + '秒');
  if (!limitGames) {
    fs.writeFileSync(OUT_MD, lines.join('\n') + '\n', 'utf8');
    fs.writeFileSync(OUT_PICK, JSON.stringify({
      at: new Date().toISOString(), pick, orders: ORDERS,
      line: pick ? res[pick].L.t : null,
      share: pick ? { fit: res[pick].f.atk, chk: res[pick].c.atk } : null,
      src: pick ? senseiSrc(ORDERS[pick]) : null
    }, null, 2) + '\n', 'utf8');
  }
}

module.exports = { ORDERS, senseiSrc, makeSensei };
if (require.main === module) { main(); }
