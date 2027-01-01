#!/usr/bin/env node
// tameshi1291.js - the proof of paper w1291-reigai on a copy of the queue (never the real queue, gh or ntfy).
//   node tameshi1291.js <kakari.js> --home <dir> --part A|B
//   A (ato): the four tiers stalled -> all into the box (the top-tier flag moves off); frames neither machine can do ->
//     not taken, into the box (toru and toru-na, tier 0..3); yarenaiIma has no exception; the clock goes 30 min / 1 h / 2 h:
//     the box keeps its frames and the other frames go on until all are done; modosu of the top tier raises the flag again.
//   B (dou): 12 at once (6 first machine, 6 second machine) twice, the four tiers stalled and frames nobody can do mixed in.
//     Every write is journalled: a mark that goes from one machine to the other in one write (double take) is counted.
//     The seconds a machine was stopped (toru said "tomare" or "nashi" while a frame it could do was still open) are summed.
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const KP = path.resolve(a[0]), HOME = path.resolve(arg('--home') || '.'), PART = arg('--part') || 'A';
const E = process.env;
const mk = d => { fs.mkdirSync(d, { recursive: true }); return d; };
E.KAKARI_FREE_MB = '4000'; E.KAKARI_IKI_MAI_S = '0';
E.KAKARI_SAIYUSEN_DIR = mk(path.join(HOME, 'saiyu'));
const K = require(KP);
const R = []; let ok = 0, ng = 0;
const chk = (c, s) => { if (c) ok++; else ng++; R.push((c ? 'OK   ' : 'FAIL ') + s); };
const sha1 = t => crypto.createHash('sha1').update(t).digest('hex');
// two homes: each machine has its own paths (ichi-only / ni-only); neither has dochira-mo-nai
const HI = mk(path.join(HOME, 'home-ichidai')), HN = mk(path.join(HOME, 'home-nidaime'));
fs.writeFileSync(path.join(mk(path.join(HI, '.claude', 'ichi-only')), 'x.js'), ''); fs.writeFileSync(path.join(mk(path.join(HN, '.claude', 'ni-only')), 'x.js'), '');
const setMe = who => { E.KAKARI_ME = who; E.KAKARI_HOME = who === 'ichidai' ? HI : HN; };
const PATH = { nai: '~/.claude/dochira-mo-nai/x.js', ichi: '~/.claude/ichi-only/x.js', ni: '~/.claude/ni-only/x.js' };
function jStore(dir, jf) {
  const s = K.dirStore(dir);
  const get = p => { if (!/\.json$/.test(p)) return s.get(p); for (let i = 0; i < 200; i++) { const g = s.get(p); if (!g) return g; try { JSON.parse(g.text); return g; } catch (e) { const e2 = Date.now() + 5; while (Date.now() < e2) { } } } return s.get(p); };
  return Object.assign({}, s, { get, put(p, text, sh) { const w = s.put(p, text, sh); if (w === 'ok' && p === 'narabi/narabi.json' && jf) fs.appendFileSync(jf, JSON.stringify({ prev: sh || null, sha: sha1(text), pid: process.pid, t: Date.now(), text }) + '\n'); return w; } });
}
const doc = dir => { for (let i = 0; ; i++) { try { return JSON.parse(fs.readFileSync(path.join(dir, 'narabi', 'narabi.json'), 'utf8')); } catch (e) { if (i > 200) throw e; const e2 = Date.now() + 5; while (Date.now() < e2) { } } } };
const item = (dir, w) => doc(dir).items.find(x => x.waku === String(w)) || null;
const inBox = (dir, w) => (doc(dir).hako || []).some(x => x.waku === String(w));
// frames: { w, tier, p: [paths], stall }
function newStore(dir, frames, flag) {
  mk(path.join(dir, 'narabi')); mk(path.join(dir, 'shigoto')); mk(path.join(dir, '_main'));
  const d = { v: 1, seq: frames.length, saisaki: flag ? { waku: String(flag), at: 1798790000 } : null, items: frames.map((f, i) => ({ waku: String(f.w), tier: f.tier || 0, sys: f.tier === 1 ? 1 : 0, seq: i + 1, at: 1798790000 + i, taken: null, sumi: null, bubun: [], kami: ['w' + f.w + '-x.md'] })), iki: {}, kiroku: [] };
  fs.writeFileSync(path.join(dir, 'narabi', 'narabi.json'), JSON.stringify(d, null, 1) + '\n');
  for (const f of frames) fs.writeFileSync(path.join(dir, 'shigoto', 'w' + f.w + '-x.md'), '# paper w' + f.w + '\n\n- test only\n' + (f.p || []).map(p => '- ' + p + '\n').join(''));
  fs.writeFileSync(path.join(dir, '_main', 'state.json'), JSON.stringify({ panelView: { stall: { rows: frames.filter(f => f.stall).map(f => ({ no: f.w })) } } }));
}
const tk = (dir, w) => { const x = item(dir, w); return x ? (x.taken ? x.taken.by : null) : (inBox(dir, w) ? 'hako' : 'nai'); };
const toruLog = (dir, w) => doc(dir).kiroku.filter(k => k.waku === String(w) && k.ji === 'toru').map(k => k.by);
const TN = ['0', '1', '2', '3'];

