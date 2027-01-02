#!/usr/bin/env node
// tameshi1302.js - the test of paper w1302-kanarazu (copies only: the queue is a local store KAKARI_STORE under the scratch dir,
//   the clock is KAKARI_NOW. The real queue (koushu-state nidaime narabi/), gh, ntfy and the real restart are not touched.)
//   node tameshi1302.js <kakari.js> --part A --step 30|60|120    the rules one by one, the clock moved by the step
//   node tameshi1302.js <kakari.js> --part S --form mae|ato      the same 10 jobs, 8 workers (4 + 4), one minute a tick:
//                                                                 holds over 30 min / reasons / splits / reviews at 30, 60, 120 min
//   node tameshi1302.js <kakari.js> --part B --kai 1|2           12 worker processes at once (ichidai 6 / nidaime 6), fake clock
//   --work <dir>: where the temp store goes (default: %TEMP%).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const KJ0 = path.resolve(argv[0]);
const part = argOf('--part') || 'A';
const work = path.resolve(argOf('--work') || os.tmpdir());
const tmp = fs.mkdtempSync(path.join(work, 't1302-'));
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
const kamiText = k => { try { return fs.readFileSync(path.join(storeDir, 'shigoto', k), 'utf8'); } catch (e) { return ''; } };
let nf = 0; const smallFile = text => { const p = path.join(tmp, 'small-' + (++nf) + '.md'); fs.writeFileSync(p, text); return p; };
const iruru = (w, name, text) => { putKami(name, text || ('# ' + name + '\n- 触る：f-' + w + '\n')); return K.ireruKami(st, w, 0, { kami: name }); };
const shigotoN = () => fs.readdirSync(path.join(storeDir, 'shigoto')).filter(n => /\.md$/.test(n)).length;

