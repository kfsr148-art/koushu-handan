// 雲で：紙 w1330-mittsu-ire-wake-3（枠 1330 分け 3）。一代目の kakari.js の前（mae＝直す前の写し）と後（ato＝今の ~/.claude と cmp で同じ）を、
//   tameshi1325（A・B）・tsuushi1327（A）・juurokunin（16 人・二回）で比べる。六つを同時に回し（job.yml の 30 分に収める）、出た字を標準出力へ。
//   写しの列だけ（%TEMP%・作り値の刻）。本物の列・gh・ntfy には触らない。結果は job.yml が reports/cloud-w1330-kumo-<刻>.md に書く。
'use strict';
const path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const I = path.join(ROOT, 'w1330-mittsu-ire', 'ichidai');
const env = Object.assign({}, process.env, { KIMARI_JSON: path.join(I, 'kimari.json') });
const T25 = path.join(ROOT, 'w1325-kimari-ichimai', 'tameshi1325.js');
const T27 = path.join(ROOT, 'w1327-juuroku-wake', 'shiken', 'tsuushi1327.js');
const J16 = path.join(ROOT, 'w1326-juurokunin', 'juurokunin.js');
const jobs = [
  ['tameshi-ato1325', [T25, '--mae', path.join(I, 'mae'), '--ato', path.join(I, 'ato1325'), '--kimari', path.join(I, 'kimari.json'), '--part', 'AB']],
  ['tameshi-ato', [T25, '--mae', path.join(I, 'mae'), '--ato', path.join(I, 'ato'), '--kimari', path.join(I, 'kimari.json'), '--part', 'AB']],
  ['tsuushi-mae', [T27, '--kakari', path.join(I, 'mae', 'kakari.js'), '--part', 'A', '--na', 'mae']],
  ['tsuushi-ato', [T27, '--kakari', path.join(I, 'ato', 'kakari.js'), '--part', 'A', '--na', 'ato']],
  ['juuroku-mae', [J16, '--kakari', path.join(I, 'mae', 'kakari.js'), '--na', 'w1330mae']],
  ['juuroku-ato', [J16, '--kakari', path.join(I, 'ato', 'kakari.js'), '--na', 'w1330ato']],
];
const one = ([na, args]) => new Promise(res => {
  const t = Date.now(); let out = '';
  const c = cp.spawn(process.execPath, args, { cwd: ROOT, env });
  const to = setTimeout(() => { out += '\n（25 分で切った）'; c.kill('SIGKILL'); }, 25 * 60 * 1000);
  c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; });
  c.on('close', code => { clearTimeout(to); res({ na, code, sec: ((Date.now() - t) / 1000).toFixed(1), out }); });
});
Promise.all(jobs.map(one)).then(rs => {
  for (const r of rs) console.log('## ' + r.na + '（終了 ' + r.code + '・' + r.sec + ' 秒）\n' + r.out.slice(-6000) + '\n');
  console.log('まとめ：' + rs.map(r => r.na + '=' + r.code).join(' '));
  process.exitCode = rs.every(r => r.code === 0) ? 0 : 1;
});