if (PART === 'A') {
  const S = mk(path.join(HOME, 'A', 'store'));
  const F = [
    { w: 2001, tier: 0, stall: 1 }, { w: 2002, tier: 1, stall: 1 }, { w: 2003, tier: 2, stall: 1 }, { w: 2004, tier: 3, stall: 1 },
    { w: 2011, tier: 0, p: [PATH.nai] }, { w: 2012, tier: 1, p: [PATH.nai] }, { w: 2013, tier: 2, p: [PATH.nai] },
    { w: 2021, tier: 0 }, { w: 2022, tier: 1 }, { w: 2023, tier: 2 }, { w: 2024, tier: 0 }, { w: 2025, tier: 1 }, { w: 2026, tier: 2 },
    { w: 2031, tier: 0, p: [PATH.ichi] }, { w: 2032, tier: 2, p: [PATH.ni] },
  ];
  newStore(S, F, 2004);
  let T = 1798800000; E.KAKARI_NOW = String(T); let st = jStore(S);
  setMe('ichidai'); K.ima(st, 'ichidai');
  for (const f of F.filter(x => x.stall)) chk(inBox(S, f.w), 'A1 stalled tier ' + TN[f.tier] + ' (' + f.w + ') goes into the box: ' + tk(S, f.w));
  chk(doc(S).saisaki === null, 'A2 the top-tier flag does not stay on 2004 in the box (saisaki ' + JSON.stringify(doc(S).saisaki) + ')');
  // both machines take and finish; frames nobody can do are never taken and go into the box
  const runRound = (label) => {
    const done = []; let nashiBoth = 0;
    for (let i = 0; i < 60 && nashiBoth < 2; i++) {
      nashiBoth = 0;
      for (const who of ['nidaime', 'ichidai']) {
        setMe(who); st = jStore(S); const r = K.toru(st, who);
        if (r.tomare) { K.ima(st, who); continue; }
        if (r.waku) { const s = K.sumi(st, who, r.waku); if (s.sumi) done.push(who + ':' + r.waku); } else nashiBoth++;
      }
    }
    return done;
  };
  const done1 = runRound('1');
  for (const w of [2011, 2012, 2013]) chk(inBox(S, w) && toruLog(S, w).length === 0, 'A3 tier ' + TN[item(S, w) ? item(S, w).tier : (doc(S).hako.find(x => x.waku === String(w)) || {}).tier] + ' ' + w + ' (a path neither machine has): not taken, in the box: ' + tk(S, w) + ' toru=' + toruLog(S, w).join(','));
  chk(toruLog(S, 2031).join(',') === 'ichidai' && toruLog(S, 2032).join(',') === 'nidaime', 'A4 a path only one machine has: that machine takes it (2031 ' + toruLog(S, 2031) + ', 2032 ' + toruLog(S, 2032) + ')');
  const open = () => doc(S).items.filter(x => !x.sumi).map(x => x.waku);
  chk(open().length === 0, 'A5 every other frame is done (' + done1.length + ' done, open: ' + open().join(',') + ')');
  // the clock goes on: the box keeps its frames, new frames still go on
  const boxN = doc(S).hako.length;
  for (const [dt, nm] of [[1800, '30 min'], [3600, '1 h'], [7200, '2 h']]) {
    T = 1798800000 + dt; E.KAKARI_NOW = String(T); st = jStore(S);
    const nw = 2100 + dt / 1800;
    setMe('ichidai'); fs.writeFileSync(path.join(S, 'shigoto', 'w' + nw + '-x.md'), '# paper\n'); K.ireruKami(st, String(nw), 0, {});
    const dn = runRound(nm);
    chk(doc(S).hako.length === boxN && dn.length === 1 && open().length === 0, 'A6 after ' + nm + ': the box still holds ' + doc(S).hako.length + '/' + boxN + ', the new frame ' + nw + ' is done (' + dn.join(',') + ')');
  }
  // tier 3 that neither machine can do (toru-na, no flag up): into the box, not left on the queue
  const S2 = mk(path.join(HOME, 'A', 'store2'));
  newStore(S2, [{ w: 2041, tier: 3, p: [PATH.nai, PATH.ni] }, { w: 2042, tier: 3, p: [PATH.nai] }, { w: 2043, tier: 0 }], null);
  st = jStore(S2); setMe('nidaime'); const n1 = K.toruNa(st, 'nidaime', '2041'), n2 = K.toruNa(st, 'nidaime', '2042');
  setMe('ichidai'); const i1 = K.toruNa(st, 'ichidai', '2041'), i2 = K.toruNa(st, 'ichidai', '2042');
  chk(inBox(S2, 2041) && toruLog(S2, 2041).length === 0, 'A7 tier 3, the other machine lacks the same path (hakoE): into the box ' + JSON.stringify({ nidaime: n1.yarenai, ichidai: i1.hako || i1.yarenai || i1.waku }));
  chk(inBox(S2, 2042) && toruLog(S2, 2042).length === 0, 'A8 tier 3, a path neither machine has (was "a thing to make"): not taken, into the box ' + JSON.stringify({ ichidai: i2.hako ? 'hako' : (i2.waku ? 'toru ' + i2.waku : i2) }));
  // yarenaiIma: both notes with the same path -> this machine cannot do it now (no exception)
  const xi = { waku: '9', yarenai: { nidaime: { nai: [PATH.nai], at: T - 10 }, ichidai: { nai: [PATH.nai], at: T - 10 } } };
  chk(K.yarenaiIma(xi, 'nidaime', T) === true, 'A9 yarenaiIma: both machines lack the path -> true (not counted as work)');
  // modosu of the top tier raises the flag again (the same as ireru)
  T += 60; E.KAKARI_NOW = String(T); st = jStore(S); setMe('ichidai');
  fs.writeFileSync(path.join(S, '_main', 'state.json'), JSON.stringify({ panelView: { stall: { rows: [] } } }));
  const m = K.modosu(jStore(S), 'ichidai', '2004', {});
  chk(m.modoshita === '2004' && doc(S).saisaki && doc(S).saisaki.waku === '2004', 'A10 modosu 2004 (tier 3): back on the queue with the flag up: ' + JSON.stringify(doc(S).saisaki));
  console.log(R.join('\n')); console.log((ng ? 'FAIL ' + ng : 'ALL OK') + ' (' + ok + ')'); process.exit(ng ? 1 : 0);
}

