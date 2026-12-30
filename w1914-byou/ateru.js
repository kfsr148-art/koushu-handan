#!/usr/bin/env node
// ateru.js — 紙 1914：block-wait.js（と数の帳面 kazoe.js）に直しを当てる・戻す。指紋（sha256）が shimon.json の「前」と違えば当てない。
//   node ateru.js <見張りの置き場> --dai 1|2                 … block-wait.js に naoshi.js を当て、byou-tasu.js を隣へ写す（前の字は block-wait.js.backup-w1914-<刻>）
//   node ateru.js <見張りの置き場> --modosu                  … 一番新しい block-wait.js.backup-w1914-* を block-wait.js へ戻す（byou-tasu.js は残す・引く者がいなければ動かない）
//   node ateru.js --kazoe <kazoe.js の道> [--modosu]          … 数の帳面に kazoe-naoshi.js を当てる・戻す
//   --dry を付けると、当てた後の字を <道>.w1914-ato に書くだけで元は替えない。
//   この紙では本物の ~/.claude には当てていない（写しの置き場で試しただけ）。
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
const HERE = __dirname, A = process.argv.slice(2), has = k => A.includes(k), opt = k => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const SHIMON = JSON.parse(fs.readFileSync(path.join(HERE, 'shimon.json'), 'utf8'));
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); };
const die = m => { console.error('ateru：' + m); process.exit(1); };

function apply(s, list) {
  for (const n of list) {
    const i = s.indexOf(n.moto);
    if (i < 0 || s.indexOf(n.moto, i + 1) >= 0) die('直しが当たらない（無いか二つ以上）：' + n.na);
    s = s.slice(0, i) + n.ato + s.slice(i + n.moto.length);
  }
  return s;
}
function check(f) { const r = cp.spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' }); if (r.status !== 0) die('構文で落ちた：' + f + '\n' + r.stderr); }
function modosu(f) {
  const d = path.dirname(f), b = path.basename(f);
  const bs = fs.readdirSync(d).filter(n => n.indexOf(b + '.backup-w1914-') === 0).sort();
  if (!bs.length) die('戻す写しが無い：' + f);
  fs.copyFileSync(path.join(d, bs[bs.length - 1]), f);
  console.log('戻した：' + b + ' ← ' + bs[bs.length - 1] + '（sha256 ' + sha(fs.readFileSync(f)).slice(0, 12) + '）');
}
function ateru(f, maeList, atoList, list, extra) {
  const s = fs.readFileSync(f, 'utf8'), h = sha(s);
  if (atoList.includes(h)) { console.log('もう当たっている：' + path.basename(f) + '（' + h.slice(0, 12) + '）'); return; }
  if (!maeList.includes(h)) die('指紋が違うので当てない：' + path.basename(f) + ' ' + h.slice(0, 12) + '（前は ' + maeList.map(x => x.slice(0, 12)).join('／') + ' のどれか）');
  const t = apply(s, list), ht = sha(t);
  if (!atoList.includes(ht)) die('当てた後の指紋が思った物と違う：' + ht.slice(0, 12));
  const out = has('--dry') ? f + '.w1914-ato' : f;
  if (!has('--dry')) fs.copyFileSync(f, f + '.backup-w1914-' + stamp());
  fs.writeFileSync(out, t); check(out);
  if (extra) extra();
  console.log((has('--dry') ? '書いた（元は替えない）：' : '当てた：') + path.basename(out) + ' ' + h.slice(0, 12) + ' → ' + ht.slice(0, 12));
}

if (opt('--kazoe')) {
  const f = path.resolve(opt('--kazoe'));
  if (has('--modosu')) modosu(f);
  else ateru(f, [SHIMON.kazoe.mae], [SHIMON.kazoe.ato], require(path.join(HERE, 'kazoe-naoshi.js')).naoshi);
} else {
  const dir = path.resolve(A[0] || die('見張りの置き場を書く'));
  const bw = path.join(dir, 'block-wait.js');
  if (has('--modosu')) modosu(bw);
  else {
    const dai = opt('--dai'); if (dai !== '1' && dai !== '2') die('--dai 1 か 2 を書く');
    const S = SHIMON['dai' + dai];
    const mt = sha(fs.readFileSync(path.join(dir, 'mae-timeout.js')));
    if (mt !== SHIMON.maeTimeout) die('mae-timeout.js の指紋が違うので当てない：' + mt.slice(0, 12));
    ateru(bw, [S.mae], [S.ato], require(path.join(HERE, 'naoshi.js')).naoshi, () => {
      if (has('--dry')) return;
      fs.writeFileSync(path.join(dir, 'byou-tasu.js'), fs.readFileSync(path.join(HERE, 'byou-tasu.js'), 'utf8').replace(/\r\n/g, '\n'));   // 倉から CRLF で取り出された時も LF に揃える（指紋は LF の字）
      if (sha(fs.readFileSync(path.join(dir, 'byou-tasu.js'))) !== SHIMON.byouTasu) die('byou-tasu.js の写しの指紋が違う');
    });
  }
}
