#!/usr/bin/env node
// 枠 四百六十三：⑨幼児 の行の篩（この行だけの決まり）。w458 の篩（標準語の表で見る）とは別に回す。
//   使い方： node tools/w463-yoji-check.js reports/y1202-w463-yoji.json [--list] [--out <結果のJSON>]
//   入力  ： [{personaKey, persona, scene, variant, side, std, text}] の配列（std＝標準の文・text＝幼児の文）
//   型は十一：
//     入れ物          … {n} {turn} {cut} 等が標準の文と同じ数だけある
//     ヨシ            … 「ヨシ」「よし」「よーし」を書かない（「よしょ」のように拗音が続く物は数えない）
//     音の決まり      … 幼児の音の決まり（tools/w463-yoji-yomi.js）をもう一度当てても一字も変わらない（＝さ・す・せ・そ・ざ・ず・ぜ・ぞ・つ が残っていない、
//                       「し」は拗音か隣が ち・ちゃ・ちゅ・ちょ の時だけ、字のまま残した漢字・かたかなは読みが決まりで変わらない物だけ）。ら行は決まりが触らない
//     読みの無い漢字  … 読みの表に無い漢字の続き（音の決まりを確かめられない）
//     ら行            … 標準の文と幼児の文の読みで、ら行の数が同じ（手直しした文は、幼児の数が標準を越えない）
//     語尾の持ち主    … 文の終わり（と「、」の前）に、他の行（方言・武士）の語尾が無い
//     語尾の表        … かなで終わる文の終わりの二字が、その人格の標準の文を音の決まりで崩した終わりの表にある（体言止め・入れ物で終わる文は見ない）
//     使わない言葉    … 人格ごとの ⑨ の「使わない言葉」（reports/kuchou-*.md の ⑨幼児）
//     文の終わりの禁止 … 幼児の形の「〜な」の禁止（しゅな・ちゅな 等）・「〜てはいけない」で言い切らない（様態の「しょうな」は数えない）
//     呼び名          … 呼びかけの語を入れない（標準の部品にも無い）
//     長さ            … w458 と同じ（一文40字・四文なら24字・五文以上は不可。入れ物は4字）
'use strict';
const fs = require('fs');
const path = require('path');
const Y = require('./w463-yoji-yomi.js');
const W = require('./w458-check.js');

const TYPES = ['入れ物', 'ヨシ', '音の決まり', '読みの無い漢字', 'ら行', '語尾の持ち主', '語尾の表', '使わない言葉', '文の終わりの禁止', '呼び名', '長さ'];

const FORBID = {                                                     // ⑨幼児 の節の「使わない言葉」
  butler: [/ぼく|ボク/, /おともだち/],
  strategist: [/しぇんしぇい|せんせい/, /みんな/, /かんがえてごらん/, /のだ/],
  blunt: [/なのだよー/, /みんな/, /よー[。！]/],
  lady: [/よー[。！]/, /ますよー|ましゅよー/],
  french: [/あらあら/, /みんな/, /ござ|ごじゃ/],
  ichihime: [/にゃよー/, /よー[。！]/],
  sensei: [/せんせい|しぇんしぇい/, /みんな/, /はーい、きいてね/, /よー[。！]/]
};
const OTHER_END = /((?<![みしりきちいえけせて])たい|ねん|やで|やわ|ばい|っちゃ|けん|どす|はる|おす|びょん|やん|さー|ござる|まっせ|だす|おます|なはれ|やす|ごわす|ちょる|がや|だべ|(?<![ごぎ])じゃ)$/;
const KINSHI = /((?<![よしょ])うな|しゅな|ちゅな|[るくぐぬぶむ]な)$/;
const KINSHI_NEG = /(てはいけ(ない|ましぇん)|てはなら(ない|ぬ)|ちゃだめ|じゃだめ)$/;
const YOBINA = /(お客様|お客しゃま|ご主人|ごしゅじん|モナミ|しょなた|そなた|あなた|おぬち|おぬし|旦那|だんなしゃま|皆様|みなしゃん|みんな|諸君|マドモアゼル|ムッシュ)/;

function readingOf(t) { return Y.segments(t).map(g => (g.r === null || g.r === undefined ? '' : g.r)).join(''); }
function countRa(s) { return (s.match(/[らりるれろ]/g) || []).length; }
function phs(t) { return (t.match(/\{[a-z0-9]+\}/g) || []).sort().join(','); }
function kanaEnd(s) { const b = W.sentences(s).length ? s : s; const x = String(b).replace(/[。！？!?…\s」』]+$/, '').replace(/、(ウィ|ノン|ね|よ)$/, ''); return /[ぁ-んー]{2}$/.test(x) ? x.slice(-2) : ''; }

function buildEndTable(items) {
  const tab = {};
  items.forEach(e => { const k = e.personaKey; tab[k] = tab[k] || new Set(); W.sentences(Y.toYoji(e.std).text).forEach(s => { const x = kanaEnd(s); if (x) tab[k].add(x); }); });
  return tab;
}

