#!/usr/bin/env node
// tameshi1317.js - the test of paper w1317-junban (copies only: the queue is a local store KAKARI_STORE under a temp dir,
//   the clock is KAKARI_NOW. The real queue (koushu-state nidaime narabi/), gh and ntfy are not touched.)
//   node tameshi1317.js <kakari.js> --part A --step 30|60|120   the rules one by one, the clock moved by the step
//   node tameshi1317.js <kakari.js> --part B --kai 1|2          12 worker processes at once (ichidai 6 / nidaime 6):
//                                                                ordered pieces and pieces done apart mixed; split, take, done
//   node tameshi1317.js <kakari.js> --part M                    the waste: the same jobs as B (no mid-way rests), counted the
//                                                                same way for the before and the after kakari.js
//   --work <dir>: where the temp store goes (default: %TEMP%).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const KJ0 = path.resolve(argv[0]);
const part = argOf('--part') || 'A';
const work = path.resolve(argOf('--work') || os.tmpdir());
const tmp = fs.mkdtempSync(path.join(work, 't1317-'));
const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
fs.copyFileSync(KJ0, path.join(bin, 'kakari.js'));
const storeDir = path.join(tmp, 'store');
for (const d of ['narabi', 'shigoto', 'kekka', 'temachi', '_main']) fs.mkdirSync(path.join(storeDir, d), { recursive: true });
process.env.KAKARI_STORE = storeDir; process.env.KAKARI_SAIYUSEN_DIR = tmp; process.env.KAKARI_FREE_MB = '8000';
process.env.KAKARI_IKI_MAI_S = '0'; process.env.KAKARI_HOME = tmp; process.env.KAKARI_NOFETCH = '1';
const K = require(path.join(bin, 'kakari.js')), st = K.dirStore(storeDir);
const T0 = 1800000000; const setNow = t => { process.env.KAKARI_NOW = String(t); };
let ok = 0, ng = 0; const say = (c, m) => { if (c) ok++; else ng++; console.log((c ? 'OK   ' : 'NG   ') + m); };
const narabi = () => JSON.parse(st.get('narabi/narabi.json').text);
const item = w => narabi().items.find(x => x.waku === String(w));
const putKami = (name, text) => fs.writeFileSync(path.join(storeDir, 'shigoto', name), text);
let nf = 0; const small = text => { const p = path.join(tmp, 'small-' + (++nf) + '.md'); fs.writeFileSync(p, text); return p; };
const iruru = (w, name, text) => { putKami(name, text || ('# ' + name + '\n- 触る：f-' + w + '\n')); return K.ireruKami(st, w, 0, { kami: name }); };
const bunkatsu = (w, who, n, jun, texts) => { iruru(w, 'w' + w + '-j.md'); K.toruNa(st, who, w, 'w' + w + '-j.md'); return K.wakeru(st, who, w, Array.from({ length: n }, (_, i) => small(texts ? texts[i] : '# ' + w + ' piece ' + (i + 1) + '\n')), 'w' + w + '-j.md', jun); };

