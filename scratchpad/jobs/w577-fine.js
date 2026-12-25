// 枠 577 段1（hataraki-1）：審判一人だけで半々に届かなかった者の「並べる数」を、潰す前の細かい値で副キーにした物。
//   ctx の形（judge-solo-run.js が各手で持つ物を一つに束ねた形）：
//     { a: analyze(tiles,'E','E',0) の戻り, h: handStats(tiles, a) の戻り, catN: 猫牌の数（猫＋countIsolatedRealTiles）, tiles: parseHand(配牌) }
//     judge-solo-run.js は j.m(a, h, catN) と別々に渡しているので、読む側で { a, h, catN, tiles } に束ねて渡すこと。
//   fine[key](ctx) → [今の数（judge-solo-run.js の m と同じ）, 細かい値…]。攻め＝配列が線以上（辞書順）。
//   先頭は今の数そのものなので、今の数が違う手の大小は崩れない（今の線で攻め／守りだった手はそのまま）。
//   細かい値は今の数が同じ手の間だけを並べる副キー。
//   届かない審判（兎・先生・ずんだ）は keys に入れず note にだけ書く。本体・他の審判の数・analyze の判定は混ぜない。
'use strict';

/* 執事：doraValue = doraEff + redCount + yakuhaiValue（本体 5462〜5485 行）。
   yakuhaiValue は三元牌（P・F・C）ごとに「honorCount < 2 なら 0、2 以上なら 1」（5464 行 if(honorCount[code] < 2) return;）で
   枚数を あり／なし に潰している。潰す前＝三元牌の枚数そのもの。副キー＝三元牌（P・F・C）の枚数の和。多いほど打点の種が厚い＝攻め向き。 */
function dragonTiles(tiles) {
  return tiles.filter(t => t.suit === 'honor' && (t.code === 'P' || t.code === 'F' || t.code === 'C')).length;
}

/* 現場猫：catN = 猫の牌の数 + countIsolatedRealTiles（本体 7831 行〜）。
   孤立かどうかは「同じ色で数の差が 1〜2 の牌が有るか」（7836 行 Math.abs(o.num - t.num) <= 2）で 距離を あり／なし に潰している。
   潰す前＝孤立した牌それぞれの「同じ色のいちばん近い別の数の牌までの差」（3〜8。同じ色が他に無ければ 9）。
   猫の牌（suit 'cat'）は数を持たないので 9（つながる相手の無い牌と同じ）。
   副キー＝−（孤立した牌の差の和）。差が小さいほど、つながる手前＝攻め向き。孤立した牌が無い手は 0。 */
function isoDistSum(tiles) {
  const real = tiles.filter(t => t.suit === 'man' || t.suit === 'pin' || t.suit === 'sou');
  let s = 0;
  tiles.forEach(t => { if (t.suit === 'cat') { s += 9; } });
  real.forEach(t => {
    const same = real.filter(o => o.suit === t.suit);
    const hasNeighbor = same.some(o => o !== t && Math.abs(o.num - t.num) <= 2 && o.num !== t.num);
    const hasDup = same.filter(o => o.num === t.num).length > 1;
    if (hasNeighbor || hasDup) { return; }          /* 本体と同じ決めで孤立でない牌は数えない */
    let d = 9;
    same.forEach(o => { if (o !== t && o.num !== t.num) { d = Math.min(d, Math.abs(o.num - t.num)); } });
    s += d;
  });
  return s;
}


module.exports = {
  keys: ['butler', 'cat', 'lady'],
  fine: {
    butler: (ctx) => [ctx.a.doraValue, dragonTiles(ctx.tiles)],
    cat: (ctx) => [-ctx.catN, -isoDistSum(ctx.tiles)],
    /* お嬢様：線 defLine = (baseShanten <= 3) ? 5 : 6（tenLeans 6604行）が向聴を 3以下／4以上 の二つに潰している。
       潰す前＝baseShanten そのもの。今の線は向聴が遠いほど高い（盾が多くても攻めに残る）ので、同じ向き＝向聴が大きいほど攻め。 */
    lady: (ctx) => [((ctx.a.baseShanten <= 3) ? 5 : 6) - ctx.h.def, ctx.a.baseShanten]
  },
  note: {
    butler: '細かくできた：yakuhaiValue が三元牌の枚数を「2枚以上か」で潰している所を戻し、三元牌の枚数を副キーに（多いほど攻め）。',
    cat: '細かくできた：孤立の決め「差が2以内の相手が有るか」で潰している距離を戻し、孤立した牌の差の和（小さいほど攻め・猫の牌は9）を副キーに。',
    lady: '細かくできた：線 defLine が向聴を「3以下／4以上」で潰している所を戻し、baseShanten を副キーに（今の線と同じ向き＝向聴が大きいほど攻め）。向聴が同じなら盾の数も決まるので、これより細かくはならない。',
    french: '届かない：見る入力は浮き牌の数 fl（shapeTiles に入らない 2〜8 の数牌の枚数）だけ。牌ごとに「良形に入るか」のあり／なしで、丸める前の値が無い。嵌張・辺張に入る牌と離れた牌を分けるには弱形の牌の一覧（a に無い）を組み直すことになり、新しい分解の決まりになる。線ちょうど＝浮き牌3枚に手が固まる。',
    ichihime: '届かない：pairKinds が2枚・3枚・4枚を1に潰す所を戻す（2枚以上ある種類の枚数の和）と線ちょうどは少し減る（手元300局の決める用で190→168）が、塊の本体は「対子がちょうど二つ」（枚数の和4・決める用の約26%）で、一姫の入力（同じ牌の枚数・三元牌の対子・役満の芽）ではこれ以上割れない。半々は手元600局の決める用で [2,5] 26.6%／[2,4] 52.5% の間で届かないので keys に入れない。',
    usagi: '届かない：見る入力は fillWeak・fillGood・fillRemain・goodShapes（analyze の分解で数えた整数）だけ。fillWeak は min で枠の数に縛るが、縛りの外の愚形は「詰まる枠」ではなく目線が変わる。線ちょうど＝fillWeak 0 と 1 の境に手が固まる。',
    sensei: '届かない：見る入力は一色の枚数の最大（oneSuitMax・整数）だけ。他の二色の枚数を副キーにすると、13枚から引いて字牌の枚数を足すのと同じになり、入力が増える。線ちょうど＝5枚と6枚の境に手が固まる。',
    blunt: '届かない：見る入力は goodShapes（bestShapeOneSuit の分解・または七対子の対子数の整数）だけで、丸める前の値が無い。面子と塔子の内訳を副キーにすると良形の重み付けを作ることになる。線ちょうど＝3と4の境に手が固まる。'
  }
};

/* 枠 580：届かなかった5人（ずんだ・先生＝w580-a／兎・マダム＝w580-b／一姫＝w580-c）。数えている物の一つ一つを牌の数だけで細かい点にした並べ。
   先頭は今の数のまま（今の線で攻めだった手は攻めのまま）。人柄・手の番号・くじは使わない。 */
['w580-a.js', 'w580-b.js', 'w580-c.js'].forEach(function (f) {
  const m = require(require('path').join(__dirname, f));
  Object.keys(m.fine || {}).forEach(function (k) {
    module.exports.fine[k] = m.fine[k];
    if (module.exports.keys.indexOf(k) < 0) { module.exports.keys.push(k); }
  });
  Object.keys(m.note || {}).forEach(function (k) { module.exports.note[k] = m.note[k]; });
});
