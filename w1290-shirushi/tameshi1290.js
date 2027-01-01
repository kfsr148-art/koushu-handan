#!/usr/bin/env node
// tameshi1290.js - the proof of paper w1290-shirushi on a copy of the queue (never the real queue, gh or ntfy).
//   node tameshi1290.js <kakari.js> --home <dir> [--part A|B|C] [--js <job-sync.js>] [--claude <dir of the scripts>]
//   A (ato): the 1281 shape (take -> box -> modosu -> the job goes on) and 30 min / 1 h / 2 h; done / let go leave no mark.
//   B (dou): 12 at once (6 first machine, 6 second machine) twice: take, drop into the box, modosu, go on, done, let go.
//   C (byou): job-sync.js resume in a copy root -> seconds until the mark is on the copy of the queue.
//   The store is kakari.js dirStore (KAKARI_STORE) under --home; every write is journalled to find overwritten marks.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
const KP = path.resolve(a[0]), HOME = path.resolve(arg('--home') || '.'), PART = arg('--part') || 'A';
const K = require(KP);
const R = []; let ok = 0, ng = 0;
const chk = (c, s) => { if (c) ok++; else ng++; R.push((c ? 'OK   ' : 'FAIL ') + s); };
const E = process.env;
const mk0 = d => { fs.mkdirSync(d, { recursive: true }); return d; };
E.KAKARI_FREE_MB = '4000'; E.KAKARI_IKI_MAI_S = '0';
E.KAKARI_SAIYUSEN_DIR = mk0(path.join(HOME, 'saiyu'));   // kakari.log / saiyusen.txt of the copy (never ~/.claude)
const sha1 = t => crypto.createHash('sha1').update(t).digest('hex');
const mk = d => { fs.mkdirSync(d, { recursive: true }); return d; };
function jStore(dir, jf) {   // dirStore with a journal of every write that went through
  const s = K.dirStore(dir);
  // the copy store reads the file while another hand writes it (not the real store): read again until it parses
  const get = p => { for (let i = 0; i < 200; i++) { const g = s.get(p); if (!g) return g; try { JSON.parse(g.text); return g; } catch (e) { const e2 = Date.now() + 5; while (Date.now() < e2) { } } } return s.get(p); };
  return Object.assign({}, s, { get, put(p, text, sh) { const w = s.put(p, text, sh); if (w === 'ok' && p === 'narabi/narabi.json' && jf) fs.appendFileSync(jf, JSON.stringify({ prev: sh || null, sha: sha1(text), pid: process.pid, t: Date.now(), text }) + '\n'); return w; } });
}
const doc = dir => { for (let i = 0; ; i++) { try { return JSON.parse(fs.readFileSync(path.join(dir, 'narabi', 'narabi.json'), 'utf8')); } catch (e) { if (i > 200) throw e; const e2 = Date.now() + 5; while (Date.now() < e2) { } } } };
const item = (dir, w) => doc(dir).items.find(x => x.waku === String(w)) || null;
const by = (dir, w) => { const x = item(dir, w); return x ? (x.taken ? x.taken.by : null) : 'nai'; };
function newStore(dir, frames) {
  mk(path.join(dir, 'narabi')); mk(path.join(dir, 'shigoto')); mk(path.join(dir, '_main'));
  const d = { v: 1, seq: frames.length, saisaki: null, items: frames.map((f, i) => ({ waku: String(f.w), tier: f.tier || 0, sys: 0, seq: i + 1, at: 1798790000 + i, taken: null, sumi: null, bubun: [], kami: ['w' + f.w + '-' + (f.k || 'x') + '.md'] })), iki: {}, kiroku: [] };
  fs.writeFileSync(path.join(dir, 'narabi', 'narabi.json'), JSON.stringify(d, null, 1) + '\n');
  for (const f of frames) fs.writeFileSync(path.join(dir, 'shigoto', 'w' + f.w + '-' + (f.k || 'x') + '.md'), '# paper w' + f.w + '\n\n- test only\n');
  fs.writeFileSync(path.join(dir, '_main', 'state.json'), JSON.stringify({ panelView: { stall: { rows: [] } } }));
}
const p2 = n => String(n).padStart(2, '0');
const locStr = s => { const d = new Date(s * 1000); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()); };
// the window's ledger (first machine): a job with steps left, and helper rows
function jobSteps(dir, w, left, helpers) {
  mk(dir);
  const L = ['\u4ed5\u4e8b: ' + (w ? '\u67a0 ' + w + '\uff1atest' : ''), '\u67a0: 2027-01-01 19:48:29'];
  for (const h of helpers || []) L.push('\u50cd\u304d: ' + h.nm + '\uff5copus\uff5c\u67a0 ' + h.w + ' test\uff5c' + locStr(h.at).slice(11, 16) + '\uff5c\uff5c' + (h.st || '\u8d70') + '\uff5c\uff5c' + locStr(h.at));
  L.push('[x] one'); L.push(left ? '[ ] two' : '[x] two');
  fs.writeFileSync(path.join(dir, 'job-steps.txt'), L.join('\n') + '\n');
}
const deadPid = (() => { let p = 0; return () => { if (!p) { const r = cp.spawnSync(process.execPath, ['-e', 'process.stdout.write(String(process.pid))'], { encoding: 'utf8' }); p = Number(r.stdout); } return p; }; })();
function runMark(dir, kami, alive) { mk(path.join(dir, 'nidaime-run')); fs.writeFileSync(path.join(dir, 'nidaime-run', kami + '.txt'), (alive ? process.pid : deadPid()) + '|638000000000000000'); }
function otosu(st, who, w) { return K.modosu && st.put ? kawaruBox(st, who, w) : null; }
function kawaruBox(st, who, w) {   // drop into the box (as tomariOtosu / yarenai do): one write with the sha
  for (let i = 0; i < 40; i++) {
    const g = st.get('narabi/narabi.json'), d = JSON.parse(g.text), x = d.items.find(y => y.waku === String(w));
    if (!x || x.sumi) return { nashi: true };
    d.items = d.items.filter(y => y !== x); K.hakoIreru(d, x, who);
    const r = st.put('narabi/narabi.json', JSON.stringify(d, null, 1) + '\n', g.sha);
    if (r === 'ok') return { hako: w };
    if (r === 'dame') return { dame: true };
  }
  return { dame: true };
}
const has = typeof K.shirushi === 'function';
const shirushi = (st, who, dir) => { E.KAKARI_JIBUN_DIR = dir; E.KAKARI_ME = who; return has ? K.shirushi(st, who, null) : { nai: 'no shirushi in this kakari.js' }; };
const nobasu = (st, who, dir) => { E.KAKARI_JIBUN_DIR = dir; E.KAKARI_ME = who; return K.nobasu(st, who); };