function partA(stepMin) {
  const S = stepMin * 60; let t = T0; setNow(t);
  const adv = (m) => { t += (m == null ? S : m * 60); setNow(t); };
  console.log('--- A step ' + stepMin + ' min');
  // A1 every job is split when taken (a small one too)
  say(iruru('9401', 'w9401-chiisai.md').ireta === '9401', 'A1 ireru 9401 (a small job)');
  const r1 = K.toruNa(st, 'nidaime', '9401', 'w9401-chiisai.md');
  say(r1.waku === '9401' && /必ず/.test(r1.wakeru || ''), 'A1 toru-na: the answer says split always (必ず)');
  let m = K.mite(st, 'nidaime', '9401', 'w9401-chiisai.md');
  say(m.suru === 'wakeru' && m.hajime === true && m.sanjuppun === false, 'A1 mite right after the take -> wakeru (hajime)');
  const w1 = K.wakeru(st, 'nidaime', '9401', [1, 2].map(i => smallFile('# 9401 part ' + i + '\n')), 'w9401-chiisai.md');
  let x = item('9401');
  say(w1.waketa === '9401' && w1.shu === 'toru' && w1.kami.length === 2 && !x.taken && x.kamiSumi.includes('w9401-chiisai.md'), 'A1 wakeru at the take -> 2 papers in the queue, shu toru, the mark let go');
  // A2 the runner path after the split (MARK: TOCHUU -> tochuu, then kaesu): both refused, no stray paper
  const n0 = shigotoN();
  say(!!K.tochuu(st, 'nidaime', '9401', smallFile('# rest\n'), 'w9401-chiisai.md').dame && !!K.kaesu(st, 'nidaime', '9401', 'w9401-chiisai.md').dame && shigotoN() === n0, 'A2 after the split the runner\'s tochuu / kaesu do nothing (no stray paper)');
  // A3 a split paper: not split again right away; after 30 min held the rest is split
  const p1 = K.toruNa(st, 'ichidai', '9401', w1.kami[0]);
  say(p1.wake && p1.kami === w1.kami[0], 'A3 ichidai takes the piece ' + w1.kami[0]);
  m = K.mite(st, 'ichidai', '9401', w1.kami[0]);
  say(m.suru === 'tsuzukeru' && m.hajime === false && m.tsugiFun === 30, 'A3 mite on a piece just taken -> tsuzukeru (next look in 30 min)');
  say(!!K.wakeru(st, 'ichidai', '9401', [1, 2].map(i => smallFile('# again ' + i + '\n')), w1.kami[0]).mouWaketa, 'A3 splitting the piece right away is refused (mouWaketa)');
  adv(29); m = K.mite(st, 'ichidai', '9401', w1.kami[0]);
  say(m.suru === 'tsuzukeru' && m.tsugiFun === 1, 'A3 at 29 min: still tsuzukeru');
  adv(stepMin - 29); m = K.mite(st, 'ichidai', '9401', w1.kami[0]);
  say(m.suru === 'wakeru' && m.sanjuppun === true && m.motsuFun === stepMin, 'A3 at ' + stepMin + ' min: mite -> wakeru (sanjuppun)');
  const w2 = K.wakeru(st, 'ichidai', '9401', [1, 2, 3].map(i => smallFile('# 9401 rest ' + i + '\n')), w1.kami[0]);
  x = item('9401');
  say(w2.waketa && w2.shu === '30' && w2.kami.every(k => /^w9401-chiisai-wake-[0-9]+\.md$/.test(k)) && x.kamiSumi.includes(w1.kami[0]) && !(x.hashiru || []).length, 'A3 the rest goes back as 3 papers (shu 30, the same row of names: ' + w2.kami.join(',') + ')');
  // A4 a paper that can not be split: the reason, then a look every 30 min, the reasons counted
  iruru('9402', 'w9402-hitotsu.md'); K.toruNa(st, 'ichidai', '9402', 'w9402-hitotsu.md');
  say(!!K.wakenai(st, 'ichidai', '9402', 'w9402-hitotsu.md', '').dame, 'A4 wakenai with no reason -> refused');
  say(!!K.wakenai(st, 'nidaime', '9402', 'w9402-hitotsu.md', 'x').dame && !!K.mite(st, 'nidaime', '9402', 'w9402-hitotsu.md').nai, 'A4 wakenai / mite by the machine that does not hold it -> refused / nai');
  let wn = K.wakenai(st, 'ichidai', '9402', 'w9402-hitotsu.md', '一つのファイルの一続きの直し');
  say(wn.shu === 'toru' && wn.kazu === 1, 'A4 the reason at the take is written (shu toru, count 1)');
  m = K.mite(st, 'ichidai', '9402', 'w9402-hitotsu.md');
  say(m.suru === 'tsuzukeru' && m.tsugiFun === 30, 'A4 after the reason: tsuzukeru, next look in 30 min');
  let looks = 0;
  for (let i = 0; i < Math.ceil(120 / stepMin); i++) {
    adv(); m = K.mite(st, 'ichidai', '9402', 'w9402-hitotsu.md');
    if (m.suru === 'wakeru' && m.sanjuppun) { looks++; K.wakenai(st, 'ichidai', '9402', 'w9402-hitotsu.md', 'まだ一続き（' + i + '）'); }
  }
  x = item('9402');
  say(looks === Math.ceil(120 / stepMin) && x.wakenai.length === 1 + looks && x.wakenai.slice(1).every(r => r.shu === '30'), 'A4 over 2 hours: looked ' + looks + ' times (each ' + stepMin + ' min), reasons counted ' + x.wakenai.length);
  const w3 = K.wakeru(st, 'ichidai', '9402', [1, 2].map(i => smallFile('# 9402 rest ' + i + '\n')), 'w9402-hitotsu.md');
  say(w3.waketa && w3.shu === '30', 'A4 when the rest can be split after all: split (shu 30)');
  // A5 the pieces of the rest are taken one by one by both machines, no double take, all done -> one job done
  adv(1);
  const all = item('9401').kami.filter(k => !item('9401').kamiSumi.includes(k));
  const a = K.toruNa(st, 'nidaime', '9401', all[0]);
  say(!!K.toruNa(st, 'ichidai', '9401', all[0]).hoka, 'A5 the same paper by the other machine -> hoka (no double take)');
  for (const k of all) { const who = k === all[0] ? 'nidaime' : 'ichidai'; if (k !== all[0]) K.toruNa(st, who, '9401', k); K.sumi(st, who, '9401', k); }
  x = item('9401');
  say(a.kami === all[0] && !!x.sumi && x.kami.every(k => x.kamiSumi.includes(k)), 'A5 every paper done -> frame 9401 done as one job (papers ' + x.kami.length + ')');
  // A6 a whole frame taken by toru (no paper name) is split as before (w1300), the reason at the take, refusals
  iruru('9403', 'w9403-oki.md'); const t3 = K.toruNa(st, 'nidaime', '9403');
  say(t3.waku === '9403' && /必ず/.test(t3.wakeru || ''), 'A6 toru-na of a whole frame (no paper name): the answer says split always');
  say(!!K.wakeru(st, 'ichidai', '9403', [1, 2].map(i => smallFile('# z' + i + '\n')), '').dame, 'A6 split a frame of the other machine -> refused');
  say(!!K.wakeru(st, 'nidaime', '9403', [smallFile('# one\n')], '').dame, 'A6 split into one paper -> refused');
  say(K.wakeru(st, 'nidaime', '9403', [1, 2].map(i => smallFile('# z' + i + '\n')), '').shu === 'toru', 'A6 the whole frame split (shu toru)');
  // A7 no paper was split again at its take (every split of a -wake- paper is a 30-min one)
  const kai = narabi().items.flatMap(y => y.wakeKai || []);
  say(kai.length === 4 && kai.every(r => r.shu === '30' || !r.moto.some(k => /-wake-/.test(k))), 'A7 splits ' + kai.length + ': no split paper was split at its take (' + kai.map(r => r.shu).join(',') + ')');
  console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')');
}

