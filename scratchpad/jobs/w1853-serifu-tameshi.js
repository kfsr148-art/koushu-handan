#!/usr/bin/env node
/* w1853-serifu-tameshi.js — 紙 1853（紙 1841 の 5）：セリフの釦の試しを雲で区切って全部回す（1,000 手×63 人×四つの側は手元の 3 分を超える・作法35）。
   中身は w1841-serifu/tameshi.js の区切りを、芯の数だけ同時に回して束ねるだけ。本体には触らない（写しを一時の所に作って動かす）。
   側：mae-nagai＝ace7e9405（v1660・旗 false）・mae-mijikai＝d3064f881（v1661・旗 true・釦の前）・nagai／mijikai＝a3db70a2e（v1662・釦あり）の一枚（serifuSwitch 0／1）。
   出す物（stdout）：区切りごとの一行・kurabe（長い＝旗の前と違い 0・短い＝今の版と違い 0）・botan・nokoru・jinkaku の よし／だめ。
   手で回す時：W1853_SMALL=1 node scratchpad/jobs/w1853-serifu-tameshi.js（区切り少しだけ・kurabe は 1,000 手に満たないので だめ になる） */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const T = path.join(ROOT, 'w1841-serifu', 'tameshi.js');
const REV = { 'mae-nagai': 'ace7e9405a1db3ac8c12cc38f7a0319a965804c0', 'mae-mijikai': 'd3064f881ec7d9450229cb358affc4b2c0266a87', nagai: 'a3db70a2e293824e77ce7dbffdc4202f514db440', mijikai: 'a3db70a2e293824e77ce7dbffdc4202f514db440' };
/* 紙 1853：nagai／mijikai は釦を入れた v1662（a3db70a2e）の一枚。v1663 で耳打ちの表から読み違いの行を外したので、今の一枚の短いは v1661 と違って当たり前。釦の働き（botan・nokoru・jinkaku）は今の一枚で見る */   // 雲の取り込みは浅いので、無ければその commit だけ取る（下）
const SMALL = !!process.env.W1853_SMALL;
const SIZE = SMALL ? 3 : 50, TOTAL = SMALL ? 6 : 1000, JIN = SMALL ? 3 : 200, P = Math.max(1, os.cpus().length), LIMIT = SMALL ? 300 : 1300;
const t0 = Date.now();
const htmlOf = {};
Object.keys(REV).forEach(s => { try { cp.execFileSync('git', ['-C', ROOT, 'cat-file', '-e', REV[s] + '^{commit}'], { stdio: 'ignore' }); } catch (e) { cp.execFileSync('git', ['-C', ROOT, 'fetch', '-q', '--depth=1', 'origin', REV[s]], { stdio: 'inherit' }); } });
Object.keys(REV).forEach(s => { const p = path.join(os.tmpdir(), 'w1853-' + s + '.html'); fs.writeFileSync(p, cp.execFileSync('git', ['-C', ROOT, 'show', REV[s] + ':koushu-handan.html'], { maxBuffer: 256 * 1024 * 1024 })); htmlOf[s] = p; });
const outd = path.join(ROOT, 'w1841-serifu', 'out');
if (fs.existsSync(outd)) fs.readdirSync(outd).forEach(f => fs.unlinkSync(path.join(outd, f)));
const tasks = [['botan'], ['nokoru']];
for (let f = 0; f < JIN; f += SIZE) tasks.push(['jinkaku', String(f), String(Math.min(SIZE, JIN - f))]);
for (let f = 0; f < TOTAL; f += SIZE) {
  const n = String(Math.min(SIZE, TOTAL - f));
  ['mae-nagai', 'mae-mijikai', 'nagai', 'mijikai'].forEach(s => tasks.push(['onaji', s, String(f), n].concat(htmlOf[s] ? ['--html', htmlOf[s]] : [])));
}
console.log('区切り ' + tasks.length + '・同時 ' + P + '・芯 ' + os.cpus().length);
let next = 0, running = 0; const fail = [], skipped = [];
function launch() {
  while (running < P && next < tasks.length) {
    const ar = tasks[next++];
    if ((Date.now() - t0) / 1000 > LIMIT) { skipped.push(ar.slice(0, 3).join(' ')); continue; }
    running++;
    const ch = cp.spawn(process.execPath, [T].concat(ar), { env: Object.assign({}, process.env, { W1841_TO: '600000' }), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; ch.stdout.on('data', d => { out += d; }); ch.stderr.on('data', d => { out += d; });
    ch.on('close', code => {
      running--;
      const s = String(out).trim();
      console.log((ar[0] === 'onaji' ? s.split('\n')[0] : '[' + ar.join(' ') + ']\n' + s) + (code ? '（終了 ' + code + '）' : ''));
      if (code) fail.push(ar.slice(0, 3).join(' '));
      launch(); if (!running && next >= tasks.length) done();
    });
  }
}
function done() {
  console.log('\n落ちた区切り ' + fail.length + (fail.length ? '：' + fail.join('／') : '') + '・時間で回さなかった区切り ' + skipped.length + (skipped.length ? '：' + skipped.slice(0, 10).join('／') : ''));
  const k = cp.spawnSync(process.execPath, [T, 'kurabe'], { encoding: 'utf8' }); console.log('[kurabe]\n' + String(k.stdout || '').trim() + String(k.stderr || '').trim());
  console.log('かかった ' + ((Date.now() - t0) / 1000).toFixed(0) + '秒');
  process.exit(fail.length || skipped.length || k.status ? 1 : 0);
}
launch();
