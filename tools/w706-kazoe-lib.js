'use strict';
/* w706-kazoe-lib.js — 枠 706：数えの台本が共有する読み口（読むだけ。本体・声の台本は書き替えない）。
   読む物：koushu-handan.html の ADV_W477（方言→人格→場面→[案1,案2]）、tools/w458-check.js、tools/w463-yoji-check.js。 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
/* 読む本体と書き出す先は環境で替えられる（直しを当てた写しへ当てる時）：W706_HTML＝本体の写しの道／W706_OUT＝tsv を書く入れ物 */
const HTML = process.env.W706_HTML || path.join(ROOT, 'koushu-handan.html');
const DEFENCE = ['kyu', 'cheap', 'far', 'shape', 'honor', 'few', 'pair', 'cutkeep', 'chi-t', 'chi-f', 'nito', 'jihai', 'ukai', 'sobat', 'jihaio', 'sen', 'warui'];   // 守りの場面（それ以外は攻め。reports/y1203-w477-std.json の side と同じ）
const PERSONA_JA = { butler: '執事', strategist: '軍師', blunt: 'ずんだ', lady: 'お嬢様', french: 'マダム', ichihime: '一姫', sensei: '先生' };
const DIAL_JA = { std: '標準', miyazaki: '宮崎', hakata: '博多', osaka: '大阪', kyoto: '京都', aomori: '青森', okinawa: '沖縄', bushi: '武士', yoji: '幼児' };
const DIALS = ['std', 'miyazaki', 'hakata', 'osaka', 'kyoto', 'aomori', 'okinawa', 'bushi', 'yoji'];
function loadW477(html) {
  const h = html || fs.readFileSync(HTML, 'utf8');
  const i = h.indexOf('const ADV_W477 = ');
  if (i < 0) throw new Error('ADV_W477 が見つからない');
  const e = h.indexOf('\n', i);
  return Function('return ' + h.slice(i + 'const ADV_W477 = '.length, e).replace(/;\s*$/, ''))();
}
function sideOf(scene) { return DEFENCE.indexOf(scene) >= 0 ? '守り' : '攻め'; }
/* 行の一覧：{dial, persona, scene, variant(1/2), side, text} */
function rowsOf(w477) {
  const out = [];
  DIALS.forEach(d => { const dd = w477[d] || {}; Object.keys(dd).forEach(p => Object.keys(dd[p]).forEach(s => dd[p][s].forEach((t, k) => out.push({ dial: d, persona: p, scene: s, variant: k + 1, side: sideOf(s), text: t })))); });
  return out;
}
/* 篩（tools/w458-check.js）の当て方。幼児だけ、字面の動詞で見る型は同じ文の標準の字で見て、幼児の字の形が決める型は幼児の字で見る（枠 706 #35）。
   stdRow＝同じ人格・場面・案の標準の行。標準と大人の方言は w458 をそのまま当てる。 */
const STD_TYPES = ['線の後付け', '意味の重なり', '必ず入れる三つ', '結論の言い直し', 'いつまで（攻め）'];
function fixedHits(row, stdRow) {
  const W = require('./w458-check.js');
  const before = madeWa(W.checkLine(row), row);
  if (row.dial !== 'yoji' || !stdRow) return before;
  const hs = madeWa(W.checkLine(stdRow), stdRow);
  /* 同じ語尾の連続：幼児の「でしゅ」「ましゅ」は終わりの2字が同じ「しゅ」になり、標準の「です」「ます」（別の鍵）と食い違う。です・ますへ戻して数える */
  const back = Object.assign({}, row, { text: row.text.replace(/でしゅ/g, 'です').replace(/ましゅ/g, 'ます') });
  const gb = W.checkLine(back).filter(h => h.type === '同じ語尾の連続');
  return before.filter(h => STD_TYPES.indexOf(h.type) < 0 && h.type !== '同じ語尾の連続').concat(gb, hs.filter(h => STD_TYPES.indexOf(h.type) >= 0));
}
/* 枠 706 の窓の決め：「{turn}巡目までは押し切って」は正しい文。w458 は「まで（に／の／には）」しか認めないので、「までは」の時だけ形の咎めを外す
   （{turn} の数・目当て・巡目の二つ目・牌の動きの咎めはそのまま残す） */
const MADE_FORM = '「{turn}巡目まで（に／の）」の形でない';
function madeWa(hits, row) { return /\{turn\}巡目までは/.test(String(row.text || '')) ? hits.filter(h => !(h.type === 'いつまで（攻め）' && h.why === MADE_FORM)) : hits; }
function stdIndex(rows) { const m = {}; rows.filter(r => r.dial === 'std').forEach(r => { m[r.persona + '|' + r.scene + '|' + r.variant] = r; }); return m; }
function tsv(rows) { return rows.map(r => r.map(x => String(x === undefined ? '' : x).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n') + '\n'; }
function outPath(name) { return path.join(process.env.W706_OUT || path.join(ROOT, 'reports'), name); }
module.exports = { madeWa, ROOT, HTML, DEFENCE, PERSONA_JA, DIAL_JA, DIALS, loadW477, sideOf, rowsOf, fixedHits, stdIndex, STD_TYPES, tsv, outPath };
