// 枠 580（hataraki-3）：一姫の「並べる数」。fine.ichihime(ctx) → [今の数, 細かい点…]。
//   ctx = { a: analyze の戻り, h: handStats の戻り, catN, tiles: parseHand(配牌) }（judge-fine-run.js の ctx と同じ）。
//   先頭＝今の数（judge-fine-run.js の JUDGES.ichihime.m と同じ式）。辞書順で比べるので、今の数が違う手の大小は崩れない。
//   細かい点は一姫が見ている物（役満・国士の芽／三元牌の対子／同じ牌が2枚以上ある種類）一つ一つの「生き具合」を
//   牌の数だけで数えた物。人柄・言葉・他の審判・大元の判定・手の番号・くじは使わない。向きは全部「大きいほど攻め」。
'use strict';

const YAKUHAI = new Set(['P', 'F', 'C']);   /* 本体 1876行 YAKUHAI（白・發・中） */

function counts(tiles) {
  const c = {};
  tiles.forEach(t => { if (t.suit !== 'cat') { c[t.code] = (c[t.code] || 0) + 1; } });
  return c;
}
/* 同じ色の数牌の枚数（num → 枚数） */
function suitMap(tiles, suit) {
  const m = {};
  tiles.forEach(t => { if (t.suit === suit) { m[t.num] = (m[t.num] || 0) + 1; } });
  return m;
}

/* 役満・国士の芽の生き具合（本体 5575〜5634行の材料を牌の数で）：么九の種類（国士の近さ）と、
   字牌・三元牌の重なり。今の数が 100 台の手の間だけで効く。 */
function yakumanLife(a, tiles, c) {
  if (!(a.yakumanReach || a.kokushiSeen)) { return 0; }
  const yaoKinds = Object.keys(c).filter(k => {
    const t = tiles.find(x => x.code === k);
    return t && (t.suit === 'honor' || t.num === 1 || t.num === 9);
  }).length;
  const trip = Object.keys(c).filter(k => c[k] >= 3).length;
  return yaoKinds * 10 + trip;
}

/* 対子（2枚以上ある種類）一つ一つの生き具合。
   返す物：{ sumCnt, live, tie, mid }
     sumCnt … 2枚以上ある種類の枚数の和（pairKinds が 2/3/4 枚を 1 に潰す所を戻す・刻子は既に面子＝生きている）
     live   … 対子（ちょうど2枚）ごとの「刻子になる見込み」＝残り枚数（4−手の枚数）を、同じ牌を使う手の他の塊が
               食っていないかで数え直した物。13枚から見えている牌だけで数える：
               その牌の残りは 2 枚。隣（±1・±2）の牌が手にあると、その牌は順子にも取られ得る＝対子として生きる道が増える。
     tie    … 面子・塔子への絡み：対子の牌の ±1・±2 にある同じ色の牌の種類の数（字牌は 0）。多いほど面子にも使える。
     mid    … 端か真ん中か：数牌は min(n−1, 9−n)（1・9 は 0、5 は 4）。字牌は 0。真ん中ほど絡む道が多い。 */
function pairLife(tiles, c) {
  let sumCnt = 0, live = 0, tie = 0, mid = 0;
  Object.keys(c).forEach(k => {
    const n = c[k]; if (n < 2) { return; }
    sumCnt += n;
    const t = tiles.find(x => x.code === k);
    const rest = 4 - n;                      /* 13枚から見て、まだ山にある見込みの枚数 */
    if (t.suit === 'honor') { live += rest * 2; return; }   /* 字牌の対子は鳴いて刻子にする道だけ＝残り枚数そのまま（重み 2 で数牌と揃える） */
    const sm = suitMap(tiles, t.suit);
    let kinds = 0;
    [-2, -1, 1, 2].forEach(d => { if (sm[t.num + d]) { kinds++; } });
    tie += kinds;
    mid += Math.min(t.num - 1, 9 - t.num);
    live += rest * 2 - (kinds > 0 ? 0 : 1);  /* 隣の無い数牌の対子は刻子にする道だけ＝字牌より一段下（ポンの効く字牌が上） */
  });
  return { sumCnt, live, tie, mid };
}

/* 三元牌の対子の生き具合：三元牌ごとの枚数の和（本体 5464行で 2枚以上を 1 に潰している所を戻す）。 */
function dragonLife(c) {
  let s = 0;
  YAKUHAI.forEach(k => { if ((c[k] || 0) >= 2) { s += c[k]; } });
  return s;
}

function ichihime(ctx) {
  const { a, h, tiles } = ctx;
  const head = ((a.yakumanReach || a.kokushiSeen) ? 100 : 0) + (a.yakuhaiPair ? 10 : 0) + h.pairKinds;
  const c = counts(tiles);
  const p = pairLife(tiles, c);
  return [
    head,
    yakumanLife(a, tiles, c),   /* 役満・国士の芽 */
    dragonLife(c),              /* 役牌の対子（三元牌の枚数） */
    p.sumCnt,                   /* 対子の枚数の和（刻子を上に） */
    p.live,                     /* 刻子になる見込み（残り枚数） */
    p.tie,                      /* 面子・塔子への絡み */
    p.mid,                      /* 端か真ん中か */
    a.acceptTiles || 0,         /* 受け入れ枚数（広いほど攻め） */
    -(a.baseShanten)            /* 向聴（近いほど攻め） */
  ];
}

module.exports = {
  fine: { ichihime },
  note: {
    ichihime: '細かくした：先頭は今の数（役満・国士100＋役牌の対子10＋対子の種類）。その下に、役満・国士の芽（么九の種類×10＋刻子の数）／三元牌の対子の枚数／2枚以上ある種類の枚数の和／対子の刻子になる見込み（残り枚数・隣の無い数牌の対子は一段下）／対子の面子・塔子への絡み（±1・±2 の牌の種類）／対子の真ん中寄り（min(n−1,9−n)）／受け入れ枚数／−向聴 の順。どれも牌の数だけ・大きいほど攻め。'
  }
};