// ---- S: the same 10 jobs, 8 workers, a tick = 1 minute ----
const JOBS = [[15, 1], [25, 1], [40, 1], [50, 0], [70, 1], [90, 1], [120, 1], [150, 0], [200, 1], [240, 1]];   // [minutes of work, can be split]
const paperText = (title, min, can, file) => '# ' + title + '\n- 仕事：' + min + '\n- 分けられる：' + (can ? 'はい' : 'いいえ') + '\n- 触る：' + file + '\n';
const readJob = t => ({ min: Number((/仕事：([0-9]+)/.exec(t) || [])[1]) || 0, can: /分けられる：はい/.test(t) });
function pickFor(who) {   // as the runner: the free papers in queue order (toru-na <frame> --kami <paper>)
  for (const x of K.juni(narabi().items)) {
    if (x.sumi || x.temachi) continue;
    const ks = x.wake && !x.taken ? K.wakeAki(x) : (!x.taken ? (x.kami || []).filter(k => !(x.kamiSumi || []).includes(k)) : []);
    for (const k of ks) { const r = K.toruNa(st, who, x.waku, k); if (r.waku && r.kami === k && !r.tsuzuki) return { waku: x.waku, kami: k }; }
  }
  return null;
}
function partS(form) {
  console.log('--- S form ' + form + ' (' + JOBS.length + ' jobs, 8 workers: ichidai 4 / nidaime 4, a tick = 1 min)');
  let t = T0; setNow(t);
  JOBS.forEach(([min, can], i) => { const w = String(9501 + i); iruru(w, 'w' + w + '-j.md', paperText('job ' + w, min, can, 'f-' + w + '-0')); });
  const W = []; for (let i = 0; i < 8; i++) W.push({ who: i % 2 ? 'nidaime' : 'ichidai', id: i, h: null });
  const holds = [], ev = [], busy = []; let nfile = 0, dbl = 0;
  const split = (wk, now, shu) => {
    const h = wk.h, k = Math.min(4, Math.max(2, Math.ceil(h.rest / 15))), each = Math.ceil(h.rest / k);
    const ps = []; for (let i = 0; i < k; i++) ps.push(smallFile(paperText('piece of ' + h.waku, i < k - 1 ? each : h.rest - each * (k - 1), h.can, 'f-' + h.waku + '-' + (++nfile))));
    const r = K.wakeru(st, wk.who, h.waku, ps, h.kami);
    if (!r.waketa) { ev.push({ t: now, e: 'wakeruDame', why: r.why }); return false; }
    ev.push({ t: now, e: 'wakeru', shu: r.shu }); holds.push(now - h.t0); wk.h = null; return true;
  };
  const decide = (wk, now) => {   // after: split when mite says so; a reason when it can not be split
    const m = K.mite(st, wk.who, wk.h.waku, wk.h.kami);
    if (m.suru !== 'wakeru') return;
    if (m.sanjuppun) ev.push({ t: now, e: 'miru' });
    if (wk.h.can && wk.h.rest >= 10 && split(wk, now)) return;
    const r = K.wakenai(st, wk.who, wk.h.waku, wk.h.kami, wk.h.can ? '残りが10分より小さい' : '一つのファイルの一続きの直し');
    ev.push({ t: now, e: 'wakenai', shu: r.shu });
  };
  let end = null;
  for (let tick = 0; tick <= 900; tick++) {
    t = T0 + tick * 60; setNow(t); K.nobasu(st, 'ichidai'); K.nobasu(st, 'nidaime');
    for (const wk of W) {
      if (wk.h) {
        wk.h.rest -= 1;
        if (wk.h.rest <= 0) { const s = K.sumi(st, wk.who, wk.h.waku, wk.h.kami); if (s.dame) ev.push({ t: tick, e: 'sumiDame' }); holds.push(tick - wk.h.t0); wk.h = null; }
        else if (form === 'ato') decide(wk, tick);
      }
    }
    for (const wk of W) {
      if (wk.h) continue;
      const p = pickFor(wk.who); if (!p) continue;
      const j = readJob(kamiText(p.kami));
      wk.h = { waku: p.waku, kami: p.kami, rest: j.min, can: j.can, t0: tick };
      if (W.some(o => o !== wk && o.h && o.h.kami === p.kami)) dbl++;
      if (form === 'ato') decide(wk, tick);
      else if (!/-wake-/.test(p.kami) && j.min >= 40 && j.can) split(wk, tick);   // w1300 form: a big job split once at the take
    }
    busy.push(W.filter(w => w.h).length);
    if (narabi().items.every(x => x.sumi)) { end = tick; break; }
  }
  const its = narabi().items, kai = its.flatMap(x => x.wakeKai || []);
  const upto = lim => ({ wakeru30: ev.filter(e => e.t <= lim && e.e === 'wakeru' && e.shu === '30').length, miru: ev.filter(e => e.t <= lim && e.e === 'miru').length, wakenai: ev.filter(e => e.t <= lim && e.e === 'wakenai').length });
  const b = busy.slice(0, (end == null ? busy.length : end + 1));
  const res = {
    form, allDone: end != null, doneAt: end, over30: holds.filter(h => h > 30).length, holds: holds.length, longest: Math.max(...holds),
    wakeruToru: ev.filter(e => e.e === 'wakeru' && (e.shu || 'toru') === 'toru').length, wakeru30: ev.filter(e => e.e === 'wakeru' && e.shu === '30').length,
    miru: ev.filter(e => e.e === 'miru').length, wakenai: its.reduce((n, x) => n + (x.wakenai || []).length, 0),
    wakenaiToru: its.reduce((n, x) => n + (x.wakenai || []).filter(r => r.shu === 'toru').length, 0), wakenai30: its.reduce((n, x) => n + (x.wakenai || []).filter(r => r.shu === '30').length, 0),
    resplitAtTake: kai.filter(r => r.shu === 'toru' && r.moto.some(k => /-wake-/.test(k))).length, doubleTakes: dbl,
    dame: ev.filter(e => /Dame/.test(e.e)).length, maxAtOnce: Math.max(...b), meanAtOnce: Number((b.reduce((s, v) => s + v, 0) / b.length).toFixed(2)),
    at30: upto(30), at60: upto(60), at120: upto(120),
  };
  console.log('RESULT ' + JSON.stringify(res));
  say(res.allDone, 'S every job done (at ' + res.doneAt + ' min)');
  say(res.doubleTakes === 0 && res.dame === 0, 'S no double take, no refused sumi / wakeru');
  say(res.resplitAtTake === 0, 'S no split paper split again at its take');
  say(its.every(x => !x.sumi || x.kami.every(k => x.kamiSumi.includes(k))), 'S no paper left in a done frame');
  if (form === 'ato') {
    const can = holds.length;   // a hold over 30 min is only a job with a reason (can not be split), looked at every 30 min
    say(res.wakeru30 > 0 && res.miru > 0, 'S the rest was split at 30 min (' + res.wakeru30 + ') and looked at (' + res.miru + ')');
    say(res.wakenai30 > 0 && res.wakenai30 <= res.miru, 'S reasons at the 30-min looks counted (' + res.wakenai30 + ')');
    say(can > 0, 'S holds counted (' + can + ')');
  }
  console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')');
}

