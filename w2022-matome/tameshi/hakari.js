#!/usr/bin/env node
'use strict';
// w2022-matome/tameshi/hakari.js — 紙 2022 の「無駄」：一枚の紙で増える秒を、入れる前と後で並べる（読むだけ）。
//   node hakari.js kensan <写しの家> <場> <返り> [回]   … 前（家の rokutsu/mae の kensan.js 控え）と後（家の kensan.js）を交互に（--kiroku 無し）
//   node hakari.js jou <写しの家> <場> [回]             … 紙の始めの一行（rokutsu/jou.js --hajime）
//   node hakari.js okure <写しの家> <場> [回]           … 遅れの一行（okure.js・--kiroku 無し・ls-remote 一回）
//   結果は一行ずつ hakari.tsv に足す。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const [te, ie, ba, x, y] = process.argv.slice(2);
const kai = +(te === 'kensan' ? y : x) || 3;
const ms = (args) => { const t0 = process.hrtime.bigint(); const r = cp.spawnSync(process.execPath, args, { cwd: ba, encoding: 'utf8', windowsHide: true, timeout: 25000 }); return { ms: Number(process.hrtime.bigint() - t0) / 1e6, code: r.status, out: (r.stdout || '').trim().slice(0, 120) }; };
const out = [];
if (te === 'kensan') {
  const mae = fs.readdirSync(path.join(ie, 'rokutsu', 'mae')).find(n => n.startsWith('kensan.js.'));
  const maeF = path.join(ie, 'rokutsu', 'mae-kensan-' + process.pid + '.js'); fs.copyFileSync(path.join(ie, 'rokutsu', 'mae', mae), maeF);
  for (let i = 0; i < kai; i++) {
    const a = ms([maeF, x, '--dir', ba]), b = ms([path.join(ie, 'kensan.js'), x, '--dir', ba]);
    out.push(['kensan', i + 1, Math.round(a.ms), Math.round(b.ms), a.out.split('\t')[0], b.out.split('\t')[0]].join('\t'));
  }
  fs.unlinkSync(maeF);
} else if (te === 'jou') {
  for (let i = 0; i < kai; i++) { const b = ms([path.join(ie, 'rokutsu', 'jou.js'), '--hajime', ba]); out.push(['jou', i + 1, 0, Math.round(b.ms), '-', b.out || '（一行無し）'].join('\t')); }
} else if (te === 'okure') {
  for (let i = 0; i < kai; i++) { const b = ms([path.join(ie, 'okure.js'), '--dir', ba]); out.push(['okure', i + 1, 0, Math.round(b.ms), '-', b.out || '（一行無し）'].join('\t')); }
} else { console.log('使い方：node hakari.js kensan|jou|okure …'); process.exit(2); }
fs.appendFileSync(path.join(__dirname, 'hakari.tsv'), out.join('\n') + '\n');
console.log('種\t回\t前 ms\t後 ms\t前の結果\t後の結果'); console.log(out.join('\n'));
