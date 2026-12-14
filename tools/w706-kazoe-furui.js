#!/usr/bin/env node
/* w706-kazoe-furui.js — 枠 706（#35）：幼児の篩の「拾いすぎ」を直した数え方。前→後の件数を出す。読むだけ。
   使い方： node tools/w706-kazoe-furui.js [--list]      （リポジトリ直下で。数秒）
   読む物： koushu-handan.html の ADV_W477（9つの方言×7人格×48場面×2案＝6048文）／tools/w458-check.js（標準と大人の方言の篩）
   出す物： reports/w706-kazoe-furui.tsv（方言ごとの 前・後）／reports/w706-kazoe-furui-yoji.tsv（幼児の一文ごと：前の型・後の型・訳）
   前＝今の篩（w458-check.js）をそのまま幼児の字に当てた数（枠 514 の 224 に当たる物）。
   後＝幼児の字は音が崩れている（残して→残ちて・切る→きりゅ）ので、字面の動詞で見る型は「同じ文の標準の字」で見る。
       標準の字で見る型  ：線の後付け／意味の重なり／必ず入れる三つ／結論の言い直し／いつまで（攻め）
       幼児の字で見る型  ：指示語／同じ語尾の連続／文の終わりの禁止／牌の読み／呼び名／ヨシ／長さ（幼児の字の形そのものが決める物）
   標準・大人の方言7つは字面の直しはしない。ただし全部の方言で「{turn}巡目までは押し切って」を正しい形と認める（枠 706 の窓の決め・lib の madeWa。
       w458 は「まで（に／の／には）」しか認めず yakuhai1/2 の 24 文×9 方言を拾っていた）。本体の写しへ当てる時は W706_HTML・W706_OUT（lib）。
   同じ語尾の連続は、幼児の「でしゅ」「ましゅ」を「です」「ます」へ戻して数える（終わりの2字が同じ「しゅ」になる拾いすぎを外す）。 */
'use strict';
const fs = require('fs');
const L = require('./w706-kazoe-lib.js');
const W = require('./w458-check.js');
const STD_TYPES = ['線の後付け', '意味の重なり', '必ず入れる三つ', '結論の言い直し', 'いつまで（攻め）'];
const key = r => r.persona + '|' + r.scene + '|' + r.variant;
const w477 = L.loadW477(); const rows = L.rowsOf(w477);
const stdBy = {}; rows.filter(r => r.dial === 'std').forEach(r => { stdBy[key(r)] = r; });
const typesOf = hs => Array.from(new Set(hs.map(h => h.type)));
const SAMPLES = [];   // 拾いすぎで外した文（--sample で等間隔に20本、標準の字と並べて出す。目で確かめる用）
const T = [['方言', '文の数', '前（引っかかった文）', '後（引っかかった文）', '前の型ごと', '後の型ごと']];
const detail = [['方言', '人格', '場面', '案', '前の型', '後の型', '訳']];
const tally = hs => { const o = {}; hs.forEach(x => { o[x] = (o[x] || 0) + 1; }); return JSON.stringify(o); };
L.DIALS.forEach(d => {
  const rs = rows.filter(r => r.dial === d); let bf = 0, af = 0; const bt = [], at = [];
  rs.forEach(r => {
    const before = W.checkLine(r); const bty = typesOf(before);
    const after = L.fixedHits(r, stdBy[key(r)]);   // 数え方の本体は tools/w706-kazoe-lib.js の fixedHits（#25・#26 の台本と同じ物）
    const aty = typesOf(after);
    if (bty.length) { bf++; bty.forEach(x => bt.push(x)); }
    if (aty.length) { af++; aty.forEach(x => at.push(x)); }
    if (d === 'yoji' && bty.filter(x => aty.indexOf(x) < 0).length) SAMPLES.push({ r, std: stdBy[key(r)].text, gone: bty.filter(x => aty.indexOf(x) < 0) });
    if (d === 'yoji' && (bty.length || aty.length)) {
      const gone = bty.filter(x => aty.indexOf(x) < 0), kept = aty;
      detail.push([DIAL(d), L.PERSONA_JA[r.persona], r.scene, r.variant, bty.join('・'), aty.join('・'), (gone.length ? '拾いすぎで外した：' + gone.join('・') : '') + (kept.length ? (gone.length ? '／' : '') + '残る：' + after.map(h => h.type + '＝' + h.why).join(' ').slice(0, 120) : '')]);
    }
  });
  T.push([DIAL(d), rs.length, bf, af, tally(bt), tally(at)]);
});
function DIAL(d) { return L.DIAL_JA[d]; }
fs.writeFileSync(L.outPath('w706-kazoe-furui.tsv'), L.tsv(T), 'utf8');
fs.writeFileSync(L.outPath('w706-kazoe-furui-yoji.tsv'), L.tsv(detail), 'utf8');
T.slice(1).forEach(r => console.log(r[0] + '：' + r[1] + '文　前 ' + r[2] + ' → 後 ' + r[3] + '　前の型 ' + r[4] + '　後の型 ' + r[5]));
console.log('→ reports/w706-kazoe-furui.tsv ・ reports/w706-kazoe-furui-yoji.tsv（幼児の一文ごと ' + (detail.length - 1) + '行）');
if (process.argv.includes('--sample')) { const n = 20, step = Math.max(1, Math.floor(SAMPLES.length / n)); for (let i = 0, k = 0; k < n && i < SAMPLES.length; i += step, k++) { const s = SAMPLES[i]; console.log('[' + (k + 1) + '] ' + L.PERSONA_JA[s.r.persona] + ' ' + s.r.scene + ' ' + s.r.variant + '｜外した型：' + s.gone.join('・') + '\n  幼児：' + s.r.text + '\n  標準：' + s.std); } }
if (process.argv.includes('--list')) detail.slice(1).filter(r => r[5]).forEach(r => console.log(r.join(' ｜ ')));
