#!/usr/bin/env node
'use strict';
// tameshi-hon.js — 紙 1829（試し）：本物の会話の記録を、止める物（mada/stop-mada.js の kensa）に一本ずつ通して数える。読むだけ。
//   node w1829/tameshi-hon.js --kara 0 --kazu 100 --nozoku <今の会話の id> [--dasu <手元の置き場>]
//   出す数：会話・言い切り・証拠あり・確かめられず・止めた。止めた物の字は --dasu の手元にだけ書く（公開の置き場には書かない）。
const fs = require('fs');
const path = require('path');
const { shinsaki } = require('./hiroi');
const { gyou, wakeru } = require('./mada/lib/ban');
const { kensa } = require('./mada/lib/shouko');

const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const KARA = Number(arg('--kara') || 0), KAZU = Number(arg('--kazu') || 100), DASU = arg('--dasu');
const files = shinsaki(KARA, KAZU);
const s = { kaiwa: 0, iikiri: 0, ok: 0, wakarazu: 0, tometa: 0, ms: 0 };
const naka = [];
files.forEach((f, fi) => {
  const t0 = Date.now();
  const rows = gyou(f); if (!rows) return;
  const bans = wakeru(rows); const ban = bans[bans.length - 1]; if (!ban) return;
  const r = kensa(ban.kaeshi, ban.tools);
  s.ms = Math.max(s.ms, Date.now() - t0);
  s.kaiwa++; s.iikiri += r.kazu; s.ok += r.ok.length; s.wakarazu += r.wakarazu.length;
  if (r.tomeru) s.tometa++;
  for (const x of r.ng) naka.push(['止めた', fi, x.na, x.dou, x.bun].join('\t'));
  for (const x of r.ok) naka.push(['証あり', fi, x.na, x.dou, x.bun].join('\t'));
  for (const x of r.wakarazu) naka.push(['確かめられず', fi, x.na, x.dou, x.bun].join('\t'));
});
console.log(`会話 ${s.kaiwa}・言い切り ${s.iikiri}・証あり ${s.ok}・確かめられず ${s.wakarazu}・止めた会話 ${s.tometa}・一本の最長 ${s.ms}ms`);
if (DASU) { fs.mkdirSync(DASU, { recursive: true }); fs.writeFileSync(path.join(DASU, `hon-${KARA}-${KAZU}.tsv`), naka.join('\n') + '\n', 'utf8'); }
else console.log(naka.join('\n'));
