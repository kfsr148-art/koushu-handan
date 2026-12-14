#!/usr/bin/env node
/* ============================================================
   tools/w729-push-fold.js — 枠 729 の A（717 の甲・段 1／段 2）：配牌ごとの「押し」と「完全オリ」の打ち比べ
   ============================================================
   ＊何を出すか：同じ山（種つきで作った山）を二度打ち、一つの席の点の差を出す。
       押し … 四席とも @kobalab/majiang-ai（MIT）のまま打つ（押し引きは majiang-ai 自身が決める＝今の「攻め」の打ち方）。
       オリ … その席だけ「完全オリ」の打ち手に替えて、同じ山をもう一度打つ。残り三席は押しの時と同じ majiang-ai。
       差   … 押しの点 − オリの点（その席・その局の点の増減。差 > 0 なら攻めが正解、< 0 なら守りが正解、0 は数えない）。
   ＊完全オリの打ち手（センコの決め）：和了を宣言しない（ツモもロンも槍槓もしない）・鳴かない・槓しない・立直しない・九種九牌も流さない。
       切るのは「一番安全な牌」だけ：他家の立直があれば majiang-ai の suan_weixian_all（立直者に対する危険度）が最小の牌、
       立直が無い間は同じ suan_weixian を他家三人ぶん並べた最大（誰が聴牌していても当たりにくい牌）が最小の牌。
       同じ危険度なら手の並び（get_dapai の順）で先の牌。流局の時の聴牌は約束どおり自動で開く（ノーテン宣言なしの決まり）。流し満貫も決まりどおり。
   ＊席は全席を混ぜる：一つの山で押しを一度、各席のオリを一度ずつ打つ（一山＝4手）。手の番号 i は「山 w = floor(i/4)・席 l = i%4」。
       起家は 0 で固定・一局戦・連荘なし・延長なし（東1局だけ）。席 0 が親。
   ＊点：その局の終わりの持ち点 − 25000（局の終わりの持ち点を jieju の直前で取る＝立直棒の支払い込み・一局戦の終わりの供託の上乗せは除く）。
   ＊analyze の判定は core-probe.js 越し（本体 koushu-handan.html の字面を読むだけ・書き替えない）。風は東・東・ドラ 0 で当てる
     （v1523 の重みを測った時と同じ当て方。w729-refit.js も同じ当て方で当て直す）。
   ＊乱数：山は種（--seed と山の番号）で決まる。打ち手の中に乱数は無い（majiang-ai は乱数を使わない）ので、同じ手の番号は何度回しても同じ結果。

   使い方
     node tools/w729-push-fold.js --count 5                    … 手元の小さい試し（5手＝山2つ・押し2局＋オリ5局）
     node tools/w729-push-fold.js --start 0 --count 500         … 手 0〜499 を回す
     node tools/w729-push-fold.js --start 0 --count 500 --out out/part-0.tsv --max-sec 3000
       --seed N     山の種の元（既定 729）
       --out FILE   書き出し先（既定 reports/w729-pf-<start>-<count>.tsv）。一手ずつ書き足す（落ちても途中まで残る）
       --max-sec S  S 秒を越えたら次の山へ入らずに止める（雲の上限の手前で自分から止める）
   依存：@kobalab/majiang-core・@kobalab/majiang-ai（repo の package.json に版が固定してある。雲では npm ci で入れる）。
   ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

function need(name) {
  try { return require(name); }
  catch (e) { console.error('依存が無い: ' + name + '（npm ci を先に）'); process.exit(2); }
}
const Majiang = need('@kobalab/majiang-core');
const AI = need('@kobalab/majiang-ai');
const { makeAnalyze, parseHand } = require(path.join(ROOT, 'core-probe.js'));
const { toProbeHand, outcomeOf } = require(path.join(ROOT, 'core-battle.js'));

/* ---------- 引数 ---------- */
const argv = process.argv.slice(2);
function opt(name, def) { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : def; }
const START = Math.max(0, Number(opt('--start', 0)) || 0);
const COUNT = Math.max(1, Number(opt('--count', 5)) || 5);
const SEED = Number(opt('--seed', 729)) || 729;
const MAX_SEC = Number(opt('--max-sec', 0)) || 0;
const OUT = path.resolve(opt('--out', path.join(ROOT, 'reports', 'w729-pf-' + START + '-' + COUNT + '.tsv')));

const HEAD = ['手', '局', '席', '親', '配牌', 'verdict', 'borderline', 'goodShapes', 'shapeNeeded', 'baseShanten',
  '押し点', 'オリ点', '差', '押し結果', 'オリ結果', '押し立直', '押し巡目', 'オリ巡目', 'オリ聴牌', '種', '秒'];

