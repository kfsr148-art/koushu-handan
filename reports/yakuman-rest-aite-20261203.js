// 雲で：残りの役満（字一色・四喜和・九蓮宝燈・緑一色・清老頭）と「字牌が多い手は国士か字一色・四喜和か」の「相手あり」の測り・橋の枠 四百八十三（棚 #26）。reports/chanta-ipeko-pinfu-aite-20261124.js の型（同じ卓・同じ種つきの山）を六件へ広げた写し。
//   ＊majiang-core の一局戦。子の一席（1〜3をでたらめ）に作り配牌を積み、その席だけ腕を替える。他三席は @kobalab/majiang-ai のまま。
//   ＊同じ作り配牌・同じ山を、その席の打ち手だけ替えて打つ（腕）。山は種つきで自分で並べる（同じ枠・同じ周・同じ本なら全腕で同じ山・同じ席）。
//   ＊件は --only tsuiso|suushi|churen|ryuiso|chinro|honorpick で別々に回せる（既定は六件とも・一周ごとに全件の全枠を順に打つ）。記録は件ごとに別ファイル reports/cloud-<件>-aite-<刻>.tsv。
//   ＊本体（koushu-handan.html）・核・analyze() には触らない。この台本は reports/ に置く（scratchpad/jobs に置くと雲の自動走りが起きるため）。手元では回さない（雲で回す）。
//
//   ■ もう測ってある分（測り直さない・表は前の記録を読む）＝ reports/yakuman5-aite-20261124.js → reports/cloud-yakuman5-aite-20261124-103940.tsv（2026-11-24・枠 二百五十七・一枠 60〜63組）
//       zi8〜zi11（字牌をでたらめに n 枚）／xi8・xi9・xi10・xi11（風の刻子2対子1・刻子3・刻子2対子2・刻子3対子1）／ch9〜ch12（九蓮の13枚から n 枚・残りは他の色と字牌）
//       gr9〜gr12（緑の牌をでたらめに n 枚・残りは緑以外でたらめ）／ro8〜ro11（一九牌をでたらめに n 枚）／v6・v8・v10（字牌をでたらめに n 枚で 国士／字一色／四喜和／base の四腕）
//   ■ 今回が新しい分
//     一、枠（前の記録に無い形だけ・枠の名も前と重ねない）：
//       tsuiso    zp4＝字牌の対子4組（8枚）／zk2p2＝字牌の刻子2組＋対子2組（10枚）。前はでたらめ n 枚で、単騎の字牌が混ざっていた。今回は対子・刻子でまとまった形。残りは字牌以外。
//       suushi    xp2＝風牌の対子2組（4枚）／xk1p2＝風牌の刻子1組＋対子2組（7枚）。前は 8〜11枚（刻子2組から上）だけ。残りは風牌以外（三元牌は混ざる）。
//       churen    cn2＝一色13枚（清一色の配牌）で九蓮の形まであと2枚／cn4＝あと4枚。前は九蓮の牌 n 枚＋他の色で、清一色の形ではなかった。
//                 「あと d 枚」＝純正の形 1112345678999 と重なる枚数が 13−d 枚（d 枚が同じ色の余り牌）。和了までに引く要のある枚数も d 枚。
//       ryuiso    gs9＝緑の牌9枚＋残り4枚は緑でない索子（1・5・7・9）／gs11＝緑11枚＋緑でない索子2枚。前は残りが他の色・字牌だった。今回は索子の染め手（混一色・清一色）と取り合う形。
//       chinro    rp4＝一九牌の対子4組（8枚）／rk2p2＝一九牌の刻子2組＋対子2組（10枚）。前はでたらめ n 枚。残りは一九牌以外（字牌・中張牌）。
//       honorpick hk9＝字牌8枚（対子2組＋単騎4種＝6種）＋一九牌3種を1枚ずつ＋中張牌2枚（国士は9種・対子あり）
//                 hk7＝字牌9枚（対子4組＋単騎1種＝5種）＋一九牌2種を1枚ずつ＋中張牌2枚（国士は7種・字一色は対子4組）。前は字牌でたらめ n 枚で、重なり方と一九牌の数を決めていなかった。
//     二、向かう腕の「向聴」を、その役満までの残り枚数（狙いの形だけで数える）に替えた。前の台本は機械の普通の向聴（七対子・国士も込みの最小）で捨てと鳴きを決めていたので、
//         対子が5組以上ある手で七対子の向聴が勝ってポンしない（例：一九牌の対子5組は普通の向聴1・ポンすると2）。今回は「その役満まであと何枚」が減る時だけ鳴く。
//     三、狙いが消えたら（要る牌の残りが足りない）、その局はそこから機械の普通打ちへ戻る（見切り）。前の台本は最後まで狙い切っていた。見切った局は欄「見切り」に 1。
//     四、欄「形和了」（狙いの役満で和了した＝1）を足した。
//
//   ■ 腕
//     push＝その役満へ向かう（下の決め）／base＝機械の普通打ち（majiang-ai そのまま。九種九牌を流すこともある＝結果の欄に「九種流し」）
//     churen だけ pushX を足す＝push と同じ捨てで、九蓮宝燈にならない和了（清一色だけのツモ・ロン）は見送る。push は和了れる形になれば何でも和了る。
//     honorpick は kok＝国士へ向かう／jihai＝字一色・四喜和の近い方へ向かう（残り枚数の少ない方。局の途中で入れ替わってよい）／base の三腕。
//   ■ 向かう腕の決め（共通）
//     ダマ（立直しない）・槓しない・九種九牌は流さない。和了れる形になれば和了る（役満でなくても。pushX を除く）。
//     捨て：捨てた後の「役満まであと何枚」が少ない → 受け入れ（あと何枚が減る牌の、見えていない枚数の合計）が多い → 狙いの外の牌を先に → 普通の向聴が低い → 残りの少ない牌。
//     鳴き：鳴いて一枚切った後の「あと何枚」が、今より減る時だけ。字一色・清老頭はポン／緑一色はポンと 234 のチー／四喜和は風牌のポンと、五つ目の面子になる鳴き（風牌でなくてよい・一組まで）。九蓮宝燈と国士は鳴かない（門前）。
//     「あと何枚」の数え方：字一色・清老頭・緑一色＝狙いの牌だけで面子4組＋雀頭を作るのに足りない枚数（緑一色は 234 の順子も数える。字一色の七対子形は数えない）。
//       四喜和＝小四喜（風の刻子3＋風の雀頭＋面子1組）と大四喜（風の刻子4＋雀頭）の少ない方。九蓮宝燈＝配牌の色で 1112345678999＋同じ色1枚。国士＝14−么九の種類−（対子があれば1）。
//       要る牌の見えていない枚数が足りない道は数えない（全部の道が消えたら見切り）。
//   ■ 点棒：majiang-core の決めのまま（ダブル役満あり・役満の複合あり＝大四喜・純正九蓮宝燈・国士無双十三面は二倍で入る。責任払いは払う人が替わるだけで、受け取りの合計は同じ）。
//
//   記録の欄は chanta-ipeko-pinfu-aite-20261124.js と同じ並びに「見切り」を足した（形和了＝狙いの役満で和了した時 1。base は、その件の役満のどれでも 1）。
//   使い方：node reports/yakuman-rest-aite-20261203.js [--only tsuiso]            … 雲（4本並列・WORK_S 秒で自分から止まる・既定 1230）
//           node reports/yakuman-rest-aite-20261203.js --local 1 [--only tsuiso]  … 極小の試し（各枠一周）。手元では回さない決め（雲の試し用）
//           node reports/yakuman-rest-aite-20261203.js --summarize <tsv>          … 記録の集計（markdown の表・±は 95% の幅・同じ山どうしの差つき）
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execSync, spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const WORK_MS = Number(process.env.WORK_S || 1230) * 1000, KILL_MS = WORK_MS + 90000, NWORK = 4;
const HEAD = ['本', '周', '枠', '腕', '席', '配牌', '結果', '役満', '形和了', '和了型', '役名', '放銃先リーチ', '受リーチ', '点棒', '巡目', '打数', '見切り', '件'];