function partA(stepMin) {
  const S = stepMin * 60; let t = T0; setNow(t);
  const adv = m => { t += (m == null ? S : m * 60); setNow(t); };
  console.log('--- A step ' + stepMin + ' min');
  // A1 --jun: the order is kept in the queue (x.ato)
  const w1 = bunkatsu('9701', 'nidaime', 3, true);
  let x = item('9701'); const [a1, a2, a3] = w1.kami;
  say(w1.waketa && x.ato && x.ato[a2] && x.ato[a2][0] === a1 && x.ato[a3][0] === a2 && !x.ato[a1], 'A1 wakeru --jun: the queue keeps the order (' + a2 + ' after ' + a1 + ', ' + a3 + ' after ' + a2 + ')');
  say(JSON.stringify(K.wakeAki(x)) === JSON.stringify([a1]) && w1.aki === 1, 'A1 only the first piece is free (aki 1)');
  // A2 nobody takes a later piece before the one before it is done
  say(K.toruNa(st, 'ichidai', '9701', a2).maeMada && K.toruNa(st, 'nidaime', '9701', a3).maeMada, 'A2 toru-na of piece 2 / 3 by either machine -> refused (maeMada)');
  const r1 = K.toru(st, 'ichidai');
  say(r1.kami === a1, 'A2 toru (ichidai) takes piece 1 (' + r1.kami + ')');
  say(K.toru(st, 'nidaime').nashi && K.toruNa(st, 'nidaime', '9701', '').wakeAkiNashi, 'A2 toru / toru-na (nidaime) while piece 1 runs -> nothing to take');
  adv(); K.toruNa(st, 'ichidai', '9701', a1);   // the alive stamp of ichidai
  say(K.toru(st, 'nidaime').nashi && !!K.toruNa(st, 'nidaime', '9701', a2).maeMada, 'A2 after ' + stepMin + ' min piece 1 still runs -> piece 2 still not taken');
  // A3 when the piece before is done, the free machine takes the next one (it is not left there)
  const s1 = K.sumi(st, 'ichidai', '9701', a1);
  say(s1.kamiSumi === a1 && s1.sumi === false, 'A3 piece 1 done (the frame is not done yet)');
  const r2 = K.toru(st, 'nidaime');
  say(r2.kami === a2, 'A3 right after, toru (nidaime, the free machine) takes piece 2 (' + r2.kami + ')');
  say(!!K.toruNa(st, 'ichidai', '9701', a3).maeMada, 'A3 piece 3 still waits for piece 2');
  adv(); K.sumi(st, 'nidaime', '9701', a2); const r3 = K.toru(st, 'ichidai');
  say(r3.kami === a3, 'A3 piece 2 done after ' + stepMin + ' min -> ichidai takes piece 3');
  adv(); say(K.sumi(st, 'ichidai', '9701', a3).sumi === true, 'A3 piece 3 done -> the frame is done as one job');
  // A4 the order written in words (as frame 1316: "分け 1 が済んでから" / "分け 2 が済んで ... から"), no --jun
  const txt = ['# 分け 1\n', '# 分け 2\n元の紙のする事 1 と 4 の分。分け 1 が済んでから。\n', '# 分け 3\n分け 2 が済んで ireru/mae・ireru/ato が main に載ってから。\n', '# 分け 4\n前の紙：分け 1（この台の直し）が済んでから\n'];
  const w4 = bunkatsu('9702', 'ichidai', 4, false, txt); x = item('9702'); const b = w4.kami;
  say(x.ato[b[1]].join() === b[0] && x.ato[b[2]].join() === b[1] && x.ato[b[3]].join() === b[0] && !x.ato[b[0]], 'A4 the words of the pieces give the order (2 after 1, 3 after 2, 4 after 1 - the words of 1314 / 1316)');
  say(JSON.stringify(K.wakeAki(x)) === JSON.stringify([b[0]]), 'A4 only piece 1 is free');
  // A5 the piece before goes back mid-way and becomes a rest paper: the later pieces wait for the rest paper
  K.toruNa(st, 'nidaime', '9702', b[0]); adv();
  const tc = K.tochuu(st, 'nidaime', '9702', small('# rest of 分け 1\n'), b[0]); x = item('9702');
  say(tc.kami && x.kamiSumi.includes(b[0]) && x.ato[b[1]].includes(tc.kami) && x.ato[b[3]].includes(tc.kami), 'A5 piece 1 back mid-way as ' + tc.kami + ': pieces 2 and 4 now wait for it too');
  say(!!K.toruNa(st, 'ichidai', '9702', b[1]).maeMada && JSON.stringify(K.wakeAki(x)) === JSON.stringify([tc.kami]), 'A5 piece 2 is still not taken; only the rest paper is free');
  const r5 = K.toru(st, 'ichidai'); adv(); K.sumi(st, 'ichidai', '9702', r5.kami);
  x = item('9702'); const fr = K.wakeAki(x).slice().sort();
  say(r5.kami === tc.kami && fr.join() === [b[1], b[3]].sort().join(), 'A5 the rest paper done -> pieces 2 and 4 are free (3 still waits for 2)');
  const r5b = K.toru(st, 'nidaime'), r5c = K.toru(st, 'ichidai');
  say(r5b.kami && r5c.kami && r5b.kami !== r5c.kami && [r5b.kami, r5c.kami].sort().join() === fr.join(), 'A5 both machines take one each, no double take');
  // A6 the piece before goes to temachi (3 times back): the later piece is never taken
  const w6 = bunkatsu('9703', 'nidaime', 2, true); let cur = w6.kami[0], n6 = 0, last6 = null;
  for (let i = 0; i < 3; i++) { K.toruNa(st, i % 2 ? 'ichidai' : 'nidaime', '9703', cur); adv(); last6 = K.tochuu(st, i % 2 ? 'ichidai' : 'nidaime', '9703', small('# rest ' + i + '\n'), cur); n6++; if (last6.dir === 'shigoto') cur = last6.kami; }
  x = item('9703');
  say(!!x.temachi && !x.kamiSumi.includes(w6.kami[1]), 'A6 piece 1 went back 3 times -> temachi (the frame waits for a hand)');
  let took6 = 0; for (let i = 0; i < Math.ceil(120 / stepMin); i++) { adv(); const r = K.toruNa(st, 'ichidai', '9703', w6.kami[1]); if (r.waku) took6++; const q = K.toru(st, 'nidaime'); if (q.waku === '9703') took6++; }
  say(took6 === 0, 'A6 for 2 hours (every ' + stepMin + ' min) neither machine takes piece 2 of the temachi frame (took ' + took6 + ')');
  // A7 the piece before is split again after 30 min held: the later piece waits for every new piece
  const w7 = bunkatsu('9704', 'nidaime', 2, true), [c1, c2] = w7.kami;
  K.toruNa(st, 'ichidai', '9704', c1); adv(Math.max(30, stepMin));
  const w7b = K.wakeru(st, 'ichidai', '9704', [small('# 1a\n'), small('# 1b\n')], c1); x = item('9704');
  say(w7b.waketa && w7b.kami.every(k => x.ato[c2].includes(k)), 'A7 piece 1 split again at 30 min into ' + w7b.kami.join(',') + ': piece 2 waits for both');
  K.toruNa(st, 'ichidai', '9704', w7b.kami[0]); K.sumi(st, 'ichidai', '9704', w7b.kami[0]);
  say(!!K.toruNa(st, 'nidaime', '9704', c2).maeMada, 'A7 one new piece done -> piece 2 still waits');
  K.toruNa(st, 'nidaime', '9704', w7b.kami[1]); adv(); K.sumi(st, 'nidaime', '9704', w7b.kami[1]);
  say(K.toruNa(st, 'nidaime', '9704', c2).kami === c2, 'A7 both new pieces done -> piece 2 is taken');
  // A8 pieces that can be done apart (no --jun, no words): all free at once, as before
  const w8 = bunkatsu('9705', 'ichidai', 3, false); x = item('9705');
  say(!x.ato && K.wakeAki(x).length === 3 && w8.aki === 3, 'A8 pieces with no order: all 3 free at once (no ato)');
  console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')');
}

