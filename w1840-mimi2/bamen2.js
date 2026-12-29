#!/usr/bin/env node
/* bamen2.js — 耳打ちを残りの場面へ広げる支度の数え（紙 1840 の 1・2・3・6）
   ＊本体（koushu-handan.html・parts/）には触らない。読むのは w1813-mimi/bamen-kazoe-part-*.json（紙 1813 が今の本体を
     headless Edge で動かして手ごとに記録した分かれ道の結果）と w1825-mimi/tooru.tsv（今の耳打ちの 1,089 行）だけ。
   ＊新しい判定は作らない：
       - 場面（1）は、part の記録の why／ws（本体の advMimiScene・advWScene・advWLines の守りの分かれ道がその手で通った道）を
         そのまま名前に引き直すだけ。どれにも当たらない手は「そのほか」に入れる（none 0）。
       - エの小分け（2）は、本体が既に出している材料だけ：F.cnt（牌ごとの枚数＝part の配牌を数え直した物。赤五は五）と
         a.baseShanten（part の sh）。
   使い方：node w1840-mimi2/bamen2.js            … bamen2.md・bamen2.json を書く
           node w1840-mimi2/bamen2.js --check    … 書いた物と数え直しが合うか（書かない） */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = __dirname;
const CHECK = process.argv.includes('--check');

/* ---- 手を読む（紙 1813 の記録・3,000 手） ---- */
const D1813 = path.join(ROOT, 'w1813-mimi');
const all = [];
fs.readdirSync(D1813).filter(f => /^bamen-kazoe-part-\d+\.json$/.test(f)).sort()
  .forEach(f => JSON.parse(fs.readFileSync(path.join(D1813, f), 'utf8')).rows.forEach(r => all.push(r)));
all.sort((x, y) => x.n - y.n);
const seen = new Set();
const rows = all.filter(r => { if (seen.has(r.n)) return false; seen.add(r.n); return true; });
const TOT = rows.length;

/* ---- F.cnt と同じ数え（配牌の字から） ---- */
const Z = { 1: 'E', 2: 'S', 3: 'W', 4: 'N', 5: 'P', 6: 'F', 7: 'C' };
function cnt(t) {
  const c = {}; let buf = [];
  for (const ch of t) {
    if (/[0-9]/.test(ch)) { buf.push(ch); continue; }
    buf.forEach(d => { const k = ch === 'z' ? Z[d] : ch + (d === '0' ? '5' : d); c[k] = (c[k] || 0) + 1; });
    buf = [];
  }
  return c;
}
function feat(r) {
  const c = cnt(r.tiles);
  const hk = Object.keys(c).filter(k => /^[ESWNPFC]$/.test(k));
  return {
    hk: hk.length,                                         // 字牌の種類
    hP: hk.filter(k => c[k] >= 2).length,                  // 字牌の対子・刻子の数
    tm: Object.keys(c).filter(k => /^[mps][19]$/.test(k)).reduce((t, k) => t + c[k], 0),   // 一・九の枚数
    pr: Object.keys(c).filter(k => c[k] >= 2).length,      // 対子以上の種類
    sh: r.sh                                               // 向聴（a.baseShanten）
  };
}

