#!/usr/bin/env node
// make1300.js - builds ireru1300.js (the script that puts the w1300 change into the other machine's ~/.claude) from mae/ and ato/.
//   node make1300.js   -> writes ireru1300.js next to this file (ASCII only: every other char is written as \uXXXX)
//   For each file, the line diff of mae -> ato is cut into hunks; each hunk carries its old text (with context lines, widened
//   until the old text is found exactly once in mae) and its new text.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const FILES = ['kakari.js', 'tebanasu.js', 'idle-wake.js'];
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const count = (s, x) => { let n = 0, i = 0; for (;;) { i = s.indexOf(x, i); if (i < 0) return n; n++; i += 1; } };
function diff(a, b) {   // LCS on lines -> list of [i0, i1, j0, j1] changed regions (a[i0..i1) -> b[j0..j1))
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0, cur = null;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { if (cur) { out.push(cur); cur = null; } i++; j++; continue; }
    if (!cur) cur = [i, i, j, j];
    if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) { j++; cur[3] = j; } else { i++; cur[1] = i; }
  }
  if (cur) out.push(cur);
  return out;
}
const spec = [];
for (const f of FILES) {
  const mae = fs.readFileSync(path.join(__dirname, 'mae', f), 'utf8').replace(/\r\n/g, '\n'), ato = fs.readFileSync(path.join(__dirname, 'ato', f), 'utf8').replace(/\r\n/g, '\n');
  const a = mae.split('\n'), b = ato.split('\n'), hunks = [];
  for (const [i0, i1, j0, j1] of diff(a, b)) {
    let c = 1, oldT, newT;
    for (; c < 40; c++) {
      const s0 = Math.max(0, i0 - c), e0 = Math.min(a.length, i1 + c), s1 = j0 - (i0 - s0), e1 = j1 + (e0 - i1);
      oldT = a.slice(s0, e0).join('\n'); newT = b.slice(s1, e1).join('\n');
      if (count(mae, oldT) === 1) break;
    }
    if (count(mae, oldT) !== 1) throw new Error(f + ': a hunk is not unique');
    hunks.push({ old: oldT, neu: newT });
  }
  // check: the hunks turn mae into ato
  let t = mae; for (const h of hunks) t = t.split(h.old).join(h.neu);
  if (t !== ato) throw new Error(f + ': the hunks do not give ato');
  spec.push({ file: f, mae: sha(mae), ato: sha(ato), hunks });
  console.log(f + ': ' + hunks.length + ' hunks, mae ' + sha(mae).slice(0, 16) + ' -> ato ' + sha(ato).slice(0, 16));
}
const asc = s => s.replace(/[^\x20-\x7e\n]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
const tpl = fs.readFileSync(path.join(__dirname, 'ireru1300.tpl.js'), 'utf8');
const out = tpl.split('/*SPEC*/null').join(asc(JSON.stringify(spec)));
if (/[^\x00-\x7f]/.test(out)) throw new Error('ireru1300.js is not ASCII');
fs.writeFileSync(path.join(__dirname, 'ireru1300.js'), out);
console.log('wrote ireru1300.js (' + out.length + ' bytes, ASCII)');
