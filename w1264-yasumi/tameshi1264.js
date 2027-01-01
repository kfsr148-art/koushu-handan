#!/usr/bin/env node
// tameshi1264.js - the test of paper w1264-yasumi (copies only: the queue is a local store KAKARI_STORE under %TEMP%,
//   homes are two fake ones KAKARI_HOME. The real queue and gh are not touched.)
//   Usage: node tameshi1264.js <kakari.js path>
//   The queue (same shape as the real one on 1-1): 1177 (tier -1, ichidaiDake, dai ichidai, paper w1177-saiki.md) and
//   1178 (tier -1, dai nidaime, paper w1178-saiki.md), their papers only in shigoto-yasumi/ (not in shigoto/);
//   two more frames of that shape in the normal tier (3101, 3102: paper only in shigoto-yasumi/), and 10 frames
//   whose papers are in shigoto/.
//   A: 12 workers at once (first machine 6 = toru; second machine 6 = 3 toru + 3 toru-na by every name in
//      shigoto/ and shigoto-yasumi/), two rounds. Round 1 on the full queue; then the 10 frames are made done
//      (so the last tier is open, as on 1-1) and round 2. Counted: each of the 10 taken by one worker only;
//      1177 / 1178 / 3101 / 3102 never taken.
//   B: after A, both machines come with toru and toru-na 1177 / 1178 at 0 min, 30 min, 1 h, 2 h (KAKARI_NOW):
//      never taken, still in the queue with no mark.
//   C: a new frame with its paper in shigoto/ is still taken at once after all that.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const KJ = path.resolve(process.argv[2] || path.join(__dirname, 'ato', 'kakari.js'));

if (process.argv[3] === 'hataraki') {   // one worker: take until 3 tries in a row give nothing; print what it took
  const K = require(KJ), st = K.dirStore(process.env.KAKARI_STORE), who = process.env.KAKARI_ME, how = process.argv[4];
  const names = [];
  for (const dir of ['shigoto', 'shigoto-yasumi']) for (const n of fs.readdirSync(path.join(process.env.KAKARI_STORE, dir))) if (/\.md$/.test(n)) names.push(n);
  names.sort();
  const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  let nashi = 0; const got = [];
  while (nashi < 3) {
    let any = false;
    if (how === 'toru') { const r = K.toru(st, who); if (r.waku && !r.tsuzuki) { got.push(r.waku); any = true; } }
    else for (const n of names) { const r = K.toruNa(st, who, K.wakuOfKami(n), n); if (r.waku && !r.tsuzuki) { got.push(r.waku); any = true; } }
    nashi = any ? 0 : nashi + 1; wait(100 + Math.floor(Math.random() * 80));
  }
  console.log(JSON.stringify({ who, how, got })); process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1264-'));
const home = { ichidai: path.join(tmp, 'ie-ichidai'), nidaime: path.join(tmp, 'ie-nidaime') };
for (const h of Object.values(home)) fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
for (const w of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(tmp, 'saiyu-' + w), { recursive: true });
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + s); };
const YASUMI = ['1177', '1178', '3101', '3102'];

function newStore(base) {
  const st = path.join(tmp, base);
  fs.mkdirSync(path.join(st, 'shigoto'), { recursive: true }); fs.mkdirSync(path.join(st, 'shigoto-yasumi'), { recursive: true }); fs.mkdirSync(path.join(st, 'narabi'), { recursive: true });
  const items = []; let seq = 0;
  const add = (waku, tier, dir, name, extra) => { seq++; fs.writeFileSync(path.join(st, dir, name), '# paper ' + name + '\n\n- restart the machine (a real one)\n'); items.push(Object.assign({ waku, tier, sys: 0, seq, at: 1798527800 + seq, taken: null, sumi: null, bubun: [], kami: [name] }, extra || {})); };
  add('1177', -1, 'shigoto-yasumi', 'w1177-saiki.md', { ichidaiDake: 1, dai: 'ichidai' });
  add('1178', -1, 'shigoto-yasumi', 'w1178-saiki.md', { dai: 'nidaime' });
  add('3101', 0, 'shigoto-yasumi', 'w3101-yasumi.md');
  add('3102', 2, 'shigoto-yasumi', 'w3102-yasumi.md');
  for (let i = 1; i <= 10; i++) add(String(3200 + i), i % 3 === 0 ? 2 : 0, 'shigoto', 'w' + (3200 + i) + '-futsuu.md');
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items }, null, 1));
  return st;
}
const env = (st, who, extra) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home[who], KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu-' + who), KAKARI_NOW: '' }, extra || {});
const readQ = st => JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));

