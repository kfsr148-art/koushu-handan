#!/usr/bin/env node
// kurabe1304.js - 紙 w1304-bunbo（枠 1304）：本物の列（koushu-state 枝 nidaime の narabi/narabi.json）と、公開の state.json（koushu-state main）の
//   panelView.nidaime.wake を刻で並べ、(1) 出た数が、その state.json の作られた刻より前で一番新しい列の数え（panel-core.js の wakeCount）と合うか、
//   (2) 列の数えが変わってから公開の state.json の数が同じ値になるまでの秒、を数える。読むだけ（git log・git show だけ。fetch も書き込みもしない）。
//   使い方：node kurabe1304.js [koushu-state の道] [--since "2027-01-02 08:30"]
'use strict';
const path = require('path'), cp = require('child_process');
const PC = require(path.join(__dirname, '..', 'panel-core.js'));
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const KS = argv[0] && argv[0].indexOf('--') !== 0 ? argv[0] : path.join(require('os').homedir(), 'Desktop', 'mahjong', 'koushu-state');
const since = argOf('--since') || '2027-01-02 08:30';
const git = a => { const r = cp.spawnSync('git', ['-C', KS].concat(a), { encoding: 'utf8', timeout: 20000, windowsHide: true, maxBuffer: 64 << 20 }); return r.status === 0 ? String(r.stdout) : null; };
const J = t => { try { return JSON.parse(String(t).replace(/^\uFEFF/, '')); } catch (e) { return null; } };
const logOf = (ref, f) => String(git(['log', '--since=' + since, '--format=%H %ct', ref, '--', f]) || '').trim().split(/\r?\n/).filter(Boolean).map(l => { const p = l.split(' '); return { h: p[0], t: Number(p[1]) }; }).reverse();
const key = w => w ? w.ichidai + '/' + w.nidaime : 'null';
const nb = logOf('origin/nidaime', 'narabi/narabi.json').map(c => { const j = J(git(['show', c.h + ':narabi/narabi.json'])); return Object.assign(c, { w: PC.wakeCount(j) }); });
const sj = logOf('origin/main', 'state.json').map(c => { const j = J(git(['show', c.h + ':state.json'])), nv = j && j.panelView && j.panelView.nidaime; return Object.assign(c, { w: nv && nv.wake ? { ichidai: nv.wake.ichidai, nidaime: nv.wake.nidaime } : null, at: nv ? Number(nv.at) || 0 : 0 }); });
console.log('列の commit ' + nb.length + ' 本・公開の state.json の commit ' + sj.length + ' 本（' + since + ' から）');
// (1) 出た数と、その数を作った刻（panelView.nidaime.at）より前で一番新しい列の数え
let same = 0, diff = 0, none = 0; const bad = [];
for (const s of sj) {
  if (!s.w) { none++; continue; }
  const base = nb.filter(c => c.t <= (s.at || s.t)).pop();
  if (!base) { none++; continue; }
  // 一台目は 3 分に一度しか枝を読まない（panel-view.js nidaimeView）ので、作った刻の前 0〜420 秒の列のどれかと合えば「合う」
  const win = nb.filter(c => c.t <= (s.at || s.t) && c.t >= (s.at || s.t) - 420).concat([base]);
  if (win.some(c => key(c.w) === key(s.w))) same++; else { diff++; bad.push(new Date(s.t * 1000).toISOString() + ' 出た ' + key(s.w) + '・列 ' + key(base.w)); }
}
console.log('(1) 出た数が列と合う ' + same + '・合わない ' + diff + '・数が無い ' + none);
bad.slice(0, 10).forEach(l => console.log('    ' + l));
// (2) 列の数えが変わった刻 → 公開の state.json が同じ値を初めて出した刻
const lags = []; let prev = null;
for (const c of nb) {
  const k = key(c.w); if (k === prev) continue; prev = k;
  const nx = nb.find(d => d.t > c.t && key(d.w) !== k), until = nx ? nx.t : Infinity;
  const hit = sj.find(s => s.t >= c.t && key(s.w) === k);
  if (hit && hit.t < until + 600) lags.push({ at: c.t, k: k, lag: hit.t - c.t }); else console.log('    ' + new Date(c.t * 1000).toISOString() + ' 列 ' + k + ' は公開に出る前に次へ変わった');
}
lags.forEach(l => console.log('(2) ' + new Date(l.at * 1000).toISOString() + ' 列 ' + l.k + ' → 公開まで ' + l.lag + ' 秒'));
const ls = lags.map(l => l.lag).sort((a, b) => a - b);
if (ls.length) console.log('(2) 秒：' + ls.length + ' 回・中央 ' + ls[Math.floor(ls.length / 2)] + '・最小 ' + ls[0] + '・最大 ' + ls[ls.length - 1]);