/* ---- 場面の表（記号・名・攻め守り・当たる条件＝本体の分かれ道） ---- */
const SC = [
  ['ア', '攻め・風を先に切る', 'a', 'advMimiScene 攻め：通常の道（advWScene が null）で切る牌が東南西北（40-advice-text.js.part:2610）', 'cut'],
  ['イ', '攻め・端（一九）を切る', 'a', '同：切る牌が一・九の数牌（:2611）', 'cut'],
  ['ウ', '攻め・浮いた真ん中を切る', 'a', '同：切る牌が二〜八の数牌（:2612）', 'cut'],
  ['E1', '守り・字牌を残す：字牌の対子を持つ', 'd', 'エ（:2624）のうち 字牌の対子・刻子が一つ以上（F.cnt）', 'keep＝F.honorPairs[0]（対子の字牌・守りの jihai の文 :2569 と同じ牌）'],
  ['E2', '守り・字牌を残す：字牌が一種だけ', 'd', 'エのうち E1 でなく、字牌が一種だけ', 'keep'],
  ['E3', '守り・字牌を残す：手が遠い', 'd', 'エのうち E1・E2 でなく、向聴 5 以上（a.baseShanten）', 'keep'],
  ['E4', '守り・字牌を残す：対子が多い', 'd', 'エのうち上でなく、対子以上が二種以上（F.cnt）', 'keep'],
  ['E5', '守り・字牌を残す：端が多い', 'd', 'エのうち上でなく、一・九が四枚以上（F.cnt）', 'keep'],
  ['E6', '守り・字牌を残す：字牌がばらばら三種以上', 'd', 'エのうち上でなく、字牌が三種以上（どれも一枚）', 'keep'],
  ['E7', '守り・字牌を残す：字牌がばらばら二種', 'd', 'エのうち上のどれでもない（字牌が二種・どれも一枚）', 'keep'],
  ['オ', '守り・真ん中を先に', 'd', 'advMimiScene 守り：字牌が無く advFloat の浮いた牌がある（:2625）', 'cut'],
  ['カ', '攻め・手がとても良い（doraValue>=3）', 'a', 'advMimiScene 攻め：a.doraValue >= 3（:2608・ほかより先）', 'cut'],
  ['キ', '攻め・平和', 'a', 'advWScene → pinfu（:2514）', 'cut'],
  ['ク', '守り・悪い配牌', 'd', '守り：孤立の么九牌 5 以上かつ向聴 3 以上（:2622 の iso>=5 && baseShanten>=3・九種九牌でない）', 'cut＝iso を数える式（:2551-2557）で当たった孤立の么九牌の一枚目（今の warui の文「浮いた字牌と端の牌から切って」と同じ種の牌）'],
  ['ケ', '攻め・役牌の対子', 'a', 'advWScene → yakuhai1・yakuhai2（:2498-2499）', 'cut'],
  ['コ', '攻め・染め', 'a', 'advWScene → some（:2495）', 'cut'],
  ['サ', '攻め・七対子', 'a', 'advWScene → chiitoi（:2503）', 'cut'],
  ['シ', '攻め・チャンタ', 'a', 'advWScene → chanta（:2509）', 'cut'],
  ['ス', '攻め・役なし', 'a', 'advWScene → nashi（:2501）', 'cut'],
  ['セ', '攻め・三元牌を切る', 'a', 'advMimiScene 攻め：通常の道で切る牌が白發中（:2613 の return null に落ちる手）', 'cut'],
  ['ソ', '攻め・対々', 'a', 'advWScene → toitoi（:2504）', 'cut'],
  ['タ', '攻め・タンヤオ', 'a', 'advWScene → tanyao（:2505）', 'cut'],
  ['チ', '守り・九種九牌', 'd', '守り：a.kyushu（:2622）', 'なし'],
  ['ツ', '攻め・国士', 'a', 'a.kokushiSeen（advWScene :2481・advMimiScene :2609）', 'cut'],
  ['テ', '攻め・小三元', 'a', 'advWScene → shosangen（:2482・:2497）', 'cut'],
  ['ト', '攻め・一向聴（紙の「一通」の欄）', 'a', 'advWScene → ikk（:2515・向聴 0〜1）。本体に一通の分かれ道は無いので、ikk をここに置く', 'cut'],
  ['ナ', 'そのほか', '-', '上のどれにも当たらない手（一盃口・字一色・九蓮・役満の芽・切る牌なし・猫・多牌など）', 'cut']
];
const SCK = SC.map(s => s[0]);
const WS2 = { pinfu: 'キ', yakuhai1: 'ケ', yakuhai2: 'ケ', some: 'コ', chiitoi: 'サ', chanta: 'シ', nashi: 'ス', toitoi: 'ソ', tanyao: 'タ', shosangen: 'テ', ikk: 'ト' };
function subE(r) {
  const x = feat(r);
  if (x.hP >= 1) return 'E1';
  if (x.hk === 1) return 'E2';
  if (x.sh >= 5) return 'E3';
  if (x.pr >= 2) return 'E4';
  if (x.tm >= 4) return 'E5';
  if (x.hk >= 3) return 'E6';
  return 'E7';
}
function scene(r) {
  if (r.sc === 'エ') return subE(r);
  if (r.sc !== 'none') return r.sc;                       // ア・イ・ウ・オ・カ はそのまま
  if (r.why === '悪い配牌') return 'ク';
  if (r.why === '九種九牌') return 'チ';
  if (r.why === '国士の芽') return 'ツ';
  if (r.why === '通常・三元牌を切る') return 'セ';
  const m = /^書いた文の場面:(.+)$/.exec(r.why || '');
  if (m && WS2[m[1]]) return WS2[m[1]];
  return 'ナ';
}
rows.forEach(r => { r.s2 = scene(r); });
/* 見本で言う牌：E1＝対子の字牌（F.honorPairs[0]）／ク＝孤立の么九牌の一枚目／ほかの守り＝残す字牌（honors[0]）／攻め・オ＝切る牌 */
const NAME = { E: '東', S: '南', W: '西', N: '北', P: '白', F: '發', C: '中' }, KJ = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'], SU = { m: '萬', p: '筒', s: '索' };
const nm = k => (!k ? '' : NAME[k] || (KJ[+k[1]] + SU[k[0]]));
function sayTile(s, r) {
  const c = cnt(r.tiles);
  if (s === 'E1') return '残す ' + nm(Object.keys(c).filter(x => /^[ESWNPFC]$/.test(x) && c[x] >= 2)[0]);
  if (s === 'ク') return '切る ' + nm(Object.keys(c).filter(x => c[x] === 1 && (/^[ESWNPFC]$/.test(x) || (/^[mps]1$/.test(x) && !c[x[0] + '2'] && !c[x[0] + '3']) || (/^[mps]9$/.test(x) && !c[x[0] + '8'] && !c[x[0] + '7'])))[0]);
  if (/^E/.test(s)) return '残す ' + (r.keep || '');
  if (s === 'チ') return '—（牌を言わない）';
  return '切る ' + (r.tile || '');
}

