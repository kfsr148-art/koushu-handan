// yakuman-rest-aite-run.js — 残りの役満（字一色・四喜和・九蓮宝燈・緑一色・清老頭）と「国士か字一色・四喜和か」の相手あり測りを雲で回す呼び手（橋の枠 四百八十三・棚 #26）。本体の台本は reports/yakuman-rest-aite-20261203.js（scratchpad/jobs に置くと自動走りが起きるため reports/ に置いてある）。
// 六件を一度に回す（4本並列・一周ごとに全件の全枠を順に打つ＝どの枠も組の数が揃う）。一件ずつ 1230 秒で回すと job.yml の上限 1500 秒を越えるので、六件まとめて 1300 秒（WORK_S）で自分から止める＝全体が 1450 秒より手前で終わる。
// 結果は件ごとに reports/cloud-<件>-aite-<刻>.tsv（tsuiso・suushi・churen・ryuiso・chinro・honorpick）に書かれ、job.yml が reports/ を押し戻す。一件だけ厚く測る時は、本体の台本を --only <件> で呼ぶ呼び手を別に置く。
'use strict';
const cp = require('child_process'), path = require('path');
const WORK_S = Math.min(Number(process.env.WORK_S) || 1300, 1300);
const r = cp.spawnSync(process.execPath, [path.join(__dirname, '..', '..', 'reports', 'yakuman-rest-aite-20261203.js')], { stdio: 'inherit', env: Object.assign({}, process.env, { WORK_S: String(WORK_S) }), timeout: 1450000 });
process.exit(r.status === null ? 1 : r.status);
