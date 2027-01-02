#!/usr/bin/env node
// hayamawashi-w1321.js - the fast run of frame 1321 (piece 1 of it). Copies only: the queue is a local store KAKARI_STORE
//   under a new temp dir, the clock is KAKARI_NOW (one step = one minute). The real queue, gh, ntfy and koushu-state are not touched.
//   node hayamawashi-w1321.js <kakari.js> --h 30|60|120 [--work <dir>]
//   Two machines (ichidai, nidaime) take papers with toru, one paper each at a time, for <h> minutes.
//   The same five jobs for any kakari.js (the before or the after), split the same way at the start:
//     (queue order: J3 9901, J4 9902, J1 9903, J2 9904, J5 9905 - J3 / J4 first so that 30 min reaches them)
//     J1 9903 --jun, 3 pieces of 10 min        J2 9904 order in words ("分け N が済んでから"), 3 pieces of 10 min
//     J3 9901 --jun, 2 pieces; piece 1 goes back mid-way once after 5 min (a rest paper of 10 min), piece 2 10 min
//     J4 9902 --jun, 2 pieces; piece 1 goes back mid-way at 5 min every time (3 times -> temachi), piece 2 10 min
//     J5 9905 no order, 2 pieces of 10 min
//   The worker model (the same for both): at the take it looks, as a real worker reading its paper does, whether every piece
//   before it (and every rest paper of it) is done - from this script's own book, not from kakari.js. If not, it is an early
//   take: after 5 min the paper goes back mid-way (tochuu, the same words).
//   Counted (from this script's book only, so the before and the after are counted the same way):
//     hayai   takes of a piece whose piece before was not done yet
//     nokori  minutes x pieces where a piece was ready (everything before it done, not held, not done, frame not temachi)
//             while a machine was idle after its take (left untaken); nokoriKami = distinct such pieces
//     tochuu  mid-way returns (all / planned / early)       nijuu  a paper held by two machines at once
//     temachi J4: when it went to temachi, and the takes of J4 piece 2 (before / after temachi)
//     tsuzuki J3: the takes of J3 piece 2 before the rest paper of piece 1 was done
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const KJ0 = path.resolve(argv[0]), H = Number(argOf('--h')) || 30;
const work = path.resolve(argOf('--work') || os.tmpdir());
const tmp = fs.mkdtempSync(path.join(work, 'h1321-'));
const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
fs.copyFileSync(KJ0, path.join(bin, 'kakari.js'));
const storeDir = path.join(tmp, 'store');
for (const d of ['narabi', 'shigoto', 'kekka', 'temachi', '_main']) fs.mkdirSync(path.join(storeDir, d), { recursive: true });
Object.assign(process.env, { KAKARI_STORE: storeDir, KAKARI_SAIYUSEN_DIR: tmp, KAKARI_FREE_MB: '8000', KAKARI_IKI_MAI_S: '0', KAKARI_HOME: tmp, KAKARI_NOFETCH: '1' });
const K = require(path.join(bin, 'kakari.js')), st = K.dirStore(storeDir);
const T0 = 1800000000; let vm = 0; const setNow = () => { process.env.KAKARI_NOW = String(T0 + vm * 60); }; setNow();
const narabi = () => JSON.parse(st.get('narabi/narabi.json').text);
const item = w => narabi().items.find(x => x.waku === String(w));
let nf = 0; const file = text => { const p = path.join(tmp, 'p-' + (++nf) + '.md'); fs.writeFileSync(p, text); return p; };