/* ---- 数・見本 ---- */
const by = {}; SCK.forEach(k => { by[k] = 0; }); rows.forEach(r => { by[r.s2]++; });
const pc = n => (100 * n / TOT).toFixed(1) + '%';
const nashiAfter = rows.filter(r => !SCK.includes(r.s2)).length;
const mihon = {};
SCK.forEach(k => { mihon[k] = rows.filter(r => r.s2 === k).slice(0, 5).map(r => ({ say: sayTile(k, r), n: r.n, tiles: r.tiles, ind: r.ind, side: r.v === 'attack' ? 'a' : 'd', sh: r.sh, cut: r.tile || '', keep: r.keep || '', why: r.why })); });
const naWhy = {}; rows.filter(r => r.s2 === 'ナ').forEach(r => { naWhy[r.why] = (naWhy[r.why] || 0) + 1; });

/* ---- 30 回の窓：場面ごとの出る回数 ---- */
const W = 30, NW = TOT - W + 1;
const win = {};
SCK.forEach(k => { const a = []; let c = 0; for (let i = 0; i < TOT; i++) { if (rows[i].s2 === k) c++; if (i >= W && rows[i - W].s2 === k) c--; if (i >= W - 1) a.push(c); } a.sort((x, y) => x - y); win[k] = { mean: a.reduce((t, v) => t + v, 0) / a.length, p95: a[Math.floor(0.95 * (a.length - 1))], max: a[a.length - 1] }; });

/* ---- 今の耳打ちの本数（tooru.tsv・人ごと・場面ごと） ---- */
const T = fs.readFileSync(path.join(ROOT, 'w1825-mimi', 'tooru.tsv'), 'utf8').split(/\r?\n/).filter(Boolean);
const TH = T[0].split('\t'); const iP = TH.indexOf('persona'), iD = TH.indexOf('dial'), iS = TH.indexOf('scene'), iK = TH.indexOf('kae');
const cur = {};   // 人 → 場面 → 本数（替の行。替が 0 の組は固の行で数える）
T.slice(1).forEach(l => { const c = l.split('\t'); const p = c[iD] + '|' + c[iP]; cur[p] = cur[p] || {}; const o = cur[p][c[iS]] = cur[p][c[iS]] || { kae: 0, ko: 0 }; if (c[iK] === '替') o.kae++; else o.ko++; });
const PEOPLE = Object.keys(cur).sort();
const curN = (p, s) => { const o = (cur[p] || {})[s]; return !o ? 0 : (o.kae || o.ko); };

