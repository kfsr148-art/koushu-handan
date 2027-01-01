#!/usr/bin/env node
// kazoe1261.js — 紙 w1261 の「無駄」：入れた次の日に、取ってから返した仕事の数を数える（読むだけ・列は書かない）
//   使い方：node kazoe1261.js <kakari.js の道> [<から：秒 か YYYY-MM-DDTHH:mm（+09:00）>] [<まで>]
//   列（narabi.json の kiroku・最後の 200 件）から、台ごとに：取った（toru）・取ってから返した（その後に同じ枠を kaesu／tochuu・紙つきなら同じ紙）・
//   この台でやれないと残した（yarenai）・もう一台が外した（hazushita）を数える。kiroku は 200 件で古い方から消えるので、数えた範囲の頭の刻も出す。
'use strict';
const path = require('path');
const K = require(path.resolve(process.argv[2] || path.join(process.env.USERPROFILE || '', '.claude', 'kakari.js')));
const toS = v => !v ? 0 : /^[0-9]+$/.test(v) ? Number(v) : Math.floor(Date.parse(/[+Z]/.test(v.slice(10)) ? v : v + '+09:00') / 1000);
const kara = toS(process.argv[3]), made = toS(process.argv[4]) || Infinity;
const st = process.env.KAKARI_STORE ? K.dirStore(process.env.KAKARI_STORE) : K.ghStore();
const g = st.get('narabi/narabi.json'); if (!g) { console.log('列が読めない'); process.exit(2); }
const kr = (JSON.parse(g.text).kiroku || []).filter(e => e.at >= kara && e.at < made);
const dai = {}, D = w => (dai[w] = dai[w] || { toru: 0, kaeshita: 0, yarenai: 0, hazusareta: 0 });
const mochi = new Map();   // 鍵＝枠|紙 → 取った台
for (const e of kr) {
  const key = e.waku + '|' + (e.kami || '');
  if (e.ji === 'toru') { D(e.by).toru++; mochi.set(key, e.by); }
  else if (e.ji === 'kaesu' || e.ji === 'tochuu') {
    const k2 = mochi.has(key) ? key : [...mochi.keys()].find(k => k.startsWith(e.waku + '|') && mochi.get(k) === e.by);
    if (k2) { D(e.by).kaeshita++; mochi.delete(k2); }
  }
  else if (e.ji === 'kamiSumi' || e.ji === 'sumi') { for (const k of [...mochi.keys()]) if (k === key || (e.ji === 'sumi' && k.startsWith(e.waku + '|'))) mochi.delete(k); }
  else if (e.ji === 'yarenai') D(e.by).yarenai++;
  else if (e.ji === 'hazushita') D(e.kara).hazusareta++;
}
const z = t => new Date(t * 1000 + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
console.log('数えた範囲：' + (kr.length ? z(kr[0].at) + ' 〜 ' + z(kr[kr.length - 1].at) + '（' + kr.length + ' 件）' : '0 件'));
for (const [w, c] of Object.entries(dai)) console.log(w + '：取った ' + c.toru + '・取ってから返した ' + c.kaeshita + '・やれないと残した ' + c.yarenai + '・印を外された ' + c.hazusareta);