if (PART === 'B') {
  // child: one hand. node tameshi1291.js <kakari> --home <dir> --part Bc --who W --store S --until ms --out f
  const kaisu = Number(arg('--kaisu') || 2), res = [];
  for (let k = 1; k <= kaisu; k++) {
    const D = mk(path.join(HOME, 'B' + k)), S = mk(path.join(D, 'store')), JF = path.join(D, 'journal.jsonl');
    const F = [{ w: 3001, tier: 0, stall: 1 }, { w: 3002, tier: 1, stall: 1 }, { w: 3003, tier: 2, stall: 1 }, { w: 3004, tier: 3, stall: 1 },
      { w: 3011, tier: 0, p: [PATH.nai] }, { w: 3012, tier: 1, p: [PATH.nai] }, { w: 3013, tier: 2, p: [PATH.nai] },
      { w: 3031, tier: 0, p: [PATH.ichi] }, { w: 3032, tier: 1, p: [PATH.ichi] }, { w: 3033, tier: 2, p: [PATH.ni] }, { w: 3034, tier: 0, p: [PATH.ni] }];
    for (let i = 0; i < 30; i++) F.push({ w: 3100 + i, tier: i % 3 });
    newStore(S, F, 3004);
    fs.writeFileSync(JF, '');
    const until = Date.now() + 1000 * Number(arg('--byou') || 12), outs = [], ps = [];
    for (let i = 0; i < 12; i++) {
      const who = i < 6 ? 'ichidai' : 'nidaime', of = path.join(D, 'te' + i + '.json'); outs.push({ who, of });
      ps.push(cp.spawn(process.execPath, [__filename, KP, '--home', HOME, '--part', 'Bc', '--who', who, '--store', S, '--jf', JF, '--until', String(until), '--out', of], { stdio: 'ignore', windowsHide: true }));
    }
    const t0 = Date.now();
    // wait for the 12 (Atomics.wait on a shared buffer as sleep; each child ends by itself at --until)
    const sab = new Int32Array(new SharedArrayBuffer(4));
    while (outs.some(o => !fs.existsSync(o.of)) && Date.now() < until + 15000) Atomics.wait(sab, 0, 0, 100);
    const wall = (Date.now() - t0) / 1000;
    const d = doc(S), all = F.map(f => String(f.w)), box = (d.hako || []).map(x => x.waku);
    const shouldBox = F.filter(f => f.stall || (f.p && f.p.includes(PATH.nai))).map(f => String(f.w));
    const opens = d.items.filter(x => !x.sumi).map(x => x.waku);
    // double take: in one write the mark of a frame goes from one machine to the other
    const J = fs.readFileSync(JF, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
    let dbl = 0, prev = null; const bySha = new Map(); for (const j of J) bySha.set(j.sha, j);
    for (const j of J) {
      const p = j.prev && bySha.get(j.prev); if (!p) continue;
      const pd = JSON.parse(p.text), nd = JSON.parse(j.text);
      for (const x of nd.items) { const y = pd.items.find(z => z.waku === x.waku); if (y && y.taken && x.taken && y.taken.by !== x.taken.by) dbl++; }
    }
    // a frame done with toru by both machines (with no kaesu / hazushita between) also counts
    const torus = {}; for (const kr of d.kiroku || []) if (kr.ji === 'toru') (torus[kr.waku] = torus[kr.waku] || new Set()).add(kr.by);
    const futari = Object.keys(torus).filter(w => torus[w].size > 1);
    const hands = outs.map(o => { try { return JSON.parse(fs.readFileSync(o.of, 'utf8')); } catch (e) { return { who: o.who, err: 1 }; } });
    const stopS = {}; for (const who of ['ichidai', 'nidaime']) {
      const iv = []; for (const h of hands.filter(h => h.who === who && h.ops)) for (const op of h.ops) if (op.stop) iv.push([op.t0, op.t1]);
      iv.sort((x, y) => x[0] - y[0]); let s = 0, cs = -1, ce = -1;   // union of the intervals
      for (const [b, e] of iv) { if (b > ce) { if (ce > cs) s += ce - cs; cs = b; ce = e; } else if (e > ce) ce = e; }
      if (ce > cs) s += ce - cs; stopS[who] = +(s / 1000).toFixed(2);
    }
    const doneN = d.items.filter(x => x.sumi).length, boxedRight = shouldBox.filter(w => box.includes(w)).length;
    const errs = hands.filter(h => h.err).length;
    res.push({ k, wall: +wall.toFixed(2), done: doneN, want: all.length - shouldBox.length, box: box.length, boxedRight, shouldBox: shouldBox.length, opens, dbl, futari, errs, stopS, flag: d.saisaki });
    chk(boxedRight === shouldBox.length && box.length === shouldBox.length, 'B' + k + ' all four tiers stalled and the frames nobody can do are in the box: ' + boxedRight + '/' + shouldBox.length + ' (box ' + box.join(',') + ')');
    chk(doneN === all.length - shouldBox.length && opens.length === 0, 'B' + k + ' every other frame is done: ' + doneN + '/' + (all.length - shouldBox.length) + (opens.length ? ' open ' + opens.join(',') : ''));
    chk(dbl === 0 && futari.length === 0, 'B' + k + ' no double take: mark switched in one write ' + dbl + ', frames taken by both ' + futari.length);
    chk(errs === 0, 'B' + k + ' all 12 hands ended (errors ' + errs + ')');
    R.push('     B' + k + ' seconds a machine was stopped (tomare / nashi while its work was open): ' + JSON.stringify(stopS) + ', wall ' + wall.toFixed(2) + ' s');
  }
  console.log(R.join('\n')); console.log((ng ? 'FAIL ' + ng : 'ALL OK') + ' (' + ok + ')'); process.exit(ng ? 1 : 0);
}

if (PART === 'Bc') {
  const who = arg('--who'), S = arg('--store'), until = Number(arg('--until')), of = arg('--out');
  setMe(who);
  const ops = []; let err = 0, idle = 0;
  const sab = new Int32Array(new SharedArrayBuffer(4)), sleep = ms => Atomics.wait(sab, 0, 0, ms);
  // is there a frame this machine could still do (open, not taken, not in the box, its paper has no path it lacks)?
  const canDo = w => { try { const t = fs.readFileSync(path.join(S, 'shigoto', 'w' + w + '-x.md'), 'utf8'); return !K.michiOfText(t).some(p => !fs.existsSync(path.join(E.KAKARI_HOME, p.replace(/^~\/?/, '')))); } catch (e) { return false; } };
  const mine = () => { const d = doc(S); return d.items.some(x => !x.sumi && !x.taken && x.tier < 3 && canDo(x.waku)); };
  try {
    while (Date.now() < until && idle < 6) {
      const st = jStore(S, arg('--jf')), t0 = Date.now(); let r = K.toru(st, who), t1 = Date.now();
      if (r.tomare) { K.ima(st, who); ops.push({ t0, t1: Date.now(), stop: 1 }); sleep(50); continue; }
      if (r.waku) { idle = 0; sleep(5 + Math.floor(Math.random() * 20)); const s = K.sumi(st, who, r.waku); ops.push({ t0, t1: Date.now(), waku: r.waku, sumi: !!s.sumi }); continue; }
      const m = mine(); ops.push({ t0, t1, nashi: 1, stop: m ? 1 : 0 }); if (!m) idle++; sleep(30);
    }
  } catch (e) { err = String(e && e.stack || e).slice(0, 300); }
  const tEnd = Date.now(); for (let i = 0; i < ops.length; i++) if (ops[i].stop) ops[i].t1 = i + 1 < ops.length ? ops[i + 1].t0 : tEnd;   // a stop lasts until the next call
  fs.writeFileSync(of, JSON.stringify({ who, ops, err: err || undefined }));
  process.exit(0);
}