const N_ZI = ['字一色'], N_XI = ['小四喜', '大四喜'], N_KOK = ['国士無双', '国士無双十三面'];
const FAM = {
  tsuiso: { label: '字一色', arms: ['push', 'base'], diffs: [['push', 'base']], target: { push: 'tsuiso' }, shapes: { push: N_ZI, base: N_ZI },
    frames: [{ id: 'zp4', t: 0, p: 4 }, { id: 'zk2p2', t: 2, p: 2 }] },
  suushi: { label: '四喜和（小四喜・大四喜）', arms: ['push', 'base'], diffs: [['push', 'base']], target: { push: 'suushi' }, shapes: { push: N_XI, base: N_XI },
    frames: [{ id: 'xp2', t: 0, p: 2 }, { id: 'xk1p2', t: 1, p: 2 }] },
  churen: { label: '九蓮宝燈（清一色の配牌から）', arms: ['push', 'pushX', 'base'], diffs: [['push', 'base'], ['pushX', 'base'], ['pushX', 'push']], target: { push: 'churen', pushX: 'churen' },
    shapes: { push: ['九蓮宝燈', '純正九蓮宝燈'], pushX: ['九蓮宝燈', '純正九蓮宝燈'], base: ['九蓮宝燈', '純正九蓮宝燈'] },
    frames: [{ id: 'cn2', d: 2 }, { id: 'cn4', d: 4 }] },
  ryuiso: { label: '緑一色（索子の染め手から）', arms: ['push', 'base'], diffs: [['push', 'base']], target: { push: 'ryuiso' }, shapes: { push: ['緑一色'], base: ['緑一色'] },
    frames: [{ id: 'gs9', n: 9 }, { id: 'gs11', n: 11 }] },
  chinro: { label: '清老頭', arms: ['push', 'base'], diffs: [['push', 'base']], target: { push: 'chinro' }, shapes: { push: ['清老頭'], base: ['清老頭'] },
    frames: [{ id: 'rp4', t: 0, p: 4 }, { id: 'rk2p2', t: 2, p: 2 }] },
  honorpick: { label: '字牌が多い手：国士か字一色・四喜和か', arms: ['kok', 'jihai', 'base'], diffs: [['kok', 'base'], ['jihai', 'base'], ['kok', 'jihai']], target: { kok: 'kok', jihai: 'jihai' },
    shapes: { kok: N_KOK, jihai: N_ZI.concat(N_XI), base: N_KOK.concat(N_ZI, N_XI) },
    frames: [{ id: 'hk9', pair: 2, single: 4, yao: 3 }, { id: 'hk7', pair: 4, single: 1, yao: 2 }] }
};
const FAMS = Object.keys(FAM);

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
function cmpKey(a, b) { let c = 0; for (let i = 0; i < a.length && !c; i++) { c = a[i] - b[i]; } return c; }

