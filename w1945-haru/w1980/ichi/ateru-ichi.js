#!/usr/bin/env node
// ateru-ichi.js — 紙 1980：一代目の見張り block-wait.js を「60 秒へ縮めて通す」字にする台本（w1946-ichi/ateru.js と同じ作り・一代目の窓が一代目の台で打つ）。
//   settings.json・hook の繋ぎ・許しには触らない（中身の字を写すだけ）。何も消さない。
//   node ateru-ichi.js --mihari <見張りの置き場>            … 指紋を見て、写しを取り、後の字を書き、指紋・構文・写しの見張りで四つの一手を見る
//   node ateru-ichi.js --mihari <見張りの置き場> --dry      … 指紋を見るだけ（何も書かない）
//   node ateru-ichi.js --mihari <見張りの置き場> --modosu   … 一番新しい block-wait.js.backup-w1980-<刻> を戻し、前の指紋に戻ったのを見る
//   受ける前の字（CR を抜いた字の SHA256 の頭 12 字）：371ce025f7aa（紙 1946 を当てた後）か 6d68c1fa7398（紙 1946 の前＝w1242-ichi）。
//     6d68c1fa の時は byou-tasu.js（ada39793dc6a）が無ければ置く（後の字が引く・紙 1946 と同じ字）。git-heavy.sh・git-push.ps1 は紙 1946 の物で、ここでは触らない。
//   替えないが同じ字であるのを見る物：mae-timeout.js（014411334d2d）。違えば何も書かない。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const A = process.argv.slice(2), opt = k => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; }, has = k => A.includes(k);
const MIHARI = opt('--mihari');
if (!MIHARI) { console.error('使い方：node ateru-ichi.js --mihari <見張りの置き場> [--dry|--modosu]'); process.exit(1); }
const HERE = __dirname;
const lf = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const sha = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 12);
const shaF = f => fs.existsSync(f) ? sha(lf(f)) : '(無い)';
const BW = path.join(MIHARI, 'block-wait.js'), BT = path.join(MIHARI, 'byou-tasu.js'), MT = path.join(MIHARI, 'mae-timeout.js');
const MAE = ['371ce025f7aa', '6d68c1fa7398'], ATO = '04337f48ae85', BYOU = 'ada39793dc6a', MTS = '014411334d2d';
const KOKU = new Date(Date.now() + 9 * 3600e3).toISOString().replace(/[-:T]/g, '').slice(0, 12);

if (has('--modosu')) {
  const bs = fs.readdirSync(MIHARI).filter(n => n.startsWith('block-wait.js.backup-w1980-')).sort();
  if (!bs.length) { console.log('戻す写しが無い（block-wait.js.backup-w1980-*）'); process.exit(1); }
  const b = path.join(MIHARI, bs[bs.length - 1]);
  fs.copyFileSync(b, BW);
  const h = shaF(BW);
  console.log((MAE.includes(h) ? '戻した：' : '戻したが前の指紋でない：') + bs[bs.length - 1] + ' → block-wait.js ' + h + '（byou-tasu.js は残す・消さない）');
  process.exit(MAE.includes(h) ? 0 : 1);
}

const ima = shaF(BW), moto = path.join(HERE, 'ato', 'block-wait.js'), motoB = path.join(HERE, '..', '..', '..', 'w1946-ichi', 'ato', 'byou-tasu.js');
console.log('今の指紋：block-wait.js ' + ima + '・byou-tasu.js ' + shaF(BT) + '・mae-timeout.js ' + shaF(MT));
if (sha(lf(moto)) !== ATO) { console.log('元の字が違う（ato/block-wait.js ' + sha(lf(moto)) + '）。何も書かない'); process.exit(1); }
if (ima === ATO) { console.log('もう入っている（block-wait.js ' + ATO + '）。何も書かない'); process.exit(0); }
if (!MAE.includes(ima)) { console.log('block-wait.js が受ける前の字（' + MAE.join('・') + '）でない。何も書かない'); process.exit(1); }
if (shaF(MT) !== MTS) { console.log('mae-timeout.js が ' + MTS + ' でない。何も書かない'); process.exit(1); }
if (fs.existsSync(BT) && shaF(BT) !== BYOU) { console.log('byou-tasu.js が在るが ' + BYOU + ' でない。何も書かない'); process.exit(1); }
if (!fs.existsSync(BT) && sha(lf(motoB)) !== BYOU) { console.log('置く byou-tasu.js の元の字が違う。何も書かない'); process.exit(1); }
if (has('--dry')) { console.log('当てられる（--dry なので書かない）'); process.exit(0); }

const b = BW + '.backup-w1980-' + KOKU; fs.copyFileSync(BW, b); console.log('写しを取った：' + path.basename(b));
if (!fs.existsSync(BT)) { fs.writeFileSync(BT, lf(motoB)); console.log('byou-tasu.js を置いた'); }
const tmp = BW + '.ateru-w1980-' + KOKU + '.tmp'; fs.writeFileSync(tmp, lf(moto)); fs.renameSync(tmp, BW);   // 一度に入れ替える
const ng = [];
if (shaF(BW) !== ATO) ng.push('block-wait.js の指紋 ' + shaF(BW));
if (shaF(BT) !== BYOU) ng.push('byou-tasu.js の指紋 ' + shaF(BT));
const ck = cp.spawnSync(process.execPath, ['--check', BW], { encoding: 'utf8', windowsHide: true, timeout: 20000 }); if (ck.status !== 0) ng.push('node --check');
// 写しの見張りで四つの一手（一代目の block-wait.log には書かない）
const W = fs.mkdtempSync(path.join(os.tmpdir(), 'ateru-w1980-'));
for (const n of ['block-wait.js', 'byou-tasu.js', 'mae-timeout.js', 'heavy-local.js']) { const f = path.join(MIHARI, n); if (fs.existsSync(f)) fs.copyFileSync(f, path.join(W, n)); }
for (const [c, tl, want] of [['node x.js', 120000, 'chijime'], ['git commit -m x', 120000, 'tome'], ['git status', 0, 'tasu'], ['sleep 120', 0, 'tome']]) {
  const ti = { command: c }; if (tl) ti.timeout = tl;
  const r = cp.spawnSync(process.execPath, [path.join(W, 'block-wait.js')], { input: JSON.stringify({ session_id: 'ateru-w1980', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: ti }), env: Object.assign({}, process.env, { W1806_KABE_DIR: path.join(W, 'kabe') }), encoding: 'utf8', timeout: 20000, windowsHide: true });
  let u = null; try { u = JSON.parse(String(r.stdout).trim()).hookSpecificOutput.updatedInput; } catch (e) { }
  const ok = want === 'tome' ? r.status === 2 : want === 'chijime' ? (r.status === 0 && u && u.timeout === 60000 && u.command === c) : (r.status === 0 && u && u.timeout === 60000 && u.command === 'timeout 30 ' + c);
  console.log('  ' + c + (tl ? '（道具 ' + tl / 1000 + ' 秒）' : '') + ' → ' + (r.status === 2 ? '弾く' : u ? '書き替えて通す（timeout ' + u.timeout + (u.command !== c ? '・' + u.command : '') + '）' : '通す') + (ok ? '' : '  ← 違う'));
  if (!ok) ng.push(c);
}
if (ng.length) { console.log('違う所がある（' + ng.join('・') + '）。戻す：node ateru-ichi.js --mihari <見張り> --modosu'); process.exit(1); }
console.log('当てた。block-wait.js ' + ima + ' → ' + ATO);
