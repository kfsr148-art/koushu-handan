#!/usr/bin/env node
'use strict';
// w2022-matome/tameshi/hakari-kensan.js — 紙 2022 の続き：まとめた kensan.js の一回が何に掛かっているかを測る（読むだけ・記録は写しの置き場だけ）。
//   node hakari-kensan.js <kensan.js> <場> <返り> [回]
//   一回を「node の起き上がり・前の版（ban 書きかけ込み）・確かめ（judge）・後の版（ban）・maeOf・記録（kiroku＋atariTasu）」に割り、
//   それぞれの ms を並べる。記録は os.tmpdir() の w2022-hakari-<刻> に置く（本物の iki には書かない）。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const [ks, ba, kaeri, n0] = process.argv.slice(2);
const N = +n0 || 3;
const K = require(path.resolve(ks));
const now = () => Number(process.hrtime.bigint()) / 1e6;
const oki = path.join(os.tmpdir(), 'w2022-hakari-' + Date.now(), 'iki');
fs.mkdirSync(oki, { recursive: true });
const text = fs.readFileSync(kaeri, 'utf8');
const rows = [];
for (let i = 0; i < N; i++) {
  const r = {};
  let t = now(); cp.spawnSync(process.execPath, ['-e', '0'], { windowsHide: true }); r.node = now() - t;
  t = now(); const b0 = K.ban(ba, true); r.ban_mae = now() - t;
  t = now(); const res = K.judge(text, ba); r.judge = now() - t;
  t = now(); const om = K.ban(ba, false).om; r.ban_ato = now() - t;
  t = now(); const m = K.maeOf(ba, b0, om, res.cmd); r.maeOf = now() - t;
  res.ban = b0; if (m.length) res.mae = m;
  t = now(); K.kiroku(oki, 'hakari', res, 0); r.kiroku = now() - t;
  r.kekka = res.kekka;
  rows.push(r);
}
const KEYS = ['node', 'ban_mae', 'judge', 'ban_ato', 'maeOf', 'kiroku'];
console.log(['回'].concat(KEYS, ['結果']).join('\t'));
rows.forEach((r, i) => console.log([i + 1].concat(KEYS.map(k => Math.round(r[k])), [r.kekka]).join('\t')));
console.log('置き場 ' + oki);