/* ==== ここから：役満までの残り枚数（牌の数だけで決まる・卓を使わない） ==== */
const numOf = p => +p[1] || 5;
const kk = p => p[0] + numOf(p);   /* 牌の種類（赤5は5と同じ）。'm0_' のような印つきでもよい */
const WINDS = ['z1', 'z2', 'z3', 'z4'];
const HONORS = ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];
const ROTO = ['m1', 'm9', 'p1', 'p9', 's1', 's9'];
const GREEN = ['s2', 's3', 's4', 's6', 's8', 'z6'];
const YAO = ROTO.concat(HONORS);
const ALL34 = []; ['m', 'p', 's'].forEach(s => { for (let n = 1; n <= 9; n++) { ALL34.push(s + n); } }); HONORS.forEach(k => ALL34.push(k));
const CHUUREN = [0, 3, 1, 1, 1, 1, 1, 1, 1, 3];
/* c＝手の中の枚数（種類→枚数）／melds＝鳴いた面子（種類の並びの並び）／u＝見えていない枚数（種類→枚数）。返すのは和了までに足りない枚数（聴牌で1）。道が無ければ Infinity。 */
/* 狙いの牌 K だけで 面子（4−鳴いた数）組＋雀頭。seq があれば、その三種の順子も面子に数える（緑一色の 234）。 */
function distSet(K, seq, c, melds, u) {
  for (let i = 0; i < melds.length; i++) { if (!melds[i].every(k => K.indexOf(k) >= 0)) { return Infinity; } }
  const need = 4 - melds.length;
  let best = Infinity, req = {};
  const evalReq = () => {
    for (let pi = 0; pi < K.length; pi++) {
      let cost = 0, ok = true;
      for (let i = 0; i < K.length && ok; i++) {
        const k = K[i], r = (req[k] || 0) + (i === pi ? 2 : 0), h = c[k] || 0;
        if (r > h) { if (r - h > (u[k] || 0)) { ok = false; } else { cost += r - h; } }
      }
      if (ok && cost < best) { best = cost; }
    }
  };
  const rec = (i, left) => {
    if (!left) { evalReq(); return; }
    for (let j = i; j <= K.length - left; j++) { req[K[j]] = (req[K[j]] || 0) + 3; rec(j + 1, left - 1); req[K[j]] -= 3; }
  };
  for (let q = 0; q <= (seq ? need : 0); q++) {
    req = {};
    if (seq) { seq.forEach(k => { req[k] = q; }); }
    rec(0, need - q);
  }
  return best;
}
/* 風牌でない牌で面子を一つ作るのに足りない枚数（0〜3） */
function otherCost(c) {
  let best = 3;
  ALL34.forEach(k => { if (WINDS.indexOf(k) < 0 && c[k] > 0) { best = Math.min(best, 3 - Math.min(c[k], 3)); } });
  ['m', 'p', 's'].forEach(s => { for (let n = 1; n <= 7; n++) { const have = (c[s + n] > 0 ? 1 : 0) + (c[s + (n + 1)] > 0 ? 1 : 0) + (c[s + (n + 2)] > 0 ? 1 : 0); best = Math.min(best, 3 - have); } });
  return best;
}
/* 風牌でない牌で雀頭を作るのに足りない枚数（0〜2） */
function pairCost(c) {
  let best = 2;
  ALL34.forEach(k => { if (WINDS.indexOf(k) < 0 && c[k] > 0) { best = Math.min(best, c[k] >= 2 ? 0 : 1); } });
  return best;
}
function distSuushi(c, melds, u) {
  const fixed = [0, 0, 0, 0]; let other = 0;
  melds.forEach(m => { const wi = WINDS.indexOf(m[0]); if (wi >= 0 && m[1] === m[0]) { fixed[wi] = 1; } else { other++; } });
  if (other > 1) { return Infinity; }
  const cost = (i, r) => {
    if (fixed[i]) { return r === 3 ? 0 : Infinity; }
    const h = c[WINDS[i]] || 0;
    if (h >= r) { return 0; }
    return (r - h > (u[WINDS[i]] || 0)) ? Infinity : r - h;
  };
  let best = Infinity;
  if (!other) { let s = pairCost(c); for (let i = 0; i < 4; i++) { s += cost(i, 3); } best = s; }   /* 大四喜 */
  const oc = other ? 0 : otherCost(c);
  for (let p = 0; p < 4; p++) {   /* 小四喜（p＝雀頭にする風） */
    let s = oc + cost(p, 2);
    for (let i = 0; i < 4; i++) { if (i !== p) { s += cost(i, 3); } }
    if (s < best) { best = s; }
  }
  return best;
}
function distKokushi(c, melds, u) {
  if (melds.length) { return Infinity; }
  let kinds = 0, pair = 0;
  for (let i = 0; i < YAO.length; i++) {
    const h = c[YAO[i]] || 0;
    if (h >= 1) { kinds++; } else if (!((u[YAO[i]] || 0) > 0)) { return Infinity; }
    if (h >= 2) { pair = 1; }
  }
  return 14 - kinds - pair;
}
function distChuren(suit, c, melds, u) {
  if (melds.length) { return Infinity; }
  let overlap = 0, total = 0;
  for (let n = 1; n <= 9; n++) {
    const h = c[suit + n] || 0;
    total += h; overlap += Math.min(h, CHUUREN[n]);
    if (h < CHUUREN[n] && CHUUREN[n] - h > (u[suit + n] || 0)) { return Infinity; }
  }
  return 14 - overlap - (total > overlap ? 1 : 0);
}
/* 狙いごとの道具：dist＝あと何枚／rel＝受け入れを数える牌の種類／inSet＝狙いの牌か／call＝鳴いてよいか */
function targetOf(name, suit) {
  if (name === 'tsuiso') { return { call: true, rel: HONORS, inSet: k => k[0] === 'z', dist: (c, m, u) => distSet(HONORS, null, c, m, u) }; }
  if (name === 'chinro') { return { call: true, rel: ROTO, inSet: k => ROTO.indexOf(k) >= 0, dist: (c, m, u) => distSet(ROTO, null, c, m, u) }; }
  if (name === 'ryuiso') { return { call: true, rel: GREEN, inSet: k => GREEN.indexOf(k) >= 0, dist: (c, m, u) => distSet(GREEN, ['s2', 's3', 's4'], c, m, u) }; }
  if (name === 'suushi') { return { call: true, rel: ALL34, inSet: k => WINDS.indexOf(k) >= 0, dist: distSuushi }; }
  if (name === 'jihai') { return { call: true, rel: ALL34, inSet: k => k[0] === 'z', dist: (c, m, u) => Math.min(distSet(HONORS, null, c, m, u), distSuushi(c, m, u)) }; }
  if (name === 'kok') { return { call: false, rel: YAO, inSet: k => YAO.indexOf(k) >= 0, dist: distKokushi }; }
  const rel = []; for (let n = 1; n <= 9; n++) { rel.push(suit + n); }
  return { call: false, rel: rel, inSet: k => k[0] === suit, dist: (c, m, u) => distChuren(suit, c, m, u) };
}
/* 受け入れ：引くと「あと何枚」が減る牌の、見えていない枚数の合計 */
function accept(tg, st, d0) {
  let a = 0;
  tg.rel.forEach(k => {
    const n = st.u[k] || 0;
    if (n <= 0) { return; }
    st.c[k] = (st.c[k] || 0) + 1;
    if (tg.dist(st.c, st.melds, st.u) < d0) { a += n; }
    st.c[k]--;
  });
  return a;
}
/* 九蓮宝燈の和了の形か（c＝和了牌も足した14枚の枚数） */
function isChurenAgari(suit, c) {
  let total = 0;
  for (let n = 1; n <= 9; n++) { const h = c[suit + n] || 0; if (h < CHUUREN[n]) { return false; } total += h; }
  return total === 14;
}
/* 九蓮の枠の配牌（一色13枚の数字ごとの枚数）：純正の形から d 枚抜き、重なりを戻さない所へ d 枚足す */
function churenCounts(d, rnd) {
  const h = CHUUREN.slice();
  for (let i = 0; i < d; i++) { const bag = []; for (let n = 1; n <= 9; n++) { for (let j = 0; j < h[n]; j++) { bag.push(n); } } h[bag[Math.floor(rnd() * bag.length)]]--; }
  for (let i = 0; i < d; i++) { const cand = []; for (let n = 1; n <= 9; n++) { if (h[n] >= CHUUREN[n] && h[n] < 4) { cand.push(n); } } h[cand[Math.floor(rnd() * cand.length)]]++; }
  return h;
}
/* ==== ここまで ==== */

