// sangen2-aite-run.js — 小三元・大三元（その二：三元牌を全部残す腕・鳴かない腕・対子2組＋1枚の枠）の相手あり測りを雲で回す呼び手（橋の枠 四百八十三・棚 #25）。本体の台本は reports/sangen-daisangen-aite-20261203.js（scratchpad/jobs に置くと自動走りが起きるため reports/ に置いてある）。
// 既定 1230 秒・4本並列。結果は reports/cloud-sangen-aite-<刻>.tsv に書かれ、job.yml が reports/ を押し戻す。
'use strict';
const cp = require('child_process'), path = require('path');
const r = cp.spawnSync(process.execPath, [path.join(__dirname, '..', '..', 'reports', 'sangen-daisangen-aite-20261203.js'), '--only', 'sangen'], { stdio: 'inherit', env: process.env, timeout: 1500000 });
process.exit(r.status === null ? 1 : r.status);
