// saiki-kazoe.js (w1268) -- count the first machine's restarts of one day from koushu-state main, read only.
//   node saiki-kazoe.js <koushu-state clone> [YYYYMMDD]
//   Boot times  = "前の起動" in senko/snap-ring/<day>-*.md (the VAIO snapshot, every 5 min).
//   Window back = "窓が戻った刻" in the same snapshots (first hook of the window after the boot).
//   Last move   = the newest of evAt / statAt / sNowAt in state.json as pushed before the boot.
//   Prints one TSV row per boot: boot, last move, minutes from last move to boot, window back,
//   minutes from boot to window back, the window's event and state at the last move.
//   Writes nothing, changes nothing (git log / git show only).
'use strict';
const cp = require('child_process');
const repo = process.argv[2];
const day = process.argv[3] || '';
if (!repo || !/^(\d{8})?$/.test(day)) { console.error('usage: node saiki-kazoe.js <koushu-state clone> [YYYYMMDD]'); process.exit(2); }
const g = (a) => cp.execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 64 << 20, timeout: 20000 });
const d = day || (() => { const n = new Date(); return '' + n.getFullYear() + String(n.getMonth() + 1).padStart(2, '0') + String(n.getDate()).padStart(2, '0'); })();
const dIso = d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8);
const sec = (s) => Math.floor(new Date(s.replace(' ', 'T') + '+09:00').getTime() / 1000);
const hms = (t) => new Date((t + 9 * 3600) * 1000).toISOString().slice(11, 19);
// 1. snapshots of the day (added on main, the ring drops old ones, so read each from the commit that added it)
const added = g(['log', 'origin/main', '--diff-filter=A', '--name-only', '--format=%H', '--', 'senko/snap-ring/' + d + '-*.md']).split('\n');
const snaps = []; let h = '';
for (const l of added) { if (/^[0-9a-f]{40}$/.test(l)) h = l; else if (l.trim()) snaps.push([l.trim(), h]); }
snaps.sort((a, b) => a[0] < b[0] ? -1 : 1);
const boots = new Map();
for (const [f, c] of snaps) {
  let t = ''; try { t = g(['show', c + ':' + f]); } catch (e) { continue; }
  const b = (t.match(/^前の起動：(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/m) || [])[1];
  if (!b || !b.startsWith(dIso)) continue;
  const w = (t.match(/^窓が戻った刻：(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d)/m) || [])[1] || '';
  const o = boots.get(b) || { back: '' };
  if (w && (!o.back || w < o.back)) o.back = w;
  boots.set(b, o);
}
// 2. state.json pushes (the first machine writes it) from the day before to the end of the day
const st = g(['log', 'origin/main', '--since=' + dIso + ' 00:00 -1 day', '--format=%H %ct', '--', 'state.json']).trim().split('\n').filter(Boolean).map((l) => l.split(' ')).reverse();
const rows = [];
for (const [b, o] of [...boots].sort()) {
  const bt = sec(b);
  // the last push before the boot, and the first push after it (it carries the file as the machine left it,
  // written before the shutdown but pushed after the boot); a time after the boot is not a move before it
  let last = null, next = null;
  for (const [c, ct] of st) { if (+ct >= bt) { next = c; break; } last = c; }
  let mv = 0, ev = '', stat = '';
  for (const c of [last, next]) {
    if (!c) continue;
    try {
      const j = JSON.parse(g(['show', c + ':state.json']));
      const m = Math.max(...[j.evAt, j.statAt, j.sNowAt].map((x) => +x || 0).filter((x) => x < bt), 0);
      if (m > mv) { mv = m; ev = j.ev || ''; stat = j.stat || ''; }
    } catch (e) {}
  }
  const back = o.back ? sec(o.back) : 0;
  rows.push([b.slice(11), mv ? hms(mv) : '-', mv ? ((bt - mv) / 60).toFixed(1) : '-', o.back ? o.back.slice(11) : '(mada)', back ? ((back - bt) / 60).toFixed(1) : '-', ev, stat].join('\t'));
}
console.log(['boot', 'last_move', 'min_move_to_boot', 'window_back', 'min_boot_to_back', 'ev', 'stat'].join('\t'));
for (const r of rows) console.log(r);
console.log('boots\t' + rows.length);