function makeTable() {
  const Majiang = require('@kobalab/majiang-core');
  const AI = require('@kobalab/majiang-ai');
  const rule = Majiang.rule({ '場数': 0 });

  /* 作り配牌と山：pop の順に 席0の13・席1の13・席2の13・席3の13・残り。meta は向かう腕が使う目印（九蓮の色）。 */
  function buildShan(fam, frame, t, rnd) {
    const shan = new Majiang.Shan(rule);
    const pool = shuffle(shan._pai.slice().sort(), rnd);
    const takeIf = f => { const i = pool.findIndex(f); if (i < 0) { throw new Error('牌が足りない'); } return pool.splice(i, 1)[0]; };
    const hand = [], meta = {};
    const takeKind = (k, n) => { for (let i = 0; i < n; i++) { hand.push(takeIf(p => kk(p) === k)); } };
    const fill = f => { while (hand.length < 13) { hand.push(takeIf(f)); } };
    /* kinds からでたらめに 刻子 tr 組・対子 pr 組を積み、使わなかった種類を返す */
    const sets = (kinds, tr, pr) => { const ks = shuffle(kinds.slice(), rnd); let q = 0; for (let i = 0; i < tr; i++) { takeKind(ks[q++], 3); } for (let i = 0; i < pr; i++) { takeKind(ks[q++], 2); } return ks.slice(q); };
    if (fam === 'tsuiso') {
      sets(HONORS, frame.t, frame.p);
      fill(p => p[0] !== 'z');
    } else if (fam === 'suushi') {
      sets(WINDS, frame.t, frame.p);
      fill(p => WINDS.indexOf(kk(p)) < 0);
    } else if (fam === 'chinro') {
      sets(ROTO, frame.t, frame.p);
      fill(p => ROTO.indexOf(kk(p)) < 0);
    } else if (fam === 'ryuiso') {
      for (let i = 0; i < frame.n; i++) { hand.push(takeIf(p => GREEN.indexOf(kk(p)) >= 0)); }
      fill(p => p[0] === 's' && GREEN.indexOf(kk(p)) < 0);
    } else if (fam === 'churen') {
      const suit = ['m', 'p', 's'][Math.floor(rnd() * 3)];
      meta.suit = suit;
      const h = churenCounts(frame.d, rnd);
      for (let n = 1; n <= 9; n++) { takeKind(suit + n, h[n]); }
    } else {
      const rest = sets(HONORS, 0, frame.pair);
      rest.slice(0, frame.single).forEach(k => takeKind(k, 1));
      shuffle(ROTO.slice(), rnd).slice(0, frame.yao).forEach(k => takeKind(k, 1));
      fill(p => p[0] !== 'z' && numOf(p) >= 2 && numOf(p) <= 8);
    }
    shuffle(pool, rnd);
    const order = [];
    for (let l = 0; l < 4; l++) {
      if (l === t) { hand.forEach(h => order.push(h)); } else { for (let i = 0; i < 13; i++) { order.push(pool.pop()); } }
    }
    shan._pai = pool.slice().concat(order.slice().reverse());
    shan._baopai = [shan._pai[4]];
    shan._fubaopai = rule['裏ドラあり'] ? [shan._pai[9]] : null;
    return { shan: shan, hand: hand, meta: meta };
  }

  class RestAI extends AI {
    constructor(ctx) { super(); this._ctx = ctx; this._yaku = false; this._dead = false; this._seen = false; this._tg = null; }
    qipai(qipai) {
      super.qipai(qipai);
      const c = this._ctx, first = !this._seen;
      this._seen = true;   /* 向かうのは最初の局だけ（記録も最初の局だけ読む） */
      this._yaku = first && c.arm !== 'base' && c.t === this._menfeng;
      this._dead = false;
      this._tg = this._yaku ? targetOf(FAM[c.fam].target[c.arm], c.meta.suit) : null;
    }
    /* 手の中の枚数・鳴いた面子・見えていない枚数 */
    _state(sp) {
      const c = {}, u = {};
      ['m', 'p', 's', 'z'].forEach(s => {
        const b = sp._bingpai[s], q = this._suanpai._paishu[s];
        for (let n = 1; n < b.length; n++) { if (b[n]) { c[s + n] = b[n]; } u[s + n] = q[n]; }
      });
      const melds = sp._fulou.map(m => { const s = m[0]; return m.replace(/[^0-9]/g, '').split('').map(d => s + (+d || 5)); });
      return { c: c, melds: melds, u: u };
    }
    _giveUp() { this._dead = true; this._ctx.dead = 1; }
    select_gang(info) { return (this._yaku && !this._dead) ? undefined : super.select_gang(info); }
    select_pingju() { return this._yaku ? false : super.select_pingju(); }
    select_hule(data, hupai, info) {
      /* pushX：九蓮宝燈にならない和了は見送る（狙いが消えた後は何でも和了る） */
      if (this._yaku && !this._dead && this._ctx.arm === 'pushX') {
        const st = this._state(this.shoupai);
        if (data) { const k = data.m ? data.m[0] + (+data.m.slice(-1) || 5) : kk(data.p); st.c[k] = (st.c[k] || 0) + 1; }
        if (st.melds.length || !isChurenAgari(this._ctx.meta.suit, st.c)) { return false; }
      }
      return super.select_hule(data, hupai, info);
    }
    select_fulou(dapai, info) {
      if (!this._yaku || this._dead) { return super.select_fulou(dapai, info); }
      const tg = this._tg;
      if (!tg.call) { return undefined; }
      const sp0 = this.shoupai, st0 = this._state(sp0), dk = kk(dapai.p);
      st0.u[dk] = (st0.u[dk] || 0) + 1;   /* いま出た牌は鳴けば取れる（見えていない枚数からは、もう引かれている） */
      const cur = tg.dist(st0.c, st0.melds, st0.u);
      if (cur === Infinity) { this._giveUp(); return super.select_fulou(dapai, info); }
      const d = ['', '+', '=', '-'][(4 + this._model.lunban - this._menfeng) % 4];
      const p = dapai.p.slice(0, 2) + d;
      const ms = (this.get_peng_mianzi(sp0, p) || []).concat(this.get_chi_mianzi(sp0, p) || []);
      let best = null, bd = cur;
      ms.forEach(m => {
        const sp1 = sp0.clone().fulou(m), st = this._state(sp1);
        let md = Infinity;
        this.get_dapai(sp1).forEach(q => { const k = kk(q); st.c[k]--; const x = tg.dist(st.c, st.melds, st.u); if (x < md) { md = x; } st.c[k]++; });
        if (md < bd) { bd = md; best = m; }
      });
      return best || undefined;
    }
    select_dapai(info) {
      if (!this._yaku || this._dead) { return super.select_dapai(info); }
      const sp = this.shoupai, tg = this._tg, st = this._state(sp);
      let best = null, bk = null;
      this.get_dapai(sp).forEach(p => {
        const k = kk(p);
        st.c[k]--;
        const d = tg.dist(st.c, st.melds, st.u);
        if (d < Infinity) {
          const key = [d, -accept(tg, st, d), tg.inSet(k) ? 1 : 0, Majiang.Util.xiangting(sp.clone().dapai(p)), st.u[k] || 0];
          if (!bk || cmpKey(key, bk) < 0) { bk = key; best = p; }
        }
        st.c[k]++;
      });
      if (!best) { this._giveUp(); return super.select_dapai(info); }
      return best;
    }
  }

  function playOne(part, j, fam, frame, arm, seed) {
    const rnd = mulberry32(seed);
    const t = 1 + Math.floor(rnd() * 3);
    const built = buildShan(fam, frame, t, rnd);
    const ctx = { t: t, arm: arm, fam: fam, frame: frame, meta: built.meta, dead: 0 };
    class G extends Majiang.Game { qipai(shan) { if (this._aiteUsed) { return super.qipai(); } this._aiteUsed = true; return super.qipai(built.shan); } }
    let paipu = null;
    const players = [0, 1, 2, 3].map(() => new RestAI(ctx));
    const game = new G(players, p => { paipu = p; }, rule, 'aite');
    game.speed = 0; game.stop = null;
    game.do_sync();
    if (!paipu || !paipu.log || !paipu.log.length) { return null; }
    const kyoku = paipu.log[0];
    let z = 0, nd = 0;
    const riichi = {};
    kyoku.forEach(e => {
      if (!e) { return; }
      if (e.zimo) { z++; }
      if (e.dapai) { if (e.dapai.l === t) { nd++; } if (e.dapai.p.slice(-1) === '*') { riichi[e.dapai.l] = true; } }
    });
    const hules = kyoku.filter(e => e && e.hule).map(e => e.hule);
    const pingju = (kyoku.filter(e => e && e.pingju)[0] || {}).pingju;
    let res = '無関係', yaku = '', shape = '', type = '', names = '', toR = '', pts = 0;
    if (hules.length) {
      const won = hules.filter(h => h.l === t), dealt = hules.filter(h => typeof h.baojia === 'number' && h.baojia === t);
      if (won.length) {
        const h = won[0]; res = '和了'; yaku = h.damanguan ? 1 : 0; type = (typeof h.baojia === 'number') ? 'ロン' : 'ツモ';
        const hn = (h.hupai || []).map(x => x.name); names = hn.join('+');
        shape = hn.some(x => FAM[fam].shapes[arm].indexOf(x) >= 0) ? 1 : 0;
      }
      else if (dealt.length) { res = '放銃'; toR = dealt.some(h => riichi[h.l]) ? 1 : 0; }
      else if (hules.some(h => typeof h.baojia !== 'number')) { res = '被ツモ'; }
      hules.forEach(h => { pts += (h.fenpei && h.fenpei[t]) || 0; });
    } else if (pingju) { res = (/九種/.test(String(pingju.name || '')) ? '九種流し' : '流局'); pts = (pingju.fenpei && pingju.fenpei[t]) || 0; }
    let ro = 0; for (let l = 0; l < 4; l++) { if (l !== t && riichi[l]) { ro = 1; } }
    return [part, j, frame.id, arm, t, built.hand.join(''), res, yaku, shape, type, names, toR, ro, pts, Math.ceil(z / 4), nd, arm === 'base' ? '' : (ctx.dead ? 1 : 0), fam];
  }
  return { playOne: playOne };
}

