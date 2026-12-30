#!/usr/bin/env node
// kire.js（紙 1923 する事 2 の試し）：印を付けた台が止まった時に、印が戻る刻（at + 5400 秒）を見る。写しの置き場だけ。
// 使い方：node kire.js <仮の dir>
'use strict';
const fs = require('fs'), path = require('path');
const { toru, hanasu, dirStore, KIRE } = require(path.join(__dirname, '..', 'ato', 'kami-in.js'));
const dir = path.join(process.argv[2] || '.', 'kire-' + Date.now()); fs.mkdirSync(dir, { recursive: true });
const st = dirStore(dir), T = 2000000000, n = 'kire-1.md';
const at = (s, f) => { process.env.KAMI_IN_NOW = String(s); return f(); };
const rows = [
  ['ichidai toru at T', at(T, () => toru(st, n, 'ichidai')), r => r.ok],
  ['nidaime toru at T+' + (KIRE - 1) + ' (ichidai stopped, not yet back)', at(T + KIRE - 1, () => toru(st, n, 'nidaime')), r => r.hoka === 'ichidai'],
  ['ichidai toru again at T+600 (same machine, retake)', at(T + 600, () => toru(st, n, 'ichidai')), r => r.ok && r.totta === 'jibun'],
  ['nidaime toru at T+600+' + (KIRE - 1), at(T + 600 + KIRE - 1, () => toru(st, n, 'nidaime')), r => r.hoka === 'ichidai'],
  ['nidaime toru at T+600+' + (KIRE + 1) + ' (back to the queue)', at(T + 600 + KIRE + 1, () => toru(st, n, 'nidaime')), r => r.ok && r.totta === 'kireta'],
  ['ichidai toru right after', at(T + 600 + KIRE + 2, () => toru(st, n, 'ichidai')), r => r.hoka === 'nidaime'],
  ['ichidai hanasu (not its mark)', at(T + 600 + KIRE + 3, () => hanasu(st, n, 'ichidai')), r => r.hoka === 'nidaime'],
  ['nidaime hanasu (gives back)', at(T + 600 + KIRE + 4, () => hanasu(st, n, 'nidaime')), r => r.ok],
  ['ichidai toru after the give-back', at(T + 600 + KIRE + 5, () => toru(st, n, 'ichidai')), r => r.ok && r.totta === 'free'],
  ['the mark file is still there (never removed)', { ari: fs.existsSync(path.join(dir, 'narabi', 'kami-in', n + '.json')) }, r => r.ari],
];
let bad = 0;
for (const [what, r, ok] of rows) { const g = !!ok(r); if (!g) bad++; console.log((g ? 'OK ' : 'NG ') + what + ' -> ' + JSON.stringify(r)); }
console.log('kire ' + (bad ? 'NG ' + bad : 'OK all ' + rows.length));
process.exit(bad ? 1 : 0);
