// tameshi.js — 紙 1828 の作り値（tsukurine.json）を、hook と同じ形（stdin に JSON・exit の番号）で kan-no-shiri.js に一回ずつ当てる。
//   使い方：node w1828/tameshi.js   （作り値の記録は KNS_LOG を別の所へ向けて走らせる）
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');
const D = __dirname;
const T = require(path.join(D, 'tsukurine.json')).cases;
let ok = 0, ng = 0; const ms = [];
for (const c of T) {
  const t0 = process.hrtime.bigint();
  const r = spawnSync(process.execPath, [path.join(D, 'kan-no-shiri.js')], { input: JSON.stringify({ tool_name: c.tool, tool_input: { command: c.cmd } }), encoding: 'utf8' });
  ms.push(Number(process.hrtime.bigint() - t0) / 1e6);
  const stopped = r.status === 2;
  const good = stopped === c.stop && (r.status === 0 || r.status === 2);
  if (good) ok++; else ng++;
  console.log((good ? 'ok ' : 'NG ') + c.id + '\t' + (c.stop ? '止めるべき' : '通すべき') + '\t' + (stopped ? '止めた' : '通した') + '\texit=' + r.status + (stopped ? '\t' + r.stderr.split('\n')[0].slice(0, 90) : ''));
}
ms.sort((a, b) => a - b);
console.log(`合計 ${T.length}：合った ${ok}・違った ${ng}`);
console.log(`一回の秒（node を起こす所から）：中ほど ${(ms[Math.floor(ms.length / 2)] / 1000).toFixed(3)}・最も遅い ${(ms[ms.length - 1] / 1000).toFixed(3)}`);
process.exit(ng ? 1 : 0);