if (PART === 'A') {
  const S = mk(path.join(HOME, 'A', 'store')), JA = mk(path.join(HOME, 'A', 'ichidai')), JN = mk(path.join(HOME, 'A', 'nidaime'));
  newStore(S, [{ w: 1281, tier: 2, k: 'kesu-ichi' }, { w: 1282, k: 'x' }, { w: 1283 }, { w: 1284 }, { w: 1285 }, { w: 1286, tier: 3 }]);
  let st = jStore(S); let T = 1798800751; E.KAKARI_NOW = String(T);
  // 1281: the first machine takes it (19:52), the stall list drops it into the box (21:30), modosu (21:35), resume (21:35:38)
  E.KAKARI_ME = 'ichidai'; const t1 = K.toruNa(st, 'ichidai', '1281');
  chk(t1.waku === '1281' && by(S, 1281) === 'ichidai', 'A1 the first machine takes 1281 (taken ichidai)');
  fs.writeFileSync(path.join(S, '_main', 'state.json'), JSON.stringify({ panelView: { stall: { rows: [{ no: 1281 }] } } }));
  T = 1798806658; E.KAKARI_NOW = String(T); st = jStore(S); K.ima(st, 'ichidai');
  chk(by(S, 1281) === 'nai' && doc(S).hako.some(x => x.waku === '1281'), 'A2 the stall list puts 1281 into the box (taken off)');
  T = 1798806903; E.KAKARI_NOW = String(T); K.modosu(st, 'ichidai', '1281', {});
  chk(by(S, 1281) === null, 'A3 modosu puts 1281 back with taken empty (the shape of 21:35)');
  T = 1798806938; E.KAKARI_NOW = String(T); jobSteps(JA, 1281, true, []);
  const r4 = shirushi(st, 'ichidai', JA);
  chk(by(S, 1281) === 'ichidai', 'A4 the job goes on (job-sync resume -> kakari shirushi): 1281 taken ichidai again ' + JSON.stringify(r4));
  const kr = doc(S).kiroku.filter(k => k.waku === '1281').map(k => k.ji + (k.tsuzuki ? '+tsuzuki' : '')).join(' ');
  chk(/modosu toru\+tsuzuki$/.test(kr), 'A5 kiroku of 1281: ' + kr);
  // the second machine runs 1282 (a worker with a live pid); the box and modosu take the mark off under it
  E.KAKARI_ME = 'nidaime'; K.toruNa(st, 'nidaime', '1282', 'w1282-x.md'); runMark(JN, 'w1282-x.md', true);
  kawaruBox(st, 'nidaime', '1282'); K.modosu(st, 'nidaime', '1282', {});
  chk(by(S, 1282) === null, 'A6 1282 of the second machine: box + modosu leave taken empty while its worker runs');
  const n7 = nobasu(st, 'nidaime', JN);
  chk(by(S, 1282) === 'nidaime' && (item(S, 1282).hashiru || []).some(h => h.kami === 'w1282-x.md'), 'A7 the next nobasu of the second machine marks 1282 again, paper in hashiru ' + JSON.stringify(n7.tsuketa || null));
  // a helper row of the first machine (frame 1284, started now) and an old one (1285, 4 hours ago) and a done one (1283)
  jobSteps(JA, 1281, true, [{ nm: 'hataraki-1', w: 1284, at: T - 60 }, { nm: 'hataraki-2', w: 1285, at: T - 4 * 3600 }, { nm: 'hataraki-3', w: 1283, at: T - 60, st: '\u6e08' }]);
  shirushi(st, 'ichidai', JA);
  chk(by(S, 1284) === 'ichidai' && by(S, 1285) === null && by(S, 1283) === null, 'A8 a running helper row (1284) is marked; 4 hours old (1285) and done (1283) are not: ' + [by(S, 1284), by(S, 1285), by(S, 1283)].join(','));
  // tier 3 (both machines) and a frame the other machine holds are never marked
  jobSteps(JA, 1281, true, [{ nm: 'hataraki-1', w: 1284, at: T - 60 }, { nm: 'hataraki-4', w: 1286, at: T - 60 }, { nm: 'hataraki-5', w: 1282, at: T - 60 }]);
  const r9 = shirushi(st, 'ichidai', JA);
  chk(by(S, 1286) === null && by(S, 1282) === 'nidaime' && (r9.hoka || []).some(h => h.waku === '1282'), 'A9 tier 3 is not marked; 1282 of the other machine stays nidaime (hoka) - no second mark');
  jobSteps(JA, 1281, true, [{ nm: 'hataraki-1', w: 1284, at: T - 60 }]);
  // 30 min / 1 h / 2 h: both machines renew (nobasu) and look at the other (ima): the marks stay
  for (const [dt, nm] of [[1800, '30 min'], [3600, '1 h'], [7200, '2 h']]) {
    E.KAKARI_NOW = String(T + dt); st = jStore(S);
    nobasu(st, 'ichidai', JA); nobasu(st, 'nidaime', JN); E.KAKARI_ME = 'nidaime'; K.ima(st, 'nidaime'); E.KAKARI_ME = 'ichidai'; K.ima(st, 'ichidai');
    chk(by(S, 1281) === 'ichidai' && by(S, 1284) === 'ichidai' && by(S, 1282) === 'nidaime', 'A10 after ' + nm + ' while working: 1281 ichidai, 1284 ichidai, 1282 nidaime: ' + [by(S, 1281), by(S, 1284), by(S, 1282)].join(','));
  }
  T += 7200;
  // done: the card of 1281 (every step [x]) and sumi; the helper 1284 comes back (row done) and its frame is let go (kaesu)
  jobSteps(JA, 1281, false, [{ nm: 'hataraki-1', w: 1284, at: T - 600, st: '\u6e08' }]);
  E.KAKARI_ME = 'ichidai'; const s1 = K.sumi(st, 'ichidai', '1281'); const k1 = K.kaesu(st, 'ichidai', '1284');
  chk(s1.sumi === true && !!item(S, 1281).sumi && by(S, 1284) === null, 'A11 1281 done (sumi) and 1284 let go (kaesu)');
  // the second machine's worker ends (the pid is gone) and the frame is let go
  runMark(JN, 'w1282-x.md', false); E.KAKARI_ME = 'nidaime'; K.kaesu(st, 'nidaime', '1282');
  for (const [dt, nm] of [[1800, '30 min'], [3600, '1 h'], [7200, '2 h']]) {
    E.KAKARI_NOW = String(T + dt); st = jStore(S);
    nobasu(st, 'ichidai', JA); nobasu(st, 'nidaime', JN); shirushi(st, 'ichidai', JA); shirushi(st, 'nidaime', JN);
    const x81 = item(S, 1281);
    chk(!!x81.sumi && by(S, 1284) === null && by(S, 1282) === null, 'A12 ' + nm + ' after done / let go: no mark comes back (1281 sumi, 1284 ' + by(S, 1284) + ', 1282 ' + by(S, 1282) + ')');
  }
  // the restart let-go (tebanasu: job-steps.txt moved away, marks taken off) leaves no mark either
  T += 7200; E.KAKARI_NOW = String(T); jobSteps(JA, 1283, true, []); shirushi(st, 'ichidai', JA);
  chk(by(S, 1283) === 'ichidai', 'A13 1283 is marked while the window does it');
  jobSteps(JA, '', false, []); K.kaesu(st, 'ichidai', '1283');
  E.KAKARI_NOW = String(T + 3600); st = jStore(S); nobasu(st, 'ichidai', JA); shirushi(st, 'ichidai', JA);
  chk(by(S, 1283) === null, 'A14 after the let-go (ledger moved away, kaesu) and 1 h: 1283 has no mark');
  // the first machine was silent 2 h: the second machine takes its marks off (rule of 1173); back at work, the mark comes back
  jobSteps(JA, 1285, true, []); shirushi(st, 'ichidai', JA);
  E.KAKARI_NOW = String(T + 3600 + 7200); st = jStore(S); E.KAKARI_ME = 'nidaime'; K.ima(st, 'nidaime');
  const off = by(S, 1285); shirushi(st, 'ichidai', JA);
  chk(off === null && by(S, 1285) === 'ichidai', 'A15 silent 2 h -> taken off by the other (' + off + '); the window goes on -> marked again (' + by(S, 1285) + ')');
  // the panel: retsuOf (panel-view.js) shows 1 / 2 for the frames being done
  try {
    const PV = require(path.resolve(arg('--pv') || 'C:/Users/user/Desktop/mahjong/koushu-handan/panel-view.js'));
    jobSteps(JA, 1283, true, []); shirushi(st, 'ichidai', JA); runMark(JN, 'w1284-x.md', true); E.KAKARI_ME = 'nidaime'; K.toruNa(st, 'nidaime', '1284', 'w1284-x.md');
    const rr = PV.retsuOf(doc(S), () => '').items.map(x => x.waku + ':' + (x.by || '-')).join(' ');
    chk(/1283:ichidai/.test(rr) && /1284:nidaime/.test(rr) && !/1281:/.test(rr), 'A16 panel retsuOf: ' + rr);
  } catch (e) { chk(false, 'A16 panel retsuOf not read: ' + e.message); }
}