/* ---- 案の本数：N = 30 回の窓で その場面が出る回数の 95 番目（最低 2）。
        今の行の数がそれより多い場面は今の数のまま（今の行は一字も変えない・消さない） ---- */
const NAN = {};
SCK.forEach(k => { NAN[k] = Math.max(2, win[k].p95); });

/* ---- 30 回で同じ文がもう一度出る割合（決まった種の乱数で数える） ---- */
let seed = 1840;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
/* hide＝直近に出した何本を外すか（0＝外さない／1＝今の本体と同じ・直前の一本／'all'＝その場面の本数−1 本まで外す）。
   seqOf(i)＝手 i の場面（耳打ちが無ければ null）、nOf(s)＝その場面の本数 */
function repeatRate(seqOf, nOf, hide, TR) {
  let utt = 0, rep = 0;
  for (let t = 0; t < TR; t++) for (let w0 = 0; w0 < NW; w0++) {
    const used = {}, recent = {};
    for (let i = w0; i < w0 + W; i++) {
      const s = seqOf(i); if (!s) continue; const N = nOf(s); if (!N) continue;
      const rc = recent[s] = recent[s] || [];
      const h = hide === 'all' ? N - 1 : Math.min(hide, N - 1);
      let j;
      if (h === 0) j = Math.floor(rnd() * N);
      else { const ban = rc.slice(-h); do { j = Math.floor(rnd() * N); } while (ban.indexOf(j) >= 0); }
      const u = used[s] = used[s] || {};
      utt++; if (u[j]) rep++; u[j] = 1;
      rc.push(j);
    }
  }
  return { utt: utt, rep: rep, rate: utt ? rep / utt : 0 };
}
const OLD6 = { ア: 1, イ: 1, ウ: 1, オ: 1, カ: 1 };
const isE = s => /^E[1-7]$/.test(s);
const oldSeq = i => { const s = rows[i].s2; return OLD6[s] ? s : (isE(s) ? 'エ' : null); };
const newSeq = i => rows[i].s2;
const TR = 1;
const rr = { before: {}, after: {} };
[0, 1, 'all'].forEach(h => {
  let u = 0, r = 0;
  PEOPLE.forEach(p => { const x = repeatRate(oldSeq, s => curN(p, s), h, TR); u += x.utt; r += x.rep; });
  rr.before[h] = { utt: u, rep: r, rate: r / u };
});
/* 案：場面ごとに NAN 本（今の行が多い所は今の数）。エの今の行は E7 の本数に数える（下の決め） */
const nanN = (p, s) => (OLD6[s] ? Math.max(NAN[s], curN(p, s)) : s === 'E7' ? Math.max(NAN[s], curN(p, 'エ')) : NAN[s]);
[0, 1, 'all'].forEach(h => {
  let u = 0, r = 0;
  PEOPLE.forEach(p => { const x = repeatRate(newSeq, s => nanN(p, s), h, TR); u += x.utt; r += x.rep; });
  rr.after[h] = { utt: u, rep: r, rate: r / u };
});
/* 場面ごとの割合（案・控え all と 1） */
const rrScene = {};
SCK.forEach(k => {
  const p = PEOPLE[0];
  const a = repeatRate(i => (rows[i].s2 === k ? k : null), () => NAN[k], 1, TR);
  const b = repeatRate(i => (rows[i].s2 === k ? k : null), () => NAN[k], 'all', TR);
  rrScene[k] = { h1: a.rate, hall: b.rate };
});

/* ---- 本数・声・大きさ ---- */
const P = PEOPLE.length;
let newLines = 0; const perScene = {};
SCK.forEach(k => {
  let add = 0;
  PEOPLE.forEach(p => { const have = OLD6[k] ? curN(p, k) : (k === 'E7' ? curN(p, 'エ') : 0); add += Math.max(0, nanN(p, k) - have); });
  perScene[k] = add; newLines += add;
});
const perPerson = SCK.reduce((t, k) => t + NAN[k], 0);
/* 声：今の 1,089 行 → 1,752 本（一行あたり 1.61 本・w1825-mimi/README.md）。大きさ：bytes = 5057 + 374 × 字数（w1813-mimi/koe-kazoe.md の式）。
   一本の字数は tooru.tsv の tmpl を {cut}{keep} で割った片の平均 */