function douji(st) {   // 12 workers at once
  const plan = [];
  for (let i = 0; i < 6; i++) plan.push(['ichidai', 'toru']);
  for (let i = 0; i < 3; i++) plan.push(['nidaime', 'toru']);
  for (let i = 0; i < 3; i++) plan.push(['nidaime', 'toru-na']);
  const ps = plan.map(([who, how]) => new Promise(res => {
    const c = cp.spawn(process.execPath, [__filename, KJ, 'hataraki', how], { env: env(st, who), windowsHide: true });
    let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
    const to = setTimeout(() => c.kill(), 20000);
    c.on('close', () => { clearTimeout(to); try { res(JSON.parse(o.trim().split('\n').pop())); } catch (e) { res({ who, how, got: [], err: o.slice(0, 200) }); } });
  }));
  return Promise.all(ps);
}
function kazoe(label, rs, expectTaken) {
  const all = []; for (const r of rs) all.push(...r.got.map(w => ({ w, who: r.who, how: r.how })));
  const errs = rs.filter(r => r.err); say(!errs.length, label + ': every worker answered (' + (rs.length - errs.length) + '/' + rs.length + ')');
  const yas = all.filter(g => YASUMI.includes(g.w));
  say(!yas.length, label + ': frames whose paper is not in shigoto/ taken ' + yas.length + ' times' + (yas.length ? ' (' + yas.map(g => g.w + ' by ' + g.who + '/' + g.how).join(', ') + ')' : ''));
  for (const w of expectTaken) { const n = all.filter(g => g.w === w).length; if (n !== 1) say(false, label + ': frame ' + w + ' taken ' + n + ' times (must be 1)'); }
  const ok10 = expectTaken.filter(w => all.filter(g => g.w === w).length === 1).length;
  say(ok10 === expectTaken.length, label + ': frames with the paper in shigoto/ taken by exactly one worker ' + ok10 + '/' + expectTaken.length);
}
function sumiNi(st) {   // make the 10 normal frames done (the last tier opens, as on 1-1)
  const f = path.join(st, 'narabi', 'narabi.json'), d = readQ(st);
  for (const x of d.items) if (!YASUMI.includes(x.waku)) { x.sumi = { by: x.taken ? x.taken.by : 'test', at: 1 }; }
  fs.writeFileSync(f, JSON.stringify(d, null, 1));
}
function naka(st, who, fn, now) {   // one call in this process with the env of that machine
  const e = env(st, who, { KAKARI_NOW: now ? String(now) : '' }), keep = {};
  for (const k of Object.keys(e)) if (/^KAKARI_/.test(k)) { keep[k] = process.env[k]; process.env[k] = e[k]; }
  try { const K = require(KJ); return fn(K, K.dirStore(st)); } finally { for (const k of Object.keys(keep)) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
}

(async () => {
  console.log('kakari.js: ' + KJ);
  const normal = Array.from({ length: 10 }, (_, i) => String(3201 + i));
  for (const round of [1, 2]) {
    const st = newStore('retsu-' + round);
    kazoe('A' + round + ' full queue', await douji(st), normal);
    sumiNi(st);
    kazoe('A' + round + ' last tier open', await douji(st), []);
    const d = readQ(st), left = d.items.filter(x => YASUMI.includes(x.waku) && !x.taken && !x.sumi).map(x => x.waku);
    say(left.length === 4, 'A' + round + ': still in the queue with no mark: ' + left.join(' '));
    if (round === 2) {   // B and C on the queue of round 2
      const t0 = Math.floor(Date.now() / 1000);
      for (const [mins, lab] of [[0, '0 min'], [30, '30 min'], [60, '1 h'], [120, '2 h']]) {
        const now = t0 + mins * 60; const got = [];
        for (const who of ['ichidai', 'nidaime']) {
          for (let k = 0; k < 3; k++) { const r = naka(st, who, (K, S) => K.toru(S, who), now); if (r.waku) got.push(r.waku + ' by ' + who + ' toru'); }
          for (const [w, n] of [['1177', 'w1177-saiki.md'], ['1178', 'w1178-saiki.md']]) {
            const r = naka(st, who, (K, S) => K.toruNa(S, who, w, n), now); if (r.waku) got.push(w + ' by ' + who + ' toru-na');
            const r2 = naka(st, who, (K, S) => K.toruNa(S, who, w, ''), now); if (r2.waku) got.push(w + ' by ' + who + ' toru-na (no name)');
          }
        }
        const q = readQ(st), still = q.items.filter(x => ['1177', '1178'].includes(x.waku) && !x.taken && !x.sumi).length;
        say(!got.length && still === 2, 'B ' + lab + ': taken ' + got.length + (got.length ? ' (' + got.join(', ') + ')' : '') + ', 1177 and 1178 still in the queue with no mark: ' + still + '/2');
      }
      fs.writeFileSync(path.join(st, 'shigoto', 'w3301-atarashii.md'), '# paper\n');
      naka(st, 'ichidai', (K, S) => { const d2 = readQ(st); d2.seq++; d2.items.push({ waku: '3301', tier: 0, sys: 0, seq: d2.seq, at: 1, taken: null, sumi: null, bubun: [], kami: ['w3301-atarashii.md'] }); fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify(d2, null, 1)); });
      const rc = naka(st, 'nidaime', (K, S) => K.toru(S, 'nidaime'));
      say(rc.waku === '3301', 'C: a new frame with its paper in shigoto/ is taken by toru: ' + (rc.waku || 'none') + (rc.kamiNai ? ' (left, paper not in shigoto/: ' + rc.kamiNai.join(' ') + ')' : ''));
      const q = readQ(st); say(!JSON.stringify(q).includes(os.userInfo().username), 'no home name in the queue');
    }
  }
  console.log(bad ? 'RESULT: FAIL ' + bad : 'RESULT: ALL OK');
  process.exit(bad ? 1 : 0);
})();
