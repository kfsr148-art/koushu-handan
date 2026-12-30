#!/usr/bin/env node
// wake.js — 紙 1914：集めた一手（atsume.js の出）のうち mae-timeout に当たる物を byou-tasu.js に掛け、足せない訳を数だけで出す（命令の字は出さない・その場で動く写しを作って読む）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const HERE = __dirname, MTF = path.join(os.homedir(), '.claude', 'hooks-w1166', 'mae-timeout.js');
const T = path.join(os.tmpdir(), 'w1914-wake'); fs.mkdirSync(T, { recursive: true });
fs.copyFileSync(MTF, path.join(T, 'mae-timeout.js'));
let s = fs.readFileSync(path.join(HERE, 'byou-tasu.js'), 'utf8'), n = 0;
const lines = s.split('\n'), where = [];
s = lines.map((l, i) => l.replace(/return null;/g, () => { n++; where.push(i + 1); return 'return no(' + n + ');'; })).join('\n');
s = s.replace("'use strict';", "'use strict'; let WHY = []; const no = w => { WHY.push(w); return null; };").replace('module.exports = { tasu, kiru };', 'module.exports = { tasu, kiru, why: () => { const w = WHY; WHY = []; return w; } };');
fs.writeFileSync(path.join(T, 'byou-tasu.js'), s);
const B = require(path.join(T, 'byou-tasu.js')), MT = require(path.join(T, 'mae-timeout.js'));
const D = JSON.parse(fs.readFileSync(path.join(os.tmpdir(), 'w1914-kiroku.json'), 'utf8'));
const cnt = {}; let hit = 0, nk = 0, ok = 0;
for (const x of D.tomatta.concat(D.toosta)) {
  const mt = MT.check(x.command, x.timeout || 0, { narrow: true }); if (!mt) continue; hit++;
  if (!mt.hits.length) continue; nk++;
  B.why(); const r = B.tasu(x.command, x.timeout || 0, mt, { narrow: true }); const w = B.why();
  if (r) { ok++; continue; }
  let key = '行 ' + where[w[0] - 1];
  if (w[0] === n) { const m2 = MT.check(x.command.replace(/^/, ''), 0, { narrow: true }); key += '（足した後も当たる）'; }
  cnt[key] = (cnt[key] || 0) + 1;
}
console.log('mae-timeout に当たる ' + hit + '・うち前置き無し ' + nk + '・足せる ' + ok + '・足せない訳（byou-tasu.js の行）' + JSON.stringify(cnt));
