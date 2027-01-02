// 台の nidaime-shigoto.log から「取れる紙が在るのに空いていた人」を一秒ずつ数える
// 空き(t) = min(上限 − 起きている働き手, 誰も取っていない紙)。回りと回りの間（回りが居ない秒）は上限 = 前の回りの上限で数える。
const fs = require('fs');
const [, , file, kamiS, baiS] = process.argv;
const kami = +kamiS, bai = +baiS;
const ls = fs.readFileSync(file, 'utf8').split(/\r?\n/);
const ev = [];
for (const l of ls) {
  const m = l.match(/^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d) (.*)$/); if (!m) continue;
  const t = Date.parse(m[1].replace(' ', 'T') + '+09:00') / 1000; const s = m[2];
  let x;
  if ((x = s.match(/pool: \d+ paper\(s\) waiting, up to (\d+) at once/))) ev.push([t, 'cap', +x[1]]);
  else if (/pool: worker \d+ started/.test(s)) ev.push([t, 'up']);
  else if (/pool: worker \d+ ended/.test(s)) ev.push([t, 'down']);
  else if ((x = s.match(/take (w9340-sorou-\d+\.md)/))) ev.push([t, 'take', x[1]]);
  else if (/pool: done/.test(s)) ev.push([t, 'done']);
}
if (!ev.length) { console.log('NG 記録に行が無い'); process.exit(1); }
const t0 = ev[0][0], t1 = ev[ev.length - 1][0];
let cap = 12, alive = 0, i = 0; const taken = new Set();
let akiSec = 0, akiMax = 0, akiByou = 0, akiMae = 0, akiNaka = 0, firstUp = null, full = null, akiAgari = 0, sukima = 0;
for (let t = t0; t <= t1; t++) {
  while (i < ev.length && ev[i][0] <= t) { const e = ev[i++]; if (e[1] === 'cap') cap = e[2]; else if (e[1] === 'up') alive++; else if (e[1] === 'down') alive = Math.max(0, alive - 1); else if (e[1] === 'take') taken.add(e[2]); else if (e[1] === 'done') alive = 0; }
  const a = Math.max(0, Math.min(cap - alive, kami - taken.size));
  if (firstUp === null && alive > 0) firstUp = t;
  if (full === null && alive >= cap) full = t;
  if (a > 0) { akiSec += a; akiByou++; if (a > akiMax) akiMax = a; if (firstUp === null) akiMae += a; else akiNaka += a; if (full === null) akiAgari += a; else sukima++; }
}
const tk = ev.filter(e => e[1] === 'take').length;
console.log('数え：記録の秒 ' + (t1 - t0) + '・取った紙 ' + taken.size + '（take の行 ' + tk + '）・起きた ' + ev.filter(e => e[1] === 'up').length + '・終わった ' + ev.filter(e => e[1] === 'down').length);
console.log('空いていた人の分：' + (akiSec / 60).toFixed(1) + ' 人分（台の刻）＝ ' + (akiSec * bai / 60).toFixed(1) + ' 人分（' + bai + '倍して本物の刻）・空きが在った秒 ' + akiByou + '・一度に一番多く空いていた人 ' + akiMax);
console.log('内訳：一人目が起きる前 ' + (akiMae / 60).toFixed(1) + ' 人分（台の刻）・一人目が起きた後 ' + (akiNaka / 60).toFixed(1) + ' 人分（台の刻）＝ ' + (akiNaka * bai / 60).toFixed(1) + ' 人分（本物の刻）・記録の頭から一人目まで ' + (firstUp - t0) + ' 秒');
console.log('内訳2：12人そろうまで（回りの頭の上げ）' + akiAgari + ' 人秒・そろった後の入れ替えのすき間 ' + (akiSec - akiAgari) + ' 人秒（' + sukima + ' 秒）・そろった刻は頭から ' + (full - t0) + ' 秒');
