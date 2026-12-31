#!/usr/bin/env node
/* w1974-mimi-tameshi.js — 紙 1974 の試しを雲で全部回す（手元は一回の Edge で 60 手ほどしか回らず、3,000 手が前面の 30 秒に入らないため・作法35）。
   中身は w1974-mimi2/tameshi.js の区切り（bamen 50 手ずつ）・gyou・yomi を芯の数だけ同時に回し、kazu で束ねるだけ。本体には触らない（写しを一時の所に作って動かす）。
   出す物（stdout）：区切りごとの一行・w1974-mimi2/kekka.md の全文。 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const T = path.join(ROOT, 'w1974-mimi2', 'tameshi.js');
const SIZE = 50, TOTAL = 3000, P = Math.max(1, os.cpus().length), LIMIT = 1100;
const t0 = Date.now();
const outd = path.join(ROOT, 'w1974-mimi2', 'out');
if (fs.existsSync(outd)) fs.readdirSync(outd).filter(f => /^bamen-\d+\.json$/.test(f)).forEach(f => fs.unlinkSync(path.join(outd, f)));   // 雲の写しの中だけ（前の区切りを混ぜない）
const tasks = [['gyou'], ['yomi']];
for (let f = 0; f < TOTAL; f += SIZE) tasks.push(['bamen', String(f), String(Math.min(SIZE, TOTAL - f))]);
console.log('区切り ' + tasks.length + '・同時 ' + P + '・芯 ' + os.cpus().length);
let next = 0, running = 0; const fail = [], skipped = [];
function launch() {
  while (running < P && next < tasks.length) {
    const ar = tasks[next++];
    if ((Date.now() - t0) / 1000 > LIMIT) { skipped.push(ar.join(' ')); continue; }
    running++;
    const ch = cp.spawn(process.execPath, [T].concat(ar), { env: Object.assign({}, process.env, { W1974_TO: '600000' }), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; ch.stdout.on('data', d => { out += d; }); ch.stderr.on('data', d => { out += d; });
    ch.on('close', code => { running--; console.log(ar.join(' ') + '：' + String(out).trim().split('\n')[0] + (code ? '（終了 ' + code + '）' : '')); if (code) fail.push(ar.join(' ')); launch(); if (!running && next >= tasks.length) done(); });
  }
}
function done() {
  console.log('\n落ちた区切り ' + fail.length + (fail.length ? '：' + fail.join('／') : '') + '・時間で回さなかった区切り ' + skipped.length + (skipped.length ? '：' + skipped.slice(0, 10).join('／') : ''));
  const m = cp.spawnSync(process.execPath, [T, 'kazu'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: Object.assign({}, process.env, { W1974_MAE: 'HEAD~1' }) });
  console.log('\n----- kekka.md -----\n' + String(m.stdout || '') + String(m.stderr || ''));
  console.log('かかった ' + ((Date.now() - t0) / 1000).toFixed(0) + '秒');
  process.exit(fail.length || skipped.length || m.status ? 1 : 0);
}
launch();
