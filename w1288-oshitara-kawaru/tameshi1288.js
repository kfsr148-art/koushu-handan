#!/usr/bin/env node
// tameshi1288.js - the test of paper w1288-oshitara-kawaru (copies only: kakari.js is copied into %TEMP% and runs on a local
//   store KAKARI_STORE with fake homes; the real queue, ntfy, gh and the public panel are not touched).
//   Usage: node tameshi1288.js <kakari.js to copy> <folder with panel-view.js and panel-core.js>
//   What the panel shows = panel-core.js retsuOshi (the tiers this device sent, kept in its store) over panel-view.js retsuOf
//   (the queue as state.json carries it, read again only every 3 minutes = a view that is behind).
//   S (one press, the shape of 1-1 21:28): 1177 and 1178 on -1. The panel sends 'dan 1177 0' and 'dan 1178 0' (the receiver runs
//     kakari.js dan). With the old view (before the press) the rows show ニンニク and the outline is on ニンニク at once; closed and
//     opened again (a new paint from the same device store) still ニンニク; the new view (after) shows the queue and the store is empty.
//   A (same as the paper's 同): 12 at once, two rounds: 6 take (3 per machine, toru + sumi), 6 panels (each its own device store),
//     (takers at most 2 frames each, 16 frames) each pressing 20 times a random frame and tier (3 / 2 / 0 / -1) while looking at a view that is behind. Every press shows the
//     pressed tier on its row at once. After the round, with the view of the end, every panel's rows = the queue's tiers, and
//     30 minutes, 1 hour and 2 hours later too (the paper's 後). Also counted: rows that differ from the queue while the view is behind.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

if (process.argv[2] === 'hataraki') {   // one worker: node tameshi1288.js hataraki <kakari copy> <panel dir> <toru|panel>
  const K = require(process.argv[3]), PV = require(path.join(process.argv[4], 'panel-view.js')), PC = require(path.join(process.argv[4], 'panel-core.js'));
  const st = K.dirStore(process.env.KAKARI_STORE), who = process.env.KAKARI_ME, how = process.argv[5];
  let yomi = 0; const got = [], presses = [], oshi = {};
  const tr = f => { for (let i = 0; i < 30; i++) { try { return f(); } catch (e) { if (!/JSON/.test(String(e && e.message))) throw e; yomi++; wait(20); } } throw new Error('torn reads 30 times'); };
  const readQ = () => tr(() => JSON.parse(fs.readFileSync(path.join(process.env.KAKARI_STORE, 'narabi', 'narabi.json'), 'utf8')));
  if (how === 'toru') {
    let nashi = 0;
    while (nashi < 4 && got.length < 2) {   // at most 2 each, so frames stay in the queue to look at
      const r = tr(() => K.toru(st, who));
      if (r.waku && !r.tsuzuki) { got.push(r.waku); tr(() => K.sumi(st, who, r.waku, '')); nashi = 0; } else nashi++;
      wait(60 + Math.floor(Math.random() * 60));
    }
    console.log(JSON.stringify({ who, how, got, yomi })); process.exit(0);
  }
  const W = JSON.parse(process.env.T_WAKU), T = [3, 2, 0, -1];
  let old = { at: Math.floor(Date.now() / 1000), retsu: PV.retsuOf(readQ(), () => '') };   // the view the panel has (behind)
  let shownNow = 0, shownBad = 0;
  for (let i = 0; i < 20; i++) {
    if (i % 7 === 6) { old = { at: Math.floor(Date.now() / 1000), retsu: PV.retsuOf(readQ(), () => '') }; }   // a new state.json now and then
    const w = W[Math.floor(Math.random() * W.length)], t = T[Math.floor(Math.random() * T.length)];
    const at = Math.floor(Date.now() / 1000);   // the press (panel.html takes it before the send)
    const r = tr(() => K.dan(st, w, t));   // the receiver takes the send
    if (!r.dame && !r.nashi) { oshi[w] = { dan: t, at: at }; }   // what panel.html does when ntPub is through
    const o = PC.retsuOshi(old, oshi, at); Object.keys(oshi).forEach(k => { if (!o.oshi[k]) delete oshi[k]; }); Object.assign(oshi, o.oshi);
    const row = o.nv && o.nv.retsu && o.nv.retsu.items.find(x => x.waku === w);
    if (row && !r.dame && !r.nashi) { shownNow++; const v = PC.retsuView(o.nv, at, {}).html; if (row.tier !== t || v.indexOf('rt-dan rt-ima" data-retsu="' + w + '" data-dan="' + t + '"') < 0) { shownBad++; } }
    presses.push([w, t, r.dame ? 'dame' : r.nashi ? 'nashi' : 'ok']);
    wait(20 + Math.floor(Math.random() * 40));
  }
  console.log(JSON.stringify({ who, how, presses, oshi, shownNow, shownBad, yomi })); process.exit(0);
}

