#!/usr/bin/env node
/* w732-naoshi.js — 枠 732：篩に残る文の直し案を組んで reports/w732-naoshi.tsv に出す。読むだけ（本体・声の台本は書き替えない。当てるのは w732-ate.js が写しで）。
   使い方： node tools/w732-naoshi.js [本体の html]      （リポジトリ直下で。数秒）
   列：棚番号・人格・方言・本体での場所（行と鍵）・今の文・直した文・何の篩に掛かったか
   直しの決め（どれも語尾・人格の言い回しは今の文のまま。足す語は同じ方言・人格の本体の文に既にある物）：
     #35 一 warui の「切る話が2回」：「押し切」が CUT_POS（切[りるれっろ]）に数えられる。「押し切る」→「押し通す」（本体に「押し通」は既に 8 か所）。幼児は「押ちきる」→「押ちとおす」。
     #35 二 yakuhai1 の指示語「そのまま」：後ろが「押し切」なら「まっすぐ」（本体の std・aomori で「まっすぐ押す／参る」の形がある）、後ろに方言の勢いの語（てげ・ガーッと・気張って・一気呵成・ちばって）があれば「そのまま」を外す。
     #25・#26・#35 数の一文（ADV_W706_NUM）で、字の直しで消せる咎め：
       chinroto[0]「放銃率」→「当たり牌を出す率」（攻めの文に守りの話）／chinroto[1] 頭の「イーとキューの刻子が二組あれば、」を外す（場面の文が同じ数を言う）／
       ipeko「一盃口の重なりを残して」→「一盃口に決めて」（場面の文の「残す」と抱える話が2回。chanta の「チャンタに決めて」に揃えた）。
     #36 二つの案に同じ色の語：案2（[1]）の見立ての語を元の語へ戻す（標準か別の方言と同じ字になる時は案1 の方を戻す）。沖縄の合いの手（とー、・だー、・しむさ。等）は外さず同じ方言の別の合いの手へ替える。
       それでも標準と同じ字になる物は、同じ方言の語の表の別の語へ替える（BYHAND）。語は片方の案に残るので、組の語の数（w706-kazoe-hyaku のウ）は減らない見込み。 */
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./w706-kazoe-lib.js');
const argHtml = process.argv.slice(2).find(x => !/^--/.test(x));
const html = fs.readFileSync(argHtml || L.HTML, 'utf8');
const lineOf = name => html.slice(0, html.indexOf('const ' + name + ' = ')).split('\n').length;
function loadConst(name) { const i = html.indexOf('const ' + name + ' = '); const e = html.indexOf('\n', i); return Function('return ' + html.slice(i + ('const ' + name + ' = ').length, e).replace(/;\s*$/, ''))(); }
const W477 = loadConst('ADV_W477'), NUM = loadConst('ADV_W706_NUM');
const LN = { ADV_W477: lineOf('ADV_W477'), ADV_W706_NUM: lineOf('ADV_W706_NUM') };
const G = { '#25': ['shosangen', 'daisangen'], '#26': ['tsuiso', 'shosushi', 'daisushi', 'churen', 'ryuiso', 'chinroto'], '#35': ['chanta', 'ipeko', 'pinfu', 'yakuhai', 'yakuhai1', 'yakuhai2', 'warui'] };
const tanaOf = s => Object.keys(G).find(k => G[k].indexOf(s) >= 0) || '';
const CH = {};   // 場所 → {tana:Set, table, d, p, s, i, before, after, why:[]}
function change(table, d, p, s, i, tana, fn, why) {
  const k = table + '.' + d + '.' + p + '.' + s + '[' + i + ']';
  const src = table === 'ADV_W477' ? W477 : NUM;
  const c = CH[k] || (CH[k] = { tana: new Set(), table, d, p, s, i, before: src[d][p][s][i], after: src[d][p][s][i], why: [] });
  const nx = fn(c.after); if (nx === c.after) return false;
  c.after = nx; c.tana.add(tana); if (c.why.indexOf(why) < 0) c.why.push(why); return true;
}
const cur = (d, p, s, i) => { const k = 'ADV_W477.' + d + '.' + p + '.' + s + '[' + i + ']'; return CH[k] ? CH[k].after : W477[d][p][s][i]; };

/* #35 一・二（場面の文） */
const rows = L.rowsOf(W477); const stdBy = L.stdIndex(rows);
const oshi = t => t.replace(/押し切っ(?=[てと])/g, '押し通し').replace(/押し切り/g, '押し通し').replace(/押し切る/g, '押し通す').replace(/押し切ろ/g, '押し通そ').replace(/押ちきり/g, '押ちとおし').replace(/押ちきる/g, '押ちとおす');
const sono = t => t.replace(/そのまん?ま(?=押し切)/g, 'まっすぐ').replace(/そのまん?ま、?(?=(てげ|ガーッと|気張って|一気呵成|ちばって))/g, '');
rows.filter(r => G['#35'].indexOf(r.scene) >= 0).forEach(r => {
  const hs = L.fixedHits(r, stdBy[r.persona + '|' + r.scene + '|' + r.variant]);
  if (hs.some(h => h.type === '意味の重なり' && /^切る話が/.test(h.why))) change('ADV_W477', r.dial, r.persona, r.scene, r.variant - 1, '#35', oshi, '意味の重なり（切る話が2回：押し切）');
  if (hs.some(h => h.type === '指示語' && /その/.test(h.why))) change('ADV_W477', r.dial, r.persona, r.scene, r.variant - 1, '#35', sono, '指示語（そのまま）');
});

