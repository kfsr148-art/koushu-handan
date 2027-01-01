#!/usr/bin/env node
// sumi-in1277.js - paper w1277-tsuzuki-sumi step 4: a frame of the queue that ended (its rest paper came back OWARI) but got
//   no sumi, because the paper that came back half done never went into kamiSumi (before w1277), gets its sumi.
//   Usage: node sumi-in1277.js [--dry] [--waku <n>]   (the store of ~/.claude/kakari.js: KAKARI_STORE, else gh)
//   Counts (items and hako) the frames "ended with no sumi": not sumi, not temachi, and for every first paper of x.kami
//   (a name without -tsuzuki-N) the last paper of its line (itself or its newest -tsuzuki-N in x.kami) is in kamiSumi.
//   --waku <n>: only that frame gets the sumi, and only when it is such a frame AND kekka/<last paper> ends in MARK: OWARI.
//   The first paper goes into kamiSumi (kawari, as the w1277 tochuu does), sumi = { at }, tochuu.n = 0, one kiroku line.
//   The write uses the sha read (a clash is read again, 12 times at most). --dry only counts.
'use strict';
const path = require('path'), os = require('os');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const K = require(path.join(os.homedir(), '.claude', 'kakari.js'));
const st = process.env.KAKARI_STORE ? K.dirStore(process.env.KAKARI_STORE) : K.ghStore();
const P = 'narabi/narabi.json', nowS = () => Math.floor(Date.now() / 1000);
const baseOf = n => String(n).replace(/\.md$/i, '').replace(/(-tsuzuki-[0-9]+)+$/, '');
const tN = n => { const m = /-tsuzuki-([0-9]+)\.md$/i.exec(n); return m ? Number(m[1]) : 0; };
function owattaNoSumi(x) {   // -> { firsts:[first papers not in kamiSumi], lasts:[last paper of each line] } or null
  if (x.sumi || x.temachi || !(x.kami || []).length) return null;
  const ks = x.kamiSumi || [], line = {};
  for (const k of x.kami) { const b = baseOf(k); if (!line[b] || tN(k) > tN(line[b])) line[b] = k; }
  const lasts = Object.values(line);
  if (!lasts.every(k => ks.includes(k))) return null;
  return { firsts: x.kami.filter(k => !ks.includes(k)), lasts };
}
const waku = arg('--waku'), dry = a.includes('--dry');
for (let i = 0; i < 12; i++) {
  const g = st.get(P); if (!g) { console.log('STOP: narabi.json not read'); process.exit(1); }
  const d = JSON.parse(g.text), all = (d.items || []).concat(d.hako || []);
  const hits = all.map(x => ({ x, o: owattaNoSumi(x) })).filter(h => h.o);
  console.log('ended with no sumi: ' + hits.length + ' ' + JSON.stringify(hits.map(h => ({ waku: h.x.waku, nokori: h.o.firsts, last: h.o.lasts }))));
  if (dry || !waku) process.exit(0);
  const h = hits.find(y => y.x.waku === String(waku));
  if (!h) { console.log('STOP: frame ' + waku + ' is not such a frame'); process.exit(1); }
  for (const k of h.o.lasts) {
    const r = st.get('kekka/' + k), last = r ? String(r.text).trim().split(/\r?\n/).pop().trim() : '';
    if (last !== 'MARK: OWARI') { console.log('STOP: kekka/' + k + ' does not end in MARK: OWARI (' + (r ? last : 'not there') + ')'); process.exit(1); }
  }
  const x = h.x, t = nowS();
  x.kamiSumi = (x.kamiSumi || []).concat(h.o.firsts);
  if (x.tochuu) { if (h.o.firsts.length === 1) x.tochuu.kawari = h.o.firsts[0]; x.tochuu.n = 0; }
  x.sumi = { at: t };
  d.kiroku = d.kiroku || []; d.kiroku.push({ at: t, ji: 'sumi', waku: x.waku, by: 'w1277' });
  if (d.kiroku.length > 200) d.kiroku.splice(0, d.kiroku.length - 200);
  const w = st.put(P, JSON.stringify(d, null, 1) + '\n', g.sha);
  if (w === 'ok') { console.log('PUT: frame ' + x.waku + ' sumi ' + t + ' (kamiSumi += ' + JSON.stringify(h.o.firsts) + ')'); process.exit(0); }
  if (w === 'dame') { console.log('STOP: put refused'); process.exit(1); }
  K.dirStore && Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200 + Math.floor(Math.random() * 300));
}
console.log('STOP: 12 clashes'); process.exit(1);
