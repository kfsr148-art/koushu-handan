#!/usr/bin/env node
// 紙 2015：今日の記録の各刻に、走った所の origin/main が本当の main から何 commit・何分遅れていたかを組み立てる（読むだけ）。
// 使い方：node kazoe-okure.js --dir <clone> --kensan <kensan.jsonl> --log <nidaime-shigoto.log> [--hi 2026-12-31]
//   手元（その刻）＝ refs/remotes/origin/main の reflog で、その刻より前の一番新しい値（作業場は clone の ref を分け合う）。
//   本当（その刻）＝ 今の origin/main の first-parent で、committer の刻がその刻より前の一番新しい commit
//     （push-mine は rebase してすぐ押すので committer の刻＝押した刻の少し前。見込み：押しの数秒のずれは数えない）。
//   遅れ＝ rev-list --count 手元..本当、分＝その刻 − 手元に無かった一番古い commit の刻。
'use strict';
const fs = require('fs');
const cp = require('child_process');
const a = process.argv.slice(2);
const opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
const dir = opt('--dir'), hi = opt('--hi') || '2026-12-31';
function git(args) { const r = cp.spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', windowsHide: true, maxBuffer: 64 << 20 }); if (r.status !== 0) throw new Error(args.join(' ') + ': ' + r.stderr); return r.stdout.trim(); }

const reflog = git(['reflog', 'show', '--format=%H %gd', '--date=unix', 'refs/remotes/origin/main']).split('\n')
  .map(l => { const m = l.match(/^([0-9a-f]{40}) .*@\{(\d+)\}$/); return m ? { h: m[1], t: +m[2] } : null; }).filter(Boolean).sort((x, y) => x.t - y.t);
// --kara <commit>：その commit（を含む）から後の first-parent だけを並べ、その commit の刻より後の行だけを数える。
//   12-31 は 11:05 の merge 0b548689a より前の first-parent が一代目の線で、刻で「その時の main」を組めないため。
const kara = opt('--kara');
const fp = git(['log', '--first-parent', '--format=%H %ct', kara ? kara + '^..origin/main' : 'origin/main', '--since=' + hi + 'T00:00:00+09:00']).split('\n')
  .map(l => { const [h, t] = l.split(' '); return { h, t: +t }; }).reverse();
const idx = new Map(fp.map((c, i) => [c.h, i]));
const T0 = kara ? fp[0].t : 0;

function lag(temae, honto, t) {
  // kara から後の main は merge 0（first-parent が一本・刻も並び順）なので、並びの位置の差で数える。並びに無い時だけ git で数える。
  const i = idx.has(temae) ? idx.get(temae) : -1, j = idx.get(honto);
  if (i >= 0 && j !== undefined) { const n = Math.max(0, j - i); return { commit: n, fun: n ? Math.floor((t - fp[i + 1].t) / 60) : 0 }; }
  const n = +git(['rev-list', '--count', temae + '..' + honto]);
  let fun = 0; if (n > 0) { const first = git(['rev-list', '--reverse', '--format=%ct', '--no-commit-header', temae + '..' + honto]).split('\n')[0]; fun = Math.floor((t - +first) / 60); }
  return { commit: n, fun };
}
function at(t) {
  let temae = null; for (const r of reflog) if (r.t <= t) temae = r.h;
  let honto = null; for (const c of fp) if (c.t <= t) honto = c.h;
  if (!temae || !honto) return { commit: null, fun: null };
  const L = lag(temae, honto, t);
  return { commit: L.commit, fun: L.fun, temae: temae.slice(0, 9), honto: honto.slice(0, 9) };
}
const toT = (d, s) => Math.floor(Date.parse(d + 'T' + s + '+09:00') / 1000);

const rows = [];
for (const l of fs.readFileSync(opt('--kensan'), 'utf8').split('\n')) {
  if (!l.trim()) continue; const r = JSON.parse(l); if (r.hi !== hi || toT(r.hi, r.toki) < T0) continue;
  rows.push(Object.assign({ doko: 'kensan', toki: r.toki, na: r.na, kekka: r.kekka }, at(toT(r.hi, r.toki))));
}
for (const l of fs.readFileSync(opt('--log'), 'utf8').split('\n')) {
  const m = l.match(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d) \[s\d+\] w1905: (\S+) works in .* at ([0-9a-f]{40})/);
  if (!m || m[1] !== hi) continue;
  const t = toT(m[1], m[2]);
  if (t < T0) continue;
  let honto = null; for (const c of fp) if (c.t <= t) honto = c.h;
  // 始めは切った HEAD（＝その時の origin/main）を手元に使う（ログに出ている物で、reflog より確か）
  let n = null, fun = null;
  try { const L = lag(m[4], honto, t); n = L.commit; fun = L.fun; } catch { }
  rows.push({ doko: 'hajime', toki: m[2], na: m[3], kekka: '', commit: n, fun, temae: m[4].slice(0, 9), honto: honto && honto.slice(0, 9) });
}
if (a.includes('--json')) { console.log(JSON.stringify(rows)); process.exit(0); }
for (const r of rows) console.log([r.doko, r.toki, r.na, r.kekka, r.commit, r.fun, r.temae, r.honto].join('\t'));
const sum = k => { const s = rows.filter(r => r.doko === 'kensan' && r.kekka === k && r.commit !== null); return k + ' ' + s.length + ' 件・遅れ>0 ' + s.filter(r => r.commit > 0).length + ' 件・遅れの commit ' + s.map(r => r.commit).join(',') ; };
console.log('# ' + sum('合う')); console.log('# ' + sum('合わない'));
const h = rows.filter(r => r.doko === 'hajime' && r.commit !== null);
console.log('# 始め ' + h.length + ' 件・遅れ>0 ' + h.filter(r => r.commit > 0).length + ' 件・遅れの commit ' + h.filter(r => r.commit > 0).map(r => r.commit + '(' + r.fun + '分)').join(','));
