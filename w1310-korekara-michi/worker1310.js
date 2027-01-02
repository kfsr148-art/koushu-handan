#!/usr/bin/env node
// worker1310.js - one worker of kumo1310.js part B (copies only: the queue is the local store given).
//   node worker1310.js <kakari.js> <store dir> <ichidai|nidaime> <log file> <start ms> <id>
//   The clock: KAKARI_NOW = 1800000000 + one minute for every 200 real ms (slow enough that a held paper stays within the alive TTL of 40 min) since <start>.
//   Loop: take a free split paper as the runner does (toru-na <frame> --kami <paper>), hold it 1 to 3 minutes, sumi.
//   Every take / end goes into the log (JSON lines). Stops when it finds nothing to take 5 times in a row, or after 15 s.
'use strict';
const fs = require('fs');
const [KJ, storeDir, who, logF, startS, id] = process.argv.slice(2);
const MSPM = 200, T0 = 1800000000, start = Number(startS);
const K0 = require(KJ), st = K0.dirStore(storeDir);
// the local store of the test writes a file by truncating it first: a read at that moment sees a half file (JSON error).
//   Such a call threw before it wrote anything, so it is made again (the real store, GitHub contents, has no half file).
const again = fn => (...a) => { for (let i = 0; ; i++) { try { return fn(...a); } catch (e) { if (i > 50 || !/JSON/.test(String(e && e.message))) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3); } } };
const K = {}; for (const k of Object.keys(K0)) K[k] = typeof K0[k] === 'function' ? again(K0[k]) : K0[k];
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(0, ms));
const vmin = () => Math.max(0, Math.floor((Date.now() - start) / MSPM));
const tick = () => { process.env.KAKARI_NOW = String(T0 + 60 + vmin() * 60); };
const log = o => fs.appendFileSync(logF, JSON.stringify(Object.assign({ who, id, t: Date.now(), vm: vmin() }, o)) + '\n');
const narabi = again(() => JSON.parse(st.get('narabi/narabi.json').text));
process.on('uncaughtException', e => { log({ ev: 'crash', e: String(e && e.stack || e).slice(0, 400) }); process.exit(1); });
function pick() {
  for (const x of K.juni(narabi().items)) {
    if (x.sumi || x.temachi || !x.wake || x.taken) continue;
    for (const k of K.wakeAki(x)) { tick(); const r = K.toruNa(st, who, x.waku, k); if (r.waku && r.kami === k && !r.tsuzuki) return { waku: x.waku, kami: k }; }
  }
  return null;
}
sleep(start - Date.now());
const end = Date.now() + 15000; let miss = 0;
while (Date.now() < end) {
  const p = pick();
  if (!p) { if (++miss >= 5) break; sleep(150); continue; }
  miss = 0; log({ ev: 'take', waku: p.waku, kami: p.kami });
  const until = vmin() + 1 + (Number(id) + Number(p.waku)) % 3; while (vmin() < until) sleep(5);
  tick(); const s = K.sumi(st, who, p.waku, p.kami);
  log({ ev: s && s.dame ? 'sumiDame' : 'end', waku: p.waku, kami: p.kami, why: s && s.dame ? s.why : undefined });
  if (s && s.dame) log({ ev: 'end', waku: p.waku, kami: p.kami });
}
