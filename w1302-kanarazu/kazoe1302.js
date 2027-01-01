#!/usr/bin/env node
// kazoe1302.js - counts on the real queue (read only: it reads narabi/narabi.json and changes nothing).
//   node kazoe1302.js [--file <narabi.json>]   (no --file: read through kakari.js's own store, gh contents of koushu-state)
//   A hold = one paper held by one machine: from its toru (kiroku ji toru with the paper) to what let it go
//   (kamiSumi / sumi / kaesu / tochuu / wakeru / hazushita / hanashita of that frame by that machine). The same way of counting
//   as tameshi1302.js part S: holds over 30 min, and the reasons (wakenai) written; splits by kind (toru / 30).
'use strict';
const fs = require('fs'), path = require('path');
const argv = process.argv.slice(2), fi = argv.indexOf('--file');
let text;
if (fi >= 0) text = fs.readFileSync(argv[fi + 1], 'utf8');
else { const K = require(path.join(require('os').homedir(), '.claude', 'kakari.js')), st = K.dirStore && process.env.KAKARI_STORE ? K.dirStore(process.env.KAKARI_STORE) : null; if (st) text = st.get('narabi/narabi.json').text; else { const cp = require('child_process'); const r = cp.spawnSync('gh', ['api', 'repos/kfsr148-art/koushu-state/contents/narabi/narabi.json?ref=nidaime', '-H', 'Accept: application/vnd.github.raw'], { encoding: 'utf8', timeout: 25000, windowsHide: true }); if (r.status !== 0) { console.log('not read: ' + String(r.stderr).split('\n')[0]); process.exit(2); } text = r.stdout; } }
const d = JSON.parse(text), kr = d.kiroku || [];
const open = new Map(), holds = [];
const endJi = new Set(['kamiSumi', 'sumi', 'kaesu', 'tochuu', 'wakeru', 'temachi', 'hazushita', 'hanashita']);
for (const r of kr) {
  if (r.ji === 'toru' && r.by) { const k = r.waku + '|' + (r.kami || '') + '|' + r.by; if (!open.has(k)) open.set(k, r.at); continue; }
  if (!endJi.has(r.ji)) continue;
  const who = r.ji === 'hazushita' ? r.kara : r.by;
  for (const [k, a] of [...open]) {
    const [w, kami, by] = k.split('|');
    if (w !== String(r.waku) || by !== who) continue;
    const ks = [].concat(r.kami || []).map(String).join(',');
    if (r.kami && kami && !ks.split(',').includes(kami) && r.ji !== 'sumi') continue;
    holds.push({ waku: w, kami, by, min: Math.round((r.at - a) / 60), ji: r.ji }); open.delete(k);
  }
}
const now = Math.floor(Date.now() / 1000);
const still = [...open].map(([k, a]) => { const [w, kami, by] = k.split('|'); return { waku: w, kami, by, min: Math.round((now - a) / 60), ji: '(still held)' }; });
const from = kr.length ? new Date(kr[0].at * 1000).toISOString() : '', to = kr.length ? new Date(kr[kr.length - 1].at * 1000).toISOString() : '';
const its = d.items || [];
const res = { kiroku: kr.length, from, to, holds: holds.length, over30: holds.filter(h => h.min > 30).length, longest: Math.max(0, ...holds.map(h => h.min)),
  stillHeld: still.length, stillOver30: still.filter(h => h.min > 30).length,
  wakenai: its.reduce((n, x) => n + (x.wakenai || []).length, 0), wakeruToru: its.reduce((n, x) => n + (x.wakeKai || []).filter(r => r.shu === 'toru').length, 0),
  wakeru30: its.reduce((n, x) => n + (x.wakeKai || []).filter(r => r.shu === '30').length, 0), waketaW1300: its.filter(x => x.wake).length };
console.log('RESULT ' + JSON.stringify(res));
for (const h of holds.concat(still).filter(h => h.min > 30).sort((a, b) => b.min - a.min)) console.log('OVER30 ' + h.waku + ' ' + (h.kami || '-') + ' ' + h.by + ' ' + h.min + ' min (' + h.ji + ')');