function checkLine(e, endTab, overKeys) {
  const out = []; const t = String(e.text || ''); const key = e.personaKey + '|' + e.scene + '|' + e.variant;
  if (phs(t) !== phs(e.std)) out.push({ type: '入れ物', why: '標準 ' + phs(e.std) + '／幼児 ' + phs(t) });
  const y = /(ヨシ|よし(?![ゃゅょぇ])|よーし)/.exec(t); if (y) out.push({ type: 'ヨシ', why: y[0] });
  const segs = Y.segments(t); const nr = Y.applyRule(segs);
  segs.forEach((g, i) => {
    if (g.unknown) out.push({ type: '読みの無い漢字', why: g.s });
    else if (g.r !== null && g.r !== undefined && nr[i] !== g.r) out.push({ type: '音の決まり', why: g.s + '（' + g.r + '→' + nr[i] + '）' });
  });
  const ra0 = countRa(readingOf(e.std)), ra1 = countRa(readingOf(t));
  if (overKeys.has(key) || e.words461 ? ra1 > ra0 + ((e.words461 || []).join('').match(/[らりるれろ]/g) || []).length : ra1 !== ra0) out.push({ type: 'ら行', why: '標準 ' + ra0 + '／幼児 ' + ra1 });
  const ss = W.sentences(t);
  ss.forEach(s => {
    const b = s.replace(/[。！？!?…\s」』]+$/, '').replace(/、(ウィ|ノン|ね|よ)$/, '');
    b.split('、').forEach((c, i, a) => {
      const m = OTHER_END.exec(c); if (m) out.push({ type: '語尾の持ち主', why: m[0] + '（' + c.slice(-8) + '）' });
      if (KINSHI.test(c)) out.push({ type: '文の終わりの禁止', why: c.slice(-8) + (i < a.length - 1 ? '（「、」の前）' : '') });
    });
    if (KINSHI_NEG.test(b)) out.push({ type: '文の終わりの禁止', why: b.slice(-10) });
    const x = kanaEnd(s); if (x && !(endTab[e.personaKey] && endTab[e.personaKey].has(x))) out.push({ type: '語尾の表', why: x + '（' + s.slice(-10) + '）' });
  });
  (FORBID[e.personaKey] || []).forEach(re => { const m = re.exec(t); if (m) out.push({ type: '使わない言葉', why: m[0] }); });
  const yb = YOBINA.exec(t); if (yb) out.push({ type: '呼び名', why: yb[0] });
  ss.forEach(s => { const n = W.slen(s); if (n > 40) out.push({ type: '長さ', why: '一文が' + n + '字' }); });
  if (ss.length > 4) out.push({ type: '長さ', why: '一場面に' + ss.length + '文' });
  else if (ss.length === 4 && ss.some(s => W.slen(s) > 24)) out.push({ type: '長さ', why: '四文のうち24字を越える文' });
  return out;
}

function checkAll(items) {
  let over = {}; try { over = JSON.parse(fs.readFileSync(path.join(__dirname, 'w463-yoji-over.json'), 'utf8')); } catch (e) { /* 無し */ }
  const overKeys = new Set(Object.keys(over));
  const endTab = buildEndTable(items);
  const counts = {}, hits = {}; TYPES.forEach(k => { counts[k] = 0; hits[k] = 0; });
  const flagged = [];
  items.forEach(e => {
    const hs = checkLine(e, endTab, overKeys); const seen = {};
    hs.forEach(h => { hits[h.type]++; if (!seen[h.type]) { seen[h.type] = 1; counts[h.type]++; } });
    if (hs.length) flagged.push({ key: e.personaKey + '|' + e.scene + '|' + e.variant, std: e.std, text: e.text, hits: hs });
  });
  return { total: items.length, flaggedLines: flagged.length, counts, hits, flagged };
}
module.exports = { TYPES, checkAll };

if (require.main === module) {
  const a = process.argv.slice(2); const file = a.find(x => !/^--/.test(x));
  if (!file) { console.error('使い方： node tools/w463-yoji-check.js <幼児の文のJSON> [--list] [--out <結果>]'); process.exit(2); }
  const res = checkAll(JSON.parse(fs.readFileSync(file, 'utf8')));
  const oi = a.indexOf('--out'); if (oi >= 0 && a[oi + 1]) fs.writeFileSync(a[oi + 1], JSON.stringify(res, null, 1));
  console.log('文の数 ' + res.total + '・引っかかった文 ' + res.flaggedLines);
  TYPES.forEach(k => console.log('  ' + k + '：' + res.counts[k] + '文（' + res.hits[k] + '所）'));
  if (a.indexOf('--list') >= 0) res.flagged.forEach(f => { console.log(f.key + '｜' + f.text); f.hits.forEach(h => console.log('    [' + h.type + '] ' + h.why)); });
  process.exit(res.flaggedLines ? 1 : 0);
}
