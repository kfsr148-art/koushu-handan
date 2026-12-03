// 雲で：小三元・大三元の「相手あり」の測り（その二）・橋の枠 四百八十三（棚 #25）。reports/yakuhai-warui-aite-20261203.js の型を三元牌（白・發・中）の枠へ当てた写し。
//   ＊majiang-core の一局戦。子の一席（1〜3をでたらめ）に作り配牌を積み、その席だけ腕を替える。他三席は @kobalab/majiang-ai のまま。
//   ＊同じ作り配牌・同じ山を、その席の打ち手だけ替えて打つ（腕）。山は種つきで自分で並べる（同じ枠・同じ周・同じ本なら全腕で同じ山・同じ席）。
//   ＊件は sangen の一件だけ（--only sangen を付けても付けなくても同じ）。記録は reports/cloud-sangen-aite-<刻>.tsv。
//   ＊本体（koushu-handan.html）・核・analyze() には触らない。この台本は reports/ に置く（scratchpad/jobs に置くと雲の自動走りが起きるため）。
//
//   ■ 前の測りとの違い（前＝橋の枠 二百五十六・reports/tanyao-sanshoku-sangen-aite-20261124.js の件 sangen。記録 reports/cloud-sangen-aite-20261124-101504.tsv・表 reports/y1124-sangen-table.md）
//     前に測ってあって、ここでは測り直さない物：
//       枠 p1（対子1組だけ）・t1（刻子1つだけ）・t2（刻子2つだけ）／腕 pushR（鳴く腕が、門前のまま聴牌した時だけ立直）。
//     ここで新しく測る物：
//       ① 腕 push の捨てを「三元牌は向聴より先に守る」に替えた。前の push は 向聴 → 対子以上の三元牌を残す の順で、
//          向聴が同じ時にだけ三元牌を残し、1枚きりの三元牌は守らなかった（小三元・大三元に決め切っていなかった）。
//       ② 腕 pushM（三元牌は全部残すが鳴かない・聴牌したら立直）。前は鳴かない腕が無かった。
//       ③ 枠 sg2p1a（対子2組＋三つ目の三元牌が1枚）。前は無かった。
//       ④ 欄：三元（小＝小三元／大＝大三元）・流局名・流局聴牌。集計：小三元と大三元を分けた率・点棒の±・同じ山の push − pushM の差。
//     枠 sg2p・sg1t1p・sg1t2p・sg2t1p は、配牌の三元牌の形が前の p2・t1p1・t1p2・t2p1 と同じ。腕が違うので、同じ山で base ごと打ち直す
//       （種が違うので前の記録とは山が別。前の記録と行を足し合わせない。前の記録は欄が違うので、この台本の --summarize では読めない）。
//
//   ■ 件 sangen（小三元・大三元）  形の和了＝小三元か大三元が付いた和了（欄「形和了」＝1。欄「三元」に 小／大）
//     腕：push＝小三元・大三元に決める。三元牌は全部残す・三元牌の対子は出たら必ずポン・他の鳴き（ポン・チー）は向聴が進む時だけ・立直しない（ダマ）
//         pushM＝三元牌は全部残すが鳴かない（門前のみ）・聴牌したら立直
//         base＝機械の普通打ち（majiang-ai そのまま。機械は自分で鳴きも押し引きも立直もする）
//     枠（配牌の三元牌の形。三元牌の種類はでたらめ。残りは三元牌以外の牌をでたらめに）：
//       sg2p＝対子2組（残り9枚）／sg2p1a＝対子2組＋三つ目の三元牌が1枚（残り8枚）／sg1t1p＝刻子1＋対子1（残り8枚）
//       sg1t2p＝刻子1＋対子2組（大三元の一歩手前・残り6枚）／sg2t1p＝刻子2＋対子1（小三元の形が配牌で出来ている・大三元が近い・残り5枚）
//     push・pushM の捨て：守る三元牌は切らない → 向聴 → 受け入れ（向聴が進む牌の残り枚数）が多い → 残りの少ない牌。
//       守る三元牌＝手にある三元牌の全部（1枚きりも含む）。ただし次の三つは守らない（持ち続けても形にならず、和了れなくなるため）：
//         イ：もうポンした種類の4枚目（加槓しない決めなので使い道が無い）／ロ：手に4枚ある種類（暗槓しない決めなので1枚は余る）
//         ハ：手に1枚きりで、残りが1枚も見えていない所に無い種類（対子にもなれない）。
//     push の鳴き：三元牌が手に2枚ちょうどの時、その牌が出たら必ずポン（向聴は見ない・聴牌が崩れても鳴く）。手に3枚ある種類の4枚目は鳴かない（大明槓もしない）。
//       三元牌以外は、鳴いて向聴が進む時だけ（役が決まる前でも鳴く。どの枠も三元牌の塊が二つ以上あり、鳴いた後に片方が雀頭ならもう片方は刻子になるので、役なしの和了形にはならない）。
//     どの腕も和了れる時は和了る（小三元・大三元が付かない和了も取る。機械の決めのまま）。push・pushM は槓しない・九種九牌は流さない。
//     役満の責任払い（大三元の三つ目を鳴かせた人の払い）は majiang-core の決めのまま有り。
//
//   記録の欄は reports/yakuhai-warui-aite-20261203.js と同じ並びに、欄「三元」（小／大／空）を「件」の前へ足した。
//   使い方：node reports/sangen-daisangen-aite-20261203.js [--only sangen]   … 雲（4本並列・WORK_S 秒で自分から止まる・既定 1230）
//           node reports/sangen-daisangen-aite-20261203.js --local 1 [--only sangen]  … 極小の試し（各枠一周。KEEP=1 で記録を一時置き場へ写して残す）
//           node reports/sangen-daisangen-aite-20261203.js --summarize <tsv>          … 記録の集計（markdown の表）
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execSync, spawn } = require('child_process');
const ROOT = path.join(__dirname, '..');
const WORK_MS = Number(process.env.WORK_S || 1230) * 1000, KILL_MS = WORK_MS + 90000, NWORK = 4;
const HEAD = ['本', '周', '枠', '腕', '席', '配牌', '結果', '役満', '形和了', '和了型', '役名', '放銃先リーチ', '受リーチ', '点棒', '巡目', '打数', '流局名', '流局聴牌', '三元', '件'];

