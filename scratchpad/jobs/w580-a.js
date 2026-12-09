// 枠 580（hataraki-1）：ずんだ（blunt）と先生（sensei）の並べる数。
//   形：fine[key](ctx) → [今の数, 細かい点…]。ctx = { a, h, catN, tiles }（judge-fine-run.js と同じ）。
//   先頭は今の数そのもの（judge-fine-run.js の JUDGES の m と同じ）。細かい点は今の数が同じ手の間だけを並べる副キー。
//   見ている物は変えない：ずんだ＝goodShapes に数えた良形の一つ一つ／先生＝いちばん多い色（oneSuitMax の色）の牌の一つ一つ。
//   細かい点は牌の数だけで出す（残り枚数＝見えている13枚から数えた残り・面子／塔子への絡み・端か真ん中か）。
//   他の審判・大元の数は混ぜない。向きはどちらも「生きているほど攻め」（今の数の向き＝多いほど攻め と同じ）。
'use strict';

/* 本体 6926〜6956行 toneBlocksOneSuit の写し（bestShapeOneSuit 5180〜5209行と同じ規則・check.js ⑭ が字面で見張る）。
   analyze が goodShapes を数えた分解と同じ分解を、ブロックの形つきで取るために使う。 */
function blocksOneSuit(c) {
  let best = null;
  const better = (a, b) => a[0] !== b[0] ? a[0] > b[0] : (a[1] !== b[1] ? a[1] > b[1] : a[2] > b[2]);
  const path = [];
  function rec(i, meld, goodP, weak) {
    if (i > 9) {
      const cand = [meld + goodP, meld, weak];
      if (best === null || better(cand, best)) { best = [cand[0], cand[1], cand[2], path.slice()]; }
      return;
    }
    if (c[i] === 0) { rec(i + 1, meld, goodP, weak); return; }
    if (c[i] >= 3) { c[i] -= 3; path.push({ t: '暗刻', n: [i, i, i] }); rec(i, meld + 1, goodP, weak); path.pop(); c[i] += 3; }
    if (i <= 7 && c[i] > 0 && c[i + 1] > 0 && c[i + 2] > 0) {
      c[i]--; c[i + 1]--; c[i + 2]--; path.push({ t: '順子', n: [i, i + 1, i + 2] });
      rec(i, meld + 1, goodP, weak);
      path.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
    }
    if (c[i] >= 2) { c[i] -= 2; path.push({ t: '対子', n: [i, i] }); rec(i, meld, goodP + 1, weak); path.pop(); c[i] += 2; }
    if (i <= 8 && c[i] > 0 && c[i + 1] > 0) {
      const penchan = (i === 1) || (i + 1 === 9);
      c[i]--; c[i + 1]--;
      if (penchan) { path.push({ t: '辺張', n: [i, i + 1] }); rec(i, meld, goodP, weak + 1); path.pop(); }
      else { path.push({ t: '両面', n: [i, i + 1] }); rec(i, meld, goodP + 1, weak); path.pop(); }
      c[i]++; c[i + 1]++;
    }
    if (i <= 7 && c[i] > 0 && c[i + 2] > 0) { c[i]--; c[i + 2]--; path.push({ t: '嵌張', n: [i, i + 2] }); rec(i, meld, goodP, weak + 1); path.pop(); c[i]++; c[i + 2]++; }
    c[i]--; rec(i, meld, goodP, weak); c[i]++;
  }
  rec(1, 0, 0, 0);
  return { good: best[0], meld: best[1], weak: best[2], path: best[3] };
}

/* 手の数え：数牌は色ごとの 1〜9 の枚数（赤5は5）、字牌は種類ごとの枚数。猫の牌は数えない（analyze の rhand と同じ）。 */
function counts(tiles) {
  const cc = { man: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], pin: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], sou: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
  const hon = {};
  tiles.forEach(t => {
    if (t.suit === 'cat') { return; }
    if (t.suit === 'honor') { hon[t.code] = (hon[t.code] || 0) + 1; } else { cc[t.suit][t.num]++; }
  });
  return { cc, hon };
}
const left = (c, n) => (n >= 1 && n <= 9) ? Math.max(0, 4 - c[n]) : 0;   /* 見えている13枚から数えた残り */
const center = n => Math.min(n - 1, 9 - n);                                /* 端 0 〜 真ん中（5）4 */
const PAD = 7;
function tail(v) { const s = v.slice().sort((x, y) => y - x); while (s.length < PAD) { s.push(-1); } return s.slice(0, PAD); }

/* ---------------- ずんだ ----------------
   数えている物：a.goodShapes＝良形（順子・暗刻・対子・両面、字牌の対子／暗刻）の数（本体 5171・5214〜5226行）。
   七対子に向かう手は「揃った対子の数」に置き替わる（5640〜5649行）。
   良形一つ一つの生き具合（大きいほど生きている）：
     面子（順子・暗刻・字牌の暗刻）… 1000＋真ん中の牌の center（もう出来ているので塔子より上）
     両面 (n,n+1) … 100×（n−1 と n+2 の残り枚数の和・0〜8）＋ 二枚の center の和
     対子（数牌）… 100×（同じ牌の残り・0〜2）＋ 2×center
     字牌の対子 … 100×（残り）
   七対子の向きの手：揃った対子それぞれ 100×（残り）＋ 2×center（字牌は 0）。
   並べる数＝[goodShapes, 生き具合の和, 生き具合を大きい順に7つ]。 */