// B / M: 12 jobs. Ordered by --jun 4, ordered in words 4, apart 4. B: two of the ordered have a first piece that goes back mid-way once.
const JOBS = (tochuu) => [['jun', 30, 3, 1], ['ji', 24, 3, 1], ['nashi', 24, 3, 0], ['jun', 20, 2, 0], ['ji', 30, 2, 0], ['nashi', 30, 2, 0],
  ['jun', 36, 3, 0], ['ji', 20, 2, 1], ['nashi', 18, 3, 0], ['jun', 24, 2, 0], ['ji', 36, 3, 0], ['nashi', 20, 2, 0]].map(([jun, min, n, tc]) => ({ jun, min, n, tc: tochuu && tc }));
function runWorkers(jobs, label, kai) {
  jobs.forEach((j, i) => { const w = String(9801 + i); iruru(w, 'w' + w + '-j.md', '# job ' + w + '\n- 仕事：' + j.min + '\n- 分け：' + j.n + '\n- 順番：' + j.jun + '\n- 触る：f-' + w + '\n' + (j.tc ? '- 途中：はい\n' : '')); });
  const start = Date.now() + 1500, end = start + 22000, logF = path.join(tmp, 'log-' + label + '.jsonl'); fs.writeFileSync(logF, '');
  const ps = [];
  for (let i = 0; i < 12; i++) {
    const who = (i + kai) % 2 ? 'nidaime' : 'ichidai';
    ps.push(cp.spawn(process.execPath, [path.join(__dirname, 'worker1317.js'), path.join(bin, 'kakari.js'), storeDir, who, logF, tmp, String(start), String(i), String(end)],
      { env: Object.assign({}, process.env, { KAKARI_IKI_MAI_S: '0' }), stdio: 'ignore', windowsHide: true }));
  }
  const byes = () => fs.readFileSync(logF, 'utf8').split('\n').filter(l => /"ev":"bye"/.test(l)).length;
  const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  const lim = end + 3000; while (byes() < 12 && Date.now() < lim) sleep(200);
  const left = 12 - byes(); ps.forEach(p => { try { p.kill(); } catch (e) { } });
  const L = fs.readFileSync(logF, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  for (const e of L.filter(e => e.ev === 'crash')) console.log('CRASH ' + e.who + ' ' + e.id + ' ' + e.e);
  const its = narabi().items;
  // double take: two workers holding the same paper at once
  const iv = {}; for (const e of L) { if (e.ev === 'take') (iv[e.kami] = iv[e.kami] || []).push({ id: e.id, a: e.t, b: Infinity }); if (e.ev === 'end') { const r = (iv[e.kami] || []).find(z => z.id === e.id && z.b === Infinity); if (r) r.b = e.t; } }
  let dbl = 0; for (const k in iv) { const a = iv[k]; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i].a < a[j].b && a[j].a < a[i].b) dbl++; }
  // taken before the piece before was done, from the log only (not from kakari.js): the piece before = "分け N" / "前：N" of the
  //   piece's words -> the N-th name of the split; it is done when it and every rest paper of it have a sumi end
  const sumiT = {}; for (const e of L) if (e.ev === 'end' && e.how === 'sumi' && !e.dame) sumiT[e.kami] = e.t;
  const restOf = {}; for (const e of L) if (e.ev === 'end' && e.how === 'tochuu' && e.rest) restOf[e.kami] = e.rest;
  const doneT = k => { let t = -1, c = k; for (let i = 0; i < 10 && c; i++) { if (restOf[c]) { c = restOf[c]; continue; } t = sumiT[c] == null ? Infinity : sumiT[c]; break; } return t; };
  const maeName = (x, k) => { const tx = (() => { try { return fs.readFileSync(path.join(storeDir, 'shigoto', k), 'utf8'); } catch (e) { return ''; } })(); const m = /分け\s*([0-9]+)\s*が済んでから/.exec(tx) || /- 前：([0-9]+)/.exec(tx); if (!m) return ''; const base = k.replace(/(-tsuzuki-[0-9]+)+\.md$/, '.md'); const r = (x.wakeKai || []).find(z => (z.kami || []).includes(base)); return r ? r.kami[Number(m[1]) - 1] : ''; };
  let hayaiLog = 0, junTake = 0;
  for (const e of L.filter(e => e.ev === 'take')) { const x = its.find(y => y.waku === e.waku); const mn = x && maeName(x, e.kami); if (!mn) continue; junTake++; if (!(doneT(mn) < e.t)) hayaiLog++; }
  const hayai = L.filter(e => e.ev === 'hayai').length, tochuuHayai = L.filter(e => e.ev === 'end' && e.how === 'tochuu' && L.some(h => h.ev === 'hayai' && h.kami === e.kami && h.id === e.id)).length;
  return { left, its, dbl, hayaiLog, hayai, tochuuHayai, junTake, L, temachi: its.filter(x => x.temachi).length, sumi: its.filter(x => x.sumi).length, maeMada: L.filter(e => e.ev === 'maeMada').length };
}
function partB(kai) {
  console.log('--- B round ' + kai);
  const r = runWorkers(JOBS(true), 'B' + kai, kai);
  say(r.left === 0, 'B every worker ended by itself (left ' + r.left + ')');
  say(r.sumi === r.its.length, 'B all ' + r.its.length + ' jobs done as one job each: ' + r.sumi + '/' + r.its.length);
  say(r.hayaiLog === 0, 'B taken before the piece before was done (from the log): 0 (got ' + r.hayaiLog + ' of ' + r.junTake + ' takes of ordered pieces)');
  say(r.hayai === 0, 'B the workers found the piece before not done at their take: 0 (got ' + r.hayai + ')');
  say(r.dbl === 0, 'B double takes 0 (got ' + r.dbl + ')');
  say(r.temachi === 0, 'B temachi 0 (got ' + r.temachi + ')');
  const tc = r.L.filter(e => e.ev === 'end' && e.how === 'tochuu').length;
  console.log('INFO takes of ordered pieces ' + r.junTake + ' / mid-way rests (planned) ' + tc + ' / refused takes maeMada ' + r.maeMada + ' / refused takes hoka ' + r.L.filter(e => e.ev === 'hoka').length +
    ' / papers done by ichidai ' + r.L.filter(e => e.how === 'sumi' && e.who === 'ichidai').length + ' nidaime ' + r.L.filter(e => e.how === 'sumi' && e.who === 'nidaime').length);
  console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')');
}
function partM() {
  console.log('--- M (the waste, counted the same way for any kakari.js)');
  const r = runWorkers(JOBS(false), 'M', 1);
  console.log('COUNT early takes that went back mid-way (tochuu) ' + r.tochuuHayai + ' / taken before the piece before was done (log) ' + r.hayaiLog + ' of ' + r.junTake +
    ' / jobs done ' + r.sumi + '/' + r.its.length + ' / temachi ' + r.temachi + ' / double takes ' + r.dbl + ' / workers left ' + r.left);
}
if (part === 'A') partA(Number(argOf('--step')) || 30);
else if (part === 'B') partB(Number(argOf('--kai')) || 1);
else if (part === 'M') partM();
console.log('kakari.js: ' + KJ0);
