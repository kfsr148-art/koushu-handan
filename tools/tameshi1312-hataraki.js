#!/usr/bin/env node
// tameshi1312-hataraki.js - tameshi1312-neko.js の B（12人同時）の働き手一人（写しの置き場だけ）。
//   node tameshi1312-hataraki.js <kakari.js> <store dir> <ichidai|nidaime> <log file>
//   toru → 20〜80 ms 触る → sumi を、全部の枠が済むまで回す。w1300-kowake/worker1300.js と同じ回り方（分けは無し）。
//   ＊試しの置き場（dirStore）は書き込みの途中を別の働き手が読むと JSON の読み違い（Unexpected end of JSON input）で落ちる。
//     読み違いは書き込みの前（読む所）で起きるので、その時だけ少し待って同じ呼びを打ち直す（ほかの失敗は打ち直さずに落とす）。
'use strict';
const fs = require('fs');
const [KJ, storeDir, who, logF] = process.argv.slice(2);
const K = require(KJ), st = K.dirStore(storeDir);
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const log = o => fs.appendFileSync(logF, JSON.stringify(Object.assign({ who, t: Date.now() }, o)) + '\n');
let yomiNaoshi = 0;
const naoshi = fn => { for (let i = 0; ; i++) { try { return fn(); } catch (e) { if (!(e instanceof SyntaxError) || i >= 50) throw e; yomiNaoshi++; sleep(5 + Math.floor(Math.random() * 10)); } } };
const narabi = () => naoshi(() => JSON.parse(st.get('narabi/narabi.json').text));
let empty = 0;
const end = Date.now() + 20000;
while (Date.now() < end) {
  const r = naoshi(() => K.toru(st, who));
  if (!r.waku) {
    if (narabi().items.every(x => x.sumi)) { if (++empty >= 2) break; }
    sleep(30 + Math.floor(Math.random() * 60)); continue;
  }
  empty = 0;
  log({ ev: 'take', waku: r.waku });
  sleep(20 + Math.floor(Math.random() * 60));
  const s = naoshi(() => K.sumi(st, who, r.waku));
  log({ ev: 'end', waku: r.waku, ok: !s.dame });
}
log({ ev: 'owari', yomiNaoshi });
