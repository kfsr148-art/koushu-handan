// 枠 580（hataraki-2）：兎（usagi）とマダム（french）の「並べる数」を、見ている物の一つ一つが
//   どれだけ生きているか（牌の数だけ：残り枚数・受け入れ枚数・面子への絡み）で細かくした物。
//   fine[key](ctx) → [今の数（judge-fine-run.js の JUDGES の m と同じ値）, 細かい点…]。攻め＝辞書順で大きい。
//   ctx = { a: analyze の戻り, h: handStats の戻り, catN, tiles: parseHand(配牌) }。
//   人柄・言葉・他の審判・大元の判定・手の番号・くじは使わない。本体の値は a.fillWeak 等を読むだけ。
//   残り枚数＝4 − 自分の13枚の中のその牌の枚数（場は見ない）。
'use strict';

const SUITS = ['man', 'pin', 'sou'];
function counts(tiles) {
  const c = { man: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], pin: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], sou: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
  const hc = {};
  tiles.forEach(t => {
    if (c[t.suit]) { c[t.suit][t.num]++; }
    else if (t.suit === 'honor') { hc[t.code] = (hc[t.code] || 0) + 1; }
  });
  return { c, hc };
}
const rest = (arr, n) => (n >= 1 && n <= 9 ? Math.max(0, 4 - arr[n]) : 0);

/* ---------------- マダム ----------------
   見ている物：浮き牌＝a.shapeTiles（良形に使った牌）に入らない 2〜8 の数牌（tenLeans 本体 6596〜6608 行。
   judge-fine-run.js の handStats も同じ数え方）。今の数＝−fl。
   一枚ずつの生き具合（大きいほど生きている＝浮きが軽い＝攻め寄り。今の数「浮きが少ないほど攻め」と同じ向き）：
     n1＝隣（±1）の牌の残り枚数の和（引けば両面・辺張の塔子になる見込み）
     n2＝一つ飛び（±2）の牌の残り枚数の和（引けば嵌張になる見込み）
     n0＝その牌そのものの残り枚数（引けば対子）
     mid＝−|数−5|（真ん中寄りほど大きい）
   並べる数＝[−fl, Σn1, Σn2, Σn0, Σmid]。浮き牌が無い手は細かい点が全部 0。 */
function floaters(tiles, a) {
  const used = {};
  (a.shapeTiles || []).forEach(x => { const k = (x.suit === 'honor') ? ('h' + x.code) : (x.suit + x.num); used[k] = (used[k] || 0) + (x.n || 1); });
  const out = [];
  tiles.forEach(x => {
    if (x.suit === 'cat') { return; }
    const k = (x.suit === 'honor') ? ('h' + x.code) : (x.suit + x.num);
    if (used[k] > 0) { used[k]--; return; }
    if (x.suit !== 'honor' && x.num >= 2 && x.num <= 8) { out.push(x); }
  });
  return out;
}
function french(ctx) {
  const fl = floaters(ctx.tiles, ctx.a);
  const { c } = counts(ctx.tiles);
  let s1 = 0, s2 = 0, s0 = 0, mid = 0;
  fl.forEach(t => {
    const arr = c[t.suit], n = t.num;
    s1 += rest(arr, n - 1) + rest(arr, n + 1);
    s2 += rest(arr, n - 2) + rest(arr, n + 2);
    s0 += rest(arr, n);
    mid -= Math.abs(n - 5);
  });
  return [-fl.length, s1, s2, s0, mid];
}

/* ---------------- 兎 ----------------
   見ている物：a.fillRemain（面子4枠の残り）・a.fillGood（好形で埋まる枠）・a.fillWeak（愚形どまりの枠）・a.goodShapes
   （usagiLean 本体 6575〜6582 行。数えるのは analyze の blockProfile 5266〜5315 行・fillRemain/fillGood/fillWeak 5317〜5319 行）。
   今の数＝ fillWeak 0 なら 0、そうでなければ −(fillWeak×2 ＋ ⑤の旗)。
   一つ一つの枠の生き具合＝その塔子の受け入れ枚数（待ち牌の残り枚数）：
     嵌張 n,n+2 → n+1 の残り／辺張 12 → 3 の残り・89 → 7 の残り（愚形）
     両面 n,n+1 → n−1 と n+2 の残り／対子 → その牌の残り（好形。字牌の対子も同じ）
   blockProfile と同じ分け方（雀頭の仮置き・面子最大・塔子最大・好形最大・4枠を超えた塔子は愚形から捨てる・
   雀頭が無ければ好形→愚形の順に一つを雀頭へ）を、どの塔子かまで控えて組み直す。数（面子・好形・愚形の数）が
   同じ分け方が幾つもある時は、受け入れの多い方（愚形の和→好形の和）を取る。捨てる・雀頭へ回す塔子は受け入れの少ない方から。
   詰まる枠（fillWeak 個）＝残した愚形のうち受け入れの多い方から fillWeak 個／埋まる枠（fillGood 個）も同じ。
   並べる数＝[今の数, 詰まる枠の受け入れの和, 埋まる枠の受け入れの和, 詰まる嵌張の伸び牌（n−1・n+3 で両面になる牌）の残りの和,
             −空いた枠（fillRemain−fillGood−fillWeak）, 詰まる塔子の牌そのものの残りの和, 塔子にも面子にも入らない牌の ±1・±2 の残りの和（字牌は自分の残り）]。
   （詰まる塔子は 受け入れ×10000＋伸び×100＋牌の残り の一つの数で持って並べ、返す時に分ける。）
   受け入れが多いほど詰まりが軽い＝攻め寄り（今の数「詰まる枠が少ないほど攻め」と同じ向き）。 */
