// hakari.js (w1281 段3) — 写しの家で台本を一本ずつ起こし、掛かった時間を測るだけ（koku-susume.js が 25 秒に収まらなかった元を探す）
//   node hakari.js <台本> [引数…]   → 家は毎回新しく作る。出すのは 終わりの番号・ミリ秒・字の頭
'use strict';
const path = require('path'), cp = require('child_process');
const IE = require('./ie.js');
const t0 = Date.now(), h = IE.mk('ato', 'hakari'), C = path.join(h, '.claude'), t1 = Date.now();
const js = process.argv[2], args = process.argv.slice(3);
const r = cp.spawnSync(process.execPath, [path.join(C, js)].concat(args), { env: IE.env(h, Math.floor(Date.now() / 1000)), encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL', windowsHide: true, cwd: C });
console.log('家を作る ' + (t1 - t0) + 'ms・' + js + ' rc ' + r.status + ' ' + (Date.now() - t1) + 'ms・out ' + String(r.stdout || '').slice(0, 160).replace(/\s+/g, ' ') + '・err ' + String(r.stderr || '').slice(0, 160).replace(/\s+/g, ' '));
