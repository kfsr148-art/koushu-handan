// 枠 609 下書き：本体に入れる「審判の重み → 採点」の関数と、その表の読み方（本体は書き替えない・読むだけ）。
//   ＊表（reports/w609-table.json）：{ keys, n, d100, h:[点棒, 票の三進数, 札] を手ごとに平たく並べた数 }
//        票の三進数＝11人（執事…兎）を 0=票なし 1=攻め 2=守り の桁で（先頭の執事が一番下の桁）
//        札＝bit0 固定（国士・役満手前・際どくない手＝大元が入れば決め直さない）／bit1 元の判定が攻め／bit2 猫の気まぐれの硬貨が攻め／bit3〜14 一人だけの時の攻守（keys の順・1=攻め）
//   ＊攻守は本体の judgeDecide を字面のまま呼んで決める（tenLeans と judgeSoloNumber だけを表の値を返す小さな代役に替える。式は一つも作り直さない）。
//   ＊点＝差（攻めと言った手の平均点棒−守りと言った手の平均点棒）が 0 で 0点、表の最強の差 d100 で 100点、間はまっすぐ・0〜100 で止める。
//   使い方：node tools/w609-score-draft.js [表.json]   … 表の全部の手で全員5・最強を採点して何 ms かを出す
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const KEYS = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei', 'cat', 'eda', 'ai', 'usagi', 'oomoto'];
const J11 = KEYS.slice(0, 11);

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
/* 本体の judgeDecide（と重みの表・revoteVerdict・judgeLexCmp）を字面で読み、tenLeans／judgeSoloNumber だけ表の代役にする */
function loadJudge(bodyPath) {
  const lines = fs.readFileSync(bodyPath || path.join(ROOT, 'koushu-handan.html'), 'utf8').split(/\r?\n/);
  const a = lines.findIndex(l => l.startsWith('  const REVOTE_W = '));
  const dh = lines.findIndex(l => l.startsWith('  function judgeDecide('));
  const region = lines.slice(a, dh).join('\n') + '\n' + readBlock(lines.slice(dh), '  function judgeDecide(', '{', '}');
  const st = { w: '{}', coin: 0.5, cur: null };
  const ls = { getItem: k => (k === 'judgeWeights' ? st.w : null), setItem: () => { } };
  const M = Object.create(Math); M.random = () => st.coin;
  const f = new Function('localStorage', 'Math', 'ST', 'J11', 'KEYS',
    'function tenLeans(a, catN){ return J11.map(function(k, i){ return { key: k, lean: ST.cur.v[i] }; }); }\n' +
    region + '\n' +
    'judgeSoloNumber = function(k, a, tiles, catN){ return ST.cur.solo[KEYS.indexOf(k)] ? [1] : [-1000]; };\n' +   /* 線（JUDGE_SOLO_LINE）より上なら攻め */
    'return { judgeDecide: judgeDecide };');
  const J = f(ls, M, st, J11, KEYS);
  return {
    setWeights(u) { const o = {}; KEYS.forEach((k, i) => { o[k] = u[i]; }); st.w = JSON.stringify(o); },
    decide(h) {   /* h: decode した一手。'attack' か 'defend' */
      st.cur = h; st.coin = h.coin;
      const a = h.fixed ? { verdict: h.base, kokushiSeen: true, yakumanReach: false, borderline: false, goodShapes: 0, shapeNeeded: 0 }
        : { verdict: h.base, kokushiSeen: false, yakumanReach: false, borderline: true, goodShapes: 0, shapeNeeded: 0 };
      const d = J.judgeDecide(a, 0, []);
      return d.rv ? d.rv.to : h.base;
    }
  };
}
function decode(table) {
  const H = table.h, out = [];
  for (let i = 0; i < H.length; i += 3) {
    let x = H[i + 1]; const v = [];
    for (let j = 0; j < 11; j++) { const d = x % 3; x = (x - d) / 3; v.push(d === 1 ? 'a' : (d === 2 ? 'd' : '')); }
    const m = H[i + 2];
    out.push({ pts: H[i], v, fixed: !!(m & 1), base: (m & 2) ? 'attack' : 'defend', coin: (m & 4) ? 0.25 : 0.75, solo: KEYS.map((k, q) => !!(m & (8 << q))) });
  }
  return out;
}
/* 差（攻めの平均点棒−守りの平均点棒）。片方が無ければ NaN */
function diffOf(J, hands, u) {
  J.setWeights(u);
  let na = 0, sa = 0, nd = 0, sd = 0;
  for (const h of hands) { if (J.decide(h) === 'attack') { na++; sa += h.pts; } else { nd++; sd += h.pts; } }
  return { diff: (na && nd) ? sa / na - sd / nd : NaN, atk: na / hands.length };
}
function scoreOf(diff, d100) { if (!isFinite(diff) || !(d100 > 0)) { return 0; } return Math.max(0, Math.min(100, Math.round(diff / d100 * 100))); }
/* 本体に入れる形：scoreWeights(table, 重み12の配列) → { diff, atk, score } */
function makeScorer(table, J) {
  J = J || loadJudge();
  const hands = decode(table);
  return u => { const r = diffOf(J, hands, u); return { diff: r.diff, atk: r.atk, score: scoreOf(r.diff, table.d100) }; };
}
module.exports = { KEYS, J11, loadJudge, decode, diffOf, scoreOf, makeScorer };

if (require.main === module) {
  const file = process.argv[2] || path.join(ROOT, 'reports', 'w609-table.json');
  const table = JSON.parse(fs.readFileSync(file, 'utf8'));
  const t0 = process.hrtime.bigint();
  const J = loadJudge(); const sc = makeScorer(table, J);
  const t1 = process.hrtime.bigint();
  const all5 = sc(KEYS.map(() => 5));
  const t2 = process.hrtime.bigint();
  const best = sc([10, 5, 10, 1, 5, 0, 0, 2, 0, 9, 7, 10]);
  const t3 = process.hrtime.bigint();
  const ms = (a, b) => Number(b - a) / 1e6;
  console.log('手 ' + table.h.length / 3 + '　読み込みと復号 ' + ms(t0, t1).toFixed(1) + 'ms');
  console.log('全員5：差 ' + all5.diff.toFixed(1) + '・点 ' + all5.score + '・攻め ' + (all5.atk * 100).toFixed(1) + '%　' + ms(t1, t2).toFixed(1) + 'ms');
  console.log('最強　：差 ' + best.diff.toFixed(1) + '・点 ' + best.score + '・攻め ' + (best.atk * 100).toFixed(1) + '%　' + ms(t2, t3).toFixed(1) + 'ms');
}