function suitDecomps(cc, full) {
  /* 一つの色の分け方を全部出し、(面子, 好形, 愚形) ごとに受け入れの多い物を一つ残す（各塔子の受け入れの並びも持つ）。 */
  const byKey = {};
  const g = [], w = [], f = [];
  const c = cc.slice();
  const accBoth = (n) => rest(full, n - 1) + rest(full, n + 2);
  function rec(i, melds) {
    if (i > 9) {
      const key = melds + ',' + g.length + ',' + w.length;
      const ws = w.slice().sort((x, y) => y - x), gs = g.slice().sort((x, y) => y - x);
      const sw = ws.reduce((p, q) => p + q, 0), sg = gs.reduce((p, q) => p + q, 0);
      const fp = f.reduce((p, n) => p + rest(full, n - 2) + rest(full, n - 1) + rest(full, n + 1) + rest(full, n + 2), 0);
      const cur = byKey[key];
      if (!cur || sw > cur.sw || (sw === cur.sw && (sg > cur.sg || (sg === cur.sg && fp > cur.fp)))) { byKey[key] = { melds, good: gs, weak: ws, sw, sg, fp }; }
      return;
    }
    if (c[i] === 0) { rec(i + 1, melds); return; }
    if (c[i] >= 3) { c[i] -= 3; rec(i, melds + 1); c[i] += 3; }
    if (i <= 7 && c[i] > 0 && c[i + 1] > 0 && c[i + 2] > 0) { c[i]--; c[i + 1]--; c[i + 2]--; rec(i, melds + 1); c[i]++; c[i + 1]++; c[i + 2]++; }
    if (c[i] >= 2) { c[i] -= 2; g.push(rest(full, i)); rec(i, melds); g.pop(); c[i] += 2; }
    if (i <= 8 && c[i] > 0 && c[i + 1] > 0) {
      const pen = (i === 1) || (i + 1 === 9);
      c[i]--; c[i + 1]--;
      if (pen) { w.push((i === 1 ? rest(full, 3) : rest(full, 7)) * 10000 + rest(full, i) + rest(full, i + 1)); rec(i, melds); w.pop(); }
      else { g.push(accBoth(i)); rec(i, melds); g.pop(); }
      c[i]++; c[i + 1]++;
    }
    if (i <= 7 && c[i] > 0 && c[i + 2] > 0) { c[i]--; c[i + 2]--; w.push(rest(full, i + 1) * 10000 + ((i - 1 >= 2 ? rest(full, i - 1) : 0) + (i + 3 <= 8 ? rest(full, i + 3) : 0)) * 100 + rest(full, i) + rest(full, i + 2)); rec(i, melds); w.pop(); c[i]++; c[i + 2]++; }
    c[i]--; f.push(i); rec(i, melds); f.pop(); c[i]++;
  }
  rec(1, 0);
  /* 本体の decomposeSuitMW と同じく、面子の数ごとに「塔子の総数最大→好形最大」の (好形, 愚形) 一つだけを残す。 */
  const pick = {};
  Object.values(byKey).forEach(d => {
    const p = pick[d.melds], tat = d.good.length + d.weak.length;
    if (!p || tat > p.good.length + p.weak.length || (tat === p.good.length + p.weak.length && d.good.length > p.good.length)) { pick[d.melds] = d; }
  });
  return Object.values(pick);
}
function usagiFrames(tiles) {
  const { c: c0, hc: hc0 } = counts(tiles);
  const pairCands = [];
  SUITS.forEach(s => { for (let n = 1; n <= 9; n++) { if (c0[s][n] >= 2) { pairCands.push({ s, n }); } } });
  Object.keys(hc0).forEach(h => { if (hc0[h] >= 2) { pairCands.push({ h }); } });
  pairCands.push(null);
  let best = null;
  const desc = (x, y) => y - x;
  for (const pc of pairCands) {
    const c = { man: c0.man.slice(), pin: c0.pin.slice(), sou: c0.sou.slice() };
    const hc = Object.assign({}, hc0);
    let hasPair = false;
    if (pc) { hasPair = true; if (pc.h) { hc[pc.h] -= 2; } else { c[pc.s][pc.n] -= 2; } }
    const front = SUITS.map(s => suitDecomps(c[s], c0[s]));
    let honMeld = 0, honFp = 0; const honGood = [];
    Object.keys(hc).forEach(h => { if (hc[h] >= 3) { honMeld++; } else if (hc[h] === 2) { honGood.push(Math.max(0, 4 - hc0[h])); } else if (hc[h] === 1) { honFp += Math.max(0, 4 - hc0[h]); } });
    for (const A of front[0]) for (const B of front[1]) for (const C of front[2]) {
      const melds = A.melds + B.melds + C.melds + honMeld;
      let good = A.good.concat(B.good, C.good, honGood).sort(desc);
      let weak = A.weak.concat(B.weak, C.weak).sort(desc);
      let over = melds + good.length + weak.length - 4;
      if (over > 0) { const cw = Math.min(weak.length, over); weak = weak.slice(0, weak.length - cw); over -= cw; const cg = Math.min(good.length, over); good = good.slice(0, good.length - cg); }
      let effPair = hasPair;
      if (!hasPair) {
        if (good.length > 0) { good = good.slice(0, good.length - 1); effPair = true; }
        else if (weak.length > 0) { weak = weak.slice(0, weak.length - 1); effPair = true; }
      }
      const sw = weak.reduce((p, q) => p + q, 0), sg = good.reduce((p, q) => p + q, 0);
      const fp = A.fp + B.fp + C.fp + honFp;
      const score = [effPair ? 1 : 0, melds, melds + good.length + weak.length, good.length, sw, sg, fp];
      let better = !best;
      if (!better) { for (let i = 0; i < score.length; i++) { if (score[i] !== best.score[i]) { better = score[i] > best.score[i]; break; } } }
      if (better) { best = { melds, good, weak, fp, score }; }
    }
  }
  if (!best) { return { remain: 4, good: [], weak: [], fp: 0 }; }
  const remain = Math.max(0, 4 - best.melds);
  const fg = Math.min(best.good.length, remain);
  const fw = Math.min(best.weak.length, Math.max(0, remain - fg));
  return { remain, good: best.good.slice(0, fg), weak: best.weak.slice(0, fw), fp: best.fp };
}
function usagi(ctx) {
  const a = ctx.a;
  const now = (a.fillWeak === 0 ? 0 : -(a.fillWeak * 2 + ((a.fillGood >= 3 && a.goodShapes <= 3) ? 1 : 0)));
  const fr = usagiFrames(ctx.tiles.filter(t => t.suit !== 'cat'));
  const sw = fr.weak.reduce((p, q) => p + q, 0), sg = fr.good.reduce((p, q) => p + q, 0);
  const empty = Math.max(0, a.fillRemain - a.fillGood - a.fillWeak);
  return [now, Math.floor(sw / 10000), sg, Math.floor(sw / 100) % 100, -empty, sw % 100, fr.fp];
}

