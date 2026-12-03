// 雲で：役牌の対子（1組・2組）／悪い配牌（孤立した么九牌が多い）の「相手あり」の測り・橋の枠 四百八十一（棚 #35 の ④⑤）。reports/chanta-ipeko-pinfu-aite-20261124.js の型を二件へ広げた写し。
//   ＊majiang-core の一局戦。子の一席（1〜3をでたらめ）に作り配牌を積み、その席だけ腕を替える。他三席は @kobalab/majiang-ai のまま。
//   ＊同じ作り配牌・同じ山を、その席の打ち手だけ替えて打つ（腕）。山は種つきで自分で並べる（同じ枠・同じ周・同じ本なら全腕で同じ山・同じ席）。
//   ＊件は --only yakuhai|warui で別々に回せる（既定は二件とも）。記録は件ごとに別ファイル reports/cloud-<件>-aite-<刻>.tsv。
//   ＊本体（koushu-handan.html）・核・analyze() には触らない。この台本は reports/ に置く（scratchpad/jobs に置くと雲の自動走りが起きるため）。
//
//   ■ 件 yakuhai（役牌の対子 1組／2組）  形の和了＝役牌（翻牌 白・發・中）が付いた和了
//     腕：push＝役牌の対子を残し、出たら必ずポン。役牌が刻子になった後は向聴が進む鳴き（ポン・チー）も鳴いて速さを取る（喰いタンと同じ速攻・ダマ）
//         pushM＝役牌の対子は残すが鳴かない（門前のみ・聴牌したら立直）
//         base＝機械の普通打ち（majiang-ai そのまま）
//     枠：yh1＝三元牌（白・發・中のどれか・でたらめ）の対子1組／yh2＝別々の三元牌の対子2組。残りは三元牌以外の牌（でたらめ）。
//     風牌は見ない決め（前の台本と同じ）：役牌として数えるのは三元牌だけ。風牌は残りの牌にたまたま混ざるだけで、対子になっても特別に扱わない。
//     push・pushM の捨て：役牌の対子・刻子（三元牌が手に2〜3枚）は切らない → 向聴 → 受け入れ（向聴が進む牌の残り枚数）が多い → 残りの少ない牌。
//     push の鳴き：三元牌が手に2枚ちょうどの時、その牌が出たら必ずポン（向聴は見ない）。それ以外の鳴きは「役牌が刻子になった後（鳴いた刻子か手の中の暗刻）」で、向聴が進む時だけ。
//       役が決まる前の鳴き（後付け）はしない。槓しない・九種九牌は流さない。push は門前のまま聴牌しても立直しない（ダマ）。
//
//   ■ 件 warui（悪い配牌：孤立した字牌・端牌が多い）  形の和了は見ない（欄は空）
//     腕：fold＝最初から守る（鳴かない・槓しない・立直しない）。他家の立直が入る前は、危ない牌（真ん中の数牌）から先に切って、字牌・端牌・通った牌を抱える。
//              立直が入った後は、立直者に一番危険の低い牌を切る（同じなら他家にも安い牌）。危険の物差しは majiang-ai の suan_weixian（現物0・字牌は残り枚数・数牌は筋と残り）。
//         push＝ふつうに手を進める（孤立した么九牌から先に切る → 向聴 → 受け入れが多い → 残りの少ない牌）。鳴かない（門前）・聴牌したら立直・他家の立直を見ても降りない。
//         base＝機械の普通打ち（majiang-ai そのまま。機械は自分で押し引きも鳴きもする）
//     枠：wr5＝孤立した么九牌が5枚／wr7＝7枚。么九牌は 1m 9m 1p 9p 1s 9s と字牌7種の13種から、別々の種類をでたらめに選ぶ（同じ牌を2枚入れない）。
//       残りの牌は 2〜8 の数牌で、選んだ端牌にくっつく牌（1 なら同色の 2・3／9 なら同色の 7・8）は入れない。
//     孤立の見方（push の捨てでも同じ）：字牌は手に1枚きり／1 は同色の 1 がもう無く 2・3 も無い／9 は同色の 9 がもう無く 7・8 も無い。
//
//   記録の欄は前の台本と同じ並びに、流局の名と流局の時の聴牌（1＝聴牌・0＝不聴）を足した。
//   使い方：node reports/yakuhai-warui-aite-20261203.js [--only yakuhai]   … 雲（4本並列・WORK_S 秒で自分から止まる・既定 1230）
//           node reports/yakuhai-warui-aite-20261203.js --local 1 [--only yakuhai]  … 手元の極小の試し（各枠一周。KEEP=1 で記録を一時置き場へ写して残す）
//           node reports/yakuhai-warui-aite-20261203.js --summarize <tsv>          … 記録の集計（markdown の表）
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execSync, spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const WORK_MS = Number(process.env.WORK_S || 1230) * 1000, KILL_MS = WORK_MS + 90000, NWORK = 4;
const HEAD = ['本', '周', '枠', '腕', '席', '配牌', '結果', '役満', '形和了', '和了型', '役名', '放銃先リーチ', '受リーチ', '点棒', '巡目', '打数', '流局名', '流局聴牌', '件'];

