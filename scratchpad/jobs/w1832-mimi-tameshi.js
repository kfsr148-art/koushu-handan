#!/usr/bin/env node
/* w1832-mimi-tameshi.js — 紙 1832 の試しを雲で全部回す（手元は他の働き手と芯を取り合い、3,000 手×63 人×前後二回が回り切らないため・作法35）。
   中身は w1832-mimi/tameshi.js の区切りを、芯の数だけ同時に回して束ねるだけ。本体には触らない（写しを一時の所に作って動かす）。
   ＊紙 1842：直す前＝ace7e9405（旗を立てる一つ前の main・旗 false）の koushu-handan.html・直した後＝今の koushu-handan.html（旗 true）。
     kurabe は六場面の手の違いを数えるだけにし、none の手の違いが 0 かを見る（前の紙 1832 の時は直す前＝bc4602645・旗 false 同士で違い 0 を見た）。
   ＊旗 true の試しは今の一枚をそのまま使う（旗が true なので写しで書き替える所は無い）。
   出す物（stdout）：区切りごとの一行・突き合わせの数・w1832-mimi/kekka.md の全文。
   手で回す時：W1832_SMALL=1 node scratchpad/jobs/w1832-mimi-tameshi.js（区切り二つだけ） */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const T = path.join(ROOT, 'w1832-mimi', 'tameshi.js');
const OLD_REV = 'ace7e9405';
const SMALL = !!process.env.W1832_SMALL;
const SIZE = SMALL ? 5 : 50, TOTAL = SMALL ? 10 : 3000, P = Math.max(1, os.cpus().length), LIMIT = SMALL ? 300 : 1300;
const t0 = Date.now();
const oldHtml = path.join(os.tmpdir(), 'w1832-mae-koushu-handan.html');
fs.writeFileSync(oldHtml, cp.execFileSync('git', ['-C', ROOT, 'show', OLD_REV + ':koushu-handan.html'], { maxBuffer: 256 * 1024 * 1024 }));
const outd = path.join(ROOT, 'w1832-mimi', 'out');
if (fs.existsSync(outd)) fs.readdirSync(outd).forEach(f => fs.unlinkSync(path.join(outd, f)));
const tasks = [['gyou'], ['haba']];
for (let f = 0; f < TOTAL; f += SIZE) { const n = String(Math.min(SIZE, TOTAL - f)); tasks.push(['onaji', 'old', String(f), n, '--html', oldHtml], ['onaji', 'new', String(f), n], ['bamen', String(f), n]); }
console.log('区切り ' + tasks.length + '・同時 ' + P + '・芯 ' + os.cpus().length);
let next = 0, running = 0; const fail = [], skipped = [];
function launch() {
  while (running < P && next < tasks.length) {
    const ar = tasks[next++];
    if ((Date.now() - t0) / 1000 > LIMIT) { skipped.push(ar.slice(0, 3).join(' ')); continue; }
    running++;
    const ch = cp.spawn(process.execPath, [T].concat(ar), { env: Object.assign({}, process.env, { W1832_TO: '600000' }), stdio: ['ignore', 'pipe', 'pipe'] });
    let out = ''; ch.stdout.on('data', d => { out += d; }); ch.stderr.on('data', d => { out += d; });
    ch.on('close', code => { running--; const s = String(out).trim().split('\n')[0]; console.log(s + (code ? '（終了 ' + code + '）' : '')); if (code) fail.push(ar.slice(0, 3).join(' ')); launch(); if (!running && next >= tasks.length) done(); });
  }
}
function done() {
  console.log('\n落ちた区切り ' + fail.length + (fail.length ? '：' + fail.join('／') : '') + '・時間で回さなかった区切り ' + skipped.length + (skipped.length ? '：' + skipped.slice(0, 10).join('／') : ''));
  const k = cp.spawnSync(process.execPath, [T, 'kurabe'], { encoding: 'utf8' }); console.log(String(k.stdout || '').trim() + String(k.stderr || '').trim());
  const m = cp.spawnSync(process.execPath, [T, 'matome'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); console.log('\n----- kekka.md -----\n' + String(m.stdout || '') + String(m.stderr || ''));
  console.log('かかった ' + ((Date.now() - t0) / 1000).toFixed(0) + '秒');
  process.exit(fail.length || skipped.length ? 1 : 0);
}
launch();
