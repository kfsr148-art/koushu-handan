#!/usr/bin/env node
// tameshi1272.js - the test of paper w1272-retsu-botan (copies only: the queue is a local store KAKARI_STORE under %TEMP%,
//   homes are fake ones KAKARI_HOME, the receiver is a copy of yoshi-btn-recv.js in %TEMP% with a fake todoke.js.
//   The real queue, ntfy and gh are not touched.)
//   Usage: node tameshi1272.js <folder with kakari.js and yoshi-btn-recv.js>   (ato = after the change, moto = before)
//   F (end to end, the shape of 1-1 12:53): 1268 on tier 3 with no part and the flag up (as ageru --tier 3 left it):
//      both machines are told to stop (tomare). The panel's button sends 'dan 1268 -1' (the receiver runs kakari.js dan):
//      the flag goes down, 1268 is on the last tier, the panel (panel-view.js retsuOf + panel-core.js retsuView) shows it,
//      and the machines take the other frames again. 'dan 1262 3' on a frame with no part: tier 3, no flag, nobody stops,
//      1262 stays (nobody takes a tier-3 frame); 'dan 1262 0' puts it back and it is taken.
//   B: a frame with an unfinished part: dan 3 raises the flag, dan 0 lowers it (no other tier-3 frame with a part).
//   H (paper step 5): a frame in the box (hako) is put back with modosu: it shows in the panel's list and dan changes it.
//   R: the receiver drops other shapes (dan 12 5 / dan x 3 / dan 12) and answers for a frame not in the queue.
//   A: 12 workers at once, two rounds: 6 take (3 per machine, toru + sumi), 6 change tiers (dan, random frame, random tier
//      of 3 / 2 / 0 / -1, no part anywhere). No frame taken twice, none lost, the flag never raised, no taker told to stop,
//      every frame's tier = the last 'dan' in the queue's record; then all put to 0 and every frame is taken once.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const DIR = path.resolve(process.argv[2] || path.join(__dirname, 'ato'));
const KJ = path.join(DIR, 'kakari.js');
const ROOT = path.resolve(__dirname, '..');
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

if (process.argv[3] === 'hataraki') {   // one worker
  const K = require(KJ), st = K.dirStore(process.env.KAKARI_STORE), who = process.env.KAKARI_ME, how = process.argv[4];
  let yomi = 0; const got = [], dans = [], tomare = [];
  const tr = f => { for (let i = 0; i < 30; i++) { try { return f(); } catch (e) { if (!/JSON/.test(String(e && e.message))) throw e; yomi++; wait(20); } } throw new Error('torn reads 30 times'); };
  const W = JSON.parse(process.env.T_WAKU), T = [3, 2, 0, -1];
  if (how === 'toru') {
    let nashi = 0;
    while (nashi < 4) {
      const r = tr(() => K.toru(st, who));
      if (r.tomare) tomare.push(r.saisaki || '?');
      if (r.waku && !r.tsuzuki) { got.push(r.waku); tr(() => K.sumi(st, who, r.waku, '')); nashi = 0; } else nashi++;
      wait(60 + Math.floor(Math.random() * 60));
    }
  } else {
    for (let i = 0; i < 20; i++) {
      const w = W[Math.floor(Math.random() * W.length)], t = T[Math.floor(Math.random() * T.length)];
      const r = tr(() => K.dan(st, w, t)); dans.push([w, t, r.dame ? 'dame' : r.nashi ? 'nashi' : 'ok']);
      wait(20 + Math.floor(Math.random() * 40));
    }
  }
  console.log(JSON.stringify({ who, how, got, dans, tomare, yomi })); process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1272-'));
const home = { ichidai: path.join(tmp, 'ie-ichidai'), nidaime: path.join(tmp, 'ie-nidaime') };
for (const h of Object.values(home)) fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
for (const w of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(tmp, 'saiyu-' + w), { recursive: true });
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + s); };

