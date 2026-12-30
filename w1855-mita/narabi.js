// w1855-mita/narabi.js -- 紙 1855：main:state.json の並び（commit ごと）から、二代目の印の mita を抜き出す（読むだけ）
//   node w1855-mita/narabi.js <koushu-state の clone> <since "2026-12-30 01:30"> <until "2026-12-30 08:10"> > narabi.tsv
//   列：ct（commit の刻・秒）・at（state.json の at）・fetchedAt（一代目が二代目の枝を読んだ刻）・iki_at（二代目の印の at）
//       ・ichi（mita.ichi）・san（mita.san）・san_at（state.json の panelView.sandaime.iki.at）
'use strict';
const { execFileSync } = require('child_process');
const [repo, since, until] = process.argv.slice(2);
if (!repo || !since || !until) { console.error('usage: narabi.js <repo> <since> <until>'); process.exit(2); }
const git = (a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 });
const rows = git(['log', '--format=%H %ct', '--since=' + since, '--until=' + until, 'origin/main', '--', 'state.json'])
  .split('\n').filter(Boolean).map((l) => l.split(' ')).reverse();
console.log(['ct', 'at', 'fetchedAt', 'iki_at', 'ichi', 'san', 'san_at'].join('\t'));
for (const [h, ct] of rows) {
  let j = null;
  try { j = JSON.parse(git(['show', h + ':state.json'])); } catch (e) { continue; }
  const p = (j && j.panelView) || {}, n = p.nidaime || {}, ik = n.iki || {}, mi = ik.mita || {};
  const sa = (p.sandaime && p.sandaime.iki && p.sandaime.iki.at) || '';
  console.log([ct, j.at || '', n.fetchedAt || '', ik.at || '', mi.ichi || '', mi.san || '', sa].join('\t'));
}