function work(out, ms, part, maxCycles, fams) {
  const table = makeTable();
  const t0 = Date.now(); let n = 0, err = 0;
  fs.writeFileSync(out, HEAD.join('\t') + '\n');
  for (let j = 1; j <= maxCycles && Date.now() - t0 < ms; j++) {
    fams.forEach(fam => {
      FAM[fam].frames.forEach((frame, f) => {
        const seed = 100003 * part + 7919 * j + 31 * f + 20261203 + 8888881 * (FAMS.indexOf(fam) + 1) + 1000003 * Number(process.env.SEED_OFF || 0);
        FAM[fam].arms.forEach(arm => {
          if (Date.now() - t0 >= ms) { return; }
          try {
            const r = table.playOne(part, j, fam, frame, arm, seed);
            if (r) { fs.appendFileSync(out, r.join('\t') + '\n'); n++; }
          } catch (e) { err++; if (err <= 5) { console.error('本' + part + ' 周' + j + ' ' + fam + ' ' + frame.id + ' ' + arm + ' で落ちた: ' + ((e && e.stack) || e)); } }
        });
      });
    });
  }
  console.error('本' + part + ' … ' + n + '局・落ちた ' + err + '・' + Math.round((Date.now() - t0) / 1000) + '秒');
}

function readRows(file) {
  const ls = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#');
  if (!ls.length || ls[0] !== HEAD.join('\t')) { return null; }
  return ls.slice(1).map(l => { const c = l.split('\t'), o = {}; HEAD.forEach((h, i) => { o[h] = (c[i] === undefined ? '' : c[i]); }); return o; });
}
const num = v => Number(v) || 0;
const pc = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '-';
const ci = (a, b) => b ? '±' + (196 * Math.sqrt((a / b) * (1 - a / b) / b)).toFixed(1) : '';
function mean(xs) { return xs.length ? xs.reduce((x, y) => x + y, 0) / xs.length : 0; }
function se(xs) { if (xs.length < 2) { return 0; } const m = mean(xs); return Math.sqrt(xs.reduce((x, y) => x + (y - m) * (y - m), 0) / (xs.length - 1) / xs.length); }
function summarize(rows, fam, title) {
  const P = s => console.log(s), F = FAM[fam];
  const W = r => r['結果'] === '和了' ? 1 : 0, S = r => (r['結果'] === '和了' && r['形和了'] === '1') ? 1 : 0, D = r => r['結果'] === '放銃' ? 1 : 0;
  P(''); P('## ' + F.label + '：' + title); P('');
  P('| 枠 | 腕 | 局 | 狙いの役満和了 | 役満和了（何でも） | 和了（全部） | 放銃 | （立直者へ） | 被ツモ | 流局 | 九種流し | 平均点棒（±標準誤差×1.96） | 立直が入った局 | 巡目の平均 | 見切り |');
  P('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  F.frames.forEach(f => F.arms.forEach(a => {
    const xs = rows.filter(r => r['枠'] === f.id && r['腕'] === a), n = xs.length;
    if (!n) { return; }
    const wn = xs.filter(W), dl = xs.filter(D), hit = xs.filter(S).length, ps = xs.map(r => num(r['点棒']));
    P('| ' + f.id + ' | ' + a + ' | ' + n + ' | ' + pc(hit, n) + ' ' + ci(hit, n) + ' | ' + pc(wn.filter(r => r['役満'] === '1').length, n) + ' | ' + pc(wn.length, n) + ' ' + ci(wn.length, n)
      + ' | ' + pc(dl.length, n) + ' ' + ci(dl.length, n) + ' | ' + pc(dl.filter(r => r['放銃先リーチ'] === '1').length, n) + ' | ' + pc(xs.filter(r => r['結果'] === '被ツモ').length, n)
      + ' | ' + pc(xs.filter(r => r['結果'] === '流局').length, n) + ' | ' + pc(xs.filter(r => r['結果'] === '九種流し').length, n) + ' | ' + mean(ps).toFixed(0) + ' ±' + (1.96 * se(ps)).toFixed(0)
      + ' | ' + pc(xs.filter(r => r['受リーチ'] === '1').length, n) + ' | ' + mean(xs.map(r => num(r['巡目']))).toFixed(1) + ' | ' + (a === 'base' ? '-' : pc(xs.filter(r => r['見切り'] === '1').length, n)) + ' |');
  }));
  P(''); P('### 同じ山どうしの差（左の腕 − 右の腕・同じ枠・同じ周・同じ本。±は標準誤差×1.96）');
  P(''); P('| 枠 | 差 | 組 | 狙いの役満和了率の差 | 和了率の差 | 点棒の差 | 放銃率の差 |'); P('|---|---|---|---|---|---|---|');
  F.frames.forEach(f => F.diffs.forEach(df => {
    const a = df[0], b = df[1], idx = {};
    rows.filter(r => r['枠'] === f.id).forEach(r => { const k = r['本'] + '-' + r['周']; (idx[k] = idx[k] || {})[r['腕']] = r; });
    const pairs = Object.keys(idx).map(k => idx[k]).filter(o => o[a] && o[b]);
    if (!pairs.length) { return; }
    const dy = pairs.map(o => S(o[a]) - S(o[b])), dw = pairs.map(o => W(o[a]) - W(o[b]));
    const dp = pairs.map(o => num(o[a]['点棒']) - num(o[b]['点棒'])), dd = pairs.map(o => D(o[a]) - D(o[b]));
    P('| ' + f.id + ' | ' + a + ' − ' + b + ' | ' + pairs.length + ' | ' + (mean(dy) * 100).toFixed(1) + 'pt ±' + (196 * se(dy)).toFixed(1) + ' | ' + (mean(dw) * 100).toFixed(1) + 'pt ±' + (196 * se(dw)).toFixed(1)
      + ' | ' + mean(dp).toFixed(0) + ' ±' + (1.96 * se(dp)).toFixed(0) + ' | ' + (mean(dd) * 100).toFixed(1) + 'pt ±' + (196 * se(dd)).toFixed(1) + ' |');
  }));
  P(''); P('＊狙いの役満和了＝その腕の狙う役満の名が役名に入った和了（base は、その件の役満のどれでも）。見切り＝狙いが消えて普通打ちへ戻った局の割合。');
  P('＊読み方の注意：機械打ちは聴牌即立直。向かう腕はダマ（見切った後は機械の普通打ち＝立直もする）。作り配牌を積むので他家の配牌からその牌が減る。点棒は役満の幅が広い＝差は同じ山どうしの欄で読む。');
  P('＊でたらめに n 枚の枠（zi・xi・ch・gr・ro・v）は reports/cloud-yakuman5-aite-20261124-103940.tsv（向かう腕の決めが違う＝普通の向聴で鳴きを決めていた・見切りなし）。');
}
function summarizeFile(file) {
  const rows = readRows(file);
  if (!rows || !rows.length) { console.log('読めない記録：' + file); return false; }
  const fams = FAMS.filter(f => rows.some(r => r['件'] === f));
  fams.forEach(f => summarize(rows.filter(r => r['件'] === f), f, path.basename(file)));
  return true;
}

