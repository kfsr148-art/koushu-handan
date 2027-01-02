#!/usr/bin/env node
// worker1302.js - one worker of tameshi1302.js part B (copies only: the queue is the local store given).
//   node worker1302.js <kakari.js> <store dir> <ichidai|nidaime> <log file> <tmp dir> <start ms> <id>
//   The clock: KAKARI_NOW = 1800000000 + one minute for every MSPM real ms since <start>.
//   Loop: take a free paper as the runner does (toru-na <frame> --kami <paper>), then mite: split it (wakeru) when it says so,
//   or write the reason (wakenai) when the paper can not be split; work a minute at a time, mite again each minute
//   (30 min held -> the rest is split, or the reason again); sumi at the end. Every take / end goes into the log (JSON lines).
'use strict';
const fs = require('fs'), path = require('path');
const [KJ, storeDir, who, logF, tmp, startS, id] = process.argv.slice(2);
const MSPM = Number(process.env.T1305_MSPM) || 60, T0 = 1800000000, start = Number(startS);
const K0 = require(KJ), st = K0.dirStore(storeDir);
// the local store of the test writes a file by truncating it first: a read at that moment sees a half file (JSON error).
//   Such a call threw before it wrote anything, so it is simply made again (the real store, GitHub contents, has no such half file).
const again = fn => (...a) => { for (let i = 0; ; i++) { try { return fn(...a); } catch (e) { if (i > 50 || !/JSON/.test(String(e && e.message))) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 3); } } };
const K = {}; for (const k of Object.keys(K0)) K[k] = typeof K0[k] === 'function' ? again(K0[k]) : K0[k];
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.max(0, ms));
const vmin = () => Math.max(0, Math.floor((Date.now() - start) / MSPM));
const tick = () => { process.env.KAKARI_NOW = String(T0 + vmin() * 60); };
const log = o => fs.appendFileSync(logF, JSON.stringify(Object.assign({ who, id, t: Date.now(), vm: vmin() }, o)) + '\n');
const narabi = again(() => JSON.parse(st.get('narabi/narabi.json').text));
const kamiText = k => { try { return fs.readFileSync(path.join(storeDir, 'shigoto', k), 'utf8'); } catch (e) { return ''; } };
const readJob = t => ({ min: Number((/仕事：([0-9]+)/.exec(t) || [])[1]) || 0, can: /分けられる：はい/.test(t), file: (/触る：(\S+)/.exec(t) || [])[1] || '' });
let nf = 0;
process.on('uncaughtException', e => { log({ ev: 'crash', e: String(e && e.stack || e).slice(0, 400) }); process.exit(1); });
process.on('exit', () => log({ ev: 'bye' }));
function pick() {
  for (const x of K.juni(narabi().items)) {
    if (x.sumi || x.temachi) continue;
    const ks = x.wake && !x.taken ? K.wakeAki(x) : (!x.taken ? (x.kami || []).filter(k => !(x.kamiSumi || []).includes(k)) : []);
    for (const k of ks) { tick(); const r = K.toruNa(st, who, x.waku, k); if (r.hoka) log({ ev: 'hoka', kami: k }); if (r.waku && r.kami === k && !r.tsuzuki) return { waku: x.waku, kami: k }; }
  }
  return null;
}
sleep(start - Date.now());
const end = Date.now() + 21000; let h = null, empty = 0, lastNobasu = -99;
const release = how => { log({ ev: 'end', kami: h.kami, how }); h = null; };
const decide = () => {
  tick(); const m = K.mite(st, who, h.waku, h.kami);
  if (m.suru !== 'wakeru') return;
  if (h.can && h.rest >= 10) {
    const k = Math.min(4, Math.max(2, Math.ceil(h.rest / 15))), each = Math.ceil(h.rest / k), ps = [];
    for (let i = 0; i < k; i++) { const p = path.join(tmp, 'w-' + id + '-' + (++nf) + '.md'); fs.writeFileSync(p, '# piece of ' + h.waku + '\n- 仕事：' + (i < k - 1 ? each : h.rest - each * (k - 1)) + '\n- 分けられる：はい\n- 触る：f-' + h.waku + '-' + id + '-' + nf + '\n'); ps.push(p); }
    tick(); const r = K.wakeru(st, who, h.waku, ps, h.kami);
    if (r.waketa) { release('wakeru-' + r.shu); return; }
    log({ ev: 'wakeruDame', why: r.why });
  }
  tick(); K.wakenai(st, who, h.waku, h.kami, h.can ? '残りが10分より小さい' : '一つのファイルの一続きの直し');
};
while (Date.now() < end) {
  // the alive stamp: toru-na on the paper held (as the runner's toru-na; nobasu looks at the real processes and is too slow for this clock)
  if (h && vmin() - lastNobasu >= 5) { tick(); K.toruNa(st, who, h.waku, h.kami); lastNobasu = vmin(); }
  if (!h) {
    const p = pick();
    if (!p) { if (narabi().items.every(x => x.sumi)) { if (++empty >= 2) break; } sleep(30); continue; }
    empty = 0; const j = readJob(kamiText(p.kami));
    h = { waku: p.waku, kami: p.kami, rest: j.min, can: j.can };
    log({ ev: 'take', kami: p.kami, file: j.file });
    decide(); continue;
  }
  const m0 = vmin(); while (vmin() === m0) sleep(5);
  h.rest -= 1;
  if (h.rest <= 0) { tick(); const s = K.sumi(st, who, h.waku, h.kami); log({ ev: 'sumiKotae', dame: !!s.dame }); release('sumi'); continue; }
  decide();
}