let segN = 0, segC = 0;
T.slice(1).forEach(l => { const c = l.split('\t'); (c[TH.indexOf('tmpl')] || '').split(/\{(?:cut|keep)\}/).forEach(p => { if (/[^\s、。！？「」『』（）…・ー]/.test(p)) { segN++; segC += [...p].length; } }); });
const perLineV = 1752 / 1089, segLen = segC / segN;
const newVoices = Math.round(newLines * perLineV);
const MB = b => b / 1048576;
const addMB = MB(newVoices * (5057 + 374 * segLen));
const PACK_NOW = 834;   // 紙 1825 の後の見込み（w1813-mimi/koe-kazoe.md：815.3MB＋耳打ち 1,752 本）
const after = PACK_NOW + addMB;

const res = { total: TOT, by: by, nashiAfter: nashiAfter, naWhy: naWhy, win: win, NAN: NAN, perPerson: perPerson, people: P,
  newLines: newLines, perScene: perScene, newVoices: newVoices, segLen: segLen, addMB: addMB, packAfter: after, rr: rr, rrScene: rrScene, mihon: mihon };

if (CHECK) {
  const old = JSON.parse(fs.readFileSync(path.join(OUT, 'bamen2.json'), 'utf8'));
  const bad = ['total', 'nashiAfter', 'perPerson', 'newLines', 'newVoices'].filter(k => old[k] !== res[k]).concat(SCK.filter(k => old.by[k] !== by[k] || old.NAN[k] !== NAN[k]));
  console.log(bad.length ? '合わない：' + bad.join(' ') : 'ok ' + TOT + '手・none ' + nashiAfter);
  process.exit(bad.length ? 1 : 0);
}

