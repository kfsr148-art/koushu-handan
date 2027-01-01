#!/usr/bin/env node
// tameshi1271.js - the test of paper w1271-hako-narashi step 3 (copies only: the queue is a local store KAKARI_STORE under
//   %TEMP%, main:state.json is <store>/_main/state.json, homes are fake KAKARI_HOME. The real queue and gh are not touched.)
//   Usage: node tameshi1271.js [<kakari.js>]   (default ato/kakari.js; give moto/kakari.js to see the letters before fail)
//   T (the shape of 1-1: 1247 in the box of the panel while the first machine held it):
//      queue 1247 (tier 2, held by the first), 1272 (tier 0, free), 1273 (tier 2, held by the second), 1268 (tier 3),
//      1274 (tier 0, free, not stalled). state.json stall rows: 1247, 1272, 1273, 1268, 9999 (not in the queue).
//      the second calls ima: 1273 (its own) goes into the box, 1247 (held by the first) stays with the first;
//      the first calls ima: 1247 goes into the box, its mark is gone, oseru for 1247 says no (exit 5 of push-mine);
//      toru of the second: 1272 (free, stalled) goes into the box and is not taken; 1274 is taken; 1268 (tier 3) stays.
//   ATO (paper "after"): at 30 min / 1 h / 2 h both machines call ima, toru and toru-na by every paper name: the box
//      frames are never taken and stay in the box; ireru of a box frame is refused (exit 7).
//   MODOSU: modosu 1247 puts it back; while the stall row is still there it is not dropped again and a machine takes it.
//   NASHI: state.json not there -> nothing is dropped, toru takes as before.
//   DOUJI (paper "same"): 12 workers at once (first 6 / second 6; 3 toru + 3 toru-na by every paper name), two rounds,
//      with 3 stalled free frames among 10: each stalled frame ends in the box once and is never taken; every other frame
//      is taken exactly once; no frame lost (items + box = all); the count of the day (hakoKazu ochi) = 3.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const KJ = path.resolve(process.argv[2] || path.join(__dirname, 'ato', 'kakari.js'));
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

if (process.argv[3] === 'hataraki') {   // one worker of DOUJI
  const K = require(KJ), st = K.dirStore(process.env.KAKARI_STORE), who = process.env.KAKARI_ME, how = process.argv[4];
  const names = fs.readdirSync(path.join(process.env.KAKARI_STORE, 'shigoto')).filter(n => /\.md$/.test(n)).sort();
  let nashi = 0, yomi = 0; const got = [];
  // the local store writes in place, so a read can meet half-written letters (GitHub cannot): counted (yomi), tried again
  const tr = f => { for (let i = 0; i < 20; i++) { try { return f(); } catch (e) { if (!/JSON/.test(String(e && e.message))) throw e; yomi++; wait(20); } } throw new Error('torn reads 20 times'); };
  while (nashi < 3) {
    let any = false;
    const S = () => K.dirStore(process.env.KAKARI_STORE);   // a new store each try = a new command (state.json read again)
    if (how === 'toru') tr(() => { const s = S(), r = K.toru(s, who); if (r.waku && !r.tsuzuki) { got.push(r.waku); any = true; tr(() => K.sumi(s, who, r.waku, '')); } });
    else for (const n of names) tr(() => { const s = S(), r = K.toruNa(s, who, K.wakuOfKami(n), n); if (r.waku && !r.tsuzuki) { got.push(r.waku); any = true; tr(() => K.sumi(s, who, r.waku, n)); } });
    nashi = any ? 0 : nashi + 1; wait(100 + Math.floor(Math.random() * 80));
  }
  console.log(JSON.stringify({ who, how, got, yomi })); process.exit(0);
}

const T0 = Math.floor(Date.UTC(2027, 0, 1, 4, 30) / 1000);   // 1-1 13:30 JST
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1271-'));
const home = { ichidai: path.join(tmp, 'ie-ichidai'), nidaime: path.join(tmp, 'ie-nidaime') };
for (const h of Object.values(home)) fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
for (const w of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(tmp, 'saiyu-' + w), { recursive: true });
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + s); };

