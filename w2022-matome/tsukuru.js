#!/usr/bin/env node
'use strict';
// w2022-matome/tsukuru.js — 紙 2022：前の字（mae/）と後の字（ato/）の組から、入れる差し替えの表 kawari.json を作る（窓で一度だけ打つ物）。
//   node tsukuru.js <mae の場> <ato の場> <出す kawari.json>
//   一つの差し替え＝{ old, new }（git diff --no-index の一塊を、前後の字ごと置き替える形）。old は前の字の中にちょうど一つだけ在る事を確かめ、
//   一つでなければ前後の行を足して（-U3 → -U12）作り直す。前の字に順に当てて後の字とちょうど同じになるのを確かめてから書く。
//   前と後の sha256 は家の字そのまま（改行 LF・BOM 無し）で取る。
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const MATO = [   // 名・家の中の道（Root から）・紙
  ['kensan.js', 'kensan.js', '2015-b・2016・2017'],
  ['nidaime-shigoto.ps1', 'nidaime-shigoto.ps1', '2015-a・2014（紙の始めの一行）'],
  ['push-mine.ps1', 'push-mine.ps1', '2018'],
  ['job-sync.js', 'job-sync.js', '2019'],
  ['nokori.js', 'itsutsu/nokori.js', '2014'],
];
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
function hunks(a, b, u) {
  const r = cp.spawnSync('git', ['diff', '--no-index', '--no-color', '-U' + u, a, b], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const L = r.stdout.split('\n'), out = []; let cur = null;
  for (const l of L) {
    if (l.startsWith('@@')) { cur = { o: [], n: [] }; out.push(cur); continue; }
    if (!cur || l.startsWith('\\')) continue;
    const c = l[0], t = l.slice(1);
    if (c === ' ') { cur.o.push(t); cur.n.push(t); } else if (c === '-') cur.o.push(t); else if (c === '+') cur.n.push(t);
  }
  return out.map(h => ({ old: h.o.join('\n') + '\n', new: h.n.join('\n') + '\n' }));
}
function count(s, x) { let n = 0, i = 0; while ((i = s.indexOf(x, i)) >= 0) { n++; i += 1; } return n; }
function tekiyou(s, ed) { for (const e of ed) { if (count(s, e.old) !== 1) return null; s = s.replace(e.old, () => e.new); } return s; }
const [maeD, atoD, outF] = process.argv.slice(2);
if (!outF) { console.error('使い方：node tsukuru.js <mae> <ato> <kawari.json>'); process.exit(2); }
const list = [];
for (const [na, michi, kami] of MATO) {
  const ma = fs.readFileSync(path.join(maeD, na)), at = fs.readFileSync(path.join(atoD, na));
  const ms = ma.toString('utf8'), as = at.toString('utf8');
  if (ms.includes('\r') || as.includes('\r')) { console.error(na + '：CR が在る（家の字は LF だけのはず）'); process.exit(1); }
  let ed = null;
  for (const u of [3, 5, 8, 12]) { const h = hunks(path.join(maeD, na), path.join(atoD, na), u); if (tekiyou(ms, h) === as) { ed = h; break; } }
  if (!ed) { console.error(na + '：差し替えを一意に作れない'); process.exit(1); }
  list.push({ na, michi, kami, mae: sha(ma), ato: sha(at), kawari: ed });
  console.log(na + '\t' + michi + '\t前 ' + sha(ma).slice(0, 12) + '\t後 ' + sha(at).slice(0, 12) + '\t差し替え ' + ed.length);
}
fs.writeFileSync(outF, JSON.stringify({ kami: 2022, mato: list }, null, 1) + '\n');