// the jobs
const JOBS = [
  { w: '9901', jun: 'jun', n: 2, min: [10, 10], back: { 0: 1 }, id: 'J3' },
  { w: '9902', jun: 'jun', n: 2, min: [10, 10], back: { 0: 99 }, id: 'J4' },
  { w: '9903', jun: 'jun', n: 3, min: [10, 10, 10], id: 'J1' },
  { w: '9904', jun: 'ji', n: 3, min: [10, 10, 10], id: 'J2' },
  { w: '9905', jun: 'nashi', n: 2, min: [10, 10], id: 'J5' },
];
// the book (this script's own, not kakari.js): mae[name] = names before it; rest[name] = its rest paper; min / backLeft per name
const book = { mae: {}, rest: {}, base: {}, min: {}, backLeft: {}, waku: {}, sumi: {}, job: {} };
for (const j of JOBS) {
  fs.writeFileSync(path.join(storeDir, 'shigoto', 'w' + j.w + '-j.md'), '# job ' + j.w + '\n- 触る：f-' + j.w + '\n');
  K.ireruKami(st, j.w, 0, { kami: 'w' + j.w + '-j.md' });
  K.toruNa(st, 'ichidai', j.w, 'w' + j.w + '-j.md');
  const ps = [];
  for (let i = 0; i < j.n; i++) ps.push(file('# piece ' + (i + 1) + ' of ' + j.w + '\n- 触る：f-' + j.w + '-' + (i + 1) + '\n' + (i > 0 && j.jun === 'ji' ? '分け ' + i + ' が済んでから。\n' : '')));
  const r = K.wakeru(st, 'ichidai', j.w, ps, 'w' + j.w + '-j.md', j.jun === 'jun');
  if (!r.waketa) { console.log('STOP wakeru ' + j.w + ' ' + JSON.stringify(r)); process.exit(2); }
  j.kami = r.kami;
  r.kami.forEach((k, i) => { book.mae[k] = (i > 0 && j.jun !== 'nashi') ? [r.kami[i - 1]] : []; book.base[k] = k; book.min[k] = j.min[i]; book.backLeft[k] = (j.back || {})[i] || 0; book.waku[k] = j.w; book.job[k] = j; });
}
const doneChain = k => { let c = k; for (let i = 0; i < 20; i++) { if (book.rest[c]) { c = book.rest[c]; continue; } return !!book.sumi[c]; } return false; };
const maeDone = k => (book.mae[k] || []).every(doneChain);
// the machines
const M = { ichidai: null, nidaime: null };   // { kami, waku, until, how: 'sumi'|'hayai'|'plan' }
const C = { take: 0, hayai: 0, hayaiKami: [], nokori: 0, nokoriKami: new Set(), tochuu: 0, tochuuPlan: 0, tochuuHayai: 0, nijuu: 0, sumi: 0, nashi: 0,
  j4TemachiAt: null, j4p2Before: 0, j4p2After: 0, j3p2BeforeRest: 0, j3RestAt: null, j3RestSumiAt: null, log: [] };