/* ---- 書く ---- */
const f1 = x => (100 * x).toFixed(1) + '%';
const md = [];
md.push('# 耳打ちの場面の表（紙 1840 の 1・2・3・6）', '');
md.push('- 元：`w1813-mimi/bamen-kazoe-part-*.json`（紙 1813 が今の本体を headless Edge で動かし、`core-battle-log-10k.tsv` の頭から ' + TOT + ' 手を判定した記録）。本体は動かし直していない。数え直し：`node w1840-mimi2/bamen2.js`（確かめ `--check`）。');
md.push('- 場面の当たる条件は本体の分かれ道（記録の why・ws）をそのまま引き直しただけ。新しい判定は作っていない。エの小分けだけは F.cnt（配牌の枚数）と a.baseShanten で分けた（どちらも本体が今出している材料）。');
md.push('- 優先は表の上から：今の六場面（カ→ア/イ/ウ、守りは エ→オ）が先、その後に本体の none の訳の順。', '');
md.push('## 1. 場面の表（none ' + nashiAfter + '）', '');
md.push('| 記号 | 場面 | 攻守 | 手数 | 全体比 | 当たる条件（本体の分かれ道） | 言える牌 |', '|---|---|---|---:|---:|---|---|');
SC.forEach(s => md.push('| ' + s[0] + ' | ' + s[1] + ' | ' + (s[2] === 'a' ? '攻め' : s[2] === 'd' ? '守り' : '—') + ' | ' + by[s[0]] + ' | ' + pc(by[s[0]]) + ' | ' + s[3] + ' | ' + s[4] + ' |'));
md.push('| 計 | | | ' + TOT + ' | 100.0% | | |', '');
md.push('- ナ（そのほか）の中身：' + Object.keys(naWhy).map(k => k + ' ' + naWhy[k]).join('／') + '。');
md.push('- 一つで 10% を越えるのは キ 平和（' + pc(by['キ']) + '）だけ。平和は本体の場面が一つなので、分けるなら書き方の側（両面の数 f.n）で散らす（kaki-kata.md の キ の欄）。', '');
md.push('## 2. 「守りで字牌を残す」（今のエ・1,105 手）の分け方', '');
md.push('上から順に見て、最初に当たった所に入れる。材料は F.cnt（牌ごとの枚数）と a.baseShanten だけ。', '');
md.push('| 記号 | 条件 | 手数 | 全体比 | エの中の比 |', '|---|---|---:|---:|---:|');
['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7'].forEach(k => { const s = SC.find(x => x[0] === k); md.push('| ' + k + ' | ' + s[3].replace(/^エ（:2624）のうち |^エのうち ?/, '') + ' | ' + by[k] + ' | ' + pc(by[k]) + ' | ' + (100 * by[k] / 1105).toFixed(1) + '% |'); });
md.push('', '一番大きい E1 でも全体の ' + pc(by.E1) + '（目安の 10% の内）。', '');
md.push('## 3. 一人あたりの本数と、30 回で同じ文がもう一度出る割合', '');
md.push('- 本数の決め：同じ人物で 30 回続けて判定した窓（' + NW + ' 窓）で、その場面が出る回数の 95 番目（最低 2 本）。今の行がそれより多い場面は今の数のまま（今の行は消さない）。今のエの行（一人 2〜3 本）は E7（字牌がばらばら二種＝一番素直な形）の本数に数える。');
md.push('- 割合＝30 回の中の耳打ちのうち、その窓の中で前に一度出た文と同じ文だった割合（' + P + ' 人×' + NW + ' 窓×' + TR + ' 回・決まった種の乱数）。「控え 1」＝今の本体と同じく直前に出した一本を外す（40-advice-text.js.part:2647）。「控え 全部」＝その場面で出した文を本数−1 本まで外す（一巡するまで同じ文を出さない）。', '');
md.push('| 記号 | 場面 | 30 回での平均 | 95 番目 | 最多 | 一人の本数（案） | 案・控え 1 | 案・控え 全部 |', '|---|---|---:|---:|---:|---:|---:|---:|');
SC.forEach(s => { const k = s[0]; md.push('| ' + k + ' | ' + s[1] + ' | ' + win[k].mean.toFixed(2) + ' | ' + win[k].p95 + ' | ' + win[k].max + ' | ' + NAN[k] + ' | ' + f1(rrScene[k].h1) + ' | ' + f1(rrScene[k].hall) + ' |'); });
md.push('| 計 | | | | | **' + perPerson + '** | | |', '');
md.push('### 前と後（63 人の平均）', '');
md.push('| | 30 回のうち耳打ちの数 | 控え無し | 控え 1（今の本体） | 控え 全部 |', '|---|---:|---:|---:|---:|');
md.push('| 前：今の耳打ち（六場面・一人 ' + (1089 / P).toFixed(1) + ' 本・none の手は長い助言） | ' + (rr.before[0].utt / (P * NW * TR)).toFixed(1) + ' | ' + f1(rr.before[0].rate) + ' | ' + f1(rr.before[1].rate) + ' | ' + f1(rr.before.all.rate) + ' |');
md.push('| 後：案（' + SCK.length + ' 場面・一人 ' + perPerson + ' 本・none 0） | ' + (rr.after[0].utt / (P * NW * TR)).toFixed(1) + ' | ' + f1(rr.after[0].rate) + ' | ' + f1(rr.after[1].rate) + ' | ' + f1(rr.after.all.rate) + ' |', '');
md.push('- 前の数は、耳打ちが出る 48.4% の手だけで数えた割合。エ一つに 36.8% が集まり一人 2〜3 本しか無いので、30 回の中で同じエの文が何度も戻る。');
md.push('- 推し：本数は案のまま、控えを「全部」（一巡するまで同じ文を出さない）にする。控えを変えるのは本体の一行（:2647 の pool の作り）なので、この紙ではせず、組み込みの紙に回す。', '');
md.push('## 6. 本数・新しい声・大きさ', '');
md.push('- 一人の本数 ' + perPerson + ' × ' + P + ' 人 ＝ ' + (perPerson * P) + ' 行（うち今在る 1,089 行のうち使い続ける分を引いて **新しく書く行 ' + newLines + '**）。');
md.push('- 場面ごとの新しい行：' + SCK.filter(k => perScene[k]).map(k => k + ' ' + perScene[k]).join('／') + '。');
md.push('- 新しい声：一行あたり 1.61 本（今の 1,089 行→1,752 本・w1825-mimi/README.md）で **約 ' + newVoices + ' 本**。牌の声は今の advt- を使う（新しく作らない）。同じ字の片の使い回しは数に入れていない（多めの見込み）。');
md.push('- 大きさ：一本 = 5,057 + 374 × 字数 バイト（w1813-mimi/koe-kazoe.md の式）、片の平均 ' + segLen.toFixed(1) + ' 字 → **約 ' + addMB.toFixed(1) + ' MB**。');
const hiMB = kb => PACK_NOW + newVoices * kb / 1024;
md.push('- 公開の荷：今の耳打ちを入れた後の見込み 約 ' + PACK_NOW + ' MB（koe-kazoe.md）＋' + addMB.toFixed(1) + ' MB ＝ **約 ' + after.toFixed(0) + ' MB**（式）。今の作り方（24kHz m4a）の実測の一本 21.2KB（12-29 枠1132）を掛けると ' + hiMB(21.2).toFixed(0) + ' MB。どちらも 1GB（1,024MB）の内。');
md.push('- ただし 48k の頃の一本 29.4KB で見ると ' + hiMB(29.4).toFixed(0) + ' MB で 1GB を越える。声は雲で 24kHz に作るので起こりにくいが、越えた時はこの順で減らす：');
/* 減らす案：少ない場面から。(1) 30 回の 95 番目が 0 の場面（チ・ツ・テ・ト）を一人 1 本に。(2) 95 番目が 1 の新しい場面（ソ・タ・ナ）を 1 本に。(3) なお越えれば 控え全部での割合の上がりが小さい順に 1 本ずつ */
const cutPlan = [['95 番目が 0 の場面を 1 本に', SCK.filter(k => win[k].p95 === 0 && !OLD6[k])], ['95 番目が 1 の新しい場面を 1 本に', SCK.filter(k => win[k].p95 === 1 && !OLD6[k])]];
let lines2 = newLines;
cutPlan.forEach((c, i) => { const d = c[1].length * P; lines2 -= d; md.push('  ' + (i + 1) + '. ' + c[0] + '（' + c[1].join('・') + '）：−' + d + ' 行 → 新しい声 約 ' + Math.round(lines2 * perLineV) + ' 本・29.4KB でも ' + (PACK_NOW + Math.round(lines2 * perLineV) * 29.4 / 1024).toFixed(0) + ' MB。'); });
{ const three = ['キ', 'E1', 'ク', 'ア']; let l3 = lines2; const st = [];
  three.forEach(k => { l3 -= P; st.push(k + '→' + (PACK_NOW + Math.round(l3 * perLineV) * 29.4 / 1024).toFixed(0) + 'MB'); });
  md.push('  3. なお越える時：本数の多い順（' + three.join('・') + '）に 1 本ずつ（一場面 63 行・約 ' + Math.round(P * perLineV) + ' 本）：' + st.join('／') + '。29.4KB で見ても E1 まで減らせば 1GB の内に入る。', ''); }
