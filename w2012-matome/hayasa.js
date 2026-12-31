#!/usr/bin/env node
'use strict';
// hayasa.js（紙 2012 無駄）：一手番で増える秒を、入れる前と入れた後で並べる（二代目の家の写し・一人で混み合いの無い形）。
//   node w2012-matome/hayasa.js [回数=8]
//   測る物：PreToolUse（tome-kiroku.js matome＝Write・Edit・Bash・PowerShell の一手ごと）・Stop（tome-issho.js＝手番の終わりごと）・
//           nidaime-iki.ps1（10 分ごと。itsutsu.js iki は隠して起こすだけで待たない）。中の数（中央）と平均を ms で出す。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const IE = require('./ie.js');
const N = Number(process.argv[2]) || 8;
const ie = IE.tsukuru('hayasa');
const fake = path.join(ie.T, 'fake-gh.ps1'); fs.writeFileSync(fake, 'exit 1\r\n');
const ms = f => { const t = process.hrtime.bigint(); f(); return Number(process.hrtime.bigint() - t) / 1e6; };
const naka = a => { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
const heikin = a => a.reduce((x, y) => x + y, 0) / a.length;
let k = 0;
const pre = () => cp.spawnSync(process.execPath, [path.join(ie.C, 'hooks-w1166', 'tome-kiroku.js'), 'matome', path.join(ie.C, 'hooks-w1166', 'butsukari.js'), path.join(ie.C, 'hooks-w1166', 'kan-no-shiri.js')],
  { input: JSON.stringify({ session_id: 'hayasa', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'echo ' + (k++) }, cwd: ie.f.W }), env: ie.env, cwd: ie.f.W, windowsHide: true });
const stop = () => cp.spawnSync(process.execPath, [path.join(ie.C, 'hooks-w1811', 'tome-issho.js')],
  { input: JSON.stringify({ session_id: 'hayasa' + (k++), hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: '調べた。\nMARK: TOCHUU', cwd: ie.f.W }), env: ie.env, windowsHide: true });
const iki = () => cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ie.C, 'nidaime-iki.ps1'), '-Root', ie.C, '-NoTitle', '-MitaGh', fake, '-MitaSec', '2'], { env: ie.env, windowsHide: true });
function hakaru() {
  pre(); stop();   // 温め
  const a = { pre: [], stop: [], iki: [] };
  for (let i = 0; i < N; i++) { a.pre.push(ms(pre)); a.stop.push(ms(stop)); }
  for (let i = 0; i < Math.min(N, 3); i++) a.iki.push(ms(iki));
  return a;
}
const mae = hakaru();
IE.ireru31(ie, ['-NoPut']);
const ato = hakaru();
const t = ms(() => cp.spawnSync(process.execPath, [path.join(ie.C, 'itsutsu', 'itsutsu.js'), 'iki', '--force'], { env: ie.env, windowsHide: true }));
console.log('| 一手番 | 入れる前（中・平均 ms） | 入れた後（中・平均 ms） | 増えた（中 ms） |');
console.log('|---|---|---|---|');
for (const [s, na] of [['pre', 'PreToolUse（一手ごと）'], ['stop', 'Stop（手番の終わり・TOCHUU の時）'], ['iki', 'nidaime-iki.ps1（10 分ごと）']])
  console.log(`| ${na} | ${naka(mae[s]).toFixed(0)}・${heikin(mae[s]).toFixed(0)} | ${naka(ato[s]).toFixed(0)}・${heikin(ato[s]).toFixed(0)} | ${(naka(ato[s]) - naka(mae[s])).toFixed(0)} |`);
console.log(`| itsutsu.js iki 一回（隠して起こす側・待たない） | — | ${t.toFixed(0)} | — |`);
console.log('（回数 ' + N + '・iki は ' + Math.min(N, 3) + ' 回）');