const j3 = JOBS.find(j => j.id === 'J3'), j4 = JOBS.find(j => j.id === 'J4');
const temachiW = w => { const x = item(w); return !!(x && x.temachi); };
for (vm = 0; vm <= H; vm++) {
  setNow();
  // 1 the work that ends now
  for (const who of Object.keys(M)) {
    const h = M[who]; if (!h || h.until > vm) continue;
    if (h.how === 'sumi') { const r = K.sumi(st, who, h.waku, h.kami); if (r && !r.dame) { book.sumi[h.kami] = vm; C.sumi++; if (book.base[h.kami] !== h.kami && book.job[h.kami] === j3) C.j3RestSumiAt = vm; } else C.log.push(vm + ' sumi-dame ' + who + ' ' + h.kami + ' ' + JSON.stringify(r)); }
    else {
      const rp = file(fs.readFileSync(path.join(storeDir, 'shigoto', h.kami), 'utf8'));
      const r = K.tochuu(st, who, h.waku, rp, h.kami);
      C.tochuu++; if (h.how === 'plan') C.tochuuPlan++; else C.tochuuHayai++;
      if (r && r.kami && !r.dame) {
        book.rest[h.kami] = r.kami; book.base[r.kami] = book.base[h.kami]; book.mae[r.kami] = (book.mae[h.kami] || []).slice(); book.min[r.kami] = book.min[h.kami];
        book.backLeft[r.kami] = h.how === 'plan' ? book.backLeft[h.kami] - 1 : book.backLeft[h.kami]; book.waku[r.kami] = h.waku; book.job[r.kami] = book.job[h.kami];
        if (book.job[h.kami] === j3 && book.base[h.kami] === j3.kami[0] && C.j3RestAt == null) C.j3RestAt = vm;
        if (r.temachi && book.job[h.kami] === j4 && C.j4TemachiAt == null) C.j4TemachiAt = vm;
        if (r.temachi) C.log.push(vm + ' temachi ' + h.waku + ' by ' + who + ' (' + h.kami + ')');
      } else C.log.push(vm + ' tochuu-dame ' + who + ' ' + h.kami + ' ' + JSON.stringify(r));
    }
    M[who] = null;
  }
  // 2 the idle machines take
  for (const who of Object.keys(M)) {
    if (M[who]) continue;
    const r = K.toru(st, who);
    if (!r || !r.kami || !r.waku || r.nashi) { C.nashi++; continue; }
    const k = r.kami; C.take++;
    const other = Object.keys(M).find(o => o !== who && M[o] && M[o].kami === k); if (other) C.nijuu++;
    const early = !maeDone(k);
    if (early) { C.hayai++; C.hayaiKami.push(vm + ':' + who + ':' + k); }
    if (book.job[k] === j4 && book.base[k] === j4.kami[1]) { if (C.j4TemachiAt == null) C.j4p2Before++; else C.j4p2After++; }
    if (book.job[k] === j3 && book.base[k] === j3.kami[1] && !doneChain(j3.kami[0])) C.j3p2BeforeRest++;
    let how = 'sumi', len = book.min[k] || 10;
    if (early) { how = 'hayai'; len = 5; } else if (book.backLeft[k] > 0) { how = 'plan'; len = 5; }
    M[who] = { kami: k, waku: r.waku, until: vm + len, how };
    C.log.push(vm + ' take ' + who + ' ' + k + ' ' + how);
  }
  // 3 left untaken: a ready piece while a machine is idle after its take
  if (Object.keys(M).some(w => !M[w])) {
    const x0 = narabi().items;
    for (const j of JOBS) {
      const x = x0.find(y => y.waku === j.w); if (!x || x.sumi || x.temachi) continue;
      const held = new Set(Object.values(M).filter(Boolean).map(h => h.kami));
      for (const k of (x.kami || [])) { if (!book.waku[k] || (x.kamiSumi || []).includes(k) || book.sumi[k] || book.rest[k] || held.has(k)) continue; if (maeDone(k)) { C.nokori++; C.nokoriKami.add(k); } }
    }
  }
}
const its = narabi().items.filter(x => JOBS.some(j => j.w === x.waku));
// at the end: pieces whose pieces before are done but which are not done (the last rest paper of each base), in a temachi frame or not
const endReady = { temachi: [], hoka: [] };
for (const j of JOBS) { const x = its.find(y => y.waku === j.w); for (const b of j.kami) { if (doneChain(b)) continue; let c = b; while (book.rest[c]) c = book.rest[c]; if (!maeDone(c)) continue; const held = Object.values(M).some(h => h && h.kami === c); if (held) continue; (x && x.temachi ? endReady.temachi : endReady.hoka).push(c); } }
const out = { kakari: KJ0, h: H, take: C.take, hayai: C.hayai, nokori: C.nokori, nokoriKami: C.nokoriKami.size, tochuu: C.tochuu, tochuuPlan: C.tochuuPlan, tochuuHayai: C.tochuuHayai,
  nijuu: C.nijuu, papersDone: C.sumi, jobsDone: its.filter(x => x.sumi).length + '/' + JOBS.length, temachiJobs: its.filter(x => x.temachi).map(x => x.waku),
  j4TemachiAt: C.j4TemachiAt, j4p2TakesBeforeTemachi: C.j4p2Before, j4p2TakesAfterTemachi: C.j4p2After,
  j3RestAt: C.j3RestAt, j3RestDoneAt: C.j3RestSumiAt, j3p2TakesBeforeRestDone: C.j3p2BeforeRest, idleTakes: C.nashi, endReadyNotTakenInTemachi: endReady.temachi.length, endReadyNotTakenOther: endReady.hoka.length };
console.log('RESULT ' + JSON.stringify(out));
console.log('HAYAI ' + C.hayaiKami.join(' '));
for (const l of C.log) console.log('LOG ' + l);