/* ---------- 種つきの乱数（mulberry32） ---------- */
function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function wallSeed(w) { return ((SEED * 1000003) ^ (w * 2654435761)) >>> 0; }

const RULE = Majiang.rule({ '場数': 0, '連荘方式': 0, '延長戦方式': 0 });   /* 一局戦・連荘なし・延長なし＝東1局だけ */

/* 山 w を作る。Math.random を種つきに差し替えて Majiang.Shan を作るので、何度作っても同じ並び。 */
function shanFor(w) {
  const keep = Math.random;
  Math.random = rng(wallSeed(w));
  try { return new Majiang.Shan(RULE); }
  finally { Math.random = keep; }
}

/* 同じ山・起家 0 で打つ卓。局の終わりの持ち点を jieju の直前で控える。 */
class FixedGame extends Majiang.Game {
  constructor(players, cb, w) { super(players, cb, RULE, 'w729'); this._w = w; this._endDefen = null; this._dealt = false; }
  kaiju() { return super.kaiju(0); }
  /* 二局目へ進もうとしたら（一局戦でも親の聴牌などで続く事がある）そこで終局にする。打つのは東1局だけ。 */
  qipai() {
    if (this._dealt) { return this.jieju(); }
    this._dealt = true;
    return super.qipai(shanFor(this._w));
  }
  jieju() { if (!this._endDefen) { this._endDefen = this._model.defen.slice(); } return super.jieju(); }
}

/* 打ち手。foldSeat（門風＝起家0なので席と同じ）の席だけ完全オリ。-1 なら全員 majiang-ai のまま。 */
class Player extends AI {
  constructor(foldSeat) { super(); this._foldSeat = foldSeat; this._fold = false; }
  qipai(qipai) { super.qipai(qipai); this._fold = (this._menfeng === this._foldSeat); }
  action_zimo(zimo, gangzimo) {
    if (!this._fold) { return super.action_zimo(zimo, gangzimo); }
    if (zimo.l !== this._menfeng) { return this._callback(); }
    this._callback({ dapai: this.foldDapai() });   /* 和了も九種九牌も槓も言わず、切るだけ */
  }
  action_dapai(dapai) {
    if (!this._fold) { return super.action_dapai(dapai); }
    this._callback();                              /* ロンも鳴きもしない */
  }
  action_fulou(fulou) {
    if (!this._fold) { return super.action_fulou(fulou); }
    if (fulou.l !== this._menfeng) { return this._callback(); }
    if (fulou.m.match(/^[mpsz]\d{4}/)) { return this._callback(); }
    this._callback({ dapai: this.foldDapai() });   /* 鳴かないので来ない筈 */
  }
  action_gang(gang) {
    if (!this._fold) { return super.action_gang(gang); }
    this._callback();                              /* 槍槓もしない */
  }
  /* 立直が無い間の危険度：suan_weixian_all と同じ数え方を、立直の有無を問わず他家三人に当てた最大。 */
  weixianAny(bingpai) {
    const sp = this._suanpai, me = this._menfeng, all = {};
    for (let l = 0; l < 4; l++) {
      if (l === me) { continue; }
      const w = {}; let sum = 0;
      for (const s of ['m', 'p', 's', 'z']) {
        for (let n = 1; n < sp._paishu[s].length; n++) { w[s + n] = sp.suan_weixian(s + n, l, bingpai[s][n]); sum += w[s + n]; }
      }
      for (const p of Object.keys(w)) {
        const v = w[p] / (sum || 1) * 100 * (l === 0 ? 1.50 : 1);
        all[p] = Math.max(all[p] || 0, v);
      }
    }
    return p => all[p[0] + (+p[1] || 5)];
  }
  foldDapai() {
    const bp = this.shoupai._bingpai;
    const wx = this._suanpai.suan_weixian_all(bp) || this.weixianAny(bp);
    let best = null, min = Infinity;
    for (const p of this.get_dapai(this.shoupai)) {
      const v = wx(p);
      if (v < min) { min = v; best = p; }
    }
    return best || this.get_dapai(this.shoupai)[0];
  }
}

