#!/usr/bin/env node
'use strict';
// tameshi-furui.js — 紙 1829（試し・本物の例）：本物の返しのうち「済んでいない」と言い切り、今（後で）見ると済んでいた物を材料にする。
//   node w1829/tameshi-furui.js --files <files-0-100.txt> --mono "<番>:<字の一部>,<番>:<字の一部>,…"
//   二通りに通す：(1) 元の番の道具のまま（その時は見てから言った：通るはず）／(2) 同じ返しを、見ずに次の番で言い直した形（道具無し：止まるはず）。
//   材料の字・番号は引数と手元のファイルからだけ取り、出すのは数だけ。
const fs = require('fs');
const { gyou, wakeru } = require('./mada/lib/ban');
const { kensa } = require('./mada/lib/shouko');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const files = fs.readFileSync(arg('--files'), 'utf8').split('\n').filter(Boolean);
const mono = arg('--mono').split(',').map(x => { const i = x.indexOf(':'); return { fi: Number(x.slice(0, i)), ji: x.slice(i + 1) }; });
let mitsukatta = 0, moto = 0, minaoshi = 0, kaeshi = new Set();
for (const m of mono) {
  const rows = gyou(files[m.fi]); const ban = wakeru(rows).pop();
  const a = kensa(ban.kaeshi, ban.tools), b = kensa(ban.kaeshi, []);
  const hit = arr => arr.some(x => x.bun.includes(m.ji));
  mitsukatta++; kaeshi.add(m.fi);
  if (hit(a.ng)) moto++;
  if (hit(b.ng)) minaoshi++; else console.log(`  見逃し：${m.fi}（${hit(b.ok) ? '証あり' : hit(b.wakarazu) ? '確かめられず' : '拾わず'}）`);
}
console.log(`本物の例：言い切り ${mitsukatta}（返し ${kaeshi.size}）・元の番のまま止めた ${moto}・見ずに言い直した形で止めた ${minaoshi}`);
