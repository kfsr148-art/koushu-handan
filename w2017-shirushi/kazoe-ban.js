#!/usr/bin/env node
// 紙 2017：入れた後に数える物。kensan.jsonl のその日の「合わない」を、版の欄で分けて数える（読むだけ）。
// 使い方：node kazoe-ban.js <kensan.jsonl> [<日 YYYY-MM-DD>]
//   欄無し＝紙 2017 より前の行（head・om が無い）。前の版＝mae が在る行。版は同じ＝欄が在り mae が無い行。
'use strict';
const fs = require('fs');
const [jl, hi] = process.argv.slice(2);
if (!jl) { console.error('使い方：node kazoe-ban.js <kensan.jsonl> [<日>]'); process.exit(3); }
const n = { awanai: 0, ran_nashi: 0, mae_no_ban: 0, onaji_ban: 0, kakikake: 0, wake: {} };
for (const l of fs.readFileSync(jl, 'utf8').split('\n')) {
  if (!l.trim()) continue;
  let r; try { r = JSON.parse(l); } catch { continue; }
  if (r.kekka !== '合わない' || (hi && r.hi !== hi)) continue;
  n.awanai++;
  if (!('head' in r) && !('om' in r)) { n.ran_nashi++; continue; }
  if (r.kaki) n.kakikake++;
  if (Array.isArray(r.mae) && r.mae.length) {
    n.mae_no_ban++;
    for (const m of r.mae) { const k = String(m).split(':')[0]; n.wake[k] = (n.wake[k] || 0) + 1; }
  } else n.onaji_ban++;
}
console.log(JSON.stringify(n));
