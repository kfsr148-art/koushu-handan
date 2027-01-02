// 雲で：枠 1330 の続きの紙 w1330-mittsu-ire-wake-3-tsuzuki-1（前の答えの残り 1〜3）。
//   残り1：試しの道具は済みにする時に枠 1324 の証拠の表を渡さないので、前も後も済みが残りに戻る。ここでは道具を書き替えず、
//          kakari.js が読む証拠の置き場 AKASHI_DIR（%TEMP% の写し）に、試しの枠ごとの表（<枠>.json・頼んだ事 1〜256 に「出た字」）を置いて回す。
//          前（mae）と後（ato）を同じ表・同じ数え方で回し、残りを比べる（前の雲 cloud-w1330-kumo-20270102-124214 は表なし）。
//   残り2：tameshi1325 の A の「mae の数」は二代目の値（1.5 GB）を見込むので、見込みを --kimari の紙から取る写し tameshi1330.js で回す。
//   残り3：muda1330.js（決まりが散らばる所・する事 3行の仕事の分け）を雲でも同じ数え方で回す。
//   写しの列だけ（%TEMP%・作り値の刻）。本物の列・gh・ntfy には触らない。main へ押さない（結果は標準出力だけ。job.yml が reports へ書く）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const I = path.join(ROOT, 'w1330-mittsu-ire', 'ichidai'), N = path.join(ROOT, 'w1330-mittsu-ire', 'nokori');
const AK = fs.mkdtempSync(path.join(os.tmpdir(), 'w1330-akashi-'));
{
  const koto = []; for (let no = 1; no <= 256; no++) koto.push({ no, shou: [{ shu: 'ji', ji: 'answer' }] });
  const wakus = [];
  for (let w = 1700; w <= 2100; w++) wakus.push(w);
  for (let w = 5000; w <= 7100; w++) wakus.push(w);
  for (const w of wakus) fs.writeFileSync(path.join(AK, w + '.json'), JSON.stringify({ waku: String(w), kotoKazu: 1, koto }));
  console.log('証拠の表：' + wakus.length + ' 枠（1700〜2100・5000〜7100）・一枠に頼んだ事 1〜256 の「出た字」');
}
const env = Object.assign({}, process.env, { KIMARI_JSON: path.join(I, 'kimari.json'), AKASHI_DIR: AK });
const T30 = path.join(N, 'tameshi1330.js');
const T27 = path.join(ROOT, 'w1327-juuroku-wake', 'shiken', 'tsuushi1327.js');
const J16 = path.join(ROOT, 'w1326-juurokunin', 'juurokunin.js');
const MUDA = path.join(N, 'muda1330.js');
const jobs = [
  ['tameshi-ato1325', [T30, '--mae', path.join(I, 'mae'), '--ato', path.join(I, 'ato1325'), '--kimari', path.join(I, 'kimari.json'), '--part', 'AB']],
  ['tameshi-ato', [T30, '--mae', path.join(I, 'mae'), '--ato', path.join(I, 'ato'), '--kimari', path.join(I, 'kimari.json'), '--part', 'AB']],
  ['tsuushi-mae', [T27, '--kakari', path.join(I, 'mae', 'kakari.js'), '--part', 'A', '--na', 'mae-akashi']],
  ['tsuushi-ato', [T27, '--kakari', path.join(I, 'ato', 'kakari.js'), '--part', 'A', '--na', 'ato-akashi']],
  ['juuroku-mae', [J16, '--kakari', path.join(I, 'mae', 'kakari.js'), '--na', 'w1330maeakashi']],
  ['juuroku-ato', [J16, '--kakari', path.join(I, 'ato', 'kakari.js'), '--na', 'w1330atoakashi']],
  ['muda', [MUDA, I]],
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
