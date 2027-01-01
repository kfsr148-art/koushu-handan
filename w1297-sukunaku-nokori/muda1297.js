#!/usr/bin/env node
// muda1297.js - frame 1297: count the parts (bubun) that could be taken but were not, before and after the line-606 fix
//   of frame 1295 (kakari.js toru-bubun: with no flag, any frame's part is given). Copies only: the queue is a local
//   store KAKARI_STORE under the given dir, the home is a fake KAKARI_HOME, the clock is KAKARI_NOW (30 min / 1 h / 2 h
//   steps). The real queue, gh, ntfy are not touched.
//   Usage: node muda1297.js <kakari.js> <work dir>
//   The same count for both letters: 3 frames with 2 parts each (9001 to 9003), two machines (ichidai, nidaime) ask
//   toru-bubun for every frame in the queue order and close each part they get (bubun-sumi), round after round until
//   nobody gets a part. MUDA = parts still free (not taken, not done) at the end while no flag is up.
//   Then the same with the flag on 9002: parts of other frames are refused as the owner said (not MUDA), and 9002's
//   parts must all be done. Last: after everything is done, more toru-bubun calls must give no part (no helper woken
//   on an empty queue).
'use strict';
const fs = require('fs'), path = require('path');
const KJ = path.resolve(process.argv[2]), WD = path.resolve(process.argv[3]);
fs.mkdirSync(WD, { recursive: true });
const dir = fs.mkdtempSync(path.join(WD, 'muda-'));
for (const d of ['ie', 'saiyu', 'store/narabi']) fs.mkdirSync(path.join(dir, d), { recursive: true });
Object.assign(process.env, { KAKARI_STORE: path.join(dir, 'store'), KAKARI_HOME: path.join(dir, 'ie'), KAKARI_SAIYUSEN_DIR: path.join(dir, 'saiyu'), KAKARI_FREE_MB: '4000' });
fs.mkdirSync(path.join(dir, 'ie', '.claude'), { recursive: true });
const K = require(KJ), st = K.dirStore(path.join(dir, 'store'));
const P = path.join(dir, 'store', 'narabi', 'narabi.json');
const T0 = Math.floor(Date.UTC(2027, 0, 1, 12, 40) / 1000);
const WAKU = ['9001', '9002', '9003'];
function put(flag) {
  const items = WAKU.map((w, i) => ({ waku: w, tier: 0, at: i + 1, taken: null, bubun: [{ id: 'a', taken: null, sumi: null }, { id: 'b', taken: null, sumi: null }] }));
  fs.writeFileSync(P, JSON.stringify({ v: 1, seq: 0, saisaki: flag ? { waku: flag, at: 1 } : null, items }));
}
const rd = () => JSON.parse(fs.readFileSync(P, 'utf8'));
function run(dt) {
  let t = T0, got = 0, rounds = 0;
  for (;;) {
    let any = 0;
    for (const who of ['ichidai', 'nidaime']) for (const w of WAKU) {
      process.env.KAKARI_NOW = String(t += dt);
      const r = K.toruBubun(st, who, w);
      if (r && r.bubun && !r.dame) { any++; got++; K.bubunSumi(st, who, w, r.bubun); }
    }
    rounds++; if (!any || rounds > 20) break;
  }
  return { got, rounds };
}
const free = d => d.items.reduce((n, x) => n + (x.bubun || []).filter(b => !b.taken && !b.sumi).length, 0);
let out = [];
for (const [lab, dt] of [['30 min', 1800], ['1 h', 3600], ['2 h', 7200]]) {
  put(null); const a = run(dt), d = rd();
  out.push('NOFLAG ' + lab + ': parts given ' + a.got + ' / 6, MUDA (free parts left, no flag) ' + free(d));
  let extra = 0; for (const who of ['ichidai', 'nidaime']) for (const w of WAKU) { process.env.KAKARI_NOW = String(T0 + 99999); const r = K.toruBubun(st, who, w); if (r && r.bubun && !r.dame) extra++; }
  out.push('NOFLAG ' + lab + ': parts given after all done (must be 0) ' + extra);
  put('9002'); const b = run(dt), e = rd(), x2 = e.items.find(x => x.waku === '9002');
  out.push('FLAG 9002 ' + lab + ': parts given ' + b.got + ', 9002 parts done ' + x2.bubun.filter(y => y.sumi).length + ' / 2, other frames refused (owner: not while the flag) ' + free(e));
}
console.log('kakari.js: ' + KJ + '\n' + out.join('\n'));