md.push('## 見本（各場面の記録の行順に最初の五手）', '');
md.push('| 記号 | 行 | 配牌 | ドラ表示牌 | 向聴 | 耳打ちで言う牌 |', '|---|---:|---|---|---:|---|');
SCK.forEach(k => mihon[k].forEach(x => md.push('| ' + k + ' | ' + x.n + ' | ' + x.tiles + ' | ' + x.ind + ' | ' + x.sh + ' | ' + x.say + ' |')));
/* 書く本数の表（九枚の紙が引く）：方言・人物・場面ごとに 今の行・案の本数・新しく書く本数 */
const kz = ['dial\tpersona\tscene\tima\tnan\tkaku'];
PEOPLE.forEach(p => { const [d, t] = p.split('|'); SCK.forEach(k => { const have = OLD6[k] ? curN(p, k) : (k === 'E7' ? curN(p, 'エ') : 0); kz.push([d, t, k, have, nanN(p, k), Math.max(0, nanN(p, k) - have)].join('\t')); }); });
fs.writeFileSync(path.join(OUT, 'kaki-kazu.tsv'), kz.join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(OUT, 'bamen2.md'), md.join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(OUT, 'bamen2.json'), JSON.stringify(res, null, 1), 'utf8');
console.log('bamen2 ' + TOT + '手 none ' + nashiAfter + ' 一人 ' + perPerson + ' 本 新しい行 ' + newLines + ' 声 ' + newVoices + ' ' + addMB.toFixed(1) + 'MB 前 ' + f1(rr.before[1].rate) + ' 後 ' + f1(rr.after[1].rate) + '/' + f1(rr.after.all.rate));
