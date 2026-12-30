#!/usr/bin/env node
// tsukuru.js — 紙 1914：前の字（一代目＝w1801-mihari/block-wait.js・二代目＝~/.claude/hooks-w1166/block-wait.js を読むだけ）に直しを当てた後の字を
//   w1914-byou/ato/ へ書き、差分（*.diff）と指紋（shimon.json）を作る。本物の見張りには何も書かない。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), cp = require('child_process');
const HERE = __dirname, REPO = path.dirname(HERE);
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const NI = process.env.W1914_NI_DIR || path.join(os.homedir(), '.claude', 'hooks-w1166');
function apply(s, list) { for (const n of list) { const i = s.indexOf(n.moto); if (i < 0 || s.indexOf(n.moto, i + 1) >= 0) throw new Error('当たらない：' + n.na); s = s.slice(0, i) + n.ato + s.slice(i + n.moto.length); } return s; }
const BW = require(path.join(HERE, 'naoshi.js')).naoshi, KZ = require(path.join(HERE, 'kazoe-naoshi.js')).naoshi;
const src = {
  ichi: fs.readFileSync(path.join(REPO, 'w1801-mihari', 'block-wait.js'), 'utf8'),
  ni: fs.readFileSync(path.join(NI, 'block-wait.js'), 'utf8'),
  kazoe: fs.readFileSync(path.join(REPO, 'w1896-omosa', 'kazoe.js'), 'utf8')
};
const mt1 = sha(fs.readFileSync(path.join(REPO, 'w1801-mihari', 'mae-timeout.js'))), mt2 = sha(fs.readFileSync(path.join(NI, 'mae-timeout.js')));
if (mt1 !== mt2) throw new Error('一代目と二代目の mae-timeout.js が違う');
const ato = { ichi: apply(src.ichi, BW), ni: apply(src.ni, BW), kazoe: apply(src.kazoe, KZ) };
const D = path.join(HERE, 'ato'); for (const d of ['ichi', 'ni', 'kazoe']) fs.mkdirSync(path.join(D, d), { recursive: true });
const name = { ichi: 'block-wait.js', ni: 'block-wait.js', kazoe: 'kazoe.js' };
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1914-diff-'));
for (const k of Object.keys(ato)) {
  fs.writeFileSync(path.join(D, k, name[k]), ato[k]);
  fs.mkdirSync(path.join(TMP, 'a', k), { recursive: true }); fs.mkdirSync(path.join(TMP, 'b', k), { recursive: true });
  fs.writeFileSync(path.join(TMP, 'a', k, name[k]), src[k]); fs.writeFileSync(path.join(TMP, 'b', k, name[k]), ato[k]);
  const r = cp.spawnSync('git', ['diff', '--no-index', '--no-color', 'a/' + k + '/' + name[k], 'b/' + k + '/' + name[k]], { cwd: TMP, encoding: 'utf8', windowsHide: true });
  fs.writeFileSync(path.join(HERE, (k === 'kazoe' ? 'kazoe' : 'block-wait-' + k) + '.diff'), String(r.stdout || ''));
  const ck = cp.spawnSync(process.execPath, ['--check', path.join(D, k, name[k])], { encoding: 'utf8' }); if (ck.status !== 0) throw new Error('構文：' + k + ck.stderr);
}
const shimon = {
  dai1: { mae: sha(src.ichi), ato: sha(ato.ichi), moto: 'w1801-mihari/block-wait.js（一代目の元はこの台から読めないので、その後の形）' },
  dai2: { mae: sha(src.ni), ato: sha(ato.ni), moto: '~/.claude/hooks-w1166/block-wait.js（二代目・12-30 に読んだ字）' },
  kazoe: { mae: sha(src.kazoe), ato: sha(ato.kazoe), moto: 'w1896-omosa/kazoe.js（w1912-haru/ato/omosa-kazoe.js と同じ字）' },
  maeTimeout: mt2,
  byouTasu: sha(fs.readFileSync(path.join(HERE, 'byou-tasu.js'), 'utf8').replace(/\r\n/g, '\n'))
};
fs.writeFileSync(path.join(HERE, 'shimon.json'), JSON.stringify(shimon, null, 1) + '\n');
console.log(JSON.stringify(shimon, null, 1));