const KSRC = path.resolve(process.argv[2] || path.join(os.homedir(), '.claude', 'kakari.js'));
const PDIR = path.resolve(process.argv[3] || path.join(__dirname, '..'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1288-'));
const KJ = path.join(tmp, 'kakari.js'); fs.copyFileSync(KSRC, KJ);
const PV = require(path.join(PDIR, 'panel-view.js')), PC = require(path.join(PDIR, 'panel-core.js'));
const home = { ichidai: path.join(tmp, 'ie-ichidai'), nidaime: path.join(tmp, 'ie-nidaime') };
for (const h of Object.values(home)) fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
for (const w of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(tmp, 'saiyu-' + w), { recursive: true });
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + s); };
const env = (st, who, extra) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home[who], KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu-' + who), KAKARI_NOW: '' }, extra || {});
const readQ = st => JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
function newStore(base, spec) {
  const st = path.join(tmp, base);
  for (const d of ['shigoto', 'narabi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [waku, tier] of spec) { seq++; const name = 'w' + waku + '-t.md'; fs.writeFileSync(path.join(st, 'shigoto', name), '# paper ' + name + '\n'); items.push({ waku, tier, sys: 0, seq, at: 1798770000 + seq * 60, taken: null, sumi: null, bubun: [], kami: [name] }); }
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items }, null, 1));
  return st;
}
function naka(st, who, fn) { const keep = {}; const e = env(st, who); for (const k of Object.keys(e)) { if (process.env[k] !== e[k]) { keep[k] = process.env[k]; process.env[k] = e[k]; } } try { delete require.cache[require.resolve(KJ)]; const K = require(KJ); return fn(K, K.dirStore(st)); } finally { for (const k of Object.keys(keep)) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } } }
const view = (st, at) => ({ at: at, retsu: PV.retsuOf(readQ(st), () => '') });
const shows = (v, oshi, nowS) => { const o = PC.retsuOshi(v, oshi, nowS); const m = {}; ((o.nv && o.nv.retsu && o.nv.retsu.items) || []).forEach(x => { m[x.waku] = x.tier; }); return { m, oshi: o.oshi, html: o.nv ? PC.retsuView(o.nv, nowS, {}).html : '' }; };
const qTier = st => { const m = {}; readQ(st).items.filter(x => !x.sumi).forEach(x => { m[x.waku] = Number(x.tier); }); return m; };

