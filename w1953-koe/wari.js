#!/usr/bin/env node
/* 紙 1953：w1943-yomi/daihon.txt（よく出る手の耳打ち・幼児の続き 6,999 本）を一回の走りに入る数の二つに割り、voice-plan/w1953-<番>.txt に置く。
   紙 1924 の w1924-mimi2-koe/wari.js の写し（替えたのは、台本の道・割る数・名の頭の三つだけ）。
   node w1953-koe/wari.js            … 二つを書く（同じ物を何度書いても同じ）
   node w1953-koe/wari.js --add <番> … その片を voice-plan/dial.txt の末に足す（もう在る名は足さない）
   node w1953-koe/wari.js --check    … 二つを合わせると台本と同じ・dial.txt の中で名が二度出ないなら終了 0 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), PARTS = 2;
const rows = fs.readFileSync(path.join(ROOT, 'w1943-yomi', 'daihon.txt'), 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#');
const per = Math.ceil(rows.length / PARTS);
const part = k => rows.slice((k - 1) * per, k * per);
const file = k => path.join(ROOT, 'voice-plan', 'w1953-' + k + '.txt');
const head = k => '# 紙 1953：よく出る手の耳打ち・幼児の続きの声の台本 ' + k + '/' + PARTS + '（w1943-yomi/daihon.txt の ' + ((k - 1) * per + 1) + '〜' + Math.min(k * per, rows.length) + ' 行目）。w1953-koe/wari.js が書く。手で書き換えない\n';
const a = process.argv.slice(2);
if (a[0] === '--add') {
  const k = Number(a[1]); if (!(k >= 1 && k <= PARTS)) { console.error('番は 1〜' + PARTS); process.exit(2); }
  const dp = path.join(ROOT, 'voice-plan', 'dial.txt'), d = fs.readFileSync(dp, 'utf8');
  const nl = d.includes('\r\n') ? '\r\n' : '\n';
  const have = new Set(d.split(/\r?\n/).map(l => l.split('\t')[0]));
  const add = part(k).filter(l => !have.has(l.split('\t')[0]));
  fs.writeFileSync(dp, d + (d.endsWith('\n') ? '' : nl) + (add.length ? '# 紙 1953：よく出る手の耳打ち・幼児の続き ' + k + '/' + PARTS + '（voice-plan/w1953-' + k + '.txt）' + nl + add.join(nl) + nl : ''));
  console.log('dial.txt に足した ' + add.length + '本（片 ' + k + '・' + part(k).length + '本）');
} else if (a[0] === '--check') {
  let all = [], ng = 0;
  for (let k = 1; k <= PARTS; k++) { const t = fs.readFileSync(file(k), 'utf8').replace(/\r\n/g, '\n'); if (t !== head(k) + part(k).join('\n') + '\n') { console.log('片 ' + k + ' が今の台本と違う'); ng++; } all = all.concat(part(k)); }
  if (all.join('\n') !== rows.join('\n')) { console.log('二つを合わせても台本と同じでない'); ng++; }
  const names = fs.readFileSync(path.join(ROOT, 'voice-plan', 'dial.txt'), 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => l.split('\t')[0]);
  const seen = new Set(), dup = new Set(); names.forEach(n => { if (seen.has(n)) dup.add(n); seen.add(n); });
  if (dup.size) { console.log('dial.txt で二度出る名 ' + dup.size + '：' + Array.from(dup).slice(0, 5).join('・')); ng++; }
  const inDial = k => part(k).filter(l => seen.has(l.split('\t')[0])).length;
  console.log('台本 ' + rows.length + '本・片 ' + [1, 2].map(k => part(k).length).join('／') + '・dial.txt に在る ' + [1, 2].map(inDial).join('／') + '・dial.txt の名 ' + names.length + '・二度出る名 ' + dup.size + '・違い ' + ng);
  process.exit(ng ? 1 : 0);
} else {
  for (let k = 1; k <= PARTS; k++) { fs.writeFileSync(file(k), head(k) + part(k).join('\n') + '\n'); }
  console.log('書いた：' + [1, 2].map(k => 'w1953-' + k + '.txt ' + part(k).length + '本').join('・'));
}