if (PART === 'Bchild') {   // one of the 12 hands
  const S = arg('--store'), J = arg('--dir'), who = arg('--me'), seed = Number(arg('--seed')), N = Number(arg('--n')) || 20, jf = arg('--journal');
  const st = jStore(S, jf); E.KAKARI_ME = who; mk(J);
  let rs = seed; const rnd = n => { rs = (rs * 1103515245 + 12345) % 2147483648; return (rs >>> 8) % n; };
  const frames = arg('--frames').split(','), doing = new Set(), log = [];
  const writeJibun = () => {
    const ws = [...doing];
    if (who === 'ichidai') jobSteps(J, ws[0] || '', ws.length > 0, ws.slice(1).map((w, i) => ({ nm: 'h' + i, w, at: Number(E.KAKARI_NOW) - 60 })));
    else { for (const w of frames) runMark(J, 'w' + w + '-x.md', doing.has(w)); }
  };
  const sync = () => { writeJibun(); const r = shirushi(st, who, J); for (const m of (r.tsuketa || [])) log.push('mark ' + m); for (const h of (r.hoka || [])) if (doing.has(h.waku)) { doing.delete(h.waku); log.push('yield ' + h.waku + ' to ' + h.by); } writeJibun(); return r; };
  for (let i = 0; i < N; i++) {
    const op = i % 5 === 4 ? 4 + rnd(2) : i % 5, w = frames[rnd(frames.length)];   // take, drop into the box, modosu, go on, done or let go
    E.KAKARI_NOW = String(Number(arg('--t0')) + i * 60);
    let r = null;
    if (op === 0) { r = K.toruNa(st, who, w, who === 'nidaime' ? 'w' + w + '-x.md' : ''); if (r.waku === w) doing.add(w); }
    else if (op === 1) { const tk = doc(S).items.filter(x => x.taken && !x.sumi && Number(x.tier) < 3); if (tk.length) { const v = tk[rnd(tk.length)].waku; r = kawaruBox(st, who, v); log.push('box ' + v + ' held by ' + tk.find(x => x.waku === v).taken.by); } }   // the stall list drops a frame being done
    else if (op === 2) { const hk = doc(S).hako || []; if (hk.length) { const v = hk[rnd(hk.length)].waku; r = K.modosu(st, who, v, {}); if (r.modoshita) log.push('modosu ' + v); } }
    else if (op === 3) { r = { tsuzuki: w }; }   // go on with what it holds (resume): the sync below marks it
    else if (op === 4 && doing.size) { const v = [...doing][rnd(doing.size)]; r = K.sumi(st, who, v); if (r.sumi) doing.delete(v); else if (r.dame) { /* not its mark now: goes on (sync marks it or yields) */ } }
    else if (op === 5 && doing.size) { const v = [...doing][rnd(doing.size)]; r = K.kaesu(st, who, v); doing.delete(v); }
    if (r && r.dame && (op === 0 || op === 4)) log.push('dame op' + op + ' ' + w);
    if (op === 2 || op === 3) sync(); else writeJibun();   // the events that go on with the work: modosu seen by the hand, resume
  }
  sync();
  fs.writeFileSync(path.join(J, 'doing.json'), JSON.stringify({ who, doing: [...doing], log }));
  process.exit(0);
}