// ---- B: 12 worker processes at once (ichidai 6 / nidaime 6), the clock = T0 + real ms / MSPM minutes ----
function partB(kai) {
  console.log('--- B round ' + kai);
  [[15, 1], [25, 1], [40, 1], [50, 0], [70, 1], [90, 1], [20, 1], [60, 0], [45, 1], [35, 1], [200, 1], [240, 1]].forEach(([min, can], i) => { const w = String(9601 + i); iruru(w, 'w' + w + '-j.md', paperText('job ' + w, min, can, 'f-' + w + '-0')); });
  const start = Date.now() + 1500, logF = path.join(tmp, 'log.jsonl'); fs.writeFileSync(logF, '');
  const ps = [];
  for (let i = 0; i < 12; i++) {
    const who = (i + kai) % 2 ? 'nidaime' : 'ichidai';
    ps.push(cp.spawn(process.execPath, [path.join(__dirname, 'worker1305b.js'), path.join(bin, 'kakari.js'), storeDir, who, logF, tmp, String(start), String(i)],
      { env: Object.assign({}, process.env, { KAKARI_IKI_MAI_S: '0' }), stdio: 'ignore', windowsHide: true }));
  }
  const byes = () => fs.readFileSync(logF, 'utf8').split('\n').filter(l => /"ev":"bye"/.test(l)).length;   // (this loop blocks the event loop: exitCode is not seen, the workers say bye)
  const alive = () => 12 - byes();
  const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  const lim = Date.now() + (Number(process.env.T1305_LIM) || 24000); while (alive() && Date.now() < lim) sleep(200);
  const left = alive(); ps.forEach(p => { try { p.kill(); } catch (e) { } });
  const L = fs.readFileSync(logF, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  for (const e of L.filter(e => e.ev === 'crash')) console.log('CRASH ' + e.who + ' ' + e.id + ' ' + e.e);
  const its = narabi().items;
  // double take: two workers holding the same paper at once (take..release intervals overlap)
  const iv = {}; for (const e of L) { if (e.ev === 'take') (iv[e.kami] = iv[e.kami] || []).push({ id: e.id, a: e.t, b: Infinity }); if (e.ev === 'end') { const r = (iv[e.kami] || []).find(z => z.id === e.id && z.b === Infinity); if (r) r.b = e.t; } }
  let dbl = 0; for (const k in iv) { const a = iv[k]; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i].a < a[j].b && a[j].a < a[i].b) dbl++; }
  const files = {}; for (const e of L.filter(e => e.ev === 'take')) (files[e.file] = files[e.file] || new Set()).add(e.kami);
  const kaiAll = its.flatMap(x => x.wakeKai || []);
  say(left === 0, 'B every worker ended by itself (left ' + left + ')');
  say(its.every(x => x.sumi), 'B all ' + its.length + ' frames done as one job each: ' + its.filter(x => x.sumi).length + '/' + its.length);
  say(its.every(x => x.kami.every(k => x.kamiSumi.includes(k))), 'B no paper left (every paper of a done frame is done)');
  say(dbl === 0, 'B double takes 0 (got ' + dbl + ')');
  say(Object.values(files).every(s => s.size === 1), 'B one file, one paper (the same file by two papers 0)');
  say(kaiAll.filter(r => r.shu === 'toru' && r.moto.some(k => /-wake-/.test(k))).length === 0, 'B no split paper split again at its take');
  say(kaiAll.some(r => r.shu === '30') && kaiAll.some(r => r.shu === 'toru'), 'B both kinds of split happened');
  const by = w => L.filter(e => e.ev === 'end' && e.how === 'sumi' && e.who === w).length;
  console.log('INFO splits at take ' + kaiAll.filter(r => r.shu === 'toru').length + ' / at 30 min ' + kaiAll.filter(r => r.shu === '30').length +
    ' / reasons ' + its.reduce((n, x) => n + (x.wakenai || []).length, 0) + ' / papers done by ichidai ' + by('ichidai') + ' nidaime ' + by('nidaime') +
    ' / refused takes (hoka) ' + L.filter(e => e.ev === 'hoka').length);
  console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')');
}

if (part === 'A') partA(Number(argOf('--step')) || 30);
else if (part === 'S') partS(argOf('--form') || 'ato');
else if (part === 'B') partB(Number(argOf('--kai')) || 1);
console.log('kakari.js: ' + KJ0);
