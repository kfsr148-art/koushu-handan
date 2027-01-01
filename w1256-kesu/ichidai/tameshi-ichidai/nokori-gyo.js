// nokori-gyo.js (w1281 段3) — 二代目で消した行（ni-mae にあって ni-ato に無い行）が、一代目の本物 ~/.claude にまだ居るかを数える。読むだけ。
//   node nokori-gyo.js            → 台本ごとに「二代目で消した行の数・本物に残る行の数」と残る行の頭
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const D = path.join(__dirname, '..'), H = path.join(os.homedir(), '.claude');
const rd = p => fs.readFileSync(p, 'utf8').replace(/\r/g, '');
const real = n => n === 'caveman-SKILL.md' ? path.join(H, 'skills', 'caveman', 'SKILL.md') : path.join(H, n);
let tot = 0, left = 0;
fs.readdirSync(path.join(D, 'ni-mae')).forEach(n => {
  const nm = rd(path.join(D, 'ni-mae', n)).split('\n'), na = rd(path.join(D, 'ni-ato', n)).split('\n');
  const cnt = a => { const m = new Map(); a.forEach(l => { const k = l.trim(); m.set(k, (m.get(k) || 0) + 1); }); return m; };
  const A = cnt(na), R = cnt(rd(real(n)).split('\n'));
  const gone = []; const seen = new Map();
  nm.forEach(l => { const k = l.trim(); if (k.length < 12 || /^[}\]);,]+$/.test(k)) { return; } seen.set(k, (seen.get(k) || 0) + 1); if (seen.get(k) > (A.get(k) || 0)) { gone.push(k); } });
  const still = gone.filter(k => R.has(k));
  tot += gone.length; left += still.length;
  console.log(n + '\t消した行 ' + gone.length + '\t本物に残る ' + still.length + (still.length ? '\t' + still.slice(0, 3).map(s => s.slice(0, 70)).join(' ／ ') : ''));
});
console.log('計\t消した行 ' + tot + '\t本物に残る ' + left);
