#!/usr/bin/env node
// worker1300.js - one worker of tameshi1300.js part B (copies only: the queue is the local store given).
//   node worker1300.js <kakari.js> <store dir> <ichidai|nidaime> <log file> <tmp dir>
//   Loop: toru. A whole frame whose paper says "OOKI: N" is split in the first move (wakeru, N small papers, each with its
//   own file), then the worker takes one small paper. A small paper / a small frame: "touch" its file for 20-80 ms, then sumi.
//   Stops when toru gives nothing twice in a row and every frame is done. Every take / touch / end goes into the log (JSON lines).
'use strict';
const fs = require('fs'), path = require('path');
const [KJ, storeDir, who, logF, tmp, flag] = process.argv.slice(2);
// flag: a file; when it says "1", this worker dies right after its next take (the restart, mid paper, never inside a write of the store)
const dies = () => { try { return !!flag && fs.readFileSync(flag, 'utf8').trim() === '1'; } catch (e) { return false; } };
const K = require(KJ), st = K.dirStore(storeDir);
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const log = o => fs.appendFileSync(logF, JSON.stringify(Object.assign({ who, t: Date.now() }, o)) + '\n');
const kamiText = k => { try { return fs.readFileSync(path.join(storeDir, 'shigoto', k), 'utf8'); } catch (e) { return ''; } };
const fileOf = t => { const m = /触る：(\S+)/.exec(t); return m ? m[1] : ''; };
let empty = 0;
const end = Date.now() + 20000;
while (Date.now() < end) {
  if (dies()) process.exit(0);   // between two calls: nothing of the store is held
  const r = K.toru(st, who);
  if (!r.waku) {
    const d = JSON.parse(st.get('narabi/narabi.json').text);
    if (d.items.every(x => x.sumi)) { if (++empty >= 2) break; }
    sleep(30 + Math.floor(Math.random() * 60)); continue;
  }
  empty = 0;
  let kami = r.kami || '';
  log({ ev: 'take', waku: r.waku, kami });
  if (dies()) { log({ ev: 'died', waku: r.waku, kami }); process.exit(0); }
  if (!kami) {
    const x = JSON.parse(st.get('narabi/narabi.json').text).items.find(y => y.waku === r.waku);
    const big = (x.kami || []).map(kamiText).map(t => /OOKI: ([0-9]+)/.exec(t)).find(Boolean);
    if (big) {
      const n = Number(big[1]), ps = [];
      for (let i = 1; i <= n; i++) { const p = path.join(tmp, 'w-' + who + '-' + process.pid + '-' + r.waku + '-' + i + '.md'); fs.writeFileSync(p, '# ' + r.waku + ' part ' + i + '\n- 触る：f-' + r.waku + '-' + i + '\n'); ps.push(p); }
      const w = K.wakeru(st, who, r.waku, ps, '');
      log({ ev: 'wakeru', waku: r.waku, ok: !!w.waketa, kami: (w.kami || []).join(',') });
      log({ ev: 'end', waku: r.waku, kami: '', ok: !!w.waketa, how: 'wakeru' });
      continue;   // the next toru takes a small paper (this worker or any other)
    }
  }
  const text = kami ? kamiText(kami) : (JSON.parse(st.get('narabi/narabi.json').text).items.find(y => y.waku === r.waku).kami || []).map(kamiText).join('\n');
  const file = fileOf(text) || ('f-' + r.waku);
  const t0 = Date.now(); sleep(20 + Math.floor(Math.random() * 60)); const t1 = Date.now();
  log({ ev: 'touch', file, t0, t1, waku: r.waku, kami });
  const s = kami ? K.sumi(st, who, r.waku, kami) : K.sumi(st, who, r.waku);
  log({ ev: 'end', waku: r.waku, kami, ok: !s.dame, how: 'sumi' });
}