const argv = process.argv.slice(2);
const oi = argv.indexOf('--only');
const only = oi >= 0 ? argv[oi + 1] : '';
if (only && FAMS.indexOf(only) < 0) { console.error('--only は ' + FAMS.join('|') + ' のどれか'); process.exit(2); }
const useFams = only ? [only] : FAMS;
if (argv[0] === '--worker') {
  work(argv[1], Number(argv[2]), Number(argv[3]), Infinity, argv[4].split(','));
} else if (argv[0] === '--summarize') {
  process.exit(summarizeFile(argv[1]) ? 0 : 1);
} else if (argv[0] === '--local') {
  const n = Math.max(1, Math.min(5, Number(argv[1]) || 1));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-yrest-'));
  const f = path.join(dir, 'part-0.tsv');
  const t0 = Date.now();
  work(f, 150 * 1000, 0, n, useFams);
  const rows = readRows(f) || [];
  console.log(HEAD.join('\t'));
  rows.slice(0, 6).forEach(r => console.log(HEAD.map(h => r[h]).join('\t')));
  console.log('極小の試し：' + rows.length + '局・' + Math.round((Date.now() - t0) / 1000) + '秒');
  const by = {}; rows.forEach(r => { const k = r['件'] + r['枠'] + r['周']; (by[k] = by[k] || {})[r['腕']] = r['配牌'] + '@' + r['席']; });
  const ks = Object.keys(by), same = ks.filter(k => { const v = Object.keys(by[k]).map(a => by[k][a]); return v.every(x => x === v[0]); }).length;
  console.log('同じ山の確かめ：全腕で配牌と席が同じだった枠×周 ' + same + '／' + ks.length);
  summarizeFile(f);
  fs.rmSync(dir, { recursive: true, force: true });
} else {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  if (!fs.existsSync(path.join(ROOT, 'node_modules', '@kobalab'))) { execSync('npm ci --no-audit --no-fund', { cwd: ROOT, stdio: 'inherit', timeout: 180000, killSignal: 'SIGKILL' }); }
  console.log('相手あり測り（' + useFams.join('・') + '）を ' + NWORK + '本並べて回す（一本 ' + WORK_MS / 1000 + '秒で自分から止まる）');
  const t0 = Date.now(), files = [], runs = [];
  for (let k = 0; k < NWORK; k++) {
    const f = path.join(os.tmpdir(), 'yrest-part-' + k + '.tsv');
    files.push(f);
    runs.push(new Promise(res => {
      const p = spawn(process.execPath, [__filename, '--worker', f, String(WORK_MS), String(k), useFams.join(',')], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
      const timer = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) { } }, KILL_MS);
      p.on('exit', code => { clearTimeout(timer); res(code); });
    }));
  }
  Promise.all(runs).then(codes => {
    let body = [];
    files.forEach(f => {
      if (!fs.existsSync(f)) { return; }
      const ls = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => l);
      body = body.concat(ls.slice(1).filter(l => l.split('\t').length === HEAD.length));
      fs.unlinkSync(f);
    });
    if (!body.length) { console.log('記録が一行も書けなかった（終了コード ' + JSON.stringify(codes) + '）'); process.exit(1); }
    console.log('');
    console.log('終了コード ' + JSON.stringify(codes) + '／' + Math.round((Date.now() - t0) / 1000) + '秒／' + body.length + '行');
    useFams.forEach(fam => {
      const mine = body.filter(l => l.split('\t')[HEAD.length - 1] === fam);
      if (!mine.length) { return; }
      const OUT = path.join(ROOT, 'reports', 'cloud-' + fam + '-aite-' + stamp + '.tsv');
      fs.writeFileSync(OUT, '# 雲で回した ' + FAM[fam].label + ' の相手あり測り（' + stamp + ' UTC・' + FAM[fam].arms.join('/') + ' の腕・同じ山）。\n' + HEAD.join('\t') + '\n' + mine.join('\n') + '\n');
      console.log('記録 … reports/' + path.basename(OUT));
      summarizeFile(OUT);
    });
  });
}
