// 紙 2019：一回の書き込みで増える秒。元（frame-in だけ）と直した写し（ban で読む＋frame-in --ban）を交互に N 回ずつ。node tameshi/hakari.js [--n 5]
'use strict';
const path = require('path'), D = require('./dougu.js');
const N = Number((process.argv[3] || '5'));
const dm = D.oki(path.join(__dirname, '..', 'job-sync.moto.js'), 'hm'), ds = D.oki(path.join(__dirname, '..', 'job-sync.js'), 'hs');
const moto = [], shin = [], ban = [];
for (let i = 0; i < N; i++) {
  const at = '2026-12-31 11:' + String(i).padStart(2, '0') + ':00', h = '枠 ' + (9500 + i) + ' 測り';
  moto.push(D.js(dm, ['frame-in', at, h, '--steps', 'a|b', '--mikomi', '5']).ms);
  const b = D.js(ds, ['ban']); ban.push(b.ms);
  shin.push(b.ms + D.js(ds, ['frame-in', at, h, '--steps', 'a|b', '--mikomi', '5', '--ban', b.out.trim()]).ms);
}
const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(JSON.stringify({ n: N, moto_ms: moto, shin_ms: shin, ban_ms: ban, moto_naka: med(moto), shin_naka: med(shin), fueta_naka_ms: med(shin) - med(moto) }));