const FAM = {
  sangen: { label: '小三元・大三元', arms: ['push', 'pushM', 'base'], shapes: ['小三元', '大三元'], shapeLabel: '形の和了（小三元・大三元）',
    diffs: [['push', 'base'], ['pushM', 'base'], ['push', 'pushM']],
    frames: [{ id: 'sg2p', tri: 0, pair: 2, one: 0 }, { id: 'sg2p1a', tri: 0, pair: 2, one: 1 }, { id: 'sg1t1p', tri: 1, pair: 1, one: 0 },
      { id: 'sg1t2p', tri: 1, pair: 2, one: 0 }, { id: 'sg2t1p', tri: 2, pair: 1, one: 0 }] }
};
const FAMS = Object.keys(FAM);
const numOf = p => +p[1] || 5;
const isSangen = p => p[0] === 'z' && numOf(p) >= 5;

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
    const kinds = shuffle([5, 6, 7], rnd);
    let ki = 0;
    const put = (times, n) => { for (let i = 0; i < times; i++) { const k = kinds[ki++]; for (let c = 0; c < n; c++) { hand.push(takeIf(p => p === 'z' + k)); } } };
    put(frame.tri, 3); put(frame.pair, 2); put(frame.one, 1);
    meta.kinds = kinds.slice(0, ki);
    fill(p => !isSangen(p));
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

  class SgAI extends AI {
    constructor(ctx) { super(); this._ctx = ctx; this._on = false; }
    qipai(qipai) { super.qipai(qipai); this._on = (this._ctx.arm !== 'base') && this._ctx.t === this._menfeng; }
    /* その種類の三元牌をもうポンしたか */
    _ponned(sp, n) { return sp._fulou.some(m => m.slice(0, 2) === 'z' + n); }
    /* 守る三元牌か（ポン済みの4枚目・手に4枚目・対子になれない1枚きりは守らない） */
    _keep(p, sp) {
      if (!isSangen(p)) { return false; }
      const n = numOf(p), c = sp._bingpai.z[n];
      if (c >= 4 || this._ponned(sp, n)) { return false; }
      if (c === 1 && this._suanpai._paishu.z[n] <= 0) { return false; }
      return true;
    }
    /* 受け入れ：向聴が進む牌の、見えていない残り枚数の合計 */
    _uke(sp2) {
      const tp = Majiang.Util.tingpai(sp2) || [];
      let u = 0;
      tp.forEach(k => { u += Math.max(0, this._suanpai._paishu[k[0]][+k[1]]); });
      return u;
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
    select_fulou(dapai, info) {
      if (!this._on) { return super.select_fulou(dapai, info); }
      if (this._ctx.arm !== 'push') { return undefined; }
      const d = ['', '+', '=', '-'][(4 + this._model.lunban - this._menfeng) % 4];
      const p = dapai.p.slice(0, 2) + d;
      const sp0 = this.shoupai;
      const peng = this.get_peng_mianzi(sp0, p) || [], chi = this.get_chi_mianzi(sp0, p) || [];
      if (isSangen(dapai.p)) { return (sp0._bingpai.z[numOf(dapai.p)] === 2 && peng.length) ? peng[0] : undefined; }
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
      const un = p => this._suanpai._paishu[p[0]][numOf(p)];
      const uke = p => this._uke(sp.clone().dapai(p));
      const best = this._pick(list, p => [this._keep(p, sp) ? 1 : 0, xt(p)], p => [-uke(p), un(p)]);
      if (best && c.arm === 'pushM' && sp.menqian && xt(best) === 0 && this.select_lizhi(best)) { return best + '*'; }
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
    const players = [0, 1, 2, 3].map(() => new SgAI(ctx));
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
    let res = '無関係', yaku = '', shape = '', type = '', names = '', toR = '', pts = 0, pjName = '', pjTen = '', sg = '';
    if (hules.length) {
      const won = hules.filter(h => h.l === t), dealt = hules.filter(h => typeof h.baojia === 'number' && h.baojia === t);
      if (won.length) {
        const h = won[0]; res = '和了'; yaku = h.damanguan ? 1 : 0; type = (typeof h.baojia === 'number') ? 'ロン' : 'ツモ';
        const hn = (h.hupai || []).map(x => x.name); names = hn.join('+');
        sg = hn.indexOf('大三元') >= 0 ? '大' : (hn.indexOf('小三元') >= 0 ? '小' : '');
        shape = sg ? 1 : 0;
      }
      else if (dealt.length) { res = '放銃'; toR = dealt.some(h => riichi[h.l]) ? 1 : 0; }
      else if (hules.some(h => typeof h.baojia !== 'number')) { res = '被ツモ'; }
      hules.forEach(h => { pts += (h.fenpei && h.fenpei[t]) || 0; });
    } else if (pingju) {
      res = '流局'; pts = (pingju.fenpei && pingju.fenpei[t]) || 0; pjName = pingju.name || '';
      if (pjName === '荒牌平局' || pjName === '流し満貫') { pjTen = (pingju.shoupai && pingju.shoupai[t]) ? 1 : 0; }
    }
    let ro = 0; for (let l = 0; l < 4; l++) { if (l !== t && riichi[l]) { ro = 1; } }
    return [part, j, frame.id, arm, t, built.hand.join(''), res, yaku, shape, type, names, toR, ro, pts, Math.ceil(z / 4), nd, pjName, pjTen, sg, fam];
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
        const seed = 100003 * part + 7919 * j + 31 * f + 20261203 + 5555557 * (FAMS.indexOf(fam) + 1) + 1000003 * Number(process.env.SEED_OFF || 0);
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
  P(''); P('## ' + F.label + '：' + title); P('');
  P('| 枠 | 腕 | 局 | 和了（全部） | ' + F.shapeLabel + ' | うち小三元 | うち大三元 | 役満和了 | 放銃 | （立直者へ） | 被ツモ | 流局 | （流局で聴牌） | 平均点棒（±標準誤差×1.96） | 立直が入った局 | 巡目の平均 |');
  P('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  F.frames.forEach(f => F.arms.forEach(a => {
    const xs = rows.filter(r => r['枠'] === f.id && r['腕'] === a), n = xs.length;
    const wn = xs.filter(r => r['結果'] === '和了'), dl = xs.filter(r => r['結果'] === '放銃'), pj = xs.filter(r => r['結果'] === '流局');
    const sh = wn.filter(r => r['形和了'] === '1'), sm = wn.filter(r => r['三元'] === '小'), bg = wn.filter(r => r['三元'] === '大');
    const ps = xs.map(r => num(r['点棒']));
    P('| ' + f.id + ' | ' + a + ' | ' + n + ' | ' + pc(wn.length, n) + ' ' + ci(wn.length, n) + ' | ' + pc(sh.length, n) + ' ' + ci(sh.length, n) + ' | ' + pc(sm.length, n) + ' | ' + pc(bg.length, n) + ' ' + ci(bg.length, n)
      + ' | ' + pc(wn.filter(r => r['役満'] === '1').length, n)
      + ' | ' + pc(dl.length, n) + ' ' + ci(dl.length, n) + ' | ' + pc(dl.filter(r => r['放銃先リーチ'] === '1').length, n) + ' | ' + pc(xs.filter(r => r['結果'] === '被ツモ').length, n)
      + ' | ' + pc(pj.length, n) + ' | ' + pc(pj.filter(r => r['流局聴牌'] === '1').length, n) + ' | ' + mean(ps).toFixed(0) + ' ±' + (1.96 * se(ps)).toFixed(0) + ' | ' + pc(xs.filter(r => r['受リーチ'] === '1').length, n) + ' | ' + mean(xs.map(r => num(r['巡目']))).toFixed(1) + ' |');
  }));
  F.diffs.forEach(d => {
    const arm = d[0], ref = d[1];
    P(''); P('### 同じ山どうしの差（' + arm + ' − ' + ref + '・同じ枠・同じ周・同じ本）');
    P(''); P('| 枠 | 組 | 和了率の差 | ' + F.shapeLabel + 'の率の差 | 大三元の和了率の差 | 点棒の差（平均±標準誤差×1.96） | 放銃率の差 | 流局率の差 |'); P('|---|---|---|---|---|---|---|---|');
    F.frames.forEach(f => {
      const idx = {};
      rows.filter(r => r['枠'] === f.id).forEach(r => { const k = r['本'] + '-' + r['周']; (idx[k] = idx[k] || {})[r['腕']] = r; });
      const pairs = Object.keys(idx).map(k => idx[k]).filter(o => o[arm] && o[ref]);
      const W = r => r['結果'] === '和了' ? 1 : 0, S = r => (r['結果'] === '和了' && r['形和了'] === '1') ? 1 : 0, B = r => (r['結果'] === '和了' && r['三元'] === '大') ? 1 : 0;
      const D = r => r['結果'] === '放銃' ? 1 : 0, J = r => r['結果'] === '流局' ? 1 : 0;
      const df = g => pairs.map(o => g(o[arm]) - g(o[ref]));
      const pt = xs => (mean(xs) * 100).toFixed(1) + 'pt ±' + (196 * se(xs)).toFixed(1);
      const dp = df(r => num(r['点棒']));
      P('| ' + f.id + ' | ' + pairs.length + ' | ' + pt(df(W)) + ' | ' + pt(df(S)) + ' | ' + pt(df(B)) + ' | ' + mean(dp).toFixed(0) + ' ±' + (1.96 * se(dp)).toFixed(0) + ' | ' + pt(df(D)) + ' | ' + pt(df(J)) + ' |');
    });
  });
  P('');
  P('＊読み方の注意：機械打ち（base）は聴牌即立直で、鳴きも押し引きも機械が自分で決める。push はダマ（三元牌は全部残す・三元牌の対子は出たら必ずポン・他の鳴きは向聴が進む時だけ・立直しない）。pushM は三元牌を全部残して鳴かず、聴牌したら立直。'
    + '率は全部「その枠・その腕の局数」を分母にした値（形の和了・小三元・大三元・役満和了も同じ）。役満和了は大三元以外の役満も数える。どの腕も和了れる時は和了る（小三元・大三元が付かない和了も取る）。'
    + '作り配牌を積むので他家の配牌からその牌が減る。差は同じ山どうしの欄で読む。前の測り（枠 二百五十六・reports/y1124-sangen-table.md）とは腕の決めも山も違うので、数字を足し合わせない。');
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
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-sg2-'));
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
  if (process.env.KEEP) { const keep = path.join(os.tmpdir(), 'koushu-sg2-keep-' + useFams.join('-') + '.tsv'); fs.copyFileSync(f, keep); console.log('記録を残した … ' + keep); }
  fs.rmSync(dir, { recursive: true, force: true });
} else {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  if (!fs.existsSync(path.join(ROOT, 'node_modules', '@kobalab'))) { execSync('npm ci --no-audit --no-fund', { cwd: ROOT, stdio: 'inherit', timeout: 180000, killSignal: 'SIGKILL' }); }
  console.log('相手あり測り（' + useFams.join('・') + '・その二）を ' + NWORK + '本並べて回す（一本 ' + WORK_MS / 1000 + '秒で自分から止まる）');
  const t0 = Date.now(), files = [], runs = [];
  for (let k = 0; k < NWORK; k++) {
    const f = path.join(os.tmpdir(), 'koushu-sg2-' + useFams.join('-') + '-part-' + k + '.tsv');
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
      fs.writeFileSync(OUT, '# 雲で回した ' + FAM[fam].label + ' の相手あり測り・その二（' + stamp + ' UTC・' + FAM[fam].arms.join('/') + ' の腕・同じ山・台本 reports/sangen-daisangen-aite-20261203.js）。\n' + HEAD.join('\t') + '\n' + mine.join('\n') + '\n');
      console.log('記録 … reports/' + path.basename(OUT));
      try { summarizeFile(OUT); } catch (e) { console.log('集計で落ちた（記録は書けている）: ' + ((e && e.stack) || e)); }
    });
  });
}