function newStore(base, spec, stall) {   // spec: [waku, tier, takenBy]; stall: frame numbers of panelView.stall.rows (null = no state.json)
  const st = path.join(tmp, base);
  for (const d of ['shigoto', 'narabi', '_main']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [waku, tier, by] of spec) {
    seq++; const name = 'w' + waku + '-t.md';
    fs.writeFileSync(path.join(st, 'shigoto', name), '# paper ' + name + '\n\n- read the notes and write a report\n');
    items.push({ waku, tier, sys: 0, seq, at: 1798527800 + seq, taken: by ? { by, at: T0 - 60 } : null, sumi: null, bubun: [], kami: [name] });
  }
  const iki = { ichidai: { at: T0 - 60 }, nidaime: { at: T0 - 60 } };   // both marks alive at 13:30
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items, iki }, null, 1));
  if (stall) fs.writeFileSync(path.join(st, '_main', 'state.json'), JSON.stringify({ panelView: { stall: { rows: stall.map(n => ({ no: n, name: '枠 ' + n, min: 60, over: 30, why: '', te: false })), at: 1798527800 } } }));
  return st;
}
const env = (st, who, extra) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home[who], KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu-' + who), KAKARI_NOW: '' }, extra || {});
const readQ = st => JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
function naka(st, who, fn, now) {   // one call in this process with the env of that machine (a new store = a new command)
  const e = env(st, who, { KAKARI_NOW: now ? String(now) : '' }), keep = {};
  for (const k of Object.keys(e)) if (/^KAKARI_/.test(k)) { keep[k] = process.env[k]; process.env[k] = e[k]; }
  try { const K = require(KJ); return fn(K, K.dirStore(st)); } finally { for (const k of Object.keys(keep)) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
}
function cmd(st, who, args, now) {
  const r = cp.spawnSync(process.execPath, [KJ, ...args], { encoding: 'utf8', env: env(st, who, { KAKARI_NOW: now ? String(now) : '' }), timeout: 20000, windowsHide: true });
  let j = null; try { j = JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch (e) { j = null; }
  return { code: r.status, j, err: (r.stderr || '').trim() };
}
const inItems = (st, w) => readQ(st).items.find(x => x.waku === w) || null;
const inHako = (st, w) => (readQ(st).hako || []).filter(x => x.waku === w).length;
function douji(st) {
  const plan = [];
  for (const who of ['ichidai', 'nidaime']) { for (let i = 0; i < 3; i++) plan.push([who, 'toru']); for (let i = 0; i < 3; i++) plan.push([who, 'toru-na']); }
  return Promise.all(plan.map(([who, how]) => new Promise(res => {
    const c = cp.spawn(process.execPath, [__filename, KJ, 'hataraki', how], { env: env(st, who), windowsHide: true });
    let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
    const to = setTimeout(() => c.kill(), 25000);
    c.on('close', () => { clearTimeout(to); try { res(JSON.parse(o.trim().split('\n').pop())); } catch (e) { res({ who, how, got: [], err: o.slice(0, 200) }); } });
  })));
}

(async () => {
  console.log('kakari.js: ' + KJ);
  const t0 = T0;
  // T
  const st = newStore('T', [['1247', 2, 'ichidai'], ['1272', 0, null], ['1273', 2, 'nidaime'], ['1268', 3, null], ['1274', 0, null]], ['1247', '1272', '1273', '1268', '9999']);
  let r = naka(st, 'nidaime', (K, S) => K.ima(S, 'nidaime'), t0);
  say(inHako(st, '1273') === 1 && !inItems(st, '1273'), 'T ima of the second: its own stalled 1273 left the queue into the box (' + JSON.stringify(r.tomari || null) + ')');
  say(!!inItems(st, '1247') && inItems(st, '1247').taken && inItems(st, '1247').taken.by === 'ichidai', 'T 1247 held by the first is left to the first');
  r = naka(st, 'ichidai', (K, S) => K.ima(S, 'ichidai'), t0 + 60);
  say(inHako(st, '1247') === 1 && !inItems(st, '1247'), 'T ima of the first: 1247 let go and left the queue into the box');
  say(!(r.mochi || []).includes('1247'), 'T the first does not hold 1247 any more (mochi ' + JSON.stringify(r.mochi || null) + ')');
  const os5 = naka(st, 'ichidai', (K, S) => K.oseru ? K.oseru(S, 'ichidai', '', ['1247']) : { ok: true }, t0 + 90);
  say(os5 && os5.ok === false, 'T oseru for 1247 from the first says no (push-mine exit 5)');
  const h1247 = (readQ(st).hako || []).find(x => x.waku === '1247');
  say(!!(h1247 && h1247.hakoIri && h1247.hakoIri.tomari && h1247.taken === null), 'T the box item of 1247 has hakoIri.tomari and no mark');
  r = naka(st, 'nidaime', (K, S) => K.toru(S, 'nidaime'), t0 + 120);
  say(r.waku === '1274', 'T toru of the second takes 1274 (not the stalled ones): ' + JSON.stringify({ waku: r.waku, tomari: r.tomari }));
  say(inHako(st, '1272') === 1 && !inItems(st, '1272'), 'T the free stalled 1272 went into the box, not taken');
  say(!!inItems(st, '1268') && inHako(st, '1268') === 0, 'T tier 3 (1268) stays in the queue');
  say((readQ(st).hako || []).length === 3, 'T box = 3 (1247, 1272, 1273); 9999 not in the queue adds nothing');
  // ATO
  for (const [lab, dt] of [['30 min', 1800], ['1 h', 3600], ['2 h', 7200]]) {
    const got = [];
    for (const who of ['ichidai', 'nidaime']) {
      naka(st, who, (K, S) => K.ima(S, who), t0 + dt);
      const a1 = naka(st, who, (K, S) => K.toru(S, who), t0 + dt + 1); if (a1.waku) got.push(a1.waku);
      for (const w of ['1247', '1272', '1273']) { const a2 = naka(st, who, (K, S) => K.toruNa(S, who, w, 'w' + w + '-t.md'), t0 + dt + 2); if (a2.waku) got.push(w); }
    }
    const still = ['1247', '1272', '1273'].every(w => inHako(st, w) === 1 && !inItems(st, w));
    say(still && !got.some(w => ['1247', '1272', '1273'].includes(w)), 'ATO ' + lab + ': the box frames stay in the box, no machine takes them (took ' + JSON.stringify(got) + ')');
  }
  const ir = cmd(st, 'ichidai', ['ireru', '1247', '--yuusen'], t0 + 7300);
  say(ir.code === 7, 'ATO ireru of a box frame is refused (exit ' + ir.code + ')');
  // MODOSU
  const md = cmd(st, 'ichidai', ['modosu', '1247'], t0 + 7400);
  say(md.code === 0 && !!inItems(st, '1247'), 'MODOSU modosu 1247 put it back (' + JSON.stringify(md.j) + ')');
  r = naka(st, 'nidaime', (K, S) => K.toru(S, 'nidaime'), t0 + 7500);
  say(r.waku === '1247' && inHako(st, '1247') === 0, 'MODOSU not dropped again for the same stall; the second takes it (' + r.waku + ')');
  const kz = readQ(st).hakoKazu || {}, day = kz['2027-01-01'] || {};
  say(day.ochi === 3 && day.modoshi === 1, 'T count of the day hakoKazu: ochi ' + day.ochi + ' modoshi ' + day.modoshi);
  // NASHI
  const sn = newStore('NASHI', [['1281', 0, null]], null);
  r = naka(sn, 'nidaime', (K, S) => K.toru(S, 'nidaime'), t0);
  say(r.waku === '1281' && !(readQ(sn).hako || []).length, 'NASHI no state.json: nothing dropped, toru takes 1281');
  // DOUJI
  for (const kai of [1, 2]) {
    const spec = [], stall = ['1303', '1306', '1309'];
    for (let i = 1; i <= 10; i++) spec.push([String(1300 + i), i % 2 ? 2 : 0, null]);
    const sd = newStore('DOUJI' + kai, spec, stall);
    const res = await douji(sd), got = [];
    for (const x of res) got.push(...(x.got || []));
    const q = readQ(sd), hk = (q.hako || []).map(x => x.waku), all = q.items.map(x => x.waku).concat(hk);
    const others = spec.map(s => s[0]).filter(w => !stall.includes(w));
    const once = others.every(w => got.filter(g => g === w).length === 1);
    say(stall.every(w => hk.filter(h => h === w).length === 1) && !got.some(w => stall.includes(w)), 'DOUJI round ' + kai + ': the 3 stalled frames are in the box once each, never taken');
    say(once && got.length === others.length, 'DOUJI round ' + kai + ': every other frame taken exactly once (' + got.length + ' takes, torn reads ' + res.reduce((s, x) => s + (x.yomi || 0), 0) + ')');
    say(all.length === 10 && new Set(all).size === 10, 'DOUJI round ' + kai + ': no frame lost (items + box = 10)');
    const dk = (q.hakoKazu || {})[Object.keys(q.hakoKazu || {})[0]] || {};
    say(dk.ochi === 3, 'DOUJI round ' + kai + ': hakoKazu ochi = ' + dk.ochi);
  }
  console.log('RESULT: ' + (bad ? 'FAIL ' + bad : 'ALL OK'));
  process.exit(bad ? 1 : 0);
})();
