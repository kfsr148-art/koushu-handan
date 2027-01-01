#!/usr/bin/env node
// tameshi1300.js - the test of paper w1300-kowake (copies only: the queue is a local store KAKARI_STORE under the scratch dir,
//   the clock is KAKARI_NOW. The real queue (koushu-state nidaime narabi/), gh, ntfy and the real restart are not touched.)
//   Usage: node tameshi1300.js <kakari.js> <tebanasu.js> --part A --step 30|60|120
//          node tameshi1300.js <kakari.js> <tebanasu.js> --part B --kai 1|2        (12 workers at once: ichidai 6 / nidaime 6)
//          node tameshi1300.js <kakari.js> <tebanasu.js> --part M --form mae|ato  (the same big job before / after the split)
//   --work <dir>: where the temp store goes (default: %TEMP%).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const KJ0 = path.resolve(argv[0]), TB0 = path.resolve(argv[1]);
const part = argOf('--part') || 'A';
const work = path.resolve(argOf('--work') || os.tmpdir());
const tmp = fs.mkdtempSync(path.join(work, 't1300-'));
const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
fs.copyFileSync(KJ0, path.join(bin, 'kakari.js')); fs.copyFileSync(TB0, path.join(bin, 'tebanasu.js'));
const storeDir = path.join(tmp, 'store');
for (const d of ['narabi', 'shigoto', 'kekka', 'temachi', '_main']) fs.mkdirSync(path.join(storeDir, d), { recursive: true });
process.env.KAKARI_STORE = storeDir; process.env.KAKARI_SAIYUSEN_DIR = tmp; process.env.KAKARI_FREE_MB = '8000';
process.env.KAKARI_IKI_MAI_S = '0'; process.env.KAKARI_HOME = tmp; process.env.KAKARI_NOFETCH = '1';
const K = require(path.join(bin, 'kakari.js')), st = K.dirStore(storeDir);
let T0 = 1800000000; const setNow = t => { process.env.KAKARI_NOW = String(t); };
let ok = 0, ng = 0; const say = (c, m) => { if (c) ok++; else ng++; console.log((c ? 'OK   ' : 'NG   ') + m); };
const narabi = () => JSON.parse(st.get('narabi/narabi.json').text);
const item = w => narabi().items.find(x => x.waku === String(w));
const putKami = (name, text) => fs.writeFileSync(path.join(storeDir, 'shigoto', name), text);
const smallFile = (name, text) => { const p = path.join(tmp, 'small-' + name); fs.writeFileSync(p, text); return p; };
const iruru = (w, name, tier) => { putKami(name, '# ' + name + '\n- 触る：f-' + w + '\n'); return K.ireruKami(st, w, tier || 0, { kami: name }); };
const tebanasu = (who, t) => {
  fs.mkdirSync(path.join(tmp, 'root-' + who + '-' + t), { recursive: true });
  const r = cp.spawnSync(process.execPath, [path.join(bin, 'tebanasu.js')], { encoding: 'utf8', timeout: 30000, windowsHide: true,
    env: Object.assign({}, process.env, { KAKARI_ME: who, TEBANASU_ROOT: path.join(tmp, 'root-' + who + '-' + t), TEBANASU_NOW: String(t), TEBANASU_BOOT: String(t - 30) }) });
  try { return JSON.parse(String(r.stdout).trim().split(/\r?\n/).pop()); } catch (e) { return { raw: r.stdout + r.stderr }; }
};
// the restart path of jibun-saiki.ps1 (its node lines as they are: only frames whose mark is this machine's)
const saikiMichi = (who, t) => {
  const d = narabi(), hs = d.items.filter(x => x.taken && x.taken.by === who && !x.sumi);
  for (const x of hs) { x.taken = null; if (x.hashiru) x.hashiru = []; }
  const g = st.get('narabi/narabi.json'); st.put('narabi/narabi.json', JSON.stringify(d, null, 1) + '\n', g.sha); return hs.map(x => x.waku);
};

