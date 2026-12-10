// 枠 611 下書き：本体に入れる「審判の重み → 採点」の関数（まとめた表を回す版）。本体は書き替えない・読むだけ。
//   ＊表（reports/w611-table.json）：{ keys, n, d100, g:[手の数, 点棒の合計, 票の三進数, 札] をまとまりごとに平たく並べた数 }
//        まとまり＝judgeDecide に渡る材料（票の三進数・札）が同じ手の集まり。点棒だけが違う手は一つにまとめ、手の数と点棒の合計だけ持つ。
//        票の三進数＝11人（執事…兎）を 0=票なし 1=攻め 2=守り の桁で（先頭の執事が一番下の桁）
//        札＝bit0 固定（国士・役満手前・際どくない手＝大元が入れば決め直さない）／bit1 元の判定が攻め／bit2 猫の気まぐれの硬貨が攻め／bit3〜14 一人だけの時の攻守（keys の順・1=攻め）
//   ＊攻守は材料だけで決まる＝まとまりごとに本体の judgeDecide を一度呼べば、差（攻めの平均点棒−守りの平均点棒）は手ごとに数えたのと全く同じ数。
//   ＊一人だけの時の代役：攻めの手には JUDGE_SOLO_LINE[k] をそのまま、守りの手には [-1e9]（v1591 の jw609Score と同じ形）。
//   ＊点＝差が 0 で 0点、表の d100 で 100点、間はまっすぐ・0〜100 で止める（jw609Score の式のまま）。
//   ＊JW611_SRC が本体に貼る形（jw611Decode / jw611Calc / jw611Score）。このファイルはそれを本体の字面の外箱（judgeDecide など）に載せて動かす。
//   使い方：node tools/w611-score-draft.js [表.json]   … 全員5・最強を採点して何 ms かを出す（表が無ければ reports/w611-table.json）
//           node tools/w611-score-draft.js --print    … 本体に貼る関数の字面だけを出す
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const KEYS = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei', 'cat', 'eda', 'ai', 'usagi', 'oomoto'];
const J11 = KEYS.slice(0, 11);

/* ---- 本体に貼る形（JW611_TABLE は本体では const JW611_TABLE = {…}; で貼る） ---- */
const JW611_SRC = `
  let jw611Groups = null;
  const jw611Memo = {};
  function jw611Decode(){
    const T = JW611_TABLE, G = T && T.g, out = [];
    if(!T || !G || G.length % 4 !== 0 || !(T.d100 > 0) || T.keys.join() !== JUDGE_W_KEYS.join()) return null;
    for(let i = 0; i < G.length; i += 4){
      let x = G[i + 2]; const v = [];
      for(let j = 0; j < 11; j++){ const d = x % 3; x = (x - d) / 3; v.push(d === 1 ? 'a' : (d === 2 ? 'd' : '')); }
      const m = G[i + 3];
      out.push({ n: G[i], s: G[i + 1], v: v, fixed: !!(m & 1), base: (m & 2) ? 'attack' : 'defend', coin: (m & 4) ? 0.25 : 0.75, solo: JUDGE_W_KEYS.map(function(k, q){ return !!(m & (8 << q)); }) });
    }
    return out;
  }
  function jw611Calc(u){   // { diff, atk }（差＝攻めの平均点棒−守りの平均点棒・片方が無ければ NaN）
    if(!jw611Groups) jw611Groups = jw611Decode();
    if(!jw611Groups) return null;
    const uu = {}; JUDGE_W_KEYS.forEach(function(k){ uu[k] = u[k]; });
    const sv = { ten: tenLeans, solo: judgeSoloNumber, load: judgeWeightsLoad, rnd: Math.random };
    let cur = null, na = 0, sa = 0, nd = 0, sd = 0;
    tenLeans = function(){ return JUDGE_W_KEYS.slice(0, 11).map(function(k, i){ return { key: k, lean: cur.v[i] }; }); };
    judgeSoloNumber = function(k){ return cur.solo[JUDGE_W_KEYS.indexOf(k)] ? JUDGE_SOLO_LINE[k] : [-1e9]; };
    judgeWeightsLoad = function(){ return uu; };
    Math.random = function(){ return cur.coin; };
    try{
      jw611Groups.forEach(function(g){
        cur = g;
        const a = g.fixed ? { verdict: g.base, kokushiSeen: true, yakumanReach: false, borderline: false, goodShapes: 0, shapeNeeded: 0 }
          : { verdict: g.base, kokushiSeen: false, yakumanReach: false, borderline: true, goodShapes: 0, shapeNeeded: 0 };
        const d = judgeDecide(a, 0, []);
        if((d.rv ? d.rv.to : g.base) === 'attack'){ na += g.n; sa += g.s; } else { nd += g.n; sd += g.s; }
      });
    } finally { tenLeans = sv.ten; judgeSoloNumber = sv.solo; judgeWeightsLoad = sv.load; Math.random = sv.rnd; }
    return { diff: (na && nd) ? sa / na - sd / nd : NaN, atk: na / (na + nd) };
  }
  function jw611Score(u){
    try{
      const key = JUDGE_W_KEYS.map(function(k){ return u[k]; }).join(',');
      if(jw611Memo[key] !== undefined) return jw611Memo[key];
      const r = jw611Calc(u); if(!r) return null;
      const sc = isFinite(r.diff) ? Math.max(0, Math.min(100, Math.round(r.diff / JW611_TABLE.d100 * 100))) : 0;
      jw611Memo[key] = sc;
      return sc;
    }catch(e){ return null; }
  }
`;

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
/* 本体の judgeDecide（と重みの表・revoteVerdict・judgeLexCmp・JUDGE_SOLO_LINE）を字面で読み、JW611_SRC を載せて動かす。
   手ごとの数え方（decide）は、まとめる前の突き合わせ用（同じ判定を一手ずつ呼ぶ）。 */