if (PART === 'B') {
  const all = [];
  for (const round of [Number(arg('--round')) || 1]) {
    const base = mk(path.join(HOME, 'B' + round)), S = mk(path.join(base, 'store')), jf = path.join(base, 'journal.jsonl');
    const frames = []; for (let i = 0; i < 10; i++) frames.push(String(1600 + round * 100 + i));
    if (arg('--check')) { all.push({ round, base, S, jf, frames, t0: Date.now(), kids: Array.from({ length: 12 }, (_, h) => ({ J: path.join(base, 'hand' + h), who: h < 6 ? 'ichidai' : 'nidaime', code: fs.existsSync(path.join(base, 'hand' + h, 'doing.json')) ? 0 : 'x' })) }); continue; }
    newStore(S, frames.map(w => ({ w })).concat([{ w: String(1699 + round * 100), tier: 3 }]));
    const d0 = fs.readFileSync(path.join(S, 'narabi', 'narabi.json'), 'utf8'); fs.writeFileSync(jf, JSON.stringify({ prev: null, sha: sha1(d0), text: d0 }) + '\n');
    const kids = [];
    for (let h = 0; h < 12; h++) {
      const who = h < 6 ? 'ichidai' : 'nidaime', J = mk(path.join(base, 'hand' + h));
      kids.push({ J, who, p: cp.spawn(process.execPath, [__filename, KP, '--part', 'Bchild', '--store', S, '--dir', J, '--me', who, '--seed', String(round * 100 + h + 7), '--n', String(Number(arg('--n')) || 6), '--frames', frames.join(','), '--journal', jf, '--t0', String(1798810000 + round * 100000)], { detached: !!arg('--detach'), windowsHide: true, stdio: ['ignore', 'ignore', fs.openSync(path.join(J, 'err.txt'), 'w')], env: Object.assign({}, E, { KAKARI_IKI_MAI_S: '600' }) }) });
    }
    all.push({ round, base, S, jf, kids, frames, t0: Date.now() });
  }
  let left = all.reduce((n, b) => n + b.kids.length, 0);
  const fin = () => {
    for (const b of all) {
      const ds = b.kids.map(k => { try { return Object.assign(JSON.parse(fs.readFileSync(path.join(k.J, 'doing.json'), 'utf8')), { J: k.J }); } catch (e) { return { who: k.who, doing: [], log: ['no doing.json'], J: k.J }; } });
      // settle: every hand goes on once more (its next event / nobasu) so both sides are settled; a frame the other holds is yielded
      const st = jStore(b.S, b.jf);
      for (let pass = 0; pass < 2; pass++) for (const h of ds) {
        E.KAKARI_NOW = String(1798810000 + b.round * 100000 + 3600 + pass);
        if (h.who === 'ichidai') jobSteps(h.J, h.doing[0] || '', h.doing.length > 0, h.doing.slice(1).map((w, i) => ({ nm: 'h' + i, w, at: Number(E.KAKARI_NOW) - 60 })));
        else for (const w of b.frames) runMark(h.J, 'w' + w + '-x.md', h.doing.includes(w));
        const r = shirushi(st, h.who, h.J);
        for (const y of (r.hoka || [])) if (h.doing.includes(y.waku)) { h.doing = h.doing.filter(w => w !== y.waku); h.log.push('yield ' + y.waku + ' to ' + y.by + ' (settle)'); }
      }
      const d = doc(b.S);
      let mis = 0, stale = 0, mis2 = [];
      for (const x of d.items) {
        if (x.sumi || Number(x.tier) >= 3) continue;
        const doers = ds.filter(h => h.doing.includes(x.waku)).map(h => h.who);
        if (x.taken && !doers.includes(x.taken.by)) { stale++; mis2.push(x.waku + ' marked ' + x.taken.by + ' doers ' + doers.join('/')); }
        for (const w of doers) if (!x.taken || x.taken.by !== w) { mis++; mis2.push(x.waku + ' done by ' + w + ' mark ' + (x.taken ? x.taken.by : 'none')); }
      }
      const both = d.items.filter(x => !x.sumi && Number(x.tier) < 3).filter(x => new Set(ds.filter(h => h.doing.includes(x.waku)).map(h => h.who)).size > 1).length;
      // the journal: a frame whose mark goes from one machine straight to the other in one write = taken twice
      const J = fs.readFileSync(b.jf, 'utf8').trim().split('\n').map(l => JSON.parse(l)), bySha = new Map(J.map(j => [j.sha, j]));
      const next = new Map(); for (const j of J) if (j.prev) { if (next.has(j.prev)) next.get(j.prev).push(j); else next.set(j.prev, [j]); }
      let cur = J[0], steps = 0, fork = 0, dbl = 0, gaps = 0; const back = new Map(), secs = []; let settleN = 0;
      { const made = new Map(), used = new Map(); for (const j of J) { made.set(j.sha, (made.get(j.sha) || 0) + 1); if (j.prev) used.set(j.prev, (used.get(j.prev) || 0) + 1); } for (const [s, n] of used) if (n > (made.get(s) || 0)) fork++; }   // two writes on one state = a fork
      while (cur) { const nx = next.get(cur.sha) || []; if (!nx.length) break; const n = nx.shift();   // each write is used once (the same letters may come back: A -> B -> A)
        const A = JSON.parse(cur.text), B = JSON.parse(n.text);
        for (const y of B.items) { const x = A.items.find(z => z.waku === y.waku); if (x && x.taken && y.taken && x.taken.by !== y.taken.by) dbl++; if (x && x.sumi && y.taken && (!x.taken || x.taken.by !== y.taken.by)) dbl++; }
        for (const y of B.items) { const x = A.items.find(z => z.waku === y.waku); if (!x && !y.taken && !y.sumi) back.set(y.waku, n.t); if (y.taken && (!x || !x.taken) && back.has(y.waku)) { if (n.pid === process.pid) settleN++; else secs.push((n.t - back.get(y.waku)) / 1000); back.delete(y.waku); } }   // marks written by the settle (this process) are counted apart
        cur = n; steps++; }
      const lastSha = sha1(fs.readFileSync(path.join(b.S, 'narabi', 'narabi.json'), 'utf8'));
      if (cur && cur.sha !== lastSha) gaps++;
      const tsuzuki = d.kiroku.filter(k => k.ji === 'toru' && k.tsuzuki).length, hako = (d.hako || []).length, sumiN = d.items.filter(x => x.sumi).length;
      const yields = ds.reduce((n, h) => n + h.log.filter(l => /^yield/.test(l)).length, 0), dame = ds.reduce((n, h) => n + h.log.filter(l => /^dame/.test(l)).length, 0);
      chk(mis === 0 && stale === 0, 'B round ' + b.round + ': machine vs mark mismatches ' + mis + ', marks left with no machine ' + stale + (mis2.length ? ' [' + mis2.slice(0, 6).join('; ') + ']' : ''));
      chk(both === 0 && dbl === 0 && fork === 0 && gaps === 0, 'B round ' + b.round + ': one frame done by both machines ' + both + ', mark overwritten in one write (taken twice) ' + dbl + ', forks ' + fork + ', journal gaps ' + gaps + ' (' + steps + ' writes)');
      chk(b.kids.every(k => k.code === 0), 'B round ' + b.round + ': all 12 hands ended with 0 (' + b.kids.map(k => k.code).join('') + ')');
      chk(d.items.find(x => Number(x.tier) >= 3).taken === null, 'B round ' + b.round + ': tier 3 never marked');
      R.push('     round ' + b.round + ': ' + (Date.now() - b.t0) + ' ms, kiroku toru+tsuzuki (kept 200) ' + tsuzuki + ', box ' + hako + ', done ' + sumiN + ', dropped into the box (held) ' + ds.reduce((n, h) => n + h.log.filter(l => /^box/.test(l)).length, 0) + ', modosu ' + ds.reduce((n, h) => n + h.log.filter(l => /^modosu/.test(l)).length, 0) + ', marked again by the one doing it (shirushi) ' + ds.reduce((n, h) => n + h.log.filter(l => /^mark/.test(l)).length, 0) + ', modosu -> marked: ' + secs.length + ' times, seconds max ' + (secs.length ? Math.max(...secs).toFixed(2) : '-') + ' / mean ' + (secs.length ? (secs.reduce((p, q) => p + q, 0) / secs.length).toFixed(2) : '-') + ', marked at the settle (the next event) ' + settleN + ', back and not marked at the end ' + back.size + ', yielded to the other ' + yields + ', dame ' + dame + ', exit codes ' + b.kids.map(k => k.code).join(''));
    }
    out();
  };
  if (arg('--detach')) { for (const b of all) for (const k of b.kids) k.p.unref(); console.log('STARTED round ' + all.map(b => b.round).join(',') + ' (12 hands cut loose; run again with --check 1 after they end: hand*/doing.json)'); }
  else if (arg('--check')) fin();
  else for (const b of all) for (const k of b.kids) k.p.on('exit', c => { k.code = c; fs.appendFileSync(path.join(HOME, 'exits.txt'), Date.now() + ' ' + k.J + ' ' + c + '\n'); if (--left === 0) fin(); });
}

