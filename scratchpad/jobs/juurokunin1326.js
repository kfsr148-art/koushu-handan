// 雲で：紙 w1326-juurokunin-wake-1（枠 1326 分け一）。w1326-juurokunin/juurokunin.js（16 人・二回に固定の試しの道具）を雲の走り手で回す起こし口。
//   回す物：① 前の台本 w1325-kimari-ichimai/tameshi1325.js の B（12 人・ato＋紙と mae を二回ずつ）… 比べの元
//           ② juurokunin.js を三つの形（doji・nidaime-ochi・ichidai-ochi）とも。試す kakari.js は main に在る w1325-kimari-ichimai/ato/kakari.js
//   写しだけ（%TEMP% の列・作り値の刻）。本物の列・gh・ntfy には触らない。結果は標準出力（job.yml が reports/cloud-juurokunin1326-<刻>.md に書く）。
'use strict';
const path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const run = (args, cwd) => { const t = Date.now(); const r = cp.spawnSync(process.execPath, args, { cwd, encoding: 'utf8', timeout: 600000 }); return { out: String(r.stdout || '') + String(r.stderr || ''), code: r.status, sec: (Date.now() - t) / 1000 }; };
const D1325 = path.join(ROOT, 'w1325-kimari-ichimai');
const a = run(['tameshi1325.js', '--mae', 'mae', '--ato', 'ato', '--kimari', 'kimari-nidaime.json', '--part', 'B'], D1325);
console.log('## 前の台本 tameshi1325.js --part B（12 人・終了 ' + a.code + '・' + a.sec.toFixed(1) + ' 秒）\n' + a.out);
const b = run([path.join(ROOT, 'w1326-juurokunin', 'juurokunin.js'), '--kakari', path.join(D1325, 'ato', 'kakari.js'), '--na', 'kumo'], ROOT);
console.log('## 新しい道具 juurokunin.js（16 人・二回・三つの形・終了 ' + b.code + '・' + b.sec.toFixed(1) + ' 秒）\n' + b.out);
process.exit(a.code || b.code ? 1 : 0);