function partA(stepMin) {
  const S = stepMin * 60; let t = T0; setNow(t);
  const adv = () => { t += S; setNow(t); };
  console.log('--- A step ' + stepMin + ' min');
  // A1 take a big frame, split it in the first move
  say(iruru('9101', 'w9101-oki.md').ireta === '9101', 'A1 ireru 9101');
  const r1 = K.toru(st, 'ichidai');
  say(r1.waku === '9101' && !!r1.wakeru, 'A1 ichidai toru 9101 (the split hint is in the answer)');
  const sp = [1, 2, 3, 4].map(i => smallFile('9101-' + i, '# part ' + i + '\n- 触る：f-9101-' + i + '\n'));
  const w1 = K.wakeru(st, 'ichidai', '9101', sp, '');
  say(w1.waketa === '9101' && w1.kami.length === 4 && w1.aki === 4, 'A1 wakeru -> 4 small papers in the queue: ' + (w1.kami || []).join(','));
  let x = item('9101');
  say(!x.taken && x.kamiSumi.includes('w9101-oki.md') && !x.sumi, 'A1 the mark is let go, the big paper stands done (kamiSumi), the frame is not done');
  // A2 no second split, both machines take the small papers
  say(!!K.wakeru(st, 'ichidai', '9101', sp.slice(0, 2), '').mouWaketa, 'A2 a second split is refused (mouWaketa)');
  const n1 = K.toruNa(st, 'nidaime', '9101', w1.kami[0]);
  say(n1.waku === '9101' && n1.wake, 'A2 nidaime toru-na ' + w1.kami[0]);
  say(!!K.toruNa(st, 'ichidai', '9101', w1.kami[0]).hoka, 'A2 ichidai toru-na the same paper -> hoka (no double take)');
  const i1 = K.toru(st, 'ichidai');
  say(i1.waku === '9101' && i1.kami === w1.kami[1], 'A2 ichidai toru -> the next free paper ' + i1.kami);
  const n2 = K.toru(st, 'nidaime');
  say(n2.kami === w1.kami[2], 'A2 nidaime toru -> ' + n2.kami);
  adv();
  // A3 sumi / tochuu on the split papers
  let s = K.sumi(st, 'nidaime', '9101', w1.kami[0]);
  say(s.kamiSumi === w1.kami[0] && s.sumi === false, 'A3 nidaime sumi ' + w1.kami[0] + ' -> the frame not done yet');
  say(!!K.sumi(st, 'nidaime', '9101', w1.kami[1]).dame, 'A3 nidaime sumi a paper ichidai runs -> refused');
  const rest = smallFile('rest', '# rest of part 2\n');
  const tc = K.tochuu(st, 'ichidai', '9101', rest, w1.kami[1]);
  x = item('9101');
  say(tc.kaeshita === '9101' && !x.temachi && x.kami.includes(tc.kami) && x.kamiSumi.includes(w1.kami[1]), 'A3 ichidai tochuu ' + w1.kami[1] + ' -> rest ' + tc.kami + ' in the queue');
  say(!/-wake-[0-9]+-wake-/.test(tc.kami), 'A3 the rest paper is not a new split');
  adv();
  // everyone takes until nothing is left
  let guard = 0;
  for (;;) {
    let took = 0;
    for (const who of ['ichidai', 'nidaime']) { const r = K.toru(st, who); if (r.kami && r.waku === '9101') { took++; K.sumi(st, who, '9101', r.kami); } }
    s = K.sumi(st, 'nidaime', '9101', w1.kami[2]);
    if (!took || ++guard > 20) break;
  }
  x = item('9101');
  say(!!x.sumi && x.kami.every(k => x.kamiSumi.includes(k)) && !(x.hashiru || []).length, 'A3 every paper done -> frame 9101 done as one job (papers ' + x.kami.length + ')');
  say(x.kami.filter(k => /-wake-/.test(k)).length === 5 && !x.kami.some(k => /-wake-[0-9]+-.*-wake-/.test(k)), 'A3 no paper was split again (4 small + 1 rest)');
  // A4 let go at the restart: tebanasu.js (after the boot) and the restart path of jibun-saiki.ps1
  adv(); iruru('9102', 'w9102-oki.md'); K.toruNa(st, 'nidaime', '9102');
  const w2 = K.wakeru(st, 'nidaime', '9102', [1, 2, 3].map(i => smallFile('9102-' + i, '# p' + i + '\n')), '');
  K.toruNa(st, 'nidaime', '9102', w2.kami[0]); K.toruNa(st, 'ichidai', '9102', w2.kami[1]);
  const sk = saikiMichi('ichidai', t);
  x = item('9102');
  say(sk.length === 0 && x.hashiru.length === 2, 'A4 the restart path (jibun-saiki.ps1 lines) does not touch the split frame (the other machine keeps its paper)');
  adv(); const tb = tebanasu('ichidai', t);
  x = item('9102');
  say(tb.tebanashita && x.hashiru.length === 1 && x.hashiru[0].by === 'nidaime', 'A4 tebanasu.js ichidai lets go only its own paper (' + JSON.stringify(tb.res && tb.res.narabi) + ')');
  say(K.toruNa(st, 'nidaime', '9102', w2.kami[1]).wake === true, 'A4 nidaime takes the let-go paper ' + w2.kami[1]);
  say(!!K.sumi(st, 'ichidai', '9102', w2.kami[1]).dame, 'A4 the late answer of ichidai is refused (the paper is nidaime\'s now)');
  // A5 the dead mark (ikikire): ichidai holds a paper and stops living
  adv(); K.toruNa(st, 'ichidai', '9102', w2.kami[2]);
  t += 61 * 60; setNow(t);
  const hz = K.toru(st, 'nidaime');
  // (with a step of 30 min or more, nidaime's own marks were let go by ichidai before: nidaime may take another free paper first)
  const hz2 = hz.kami === w2.kami[2] ? hz : K.toruNa(st, 'nidaime', '9102', w2.kami[2]);
  say((hz.hazushita || []).some(h => h.waku === '9102' && (h.kami || []).includes(w2.kami[2])) && hz2.kami === w2.kami[2] && hz2.wake, 'A5 nidaime lets go the dead paper of ichidai and takes it');
  for (const k of w2.kami) K.sumi(st, 'nidaime', '9102', k);
  say(!!item('9102').sumi, 'A5 frame 9102 done');
  // A6 tiers (dan): a split frame on 優先 goes before ふつう; the box (hako) leaves a split frame the other machine runs
  adv(); iruru('9103', 'w9103-oki.md', 0); iruru('9104', 'w9104-oki.md', 2);
  const t4 = K.toru(st, 'ichidai');
  say(t4.waku === '9104', 'A6 優先 first');
  const w4 = K.wakeru(st, 'ichidai', '9104', [1, 2].map(i => smallFile('9104-' + i, '# p' + i + '\n')), '');
  const a1 = K.toru(st, 'nidaime'), a2 = K.toru(st, 'ichidai'), a3 = K.toru(st, 'nidaime');
  say(a1.kami === w4.kami[0] && a2.kami === w4.kami[1] && a3.waku === '9103', 'A6 the split papers of 優先 are taken before the ふつう frame');
  fs.writeFileSync(path.join(storeDir, '_main', 'state.json'), JSON.stringify({ panelView: { stall: { rows: [{ no: 9104 }] } } }));
  const tm = K.toru(st, 'ichidai');
  say(!(tm.tomari || []).includes('9104') && !!item('9104'), 'A6 stalled but nidaime runs a paper: ichidai does not drop it into the box');
  fs.writeFileSync(path.join(storeDir, '_main', 'state.json'), JSON.stringify({ panelView: { stall: { rows: [] } } }));
  K.sumi(st, 'nidaime', '9104', w4.kami[0]); K.sumi(st, 'ichidai', '9104', w4.kami[1]); K.sumi(st, 'nidaime', '9103');
  say(!!item('9104').sumi && !!item('9103').sumi, 'A6 both done');
  // A7 temachi counts per split paper
  adv(); iruru('9105', 'w9105-oki.md'); K.toruNa(st, 'ichidai', '9105');
  const w5 = K.wakeru(st, 'ichidai', '9105', [1, 2, 3].map(i => smallFile('9105-' + i, '# p' + i + '\n')), '');
  for (const k of w5.kami) { const r = K.toruNa(st, 'nidaime', '9105', k); K.tochuu(st, 'nidaime', '9105', rest, k); }
  x = item('9105');
  say(!x.temachi, 'A7 three papers half done once each -> not temachi');
  let last = x.kami.filter(k => /tsuzuki/.test(k))[0], tr = null;
  for (let i = 0; i < 2; i++) { K.toruNa(st, 'ichidai', '9105', last); tr = K.tochuu(st, 'ichidai', '9105', rest, last); last = tr.kami; }
  say(!!item('9105').temachi && tr.dir === 'temachi', 'A7 one paper half done three times -> temachi (as w1175)');
  // A8 refusals
  iruru('9106', 'w9106-oki.md'); K.toruNa(st, 'nidaime', '9106');
  say(!!K.wakeru(st, 'ichidai', '9106', sp, '').dame, 'A8 split a frame of the other machine -> refused');
  say(!!K.wakeru(st, 'nidaime', '9106', sp.slice(0, 1), '').dame, 'A8 split into one paper -> refused');
  console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')');
}