(async () => {
  console.log('kakari.js copied from: ' + KSRC + '  panel files: ' + PDIR);
  say(typeof PC.retsuOshi === 'function', 'panel-core.js has retsuOshi');
  if (typeof PC.retsuOshi !== 'function') { console.log('RESULT: FAIL ' + bad); process.exit(1); }
  // S
  {
    const st = newStore('S', [['1177', -1], ['1178', -1], ['1268', 3]]);
    const now0 = Math.floor(Date.now() / 1000), v0 = view(st, now0 - 45);   // state.json's view, from before the press
    const oshi = {};
    for (const w of ['1177', '1178']) { const r = naka(st, 'ichidai', (K, S) => K.dan(S, w, 0)); if (!r.dame && !r.nashi) oshi[w] = { dan: 0, at: now0 }; }
    const a = shows(v0, oshi, now0);
    say(a.m['1177'] === 0 && a.m['1178'] === 0 && /枠 1177　ニンニク</.test(a.html) && a.html.indexOf('rt-dan rt-ima" data-retsu="1178" data-dan="0"') >= 0, 'S after the send, with the old view: 1177 ' + a.m['1177'] + ', 1178 ' + a.m['1178'] + ' (the outline on ニンニク)');
    const saved = JSON.parse(JSON.stringify(a.oshi)), b = shows(v0, saved, now0 + 60);   // closed and opened again: the device store is read again
    say(b.m['1177'] === 0 && b.m['1178'] === 0, 'S closed and opened again, the view still old: 1177 ' + b.m['1177'] + ', 1178 ' + b.m['1178']);
    const c = shows(view(st, now0 + 200), saved, now0 + 200), q = qTier(st);
    say(c.m['1177'] === q['1177'] && c.m['1178'] === q['1178'] && !Object.keys(c.oshi).length, 'S the new view (after): rows = queue (' + JSON.stringify(c.m) + ' / ' + JSON.stringify(q) + '), device store ' + JSON.stringify(c.oshi));
  }
  // A
  for (const kai of [1, 2]) {
    const W = []; for (let i = 0; i < 16; i++) W.push(String(1600 + kai * 100 + i));
    const st = newStore('A' + kai, W.map((w, i) => [w, [3, 2, 0, -1][i % 4]]));
    const plan = []; for (const who of ['ichidai', 'nidaime']) { for (let i = 0; i < 3; i++) plan.push([who, 'toru']); for (let i = 0; i < 3; i++) plan.push([who, 'panel']); }
    const res = await Promise.all(plan.map(([who, how]) => new Promise(done => {
      const c = cp.spawn(process.execPath, [__filename, 'hataraki', KJ, PDIR, how], { env: env(st, who, { T_WAKU: JSON.stringify(W) }), windowsHide: true });
      let o = ''; c.stdout.on('data', x => o += x); c.stderr.on('data', x => o += x);
      const to = setTimeout(() => c.kill(), 25000);
      c.on('close', () => { clearTimeout(to); try { done(JSON.parse(o.trim().split('\n').pop())); } catch (e) { done({ who, how, err: o.slice(0, 200) }); } });
    })));
    const errs = res.filter(r => r.err), P = res.filter(r => r.how === 'panel'), got = res.flatMap(r => r.got || []), dup = got.filter((w, i) => got.indexOf(w) !== i);
    const sN = P.reduce((s, r) => s + (r.shownNow || 0), 0), sB = P.reduce((s, r) => s + (r.shownBad || 0), 0), pOk = P.reduce((s, r) => s + (r.presses || []).filter(p => p[2] === 'ok').length, 0);
    say(!errs.length && !dup.length && sB === 0 && sN > 0, 'A round ' + kai + ': 12 at once (6 take, 6 panels): every press shows its tier on its row at once: ' + (sN - sB) + '/' + sN + ' (presses ok ' + pOk + ', taken ' + got.length + ', twice ' + (dup.join(',') || 'none') + ')' + (errs.length ? ' worker errors: ' + errs.map(e => e.err).join(' | ') : ''));
    const q = qTier(st), end = Math.floor(Date.now() / 1000);
    for (const [lab, dt] of [['at the end', 0], ['30 min later', 1800], ['1 hour later', 3600], ['2 hours later', 7200]]) {
      let diff = 0, rows = 0; const dl = [];
      P.forEach((r, i) => { const s = shows(view(st, end + 1 + dt), r.oshi || {}, end + 1 + dt); Object.keys(q).forEach(w => { rows++; if (s.m[w] !== q[w]) { diff++; dl.push('panel' + i + ':' + w + ' ' + s.m[w] + '/' + q[w]); } }); });
      say(diff === 0 && rows > 0, 'A round ' + kai + ' ' + lab + ' (view made then, each panel its own device store): rows different from the queue ' + diff + '/' + rows + (dl.length ? ' (' + dl.slice(0, 6).join(', ') + ')' : ''));
    }
  }
  console.log(bad ? 'RESULT: FAIL ' + bad : 'RESULT: ALL OK');
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  process.exit(bad ? 1 : 0);
})();
