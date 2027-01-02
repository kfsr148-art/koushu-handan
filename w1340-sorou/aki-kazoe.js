// 紙 w1340-sorou の分け 29（枠 1340）：回り手の log から「取れる紙が在るのに空いていた人」を数える（tameshi.ps1 -Haya の数え方と同じ）。
//   使い方：node aki-kazoe.js <nidaime-shigoto.log または haya-29.log> [紙の枚数=32] [早回しの倍=5]
//   空き＝min(まだどの働き手も受け持っていない紙＝紙 − 起こした働き手の計, 一度に起こせる数 − 走っている働き手)。秒ごとに足す。
'use strict';
const fs = require('fs');
const [, , file, kamiS, hayaS] = process.argv;
if (!file) { console.error('使い方：node aki-kazoe.js <log> [紙の枚数] [早回しの倍]'); process.exit(1); }
const K = Number(kamiS || 32), H = Number(hayaS || 5);
const L = fs.readFileSync(file, 'utf8').split(/\r?\n/);
let cap = 0, alive = 0, taken = 0, started = 0, firstEnd = null;
const ev = [];
for (const l of L) {
  const m = l.match(/^([0-9]{4}-[0-9]{2}-[0-9]{2}) ([0-9]{2}:[0-9]{2}:[0-9]{2}) (.*)$/);
  if (!m) continue;
  const t = Date.parse(m[1] + 'T' + m[2] + '+09:00') / 1000, s = m[3];
  let mm;
  if ((mm = s.match(/pool: [0-9]+ paper\(s\) waiting, up to ([0-9]+) at once/))) cap = Number(mm[1]);
  else if ((mm = s.match(/pool: worker [0-9]+ (ended well: one more|fell \([a-z-]+\)): ([0-9]+) at once from now/))) cap = Number(mm[2]);
  else if (/pool: worker [0-9]+ started/.test(s)) { alive++; started++; }
  else if (/pool: worker [0-9]+ ended: /.test(s)) { alive = Math.max(0, alive - 1); if (firstEnd === null) firstEnd = t; }
  else if (/^\[s[0-9]+\] take w9340-sorou-/.test(s)) taken++;
  ev.push([t, Math.max(0, Math.min(K - Math.max(taken, started), cap - alive)), m[2]]);
}
let hito = 0, byou = 0, max = 0, atama = 0;
const kire = [];
for (let i = 0; i < ev.length - 1; i++) {
  const d = ev[i + 1][0] - ev[i][0], v = ev[i][1];
  hito += v * d; if (v > 0) byou += d; if (v > max) max = v;
  if (firstEnd === null || ev[i][0] < firstEnd) atama += v * d; else if (v > 0 && d > 0) kire.push(ev[i][2] + ' ' + v + '人×' + d + '秒');
}
console.log('空いていた人（取れる紙が在るのに）人秒 ' + hito + '・その秒 ' + byou + '・一番多い ' + max + ' 人・頭の立ち上がり 人秒 ' + atama + '・一人目が済んでから 人秒 ' + (hito - atama) +
  '・早回し ' + H + ' 倍（本物の刻に直して 人分 ' + Math.round(hito * H / 6) / 10 + '・その分 ' + Math.round(byou * H / 6) / 10 + '）・起こした働き手 ' + started + '・取った紙 ' + taken);
console.log('一人目が済んでからの空き：' + (kire.length ? kire.join(' | ') : 'なし'));