// B: 12 workers at once (ichidai 6 / nidaime 6), two machines mixed, split / give back / take / done; one machine restarted midway
async function partB(kai) {
  console.log('--- B round ' + kai);
  process.env.KAKARI_IKI_MAI_S = '60';   // as the real machines (an idle toru does not write the queue each time)
  const N = 8;
  for (let i = 0; i < N; i++) {
    const w = String(9200 + i), big = i % 2 === 0;
    putKami('w' + w + '-oki.md', '# ' + w + '\n' + (big ? 'OOKI: 4\n' : '') + '- 触る：f-' + w + '\n');
    K.ireruKami(st, w, i === 7 ? 2 : 0, { kami: 'w' + w + '-oki.md' });
  }
  const logDir = path.join(tmp, 'logs'); fs.mkdirSync(logDir);
  const wj = path.join(__dirname, 'worker1300.js');
  const flagF = path.join(tmp, 'shinu.txt'); fs.writeFileSync(flagF, '0');
  const spawnW = (who, n, fl) => cp.spawn(process.execPath, [wj, path.join(bin, 'kakari.js'), storeDir, who, path.join(logDir, who + '-' + n + '.log'), tmp, fl || ''], { env: process.env, stdio: 'ignore', windowsHide: true });
  const kids = [];
  const victim = kai === 1 ? 'nidaime' : 'ichidai';
  for (let n = 0; n < 6; n++) for (const who of ['ichidai', 'nidaime']) kids.push({ who, n, p: spawnW(who, n, who === victim ? flagF : '') });
  const sleep = ms => new Promise(r => setTimeout(r, ms));   // the event loop must run to see the workers' exits
  await sleep(1200);
  // the restart: the victim's workers are killed mid paper, then tebanasu.js (after the boot), then they come back
  const letGoAt = Date.now();
  fs.writeFileSync(flagF, '1');   // the victim's workers die right after their next take (mid paper)
  const dEnd = Date.now() + 5000; while (Date.now() < dEnd && kids.some(k => k.who === victim && k.p.exitCode === null)) await sleep(50);
  // (no kill: a worker killed inside a write of the store would leave the store's lock dir of this test behind)
  const tb = tebanasu(victim, Number(process.env.KAKARI_NOW || T0) + 100);
  fs.writeFileSync(path.join(logDir, 'letgo.txt'), victim + ' ' + letGoAt + ' ' + Date.now() + '\n');
  for (let n = 0; n < 6; n++) kids.push({ who: victim, n: n + 10, p: spawnW(victim, n + 10) });
  // wait for all (each worker stops when nothing is left twice in a row and every frame is done)
  const end = Date.now() + 22000;
  const alive = k => k.p.exitCode === null && k.p.signalCode === null;
  while (Date.now() < end && kids.some(k => alive(k))) await sleep(100);
  const left = kids.filter(alive).length; for (const k of kids) if (alive(k)) k.p.kill();
  await sleep(200);
  say(left === 0, 'B every worker ended by itself (left ' + left + ')');
  // count
  const ev = [];
  for (const f of fs.readdirSync(logDir)) if (f.endsWith('.log')) for (const l of fs.readFileSync(path.join(logDir, f), 'utf8').split('\n')) if (l.trim()) { try { ev.push(Object.assign(JSON.parse(l), { wk: f })); } catch (e) { } }
  const d = narabi();
  const done = d.items.filter(x => x.sumi).length;
  say(done === N, 'B all ' + N + ' frames done as one job each: ' + done + '/' + N + ' (tebanasu ' + JSON.stringify(tb.res && tb.res.narabi) + ')');
  const bigs = d.items.filter(x => Number(x.waku) % 2 === 0);
  say(bigs.every(x => x.wake && x.wake.kami.length === 4), 'B every big frame split once into 4');
  say(!d.items.some(x => (x.kami || []).some(k => /-wake-[0-9]+.*-wake-/.test(k))), 'B no paper split again');
  say(d.items.filter(x => x.wake).every(x => !!x.sumi && (x.kami || []).every(k => (x.kamiSumi || []).includes(k)) && !(x.hashiru || []).length), 'B no split paper left (every paper of a done frame is done)');
  // double takes: a take of a paper while another worker's take of it is open (not closed by sumi/kaesu, or by the let-go of a killed worker)
  const takes = ev.filter(e => e.ev === 'take'), ends = ev.filter(e => e.ev === 'end');
  const lg = fs.readFileSync(path.join(logDir, 'letgo.txt'), 'utf8').trim().split(' '), lgAt = Number(lg[2]);
  let dbl = 0, retake = 0;
  const key = e => e.waku + '/' + (e.kami || '*');
  for (const a of takes) {
    const endA = ends.find(e => e.wk === a.wk && key(e) === key(a) && e.t >= a.t);
    const closeA = endA ? endA.t : (a.who === lg[0] && a.t <= lgAt ? lgAt : Infinity);
    for (const b of takes) if (b !== a && key(b) === key(a) && b.t > a.t && b.t < closeA) dbl++;
    if (!endA && a.who === lg[0]) retake += takes.some(b => key(b) === key(a) && b.t > lgAt) ? 1 : 0;
  }
  say(dbl === 0, 'B double takes 0 (got ' + dbl + ')');
  // the same file touched by two workers at once
  const tch = ev.filter(e => e.ev === 'touch');
  let both = 0;
  for (const a of tch) for (const b of tch) if (a !== b && a.wk !== b.wk && a.file === b.file && a.t0 < b.t1 && b.t0 < a.t1) both++;
  say(both === 0, 'B the same file by two workers at once 0 (got ' + both / 2 + ')');
  const split = ev.filter(e => e.ev === 'wakeru').length, byWho = { ichidai: 0, nidaime: 0 };
  for (const e of ends) if (e.ok) byWho[e.who]++;
  console.log('INFO splits ' + split + ' / papers done by ichidai ' + byWho.ichidai + ' nidaime ' + byWho.nidaime + ' / taken again after the let-go ' + retake + ' / killed ' + victim);
  console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')');
}