function newStore(base, spec) {   // spec: [waku, tier, extra]
  const st = path.join(tmp, base);
  for (const d of ['shigoto', 'narabi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [waku, tier, extra] of spec) {
    seq++; const name = 'w' + waku + '-t.md';
    fs.writeFileSync(path.join(st, 'shigoto', name), '# paper ' + name + ' (frame ' + waku + ')\n\n- read the notes and write a report\n');
    items.push(Object.assign({ waku, tier, sys: 0, seq, at: 1798770000 + seq * 60, taken: null, sumi: null, bubun: [], kami: [name] }, extra || {}));
  }
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items }, null, 1));
  return st;
}
const env = (st, who, extra) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home[who], KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu-' + who), KAKARI_NOW: '' }, extra || {});
const readQ = st => JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
function naka(st, who, fn) {   // one call in this process with the env of that machine
  const e = env(st, who), keep = {};
  for (const k of Object.keys(e)) if (/^KAKARI_/.test(k)) { keep[k] = process.env[k]; process.env[k] = e[k]; }
  try { const K = require(KJ); return fn(K, K.dirStore(st)); } finally { for (const k of Object.keys(keep)) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
}
const toruSumi = (st, who) => naka(st, who, (K, S) => { const r = K.toru(S, who); if (r.waku && !r.tsuzuki) K.sumi(S, who, r.waku, ''); return r; });
// the receiver: a copy of yoshi-btn-recv.js next to a copy of kakari.js (the receiver runs kakari.js of its own folder)
const RDIR = path.join(tmp, 'uke'); fs.mkdirSync(RDIR, { recursive: true });
for (const f of ['kakari.js', 'yoshi-btn-recv.js']) { try { fs.copyFileSync(path.join(DIR, f), path.join(RDIR, f)); } catch (e) { } }
fs.writeFileSync(path.join(RDIR, 'todoke.js'), 'module.exports = { check() {} };\n');
function uke(st, body) {   // the panel's send as the receiver gets it (handle), with the env of the first machine (it holds the receiver)
  const e = env(st, 'ichidai', { YB_HOME: path.join(tmp, 'yb') }), keep = {};
  fs.mkdirSync(path.join(tmp, 'yb'), { recursive: true });
  for (const k of Object.keys(e)) if (/^(KAKARI_|YB_)/.test(k)) { keep[k] = process.env[k]; process.env[k] = e[k]; }
  try { return require(path.join(RDIR, 'yoshi-btn-recv.js')).handle(body, {}); } catch (e2) { return 'ERR ' + String(e2 && e2.message).slice(0, 80); }
  finally { for (const k of Object.keys(keep)) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
}
let PV = null, PC = null; try { PV = require(path.join(ROOT, 'panel-view.js')); PC = require(path.join(ROOT, 'panel-core.js')); } catch (e) { PV = null; }
function panel(st) {   // what the panel's list shows: [waku, tier name] in order, and the html
  if (!PV || !PV.retsuOf || !PC || !PC.retsuView) return { rows: [], html: 'panel-view.js retsuOf / panel-core.js retsuView not there' };
  const rt = PV.retsuOf(readQ(st), k => { try { return fs.readFileSync(path.join(st, 'shigoto', k), 'utf8'); } catch (e) { return ''; } });
  const v = PC.retsuView({ retsu: rt }, 1798780000, {});
  return { rows: rt.items.map(x => x.waku + ':' + PC.retsuDanNa(x.tier)), html: v.html };
}

function douji(st, W) {
  const plan = [];
  for (const who of ['ichidai', 'nidaime']) { for (let i = 0; i < 3; i++) plan.push([who, 'toru']); for (let i = 0; i < 3; i++) plan.push([who, 'dan']); }
  return Promise.all(plan.map(([who, how]) => new Promise(res => {
    const c = cp.spawn(process.execPath, [__filename, DIR, 'hataraki', how], { env: env(st, who, { T_WAKU: JSON.stringify(W) }), windowsHide: true });
    let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
    const to = setTimeout(() => c.kill(), 40000);
    c.on('close', () => { clearTimeout(to); try { res(JSON.parse(o.trim().split('\n').pop())); } catch (e) { res({ who, how, got: [], dans: [], tomare: [], err: o.slice(0, 200) }); } });
  })));
}

(async () => {
  console.log('folder: ' + DIR);
  let K0 = null; try { K0 = require(KJ); } catch (e) { K0 = null; }
  say(!!(K0 && typeof K0.dan === 'function'), 'kakari.js has dan');
  // F
  {
    const st = newStore('F', [['1268', 0], ['1265', 2], ['1262', 0], ['1270', 0], ['1269', -1]]);
    naka(st, 'ichidai', (K, S) => K.ageru(S, '1268', 3));   // 12:53: ageru 1268 --tier 3 (no part): the flag goes up
    let q = readQ(st);
    say(q.saisaki && q.saisaki.waku === '1268', 'F 12:53 ageru 1268 --tier 3 left the flag on 1268 (' + JSON.stringify(q.saisaki) + ')');
    const r0 = toruSumi(st, 'nidaime'), r1 = toruSumi(st, 'ichidai');
    say(r0.tomare && r1.tomare && !r0.waku && !r1.waku, 'F the flag over 1268 with no part: both machines are told to stop (nidaime ' + JSON.stringify({ tomare: r0.tomare, waku: r0.waku }) + ', ichidai ' + JSON.stringify({ tomare: r1.tomare, waku: r1.waku }) + ')');
    const p0 = panel(st);
    say(p0.rows.join(' ') === '1268:ニンニクマシマシ 1265:ニンニクマシ 1262:ニンニク 1270:ニンニク 1269:ニンニク少なめ', 'F panel list before: ' + p0.rows.join(' '));
    const u1 = uke(st, 'dan 1268 -1');
    q = readQ(st); const x1268 = q.items.find(x => x.waku === '1268');
    say(/段を替えた/.test(u1) && !q.saisaki && x1268.tier === -1, 'F panel sends "dan 1268 -1": receiver says "' + u1 + '", flag ' + JSON.stringify(q.saisaki) + ', 1268 tier ' + x1268.tier);
    const p1 = panel(st);
    say(p1.rows.join(' ') === '1265:ニンニクマシ 1262:ニンニク 1270:ニンニク 1268:ニンニク少なめ 1269:ニンニク少なめ' && /data-retsu="1268" data-dan="-1" disabled/.test(p1.html), 'F panel list after: ' + p1.rows.join(' '));
    const r2 = toruSumi(st, 'nidaime');
    say(r2.waku === '1265' && !r2.tomare, 'F the second takes again: ' + (r2.waku || JSON.stringify(r2).slice(0, 120)));
    const u2 = uke(st, 'dan 1262 3'); q = readQ(st);
    say(/段を替えた/.test(u2) && !q.saisaki && q.items.find(x => x.waku === '1262').tier === 3, 'F "dan 1262 3" on a frame with no part: tier 3, no flag (' + JSON.stringify(q.saisaki) + ')');
    const r3 = toruSumi(st, 'ichidai');
    say(r3.waku === '1270' && !r3.tomare, 'F the first is not stopped and takes the next frame: ' + (r3.waku || JSON.stringify(r3).slice(0, 120)) + ' (1262 on tier 3 stays)');
    const r4 = toruSumi(st, 'nidaime'); q = readQ(st);
    say(!r4.tomare && !q.items.find(x => x.waku === '1262').taken, 'F nobody takes 1262 while it is on tier 3 with no part (second: ' + JSON.stringify({ waku: r4.waku, nashi: r4.nashi, saigoMatsu: r4.saigoMatsu }) + ')');
    const u3 = uke(st, 'dan 1262 0'); const r5 = toruSumi(st, 'nidaime');
    say(/段を替えた/.test(u3) && r5.waku === '1262', 'F "dan 1262 0" puts it back and it is taken: ' + (r5.waku || '-'));
    const r6 = toruSumi(st, 'ichidai'), r7 = toruSumi(st, 'nidaime'); q = readQ(st);
    say(q.items.every(x => x.sumi), 'F to the end: every frame done (last ' + [r6.waku, r7.waku].filter(Boolean).join(',') + '): ' + q.items.map(x => x.waku + (x.sumi ? '=done' : '=open')).join(' '));
    const kr = (q.kiroku || []).filter(x => x.ji === 'dan').map(x => x.waku + ':' + x.kara + '>' + x.made).join(' ');
    say(kr === '1268:3>-1 1262:0>3 1262:3>0', 'F record of the changes: ' + kr);
  }
  // B
  {
    const st = newStore('B', [['1301', 0, { bubun: [{ id: 'a', taken: null, sumi: null }] }], ['1302', 0]]);
    const b1 = naka(st, 'ichidai', (K, S) => K.dan(S, '1301', 3)); let q = readQ(st);
    say(q.saisaki && q.saisaki.waku === '1301' && b1.hata === '1301', 'B dan 1301 3 with an unfinished part raises the flag (' + JSON.stringify(q.saisaki) + ')');
    const b2 = naka(st, 'ichidai', (K, S) => K.dan(S, '1301', 0)); q = readQ(st);
    say(!q.saisaki && b2.hata === null, 'B dan 1301 0 lowers it (' + JSON.stringify(q.saisaki) + ')');
    const b3 = naka(st, 'ichidai', (K, S) => K.dan(S, '1302', 0));
    say(b3.onaji && b3.kakanai, 'B the same tier writes nothing (' + JSON.stringify(b3) + ')');
    const b4 = naka(st, 'ichidai', (K, S) => K.dan(S, '1302', 1)), b5 = naka(st, 'ichidai', (K, S) => K.dan(S, '1302', ''));
    say(b4.dame && b5.dame, 'B tier 1 and an empty tier are refused (' + JSON.stringify(b4) + ')');
  }
  // H
  {
    const st = newStore('H', [['1401', 0]]);
    const q0 = readQ(st); const bx = { waku: '1263', tier: 2, sys: 0, seq: 9, at: 1798771000, taken: null, sumi: null, bubun: [], kami: ['w1263-t.md'], hakoIri: { at: 1798772000, by: 'nidaime' } };
    fs.writeFileSync(path.join(st, 'shigoto', 'w1263-t.md'), '# paper w1263-t.md (frame 1263)\n\n- read the notes and write a report\n');
    q0.hako = [bx]; fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify(q0, null, 1));
    const p0 = panel(st);
    say(p0.rows.join(' ') === '1401:ニンニク', 'H while 1263 is in the box it is not in the list: ' + p0.rows.join(' '));
    const m = naka(st, 'ichidai', (K, S) => K.modosu(S, 'ichidai', '1263', {}));
    const p1 = panel(st);
    say(m.modoshita === '1263' && p1.rows.join(' ') === '1263:ニンニクマシ 1401:ニンニク', 'H modosu 1263: back in the list on its tier: ' + p1.rows.join(' '));
    const u = uke(st, 'dan 1263 -1'), p2 = panel(st);
    say(/段を替えた/.test(u) && p2.rows.join(' ') === '1401:ニンニク 1263:ニンニク少なめ', 'H the panel changes it: ' + p2.rows.join(' '));
  }
  // R
  {
    const st = newStore('R', [['1501', 0]]);
    const a = ['dan 1501 5', 'dan x 3', 'dan 1501', 'dan 1501 1'].map(b => uke(st, b)), n = uke(st, 'dan 1599 2'), q = readQ(st);
    say(a.every(s => /段の形が違う/.test(s)) && q.items[0].tier === 0, 'R other shapes are dropped: ' + a.join(' / '));
    say(/替えられない.*kakari 6/.test(n), 'R a frame not in the queue: ' + n);
  }
  // A
  for (const kai of [1, 2]) {
    const W = []; for (let i = 0; i < 10; i++) W.push(String(1600 + kai * 100 + i));
    const st = newStore('A' + kai, W.map((w, i) => [w, [3, 2, 0, -1][i % 4]]));
    const res = await douji(st, W), q = readQ(st);
    const got = res.flatMap(r => r.got || []), errs = res.filter(r => r.err), tom = res.flatMap(r => r.tomare || []);
    const dup = got.filter((w, i) => got.indexOf(w) !== i);
    const lastDan = {}; for (const k of (q.kiroku || [])) if (k.ji === 'dan') lastDan[k.waku] = k.made;
    const tierOk = q.items.every(x => lastDan[x.waku] === undefined || Number(x.tier) === lastDan[x.waku]);
    const dn = res.flatMap(r => r.dans || []), dOk = dn.filter(d => d[2] === 'ok').length;
    say(!errs.length && !dup.length && q.items.length === 10 && !q.saisaki && !tom.length && tierOk && dOk === dn.length && dn.length === 120,
      'A round ' + kai + ': 12 at once (6 take, 6 change): taken ' + got.length + ' (twice: ' + (dup.join(',') || 'none') + '), items ' + q.items.length + ', flag ' + JSON.stringify(q.saisaki) + ', told to stop ' + tom.length + ', tier = last dan: ' + tierOk + ', changes ok ' + dOk + '/' + dn.length + ', torn reads ' + res.reduce((s, r) => s + (r.yomi || 0), 0) + (errs.length ? ', worker errors: ' + errs.map(e => e.err).join(' | ') : ''));
    // then everything to 0 from the panel's road and the rest is taken once
    for (const x of q.items) if (!x.sumi) naka(st, 'ichidai', (K, S) => K.dan(S, x.waku, 0));
    const more = []; for (let i = 0; i < 24; i++) { const r = toruSumi(st, i % 2 ? 'ichidai' : 'nidaime'); if (r.waku) more.push(r.waku); }
    const q2 = readQ(st), all = got.concat(more), dup2 = all.filter((w, i) => all.indexOf(w) !== i);
    say(q2.items.every(x => x.sumi) && !dup2.length && all.length === 10, 'A round ' + kai + ': after all to 0, every frame done, each taken once (' + all.length + ' takes)');
  }
  console.log(bad ? 'RESULT: FAIL ' + bad : 'RESULT: ALL OK');
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  process.exit(bad ? 1 : 0);
})();
