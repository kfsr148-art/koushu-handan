#!/usr/bin/env node
/* 紙 1924：w1870-yomi/daihon.txt（耳打ちの続き 6,594 本）を一回の走りに入る数の四つに割り、voice-plan/w1924-<番>.txt に置く。
   node w1924-mimi2-koe/wari.js            … 四つを書く（同じ物を何度書いても同じ）
   node w1924-mimi2-koe/wari.js --add <番> … その片を voice-plan/dial.txt の末に足す（もう在る名は足さない）
   node w1924-mimi2-koe/wari.js --check    … 四つを合わせると台本と同じ・dial.txt の名と重ならない（足した片を除く）なら終了 0 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PARTS = 4;
const rows = fs.readFileSync(path.join(ROOT, 'w1870-yomi', 'daihon.txt'), 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#');
const per = Math.ceil(rows.length / PARTS);
const part = k => rows.slice((k - 1) * per, k * per);
const file = k => path.join(ROOT, 'voice-plan', 'w1924-' + k + '.txt');
const head = k => '# 紙 1924：耳打ちの続きの声の台本 ' + k + '/' + PARTS + '（w1870-yomi/daihon.txt の ' + ((k - 1) * per + 1) + '〜' + Math.min(k * per, rows.length) + ' 行目）。w1924-mimi2-koe/wari.js が書く。手で書き換えない\n';
const a = process.argv.slice(2);
if (a[0] === '--add') {
  const k = Number(a[1]); if (!(k >= 1 && k <= PARTS)) { console.error('番は 1〜' + PARTS); process.exit(2); }
  const dp = path.join(ROOT, 'voice-plan', 'dial.txt'), d = fs.readFileSync(dp, 'utf8');
  const have = new Set(d.split(/\r?\n/).map(l => l.split('\t')[0]));
  const add = part(k).filter(l => !have.has(l.split('\t')[0]));
  fs.writeFileSync(dp, d + (d.endsWith('\n') ? '' : '\n') + (add.length ? '# 紙 1924：耳打ちの続き ' + k + '/' + PARTS + '（voice-plan/w1924-' + k + '.txt）\n' + add.join('\n') + '\n' : ''));
  console.log('dial.txt に足した ' + add.length + '本（片 ' + k + '・' + part(k).length + '本）');
} else if (a[0] === '--check') {
  let all = [], ng = 0;
  for (let k = 1; k <= PARTS; k++) { const t = fs.readFileSync(file(k), 'utf8').replace(/\r\n/g, '\n'); if (t !== head(k) + part(k).join('\n') + '\n') { console.log('片 ' + k + ' が今の台本と違う'); ng++; } all = all.concat(part(k)); }
  if (all.join('\n') !== rows.join('\n')) { console.log('四つを合わせても台本と同じでない'); ng++; }
  console.log('台本 ' + rows.length + '本・片 ' + [1, 2, 3, 4].map(k => part(k).length).join('／') + '・違い ' + ng);
  process.exit(ng ? 1 : 0);
} else {
  for (let k = 1; k <= PARTS; k++) { fs.writeFileSync(file(k), head(k) + part(k).join('\n') + '\n'); }
  console.log('書いた：' + [1, 2, 3, 4].map(k => 'w1924-' + k + '.txt ' + part(k).length + '本').join('・'));
}