// M: the same job before / after the split, counted the same way (a sim clock: 1 step = 1 min, one part = 10 min of work)
//   3 big frames of 4 parts each + 2 small frames of 1 part; 4 workers per machine (the window + 3 helpers), 8 in all.
function partM(form) {
  console.log('--- M form ' + form);
  let t = T0; setNow(t);
  const PARTS = 4, BIG = ['9301', '9302', '9303'], SMALL = ['9304', '9305'], WORK = 10;
  for (const w of BIG) iruru(w, 'w' + w + '-oki.md');
  for (const w of SMALL) iruru(w, 'w' + w + '-oki.md');
  const workers = []; for (const who of ['ichidai', 'nidaime']) for (let i = 0; i < 4; i++) workers.push({ who, busy: null });
  let minute = 0, maxPar = 0, sumPar = 0; const doneAt = {};
  while (minute < 600) {
    for (const wk of workers) {
      if (wk.busy && wk.busy.until <= minute) {
        const b = wk.busy; wk.busy = null;
        if (b.kami) K.sumi(st, wk.who, b.waku, b.kami); else K.sumi(st, wk.who, b.waku);
      }
      if (wk.busy) continue;
      const r = K.toru(st, wk.who);
      if (!r.waku) continue;
      const big = BIG.includes(r.waku);
      if (r.kami) { wk.busy = { waku: r.waku, kami: r.kami, until: minute + WORK }; continue; }
      if (big && form === 'ato' && K.wakeru) {
        const w = K.wakeru(st, wk.who, r.waku, Array.from({ length: PARTS }, (_, i) => smallFile(r.waku + '-' + i, '# part ' + i + '\n')), '');
        if (w.waketa) { const r2 = K.toruNa(st, wk.who, r.waku, w.kami[0]); wk.busy = { waku: r.waku, kami: r2.kami, until: minute + 1 + WORK }; continue; }
      }
      wk.busy = { waku: r.waku, until: minute + (big ? PARTS * WORK : WORK) };   // before: one worker does the 4 parts in turn
    }
    const par = workers.filter(w => w.busy).length; maxPar = Math.max(maxPar, par); sumPar += par;
    const d = narabi(); for (const x of d.items) if (x.sumi && doneAt[x.waku] == null) doneAt[x.waku] = minute;
    if (d.items.every(x => x.sumi)) break;
    minute++; t += 60; setNow(t);
  }
  console.log('RESULT form ' + form + ': all done at ' + minute + ' min / at most ' + maxPar + ' at once / mean ' + (sumPar / Math.max(1, minute)).toFixed(2) + ' at once / frames ' + JSON.stringify(doneAt));
}

(async () => { try {
  if (part === 'A') partA(Number(argOf('--step')) || 30);
  else if (part === 'B') await partB(Number(argOf('--kai')) || 1);
  else if (part === 'M') partM(argOf('--form') || 'ato');
  console.log('kakari.js: ' + KJ0 + '\ntmp: ' + tmp);
} catch (e) { console.log('NG   throw ' + (e && e.stack || e)); process.exitCode = 1; }
if (ng) process.exitCode = 1; })();