module.exports = {
  keys: ['usagi', 'french'],
  fine: { usagi, french },
  _frames: usagiFrames,
  note: {
    usagi: '細かくした：詰まる枠（fillWeak）・埋まる枠（fillGood）の一つ一つを塔子の受け入れ枚数（待ち牌の残り＝4−手の中の枚数）で数えた。並べる数＝[今の数, 詰まる枠の受け入れの和, 埋まる枠の受け入れの和, 詰まる嵌張の両面への伸び牌の残りの和, −空いた枠, 詰まる塔子の牌そのものの残りの和, 塔子にも面子にも入らない牌のくっつく残りの和]。塔子は blockProfile と同じ分け方を、どの塔子かまで控えて組み直した（本体の数と1600手で食い違い0・数が同じ分け方は受け入れの多い方）。受け入れが多いほど攻め寄り。',
    french: '細かくした：浮き牌の一枚ずつを、隣（±1）の残り枚数の和・一つ飛び（±2）の残り枚数の和・その牌の残り枚数・真ん中寄り（−|数−5|）で数えた。並べる数＝[−fl, Σ隣の残り, Σ一つ飛びの残り, Σ同じ牌の残り, Σ真ん中寄り]。くっつく見込みが多いほど浮きが軽い＝攻め寄り。'
  }
};
