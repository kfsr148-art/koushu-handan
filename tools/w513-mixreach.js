#!/usr/bin/env node
/* w513-mixreach.js — 枠 513（2026-12-07）：実機が取りに行く方言の声の名を、組み立てと同じ作り方で数える。
   ＊訳：本体は、書いた字（面白みの一言・麻雀の言葉の書いた字・大物の一言・判定の一言）も、方言の時は advMix が文の終わりを
     書き替えることがあり、その時は書き替えた字の声（advy-<字の印>）を先に取りに行き、無ければ標準の声へ落ちる（実機の印「(予)」）。
     枠 507 の総なめ（w507-reach.js）は、静かな字の池を「書いた字のままの名」でしか数えず、advMix が作る名は手を配って偶々出た物しか数えなかった。
     特別な一言（七対子・国士）のように出にくい場面の方言の名が「呼ばない」と見なされ、枝 voice-archive へ外された（advy-f41134dc など）。
   ＊ここでは advMix の本体の字（関数の中身）をそのまま写して、文ごとに「選ばれうる案を全部」返す形に替え、書いた字の池 × 人格 × 方言で
     出うる名を全部数える（並びの前後で選ばれる案が変わるので、どれも出うるとして数える）。
   ＊使い方：node tools/w513-mixreach.js [出し先.json]   → 出うる名・公開に無い名（外した物／台本に無い物）を書く。数秒〜数十秒。 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const HTML = path.join(ROOT, 'koushu-handan.html');
const r507 = fs.readFileSync(path.join(__dirname, 'w507-reach.js'), 'utf8');
const loadBody = new Function('fs', 'path', 'vm', r507.slice(r507.indexOf('function loadBody'), r507.indexOf('function bodyWithVoice')) + '\nreturn loadBody;')(fs, path, vm);
const K = loadBody(fs.readFileSync(HTML, 'utf8')), ev = K.ev;

/* advMix を「案を全部返す」形に写す（字面の錨が合わなければ止まる＝本体が変わったら見直す） */
let src = ev('advMix.toString()');
const a0 = src.indexOf('    const pick = '), a1 = src.indexOf('x.it.alt = true;');
if (a0 < 0 || a1 < 0) { throw new Error('advMix の字が変わった：w513-mixreach.js の写しを見直す'); }
src = src.slice(0, a0) + '    x.opts = ok.length ? ok.map(function (c) { return c + tailCall + end; }) : null;' + src.slice(a1 + 'x.it.alt = true;'.length);
src = src.replace(/^function advMix\(/, 'function (').replace(/\}\s*$/, '  return all;\n}');
const mixOpts = ev('(' + src + ')');

const TONES = ev('ADV_TONE_KEYS'), DIALS = ['', 'miyazaki', 'hakata', 'osaka', 'kyoto', 'aomori', 'okinawa', 'bushi', 'yoji'];
const PD = ev('ADV_PERSONA_DIAL'), CH = ev('ADV_CHARA'), POL = ev('ADV_POLITE');
const dv = ev('advDialVoice'), hc = ev('advHeadCands'), big = ev('advBigLine'), OMO = ev('ADV_OMO'), WL = ev('ADV_WORD_LIT');
ev('globalThis.__fl = function(b, p, d){ lastBorderline = b; lastPhoenix = p; lastDragon = d; };');

/* 一つの書いた字 T を、人格 t・方言 di の組み立てに通した時に出うる字を全部返す（advTalk の advMix の呼び方と同じ前提） */
function variants(T, t, di) {
  if (!di || di === 'yoji') { return [T]; }
  const pd = (PD[t] || {})[di] || null;
  const bk = (pd && (pd.std !== undefined || pd.fx)) ? pd : null;
  if (bk && bk.std) { return [T]; }
  let chara = CH[di] && CH[di][t];
  if (bk && chara) { chara = { k: chara.k, c: (bk.c !== undefined ? bk.c : chara.c) }; }
  const items = [{ text: T, li: 0, ti: 0 }];
  const all = mixOpts(items, t, di, !!POL[t], chara ? chara.c : '');
  let outs = [''];
  const ss = T.match(/[^。！？]*[。！？]+/g) || [], rem = T.slice(ss.join('').length);
  ss.forEach(function (s, j) { const x = all[j]; const op = (x && x.opts) ? x.opts : [s]; const n = []; outs.forEach(o => op.forEach(c => n.push(o + c))); outs = n; });
  return Array.from(new Set(outs.map(o => o + rem)));
}

const names = new Map();   // 名 → { text, from }
const add = (txt, from) => { const n = dv(txt); if (!names.has(n)) names.set(n, { text: txt, from }); };
let srcN = 0;
/* 面白みの一言・麻雀の言葉の書いた字（鍵が 方言:人格） */
[['omo', OMO], ['word', WL]].forEach(([kind, TB]) => Object.keys(TB).forEach(key => {
  const [di, t] = key.split(':');
  const vals = kind === 'omo' ? [].concat(...Object.keys(TB[key]).map(sc => TB[key][sc])) : Object.keys(TB[key]).map(id => TB[key][id]);
  vals.forEach(T => { if (typeof T !== 'string') return; srcN++; variants(T, t, di).forEach(v => add(v, kind + ' ' + key)); });
}));
/* 大物の一言・判定の一言（人格 × 方言） */
[[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach(([b, p, d]) => { K.ctx.__fl(!!b, !!p, !!d); [true, false].forEach(at => TONES.forEach(t => DIALS.forEach(di => {
  ['n', 'd', 't'].forEach(m => hc(at, t, di, m).forEach(T => { srcN++; variants(T, t, di).forEach(v => add(v, 'head ' + di + ':' + t)); }));
  const s = big(t, di, at); if (s) { srcN++; variants(s, t, di).forEach(v => add(v, 'big ' + di + ':' + t)); }
}))); });

const used = new Set(fs.readFileSync(path.join(ROOT, 'voice-used.txt'), 'utf8').split(/\r?\n/).map(s => s.trim().replace(/[.]m4a$/, '')).filter(Boolean));
const arc = new Set(fs.readFileSync(path.join(ROOT, 'voice-archived.txt'), 'utf8').split(/\r?\n/).map(s => s.trim().replace(/[.]m4a$/, '')).filter(Boolean));
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-advice-dial.json'), 'utf8'));
const miss = { archived: [], inScript: [], noScript: [] };
names.forEach((v, n) => {
  if (used.has(n) && fs.existsSync(path.join(ROOT, n + '.m4a'))) { return; }
  const row = { name: n, text: v.text, from: v.from };
  if (arc.has(n)) { miss.archived.push(row); } else if (D[n]) { miss.inScript.push(row); } else { miss.noScript.push(row); }
});
const out = { srcTexts: srcN, names: names.size, missing: { archived: miss.archived.length, inScript: miss.inScript.length, noScript: miss.noScript.length }, rows: miss };
module.exports = { names: Array.from(names.keys()), out };   // w507-reach.js の総なめも、この数え方を「呼ぶ」に足す
if (require.main === module) {
  console.log(JSON.stringify(out.missing), '書いた字 ' + srcN + '・出うる名 ' + names.size);
  if (process.argv[2]) { fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1)); }
}
