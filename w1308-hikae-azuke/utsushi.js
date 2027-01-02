#!/usr/bin/env node
// utsushi.js - copy the fixed home-backup.ps1, git-push.ps1 and secret-gate.js from ~/.claude into moto/ (paper w1308-hikae-azuke-wake-4).
//   Run by hand on the first machine only (the cloud has no ~/.claude). The only change: the push-target line in the head comment
//   of home-backup.ps1 is blanked (the name of the real place is not written into this repo). Code lines are copied byte for byte.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const SRC = path.join(os.homedir(), '.claude'), DST = path.join(__dirname, 'moto');
fs.mkdirSync(DST, { recursive: true });
for (const n of ['home-backup.ps1', 'git-push.ps1', 'secret-gate.js']) {
  let t = fs.readFileSync(path.join(SRC, n), 'utf8');
  if (n === 'home-backup.ps1') t = t.replace(/^(#\s+押す先 … )\S+/m, (m, a) => a + '（名は伏せた）');
  fs.writeFileSync(path.join(DST, n), t);
  console.log(n + ' ' + Buffer.byteLength(t) + ' bytes');
}