const FAM = {
  yakuhai: { label: '役牌の対子', arms: ['push', 'pushM', 'base'], shapes: ['翻牌 白', '翻牌 發', '翻牌 中'], shapeLabel: '役牌（白・發・中）入りの和了',
    diffs: [['push', 'base'], ['pushM', 'base'], ['push', 'pushM']],
    frames: [{ id: 'yh1', pair: 1 }, { id: 'yh2', pair: 2 }] },
  warui: { label: '悪い配牌（孤立した么九牌が多い）', arms: ['fold', 'push', 'base'], shapes: [], shapeLabel: '',
    diffs: [['fold', 'base'], ['push', 'base'], ['fold', 'push']],
    frames: [{ id: 'wr5', n: 5 }, { id: 'wr7', n: 7 }] }
};
const FAMS = Object.keys(FAM);
const numOf = p => +p[1] || 5;
const isYao = p => p[0] === 'z' || numOf(p) === 1 || numOf(p) === 9;
const isSangen = p => p[0] === 'z' && numOf(p) >= 5;
const YAO_KINDS = ['m1', 'm9', 'p1', 'p9', 's1', 's9', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7'];

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffle(a, rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
function cmpKey(a, b) { let c = 0; for (let i = 0; i < a.length && !c; i++) { c = a[i] - b[i]; } return c; }

function makeTable() {
  const Majiang = require('@kobalab/majiang-core');
  const AI = require('@kobalab/majiang-ai');
  const rule = Majiang.rule({ '場数': 0 });

  /* 作り配牌と山：pop の順に 席0の13・席1の13・席2の13・席3の13・残り。 */
  function buildShan(fam, frame, t, rnd) {
    const shan = new Majiang.Shan(rule);
    const pool = shuffle(shan._pai.slice().sort(), rnd);
    const takeIf = f => { const i = pool.findIndex(f); if (i < 0) { throw new Error('牌が足りない'); } return pool.splice(i, 1)[0]; };
    const hand = [], meta = {};
    const fill = f => { const op = pool.filter(f); for (let i = 0; hand.length < 13; i++) { const p = op[i]; if (!p) { throw new Error('残りが足りない'); } pool.splice(pool.indexOf(p), 1); hand.push(p); } };
    if (fam === 'yakuhai') {
      const kinds = shuffle([5, 6, 7], rnd);
      meta.yk = kinds.slice(0, frame.pair);
      meta.yk.forEach(n => { for (let c = 0; c < 2; c++) { hand.push(takeIf(p => p === 'z' + n)); } });
      fill(p => !isSangen(p));
    } else {
      const yk = shuffle(YAO_KINDS.slice(), rnd).slice(0, frame.n);
      meta.yk = yk;
      yk.forEach(k => hand.push(takeIf(p => p === k)));
      const near = p => yk.some(k => k[0] !== 'z' && k[0] === p[0] && Math.abs(numOf(p) - (+k[1])) <= 2);
      fill(p => !isYao(p) && !near(p));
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

  class YwAI extends AI {
    constructor(ctx) { super(); this._ctx = ctx; this._on = false; }
    qipai(qipai) { super.qipai(qipai); this._on = (this._ctx.arm !== 'base') && this._ctx.t === this._menfeng; }
    /* 役牌（三元牌）が刻子になったか（鳴いた刻子か、手の中の暗刻） */
    _yakuDone(sp) { return sp._fulou.some(m => /^z[567]/.test(m)) || [5, 6, 7].some(n => sp._bingpai.z[n] >= 3); }
    /* 孤立した么九牌か */
    _iso(p, bp) {
      if (!isYao(p)) { return false; }
      const s = p[0], n = numOf(p), c = bp[s];
      if (c[n] !== 1) { return false; }
      if (s === 'z') { return true; }
      return n === 1 ? !(c[2] || c[3]) : !(c[7] || c[8]);
    }
    /* 受け入れ：向聴が進む牌の、見えていない残り枚数の合計 */
    _uke(sp2) {
      const tp = Majiang.Util.tingpai(sp2) || [];
      let u = 0;
      tp.forEach(k => { u += Math.max(0, this._suanpai._paishu[k[0]][+k[1]]); });
      return u;
    }
    /* どの他家にも当てはめた危険の物差し（立直の有無を問わない・三人のうち一番高い値） */
    _gen(p, bp) {
      let m = 0;
      for (let l = 0; l < 4; l++) {
        if (l === this._menfeng) { continue; }
        m = Math.max(m, this._suanpai.suan_weixian(p[0] + numOf(p), l, bp[p[0]][numOf(p)]));
      }
      return m;
    }
    /* 先の鍵で絞り、同じなら後の鍵で決める（後の鍵は絞った候補にだけ計算する） */
    _pick(list, pre, post) {
      let cands = [], bk = null;
      list.forEach(p => { const k = pre(p), c = bk ? cmpKey(k, bk) : -1; if (c < 0) { bk = k; cands = [p]; } else if (c === 0) { cands.push(p); } });
      if (cands.length <= 1) { return cands[0] || null; }
      let best = null; bk = null;
      cands.forEach(p => { const k = post(p); if (!bk || cmpKey(k, bk) < 0) { bk = k; best = p; } });
      return best;
    }
    select_gang(info) { return this._on ? undefined : super.select_gang(info); }
    select_pingju() { return this._on ? false : super.select_pingju(); }
    select_lizhi(p) { if (this._on && this._ctx.arm === 'fold') { return false; } return super.select_lizhi(p); }
    select_fulou(dapai, info) {
      if (!this._on) { return super.select_fulou(dapai, info); }
      const c = this._ctx;
      if (c.fam !== 'yakuhai' || c.arm !== 'push') { return undefined; }
      const d = ['', '+', '=', '-'][(4 + this._model.lunban - this._menfeng) % 4];
      const p = dapai.p.slice(0, 2) + d;
      const sp0 = this.shoupai;
      const peng = this.get_peng_mianzi(sp0, p) || [], chi = this.get_chi_mianzi(sp0, p) || [];
      if (isSangen(dapai.p) && sp0._bingpai.z[numOf(dapai.p)] === 2 && peng.length) { return peng[0]; }
      if (!this._yakuDone(sp0)) { return undefined; }
      const xt = Majiang.Util.xiangting(sp0);
      let best = null, bx = xt;
      peng.concat(chi).forEach(m => {
        const x = Majiang.Util.xiangting(sp0.clone().fulou(m));
        if (x < bx) { bx = x; best = m; }
      });
      return best || undefined;
    }
    select_dapai(info) {
      if (!this._on) { return super.select_dapai(info); }
      const c = this._ctx, sp = this.shoupai, bp = sp._bingpai, list = this.get_dapai(sp);
      if (!list || !list.length) { return super.select_dapai(info); }
      const xts = {};
      const xt = p => (p in xts) ? xts[p] : (xts[p] = Majiang.Util.xiangting(sp.clone().dapai(p)));
      const cnt = p => bp[p[0]][numOf(p)], un = p => this._suanpai._paishu[p[0]][numOf(p)];
      const uke = p => this._uke(sp.clone().dapai(p));
      let best = null;
      if (c.fam === 'warui' && c.arm === 'fold') {
        const wx = this._suanpai.suan_weixian_all(bp);
        if (wx) { best = this._pick(list, p => [wx(p), this._gen(p, bp)], p => [xt(p), un(p)]); }
        else { best = this._pick(list, p => [-this._gen(p, bp)], p => [xt(p), un(p)]); }
        return best || super.select_dapai(info);
      }
      if (c.fam === 'yakuhai') {
        best = this._pick(list, p => [(isSangen(p) && cnt(p) >= 2 && cnt(p) <= 3) ? 1 : 0, xt(p)], p => [-uke(p), un(p)]);
        if (best && c.arm === 'pushM' && sp.menqian && xt(best) === 0 && this.select_lizhi(best)) { return best + '*'; }
        return best || super.select_dapai(info);
      }
      best = this._pick(list, p => [this._iso(p, bp) ? 0 : 1, xt(p)], p => [-uke(p), un(p)]);
      if (best && sp.menqian && xt(best) === 0 && this.select_lizhi(best)) { return best + '*'; }
      return best || super.select_dapai(info);
    }
  }

  function playOne(part, j, fam, frame, arm, seed) {
    const rnd = mulberry32(seed);
    const t = 1 + Math.floor(rnd() * 3);
    const built = buildShan(fam, frame, t, rnd);
    const ctx = { t: t, arm: arm, fam: fam, frame: frame, meta: built.meta };
    class G extends Majiang.Game { qipai(shan) { if (this._aiteUsed) { return super.qipai(); } this._aiteUsed = true; return super.qipai(built.shan); } }
    let paipu = null;
    const players = [0, 1, 2, 3].map(() => new YwAI(ctx));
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
    let res = '無関係', yaku = '', shape = '', type = '', names = '', toR = '', pts = 0, pjName = '', pjTen = '';
    if (hules.length) {
      const won = hules.filter(h => h.l === t), dealt = hules.filter(h => typeof h.baojia === 'number' && h.baojia === t);
      if (won.length) {
        const h = won[0]; res = '和了'; yaku = h.damanguan ? 1 : 0; type = (typeof h.baojia === 'number') ? 'ロン' : 'ツモ';
        const hn = (h.hupai || []).map(x => x.name); names = hn.join('+');
        if (FAM[fam].shapes.length) { shape = hn.some(x => FAM[fam].shapes.indexOf(x) >= 0) ? 1 : 0; }
      }
      else if (dealt.length) { res = '放銃'; toR = dealt.some(h => riichi[h.l]) ? 1 : 0; }
      else if (hules.some(h => typeof h.baojia !== 'number')) { res = '被ツモ'; }
      hules.forEach(h => { pts += (h.fenpei && h.fenpei[t]) || 0; });
    } else if (pingju) {
      res = '流局'; pts = (pingju.fenpei && pingju.fenpei[t]) || 0; pjName = pingju.name || '';
      if (pjName === '荒牌平局' || pjName === '流し満貫') { pjTen = (pingju.shoupai && pingju.shoupai[t]) ? 1 : 0; }
    }
    let ro = 0; for (let l = 0; l < 4; l++) { if (l !== t && riichi[l]) { ro = 1; } }
    return [part, j, frame.id, arm, t, built.hand.join(''), res, yaku, shape, type, names, toR, ro, pts, Math.ceil(z / 4), nd, pjName, pjTen, fam];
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
        const seed = 100003 * part + 7919 * j + 31 * f + 20261203 + 9999991 * (FAMS.indexOf(fam) + 1) + 1000003 * Number(process.env.SEED_OFF || 0);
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
  const P = s => console.log(s), F = FAM[fam], hasShape = F.shapes.length > 0;
  P(''); P('## ' + F.label + '：' + title); P('');
  P('| 枠 | 腕 | 局 | 和了（全部） |' + (hasShape ? ' ' + F.shapeLabel + ' |' : '') + ' 役満和了 | 放銃 | （立直者へ） | 被ツモ | 流局 | （流局で聴牌） | 平均点棒（±標準誤差×1.96） | 立直が入った局 | 巡目の平均 |');
  P('|---|---|---|---|' + (hasShape ? '---|' : '') + '---|---|---|---|---|---|---|---|---|');
  F.frames.forEach(f => F.arms.forEach(a => {
    const xs = rows.filter(r => r['枠'] === f.id && r['腕'] === a), n = xs.length;
    const wn = xs.filter(r => r['結果'] === '和了'), dl = xs.filter(r => r['結果'] === '放銃'), pj = xs.filter(r => r['結果'] === '流局');
    const ps = xs.map(r => num(r['点棒']));
    P('| ' + f.id + ' | ' + a + ' | ' + n + ' | ' + pc(wn.length, n) + ' ' + ci(wn.length, n) + ' |' + (hasShape ? ' ' + pc(wn.filter(r => r['形和了'] === '1').length, n) + ' |' : '') + ' ' + pc(wn.filter(r => r['役満'] === '1').length, n)
      + ' | ' + pc(dl.length, n) + ' ' + ci(dl.length, n) + ' | ' + pc(dl.filter(r => r['放銃先リーチ'] === '1').length, n) + ' | ' + pc(xs.filter(r => r['結果'] === '被ツモ').length, n)
      + ' | ' + pc(pj.length, n) + ' | ' + pc(pj.filter(r => r['流局聴牌'] === '1').length, n) + ' | ' + mean(ps).toFixed(0) + ' ±' + (1.96 * se(ps)).toFixed(0) + ' | ' + pc(xs.filter(r => r['受リーチ'] === '1').length, n) + ' | ' + mean(xs.map(r => num(r['巡目']))).toFixed(1) + ' |');
  }));
  F.diffs.forEach(d => {
    const arm = d[0], ref = d[1];
    P(''); P('### 同じ山どうしの差（' + arm + ' − ' + ref + '・同じ枠・同じ周・同じ本）');
    P(''); P('| 枠 | 組 | 和了率の差 |' + (hasShape ? ' ' + F.shapeLabel + 'の率の差 |' : '') + ' 点棒の差（平均±標準誤差×1.96） | 放銃率の差 | 流局率の差 |'); P('|---|---|---|' + (hasShape ? '---|' : '') + '---|---|---|');
    F.frames.forEach(f => {
      const idx = {};
      rows.filter(r => r['枠'] === f.id).forEach(r => { const k = r['本'] + '-' + r['周']; (idx[k] = idx[k] || {})[r['腕']] = r; });
      const pairs = Object.keys(idx).map(k => idx[k]).filter(o => o[arm] && o[ref]);
      const W = r => r['結果'] === '和了' ? 1 : 0, S = r => (r['結果'] === '和了' && r['形和了'] === '1') ? 1 : 0, D = r => r['結果'] === '放銃' ? 1 : 0, J = r => r['結果'] === '流局' ? 1 : 0;
      const df = g => pairs.map(o => g(o[arm]) - g(o[ref]));
      const pt = xs => (mean(xs) * 100).toFixed(1) + 'pt ±' + (196 * se(xs)).toFixed(1);
      const dp = df(r => num(r['点棒']));
      P('| ' + f.id + ' | ' + pairs.length + ' | ' + pt(df(W)) + ' |' + (hasShape ? ' ' + pt(df(S)) + ' |' : '') + ' ' + mean(dp).toFixed(0) + ' ±' + (1.96 * se(dp)).toFixed(0) + ' | ' + pt(df(D)) + ' | ' + pt(df(J)) + ' |');
    });
  });
  P('');
  if (fam === 'yakuhai') { P('＊読み方の注意：機械打ち（base）は聴牌即立直で、鳴きも押し引きも機械が自分で決める。push はダマ（役牌の対子は出たら必ずポン・役牌が刻子になった後だけ他も鳴く・門前のまま聴牌しても立直しない）。pushM は鳴かず、聴牌したら立直。役牌として数えるのは三元牌だけ（風牌は見ない決め）。作り配牌を積むので他家の配牌からその牌が減る。差は同じ山どうしの欄で読む。'); }
  else { P('＊読み方の注意：機械打ち（base）は聴牌即立直で、鳴きも押し引きも機械が自分で決める。fold は最初から守る（鳴かない・立直しない・立直の前は危ない牌から先に切って安全な牌を抱える・立直の後は一番安い牌）。push は門前で手を進め、聴牌したら立直・降りない・鳴かない。枠の残りの牌は 2〜8 の数牌で、選んだ端牌の隣（2つ先まで）は入れていない。差は同じ山どうしの欄で読む。'); }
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-yw-'));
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
  if (process.env.KEEP) { const keep = path.join(os.tmpdir(), 'koushu-yw-keep-' + useFams.join('-') + '.tsv'); fs.copyFileSync(f, keep); console.log('記録を残した … ' + keep); }
  fs.rmSync(dir, { recursive: true, force: true });
} else {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  if (!fs.existsSync(path.join(ROOT, 'node_modules', '@kobalab'))) { execSync('npm ci --no-audit --no-fund', { cwd: ROOT, stdio: 'inherit', timeout: 180000, killSignal: 'SIGKILL' }); }
  console.log('相手あり測り（' + useFams.join('・') + '）を ' + NWORK + '本並べて回す（一本 ' + WORK_MS / 1000 + '秒で自分から止まる）');
  const t0 = Date.now(), files = [], runs = [];
  for (let k = 0; k < NWORK; k++) {
    const f = path.join(os.tmpdir(), 'koushu-yw-' + useFams.join('-') + '-part-' + k + '.tsv');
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