/* 数の一文（字の直しで消せる咎め） */
Object.keys(NUM).forEach(d => Object.keys(NUM[d]).forEach(p => {
  const t = NUM[d][p];
  if (t.chinroto && t.chinroto[0]) change('ADV_W706_NUM', d, p, 'chinroto', 0, '#26', x => x.replace(/放銃率/g, '当たり牌を出す率').replace(/ほーじゅー率/g, '当たり牌を出しゅ率'), '線の後付け（攻めの文に守りの話：放銃）');
  if (t.chinroto && t.chinroto[1]) change('ADV_W706_NUM', d, p, 'chinroto', 1, '#26', x => x.replace(/^イーとキューの(刻子|こーちゅ)が二組あれば、/, ''), '意味の重なり（同じ数を二度：2組）');
  if (t.ipeko && t.ipeko[0]) change('ADV_W706_NUM', d, p, 'ipeko', 0, '#35', x => x.replace(/一盃口の重なりを残して/, '一盃口に決めて').replace(/いーぺーこーの重なりを残して/, 'いーぺーこーに決めて'), '意味の重なり（抱える話が2回：残して）');
}));

/* #36 二つの案に同じ色の語（#35 の直しを当てた後の文で見る） */
function words(file) { try { return (JSON.parse(fs.readFileSync(path.join(L.ROOT, 'reports', file), 'utf8')).entries || []).map(e => e.word); } catch (e) { return []; } }
const forms = w => String(w).replace(/（[^）]*）/g, '').split('／').map(s => s.trim()).filter(s => s.length >= 3);
/* 合いの手（「、」「。」で終わる形）は、前の字がかなか「ー」なら別の語の尾（じょーとー、の「とー、」）なので数えない・外さない（w732-furui.js と同じ） */
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const formRe = f => /[、。]$/.test(f) ? new RegExp('(?<![ぁ-んー])' + esc(f), 'g') : new RegExp(esc(f), 'g');
const hasForm = (t, f) => new RegExp(formRe(f).source).test(t);
/* 見立ての語は元の語へ戻す（案の片方だけ）。合いの手は同じ方言の別の合いの手へ替える（外すと標準の字と同じになる文が多いため） */
const PLAIN = { 'シーサーぬ対子': '対子', '刻子の三つ揃い': '刻子', '石敢當ぬ牌': '安全牌', 'まやーぬ牌': '浮いた牌', '棒鼻の端牌': '端牌', '大小二本差しの対子': '対子', '舁き棒の両面': '両面', '置き盾の安全牌': '安全牌', '端牌のテラス席': '端牌', '屋台の浮き牌': '浮き牌', '外様の字牌': '字牌', '凪の安全牌': '安全牌', '兜首のドラ': 'ドラ', '三本の矢の刻子': '刻子' };
const HEADW = ['とー、', 'だー、'];                                                         // 沖縄の頭の合いの手（どちらも「さあ」）
const ENDW = ['あんやんやー。', 'しむさ。', 'ちびらーさん。', 'じょーとー。', 'かりー。', 'うっさやん。'];   // 沖縄の終わりの合いの手（y1202-w461-okinawa の語）
const BYHAND = {   // 文の形で決めた物：[案の番号, 今の字, 直した字]
  'osaka.sensei.ukai': [1, '先に切りなはれ', '先に手放しなはれ'],   // 「ほかし」は篩の動きの語（ACT）に無く、必ず入れる三つに掛かるので「手放し」
  'kyoto.blunt.cutkeep': [1, 'まず{cut}をほかす。', 'まず{cut}を切る。'],
  'kyoto.sensei.ukai': [1, '先にお切りやす', '先に切っとぉくれやす'],
  'aomori.butler.shosushi': [1, 'せば、対子だけで', 'したばって、対子だけで'],
  'aomori.ichihime.kyu': [1, '約2%だはんで、', '約2%。'],
  'bushi.lady.yakuhai2': [1, '一意専心で押し切って', '脇目も振らず押し切って'],
  'hakata.french.chinroto': [1, '端牌のテラス席、刻子が二組', '端牌の刻子が二組'],
  'miyazaki.french.nito': [0, '対子は凪の安全牌に回しますの', '対子は安全牌に回しますの'],
  /* 武士の一姫の案2 は標準の字に武士の語を一つ足した形なので、語を戻すと標準と同じになる。同じ武士の語の表（y1202-w461-bushi）の別の語へ替える */
  'bushi.ichihime.chi-t': [1, '大小二本差しの対子は、右手と左手の二枚の盾', '対子は、右手と左手の二枚の置き盾'],
  'bushi.ichihime.chiitoi': [1, '大小二本差しの対子が{n}組。一枚きりの牌を入れ替えて、{turn}巡目までに聴牌へ猫足で進むにゃ', '対子が{n}組。一枚きりの牌を入れ替えて、{turn}巡目までに聴牌へ駒を進めるにゃ'],
  'bushi.ichihime.few': [1, '隠れ家になる置き盾の安全牌が少ないにゃ', '隠れ家になる安全牌が少ない、多勢に無勢だにゃ'],
  'bushi.ichihime.honor': [1, '外様の字牌と端がいっぱい', '字牌と外堀の端牌がいっぱい']
};
/* 直した文が、標準か別の方言の同じ場所の字と同じになったら、その直しは採らない（方言どうし同じ字を作らない） */
function clash(d, p, s, i, t) { return L.DIALS.some(o => o !== d && W477[o] && W477[o][p] && W477[o][p][s] && cur(o, p, s, i) === t); }
function tryFix(d, p, s, i, fn, why) {
  const k = 'ADV_W477.' + d + '.' + p + '.' + s + '[' + i + ']'; const was = cur(d, p, s, i); const nx = fn(was);
  if (nx === was || clash(d, p, s, i, nx)) return false;
  return change('ADV_W477', d, p, s, i, '#36', () => nx, why);
}
const left = [];
L.DIALS.forEach(d => Object.keys(W477[d] || {}).forEach(p => {
  const ws = words('y1201-w456-' + p + '.json').concat(d === 'std' ? [] : words('y1202-w461-' + d + '.json'));
  Object.keys(W477[d][p]).forEach(s => {
    if (!W477[d][p][s] || W477[d][p][s].length < 2) return;
    const both = Array.from(new Set(ws.filter(w => forms(w).some(f => hasForm(cur(d, p, s, 0), f)) && forms(w).some(f => hasForm(cur(d, p, s, 1), f)))));
    both.forEach(w => {
      const f = forms(w)[0]; const why = '#36 二つの案に同じ色の語：' + w; const bh = BYHAND[d + '.' + p + '.' + s];
      const still = () => forms(w).some(ff => hasForm(cur(d, p, s, 0), ff)) && forms(w).some(ff => hasForm(cur(d, p, s, 1), ff));
      if (!still()) return;
      let ok = false;
      if (bh) ok = tryFix(d, p, s, bh[0], x => x.split(bh[1]).join(bh[2]), why);
      [1, 0].forEach(i => {
        if (ok) return; const other = cur(d, p, s, 1 - i);
        if (Object.prototype.hasOwnProperty.call(PLAIN, f)) ok = tryFix(d, p, s, i, x => x.replace(formRe(f), () => PLAIN[f]), why);
        else if (HEADW.indexOf(f) >= 0) { const alt = HEADW.find(h => h !== f && !hasForm(other, h)); if (alt) ok = tryFix(d, p, s, i, x => x.replace(formRe(f), () => alt), why); }
        else if (ENDW.indexOf(f) >= 0 || f === 'にじれー') { const alt = ENDW.find(h => h !== f && !hasForm(other, h) && !hasForm(cur(d, p, s, i), h)); if (alt) ok = tryFix(d, p, s, i, x => x.replace(f === 'にじれー' ? /にじれー。$/ : new RegExp(esc(f) + '$'), () => alt), why); }
      });
      /* 見立てを戻すと標準と同じ字になる沖縄の文は、案1 に無い頭の合いの手を足して戻す */
      if (!ok && d === 'okinawa' && Object.prototype.hasOwnProperty.call(PLAIN, f)) { const alt = HEADW.find(h => !hasForm(cur(d, p, s, 0), h) && !hasForm(cur(d, p, s, 1), h)); if (alt) ok = tryFix(d, p, s, 1, x => alt + x.replace(formRe(f), () => PLAIN[f]), why); }
      if (!ok) left.push(d + '.' + p + '.' + s + ' ' + w);
    });
  });
}));

const T = [['棚番号', '人格', '方言', '本体での場所（行か鍵）', '今の文', '直した文', '何の篩に掛かったか']];
Object.keys(CH).sort().forEach(k => { const c = CH[k]; T.push([Array.from(c.tana).join('・') || tanaOf(c.s), L.PERSONA_JA[c.p], L.DIAL_JA[c.d], LN[c.table] + '行 ' + k, c.before, c.after, c.why.join('／')]); });
fs.writeFileSync(L.outPath('w732-naoshi.tsv'), L.tsv(T), 'utf8');
const by = {}; Object.keys(CH).forEach(k => { const c = CH[k]; c.why.forEach(w => { const kk = w.replace(/：.*/, ''); by[kk] = (by[kk] || 0) + 1; }); });
console.log('直し案 ' + (T.length - 1) + ' 行 ' + JSON.stringify(by));
if (left.length) console.log('直し案を組めなかった #36 の組 ' + left.length + '：' + left.join('／'));
console.log('→ ' + L.outPath('w732-naoshi.tsv'));