function bluntLives(a, tiles) {
  const { cc, hon } = counts(tiles);
  /* 面子手の分解（analyze と同じ規則） */
  const std = [];
  let stdGood = 0;
  Object.keys(hon).forEach(code => {
    const c = hon[code];
    if (c >= 3) { std.push(1000); stdGood++; }
    else if (c === 2) { std.push(100 * (4 - c)); stdGood++; }
  });
  ['man', 'pin', 'sou'].forEach(su => {
    const c = cc[su];
    const r = blocksOneSuit(c.slice());
    stdGood += r.good;
    r.path.forEach(b => {
      if (b.t === '順子' || b.t === '暗刻') { std.push(1000 + center(b.n[1])); }
      else if (b.t === '両面') { std.push(100 * (left(c, b.n[0] - 1) + left(c, b.n[1] + 1)) + center(b.n[0]) + center(b.n[1])); }
      else if (b.t === '対子') { std.push(100 * left(c, b.n[0]) + 2 * center(b.n[0])); }
    });
  });
  if (stdGood === a.goodShapes) { return { route: 'std', lives: std }; }
  /* 七対子の向き（goodShapes＝揃った対子の数 p2）：対子一つ一つ */
  const ch = [];
  Object.keys(hon).forEach(code => { if (hon[code] >= 2) { ch.push(100 * Math.max(0, 4 - hon[code])); } });
  ['man', 'pin', 'sou'].forEach(su => { for (let n = 1; n <= 9; n++) { if (cc[su][n] >= 2) { ch.push(100 * left(cc[su], n) + 2 * center(n)); } } });
  return { route: 'chiitoi', lives: ch };
}

/* ---------------- 先生 ----------------
   数えている物：萬・筒・索のうちいちばん多い色の枚数 oneSuitMax（本体 6610〜6611行、6620行 oneSuitMax >= 6）。
   その色の牌一つ一つの生き具合（大きいほど生きている）：
     役どころ … 面子に入る 3／両面・対子に入る 2／嵌張・辺張に入る 1／どれにも入らない 0（その色だけの分解・上の写し）
     受け … その牌の ±2 以内（同じ色・自分を含む）の牌の残り枚数の和（引いた時につながる枚数・端ほど少ない）
     一枚の点＝100×役どころ＋受け
   いちばん多い色が二つ以上ある時は、点の並びが大きい方の色を取る（どちらも oneSuitMax の色）。
   並べる数＝[oneSuitMax, 一枚の点の和, 一枚の点を大きい順に7つ]。 */
function senseiSuit(c) {
  const per = [];
  const r = blocksOneSuit(c.slice());
  for (let n = 1; n <= 9; n++) {
    if (!c[n]) { continue; }
    let acc = 0;
    for (let k = n - 2; k <= n + 2; k++) { acc += left(c, k); }
    /* 同じ番号の牌が複数ある時は役どころを番号の中で大きい順に配る（入らない枚は 0） */
    const vs = [];
    r.path.forEach(b => { const v = (b.t === '順子' || b.t === '暗刻') ? 3 : ((b.t === '両面' || b.t === '対子') ? 2 : 1); b.n.forEach(x => { if (x === n) { vs.push(v); } }); });
    while (vs.length < c[n]) { vs.push(0); }
    vs.forEach(v => per.push(100 * v + acc));
  }
  const sum = per.reduce((x, y) => x + y, 0);
  return [sum].concat(tail(per));
}
function senseiFine(tiles) {
  const { cc } = counts(tiles);
  const n = { man: cc.man.reduce((x, y) => x + y, 0), pin: cc.pin.reduce((x, y) => x + y, 0), sou: cc.sou.reduce((x, y) => x + y, 0) };
  const mx = Math.max(n.man, n.pin, n.sou);
  let best = null;
  ['man', 'pin', 'sou'].forEach(su => {
    if (n[su] !== mx || mx === 0) { return; }
    const k = senseiSuit(cc[su]);
    if (!best) { best = k; return; }
    for (let i = 0; i < k.length; i++) { if (k[i] !== best[i]) { if (k[i] > best[i]) { best = k; } break; } }
  });
  return best || [0].concat(tail([]));
}

module.exports = {
  fine: {
    blunt: (ctx) => { const L = bluntLives(ctx.a, ctx.tiles).lives; return [ctx.a.goodShapes, L.reduce((x, y) => x + y, 0)].concat(tail(L)); },
    sensei: (ctx) => [ctx.h.oneSuitMax].concat(senseiFine(ctx.tiles))
  },
  note: {
    blunt: '良形の一つ一つの生き具合：面子1000＋真ん中の度合い／両面 100×（両側の残り枚数）＋真ん中の度合い／対子 100×（残り）＋2×真ん中の度合い（七対子の向きの手は揃った対子それぞれ）。並べる数＝[goodShapes, 生き具合の和, 大きい順に7つ]。',
    sensei: 'いちばん多い色の牌の一つ一つの生き具合：100×役どころ（面子3・両面対子2・嵌張辺張1・浮き0）＋受け（±2以内の同じ色の残り枚数）。並べる数＝[oneSuitMax, 点の和, 大きい順に7つ]。'
  },
  _test: { bluntLives, senseiFine }
};
