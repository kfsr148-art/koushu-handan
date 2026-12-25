#!/usr/bin/env node
/* w706-kazoe-gobi.js — 枠 706（#35・#43）：語尾が二文続く所の場所を出す。読むだけ。
   使い方： node tools/w706-kazoe-gobi.js      （リポジトリ直下で。数秒）
   読む物： koushu-handan.html の ADV_W477（6048文）／tools/w458-check.js（語尾の鍵：のだ・にゃ・ぞ・だ・終わりの2字）／scratchpad/jobs/v1522/advdup.js（方言の語尾 ばい・たい・やで… の二文続き）
   二つの目で見て、どちらかが拾った所を一件ずつ並べる。幼児は w458 の目を「でしゅ→です・ましゅ→ます」へ戻して当てる（tools/w706-kazoe-lib.js の fixedHits）。
   出す物： reports/w706-kazoe-gobi.tsv（方言・人格・場面・案・どの目・続く二文の終わり・文の全部）。標準出力に目ごと・方言ごとの件数と、場所の一覧。 */
'use strict';
const fs = require('fs'), path = require('path');
const L = require('./w706-kazoe-lib.js');
const dup = require(path.join(L.ROOT, 'scratchpad', 'jobs', 'v1522', 'advdup.js'));
const rows = L.rowsOf(L.loadW477()); const stdBy = L.stdIndex(rows);
const T = [['方言', '人格', '場面', '案', '攻守', 'どの目', '続く二文の終わり', '文の全部']];
const cnt = { w458: 0, advdup: 0 }, byDial = {}, where = [];
rows.forEach(r => {
  const f = {};
  L.fixedHits(r, stdBy[r.persona + '|' + r.scene + '|' + r.variant]).filter(h => h.type === '同じ語尾の連続').forEach(h => { f.w458 = (f.w458 || []).concat(h.why); });
  dup.scan(r.text, r.dial === 'std' ? '' : r.dial, r.persona).filter(i => i.k === 'rep').forEach(i => { f.advdup = (f.advdup || []).concat(i.s ? '…' + String(i.s).slice(-14) : '二文続き'); });
  Object.keys(f).forEach(k => { f[k].forEach(why => { cnt[k]++; byDial[L.DIAL_JA[r.dial]] = (byDial[L.DIAL_JA[r.dial]] || 0) + 1; T.push([L.DIAL_JA[r.dial], L.PERSONA_JA[r.persona], r.scene, r.variant, r.side, k === 'w458' ? 'w458の語尾の鍵' : 'advdupの方言語尾', why, r.text]); where.push(L.DIAL_JA[r.dial] + '×' + L.PERSONA_JA[r.persona] + '×' + r.scene + ' 案' + r.variant + '（' + k + '）' + why); }); });
});
fs.writeFileSync(L.outPath('w706-kazoe-gobi.tsv'), L.tsv(T), 'utf8');
console.log('見た文 ' + rows.length + '（9方言×7人格×48場面×2案）。語尾が二文続く所：w458 の目 ' + cnt.w458 + '・advdup の目 ' + cnt.advdup + '　方言ごと ' + JSON.stringify(byDial));
where.forEach(x => console.log(' ' + x));
console.log('→ reports/w706-kazoe-gobi.tsv（' + (T.length - 1) + '行）');