function loadJudge(bodyPath) {
  const lines = fs.readFileSync(bodyPath || path.join(ROOT, 'koushu-handan.html'), 'utf8').split(/\r?\n/);
  const a = lines.findIndex(l => l.startsWith('  const REVOTE_W = '));
  const dh = lines.findIndex(l => l.startsWith('  function judgeDecide('));
  const region = lines.slice(a, dh).join('\n') + '\n' + readBlock(lines.slice(dh), '  function judgeDecide(', '{', '}');
  const st = { u: null, coin: 0.5, cur: null, table: null };
  const M = Object.create(Math); M.random = () => st.coin;
  const f = new Function('Math', 'ST', 'J11', 'KEYS',
    'function tenLeans(a, catN){ return J11.map(function(k, i){ return { key: k, lean: ST.cur.v[i] }; }); }\n' +
        region + '\n' +
    'var JW611_TABLE = ST.table;\n' +
    JW611_SRC + '\n' +
    'function handDecide(h){\n' +
    '  var sv = { ten: tenLeans, solo: judgeSoloNumber, rnd: Math.random, load: judgeWeightsLoad }; ST.cur = h; judgeWeightsLoad = function(){ return ST.u; };\n' +
    '  tenLeans = function(){ return J11.map(function(k, i){ return { key: k, lean: h.v[i] }; }); };\n' +
    '  judgeSoloNumber = function(k){ return h.solo[KEYS.indexOf(k)] ? JUDGE_SOLO_LINE[k] : [-1e9]; };\n' +
    '  Math.random = function(){ return h.coin; };\n' +
    '  try { var a = h.fixed ? { verdict: h.base, kokushiSeen: true, yakumanReach: false, borderline: false, goodShapes: 0, shapeNeeded: 0 } : { verdict: h.base, kokushiSeen: false, yakumanReach: false, borderline: true, goodShapes: 0, shapeNeeded: 0 };\n' +
    '    var d = judgeDecide(a, 0, []); return d.rv ? d.rv.to : h.base; }\n' +
    '  finally { tenLeans = sv.ten; judgeSoloNumber = sv.solo; Math.random = sv.rnd; judgeWeightsLoad = sv.load; }\n' +
    '}\n' +
    'return { calc: jw611Calc, score: jw611Score, handDecide: handDecide, soloKeys: Object.keys(JUDGE_SOLO_LINE), wKeys: Object.keys(REVOTE_W), setTable: function(t){ JW611_TABLE = t; jw611Groups = null; } };');
  const J = f(M, st, J11, KEYS);
  return {
    soloKeys: J.soloKeys, wKeys: J.wKeys,
    setTable(t) { J.setTable(t); },
    calc(u) { return J.calc(toObj(u)); },
    score(u) { return J.score(toObj(u)); },
    /* まとめる前の数え方：一手ずつ judgeDecide。hands は { pts, v, fixed, base, coin, solo } の並び */
    calcHands(hands, u) {
      st.u = toObj(u);
      let na = 0, sa = 0, nd = 0, sd = 0;
      for (const h of hands) { if (J.handDecide(h) === 'attack') { na++; sa += h.pts; } else { nd++; sd += h.pts; } }
      return { diff: (na && nd) ? sa / na - sd / nd : NaN, atk: na / hands.length };
    }
  };
}
function toObj(u) { if (!Array.isArray(u)) { return u; } const o = {}; KEYS.forEach((k, i) => { o[k] = u[i]; }); return o; }
function scoreOf(diff, d100) { if (!isFinite(diff) || !(d100 > 0)) { return 0; } return Math.max(0, Math.min(100, Math.round(diff / d100 * 100))); }
module.exports = { KEYS, J11, JW611_SRC, loadJudge, scoreOf, toObj };

if (require.main === module) {
  if (process.argv.includes('--print')) { console.log(JW611_SRC); process.exit(0); }
  const file = process.argv.slice(2).find(x => x[0] !== '-') || path.join(ROOT, 'reports', 'w611-table.json');
  const table = JSON.parse(fs.readFileSync(file, 'utf8'));
  const t0 = process.hrtime.bigint();
  const J = loadJudge(); J.setTable(table);
  const t1 = process.hrtime.bigint();
  const all5 = J.calc(KEYS.map(() => 5));
  const t2 = process.hrtime.bigint();
  const best = J.calc([10, 5, 10, 1, 5, 0, 0, 2, 0, 9, 7, 10]);
  const t3 = process.hrtime.bigint();
  const ms = (a, b) => Number(b - a) / 1e6;
  console.log('まとまり ' + table.g.length / 4 + '・手 ' + table.n + '　読み込み ' + ms(t0, t1).toFixed(1) + 'ms');
  console.log('全員5：差 ' + all5.diff.toFixed(1) + '・点 ' + scoreOf(all5.diff, table.d100) + '・攻め ' + (all5.atk * 100).toFixed(1) + '%　' + ms(t1, t2).toFixed(1) + 'ms（復号を含む）');
  console.log('最強　：差 ' + best.diff.toFixed(1) + '・点 ' + scoreOf(best.diff, table.d100) + '・攻め ' + (best.atk * 100).toFixed(1) + '%　' + ms(t2, t3).toFixed(1) + 'ms');
}