/* 一局打って、局の記録・控えた持ち点を返す。 */
function play(w, foldSeat) {
  let paipu = null;
  const players = [0, 1, 2, 3].map(() => new Player(foldSeat));
  const game = new FixedGame(players, p => { paipu = p; }, w);
  game.speed = 0;
  game.stop = null;
  game.do_sync();
  if (!paipu || !paipu.log || !paipu.log.length) { throw new Error('牌譜が無い（山 ' + w + '）'); }
  const kyoku = paipu.log[0];
  const end = kyoku[kyoku.length - 1] || {};
  const defen = game._endDefen || paipu.defen;
  return { kyoku, end, defen };
}
function junme(kyoku, seat) {
  let z = 0;
  kyoku.forEach(e => { if (e && e.zimo && e.zimo.l === seat) { z++; } });
  return z;
}
function riichiOf(kyoku, seat) {
  return kyoku.some(e => e && e.dapai && e.dapai.l === seat && /\*$/.test(e.dapai.p)) ? 1 : 0;
}
function tenpaiAtPingju(end, seat) {
  return (end.pingju && end.pingju.shoupai && end.pingju.shoupai[seat]) ? 1 : 0;
}

function main() {
  const analyze = makeAnalyze();
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  if (!fs.existsSync(OUT) || fs.statSync(OUT).size === 0) { fs.writeFileSync(OUT, HEAD.join('\t') + '\n'); }
  const done = new Set();
  fs.readFileSync(OUT, 'utf8').split(/\r?\n/).slice(1).forEach(l => { const c = l.split('\t'); if (c.length === HEAD.length) { done.add(Number(c[0])); } });

  const end = START + COUNT;
  const t0 = Date.now(); let lastLog = t0, rows = 0, games = 0, fails = 0, cut = false;
  console.error('w729 押しとオリの打ち比べ：手 ' + START + '〜' + (end - 1) + '（' + COUNT + '手）・種 ' + SEED + '・書き出し ' + OUT + (done.size ? '・続きから（済み ' + done.size + '手）' : ''));
  for (let w = Math.floor(START / 4); w * 4 < end; w++) {
    if (MAX_SEC && (Date.now() - t0) / 1000 > MAX_SEC) { cut = true; break; }
    const seats = [0, 1, 2, 3].filter(l => { const i = w * 4 + l; return i >= START && i < end && !done.has(i); });
    if (!seats.length) { continue; }
    let push;
    const tp = Date.now();
    try { push = play(w, -1); games++; } catch (e) { fails++; console.error('押しの局が落ちた 山 ' + w + '：' + e.message); continue; }
    const pushSec = (Date.now() - tp) / 1000;
    const qipai = push.kyoku[0].qipai;
    for (const l of seats) {
      const i = w * 4 + l;
      const tf = Date.now();
      let fold;
      try { fold = play(w, l); games++; } catch (e) { fails++; console.error('オリの局が落ちた 山 ' + w + ' 席 ' + l + '：' + e.message); continue; }
      const hand = toProbeHand(qipai.shoupai[l]);
      let a = {};
      try { a = analyze(parseHand(hand), 'E', 'E', 0) || {}; } catch (e) { a = {}; }
      const pp = push.defen[l] - 25000, fp = fold.defen[l] - 25000;
      const b = v => (v === true ? 1 : v === false ? 0 : (v === undefined ? '' : v));
      const cells = [i, w, l, (l === 0 ? 1 : 0), hand, b(a.verdict), b(a.borderline), b(a.goodShapes), b(a.shapeNeeded), b(a.baseShanten),
        pp, fp, pp - fp, outcomeOf(push.end, l), outcomeOf(fold.end, l), riichiOf(push.kyoku, l),
        junme(push.kyoku, l), junme(fold.kyoku, l), tenpaiAtPingju(fold.end, l), wallSeed(w),
        (pushSec / seats.length + (Date.now() - tf) / 1000).toFixed(2)];
      fs.appendFileSync(OUT, cells.join('\t') + '\n');
      rows++;
    }
    if (Date.now() - lastLog > 60000) {
      lastLog = Date.now();
      const el = (Date.now() - t0) / 1000;
      console.error('  途中 ' + rows + '手／局 ' + games + '／' + el.toFixed(0) + '秒（一手 ' + (el / Math.max(1, rows)).toFixed(2) + '秒）');
    }
  }
  const el = (Date.now() - t0) / 1000;
  console.error('終わり：書いた ' + rows + '手・打った局 ' + games + '・落ちた局 ' + fails + '・' + el.toFixed(1) + '秒（一手 ' + (el / Math.max(1, rows)).toFixed(2) + '秒・一局 ' + (el / Math.max(1, games)).toFixed(2) + '秒）' + (cut ? '・上限 ' + MAX_SEC + '秒で止めた' : ''));
  if (!rows && !done.size) { process.exit(1); }
}

if (require.main === module) { main(); }
module.exports = { HEAD, shanFor, Player, FixedGame };