if (PART === 'C') {   // job-sync.js resume in a copy root: seconds until the mark
  const JSF = path.resolve(arg('--js')), SRC = path.resolve(arg('--claude') || path.join(os.homedir(), '.claude'));
  const X = mk(path.join(HOME, 'C', 'root')), S = mk(path.join(HOME, 'C', 'store'));
  newStore(S, [{ w: 1281, tier: 2, k: 'kesu-ichi' }]);
  for (const n of fs.readdirSync(SRC)) if (/\.js$/.test(n) && !/\.(bak|backup)/.test(n) && fs.statSync(path.join(SRC, n)).isFile()) fs.copyFileSync(path.join(SRC, n), path.join(X, n));
  fs.copyFileSync(JSF, path.join(X, 'job-sync.js')); fs.copyFileSync(KP, path.join(X, 'kakari.js'));
  fs.writeFileSync(path.join(X, 'job-steps.txt'), '\u4ed5\u4e8b: \u67a0 1290\uff1aother\n\u67a0: 2027-01-01 22:10:00\n[x] a\n');
  fs.writeFileSync(path.join(X, 'job-stack.json'), JSON.stringify([{ at: '2027-01-01 21:30:00', job: '\u67a0 1281\uff1atest', frames: ['2027-01-01 19:48:29'], steps: '\u4ed5\u4e8b: \u67a0 1281\uff1atest\n\u67a0: 2027-01-01 19:48:29\n[x] one\n[ ] two\n', mikomi: '', mark: '', kind: '' }]));
  fs.writeFileSync(path.join(X, 'work-note.txt'), '\u4ef6\u540d: test\n\u5f85\u3061: \u306a\u3057\n');
  const realLog = path.join(SRC, 'job-sync.log'), m0 = fs.statSync(realLog).mtimeMs;
  const env = Object.assign({}, E, { JS_ROOT: X.replace(/\\/g, '/'), JS_REPO: X.replace(/\\/g, '/'), KAKARI_STORE: S, KAKARI_ME: 'ichidai', KAKARI_NOW: '', KAKARI_FREE_MB: '4000' });
  delete env.KAKARI_NOW; delete env.KAKARI_JIBUN_DIR;
  const t0 = Date.now();
  const r = cp.spawnSync(process.execPath, [path.join(X, 'job-sync.js'), 'resume', '--force'], { encoding: 'utf8', env, timeout: 20000, windowsHide: true });
  const t1 = Date.now(); let tm = 0;
  while (Date.now() - t0 < 15000) { if (by(S, 1281) === 'ichidai') { tm = Date.now(); break; } const e = Date.now() + 50; while (Date.now() < e) { } }
  R.push('     job-sync resume exit ' + r.status + ' in ' + (t1 - t0) + ' ms: ' + String(r.stdout || r.stderr || '').split('\n').filter(Boolean).slice(-2).join(' / ').slice(0, 200));
  chk(tm > 0, 'C resume -> the mark of 1281 on the copy of the queue ' + (tm ? 'after ' + ((tm - t0) / 1000).toFixed(2) + ' s from the start of job-sync (' + ((tm - t1) / 1000).toFixed(2) + ' s after it ended)' : 'not there in 15 s'));
  chk(fs.statSync(realLog).mtimeMs === m0, 'C the real ~/.claude/job-sync.log was not written');
}

function out() {
  R.push('RESULT: ' + (ng ? 'FAIL ' + ng : 'ALL OK') + ' (OK ' + ok + ')');
  const o = R.join('\n') + '\n'; process.stdout.write(o);
  if (arg('--out')) fs.appendFileSync(arg('--out'), '## part ' + PART + ' / ' + path.basename(path.dirname(KP)) + '/' + path.basename(KP) + '\n' + o);
}
if (PART === 'A' || PART === 'C') out();
