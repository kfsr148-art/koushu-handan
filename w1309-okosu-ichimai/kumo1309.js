#!/usr/bin/env node
// kumo1309.js - the cloud run of paper w1309-okosu-ichimai (split 2): 12 helpers at once, two rounds, on a copy queue.
//   Copies only: the queue is a local store under a temp dir (KAKARI_STORE), the clock is KAKARI_NOW, the home is KAKARI_HOME
//   = the temp dir. The real queue, gh, ntfy, push and claude -p are not touched; of idle-wake.js only retsuToreru() runs
//   (cut out of the file by kumo1309/retsu.js, its cache written 'null' before each call).
//   Each round: frame 9701 is taken and split at once into 3 papers, the first of them naming a path of a home this machine
//   does not have (~/.claude/nai-w1309/koko.js: a paper that can not be done here); then 12 frames more go on the queue and
//   12 helpers (ichidai 6 / nidaime 6) take only what retsuToreru() says can be taken, split / take / sumi over and over.
//   Seen: every paper that can be done is done, the one that can not stays (not taken, not done), no double take, no miss
//   (a paper that can be done stayed free while retsuToreru() did not name its frame).
//   node kumo1309.js                     the two rounds (--kai 1 and 2, each in its own process)
//   node kumo1309.js --kai 1|2           one round
//   --iw <idle-wake.js>    default w1309-okosu-ichimai/ato/idle-wake.js (missing -> "NG：後の字が無い", exit 1)
//   --kakari <kakari.js>   default ato/kakari.js, else ~/.claude/kakari.js, else w1306-okoshi-kotoba/kakari-ichidai.js
//   --karui                the light run for the first machine: 2 helpers, 2 frames more, under 30 s
//   --work <dir>           where the temp dirs go (default %TEMP%)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const D = __dirname, ato = path.join(D, 'ato');
const IW0 = path.resolve(argOf('--iw') || path.join(ato, 'idle-wake.js'));
const MAE = [path.join(D, 'mae', 'idle-wake.js'), path.join(D, '..', 'w1306-okoshi-kotoba', 'ato', 'idle-wake.js')].find(p => fs.existsSync(p)) || '';
const KJ0 = path.resolve(argOf('--kakari') || [path.join(ato, 'kakari.js'), path.join(os.homedir(), '.claude', 'kakari.js'), path.join(D, '..', 'w1306-okoshi-kotoba', 'kakari-ichidai.js')].find(p => fs.existsSync(p)) || '');
const karui = argv.includes('--karui');
const work = path.resolve(argOf('--work') || os.tmpdir());
const kai = argOf('--kai');
const pass = argv.filter((a, i) => ['--iw', '--kakari', '--work'].includes(a) || ['--iw', '--kakari', '--work'].includes(argv[i - 1]) || a === '--karui');

if (!fs.existsSync(IW0)) { console.log('NG：後の字が無い（' + IW0 + '）'); process.exitCode = 1; }
else if (!kai) {
  // the two rounds, each in its own process (as kumo1306.js)
  let bad = 0; const runs = ['1', '2'];
  for (const k of runs) {
    const r = cp.spawnSync(process.execPath, [__filename, '--kai', k].concat(pass), { encoding: 'utf8', timeout: 180000, windowsHide: true });
    process.stdout.write(String(r.stdout || '')); process.stderr.write(String(r.stderr || ''));
    const good = r.status === 0 && /^ALL OK/m.test(String(r.stdout || '').split(/\r?\n/).filter(Boolean).pop() || '');
    if (!good) bad++;
    console.log('== --kai ' + k + ' -> ' + (good ? 'ALL OK' : 'NG') + ' (exit ' + r.status + (r.error ? ', ' + r.error.code : '') + ')');
  }
  console.log(bad ? 'NG (' + bad + '/' + runs.length + ')' : 'ALL OK (' + runs.length + '/' + runs.length + ')');
  process.exitCode = bad ? 1 : 0;
} else {
  round(Number(kai) || 1);
}

function round(kai) {
  let ok = 0, ng = 0; const say = (c, m) => { if (c) ok++; else ng++; console.log((c ? 'OK   ' : 'NG   ') + m); };
  console.log('--- round ' + kai + (karui ? ' (light)' : '') + '\n     idle-wake.js: ' + IW0 + '\n     kakari.js: ' + KJ0);
  const tmp = fs.mkdtempSync(path.join(work, 't1309-')), bin = path.join(tmp, 'bin'), storeDir = path.join(tmp, 'store');
  fs.mkdirSync(bin);
  for (const d of ['narabi', 'shigoto', 'kekka', 'temachi', '_main']) fs.mkdirSync(path.join(storeDir, d), { recursive: true });
  fs.copyFileSync(KJ0, path.join(bin, 'kakari.js')); fs.copyFileSync(IW0, path.join(bin, 'idle-wake.js'));
  fs.mkdirSync(path.join(tmp, 'ari-w1309'), { recursive: true }); fs.writeFileSync(path.join(tmp, 'ari-w1309', 'a.txt'), 'a\n');   // a path this machine has
  Object.assign(process.env, { KAKARI_STORE: storeDir, KAKARI_SAIYUSEN_DIR: tmp, KAKARI_FREE_MB: '8000', KAKARI_IKI_MAI_S: '0', KAKARI_HOME: tmp, KAKARI_NOFETCH: '1', KAKARI_ME: 'ichidai' });
  delete process.env.IW_RETSU;
  const T0 = 1800000000; process.env.KAKARI_NOW = String(T0);
  const K = require(path.join(bin, 'kakari.js')), st = K.dirStore(storeDir);
  const narabi = () => JSON.parse(st.get('narabi/narabi.json').text), item = w => narabi().items.find(x => x.waku === String(w));
  const putKami = (name, text) => fs.writeFileSync(path.join(storeDir, 'shigoto', name), text);
  const kamiText = k => { try { return fs.readFileSync(path.join(storeDir, 'shigoto', k), 'utf8'); } catch (e) { return ''; } };
  const paper = (title, min, can, file) => '# ' + title + '\n- 仕事：' + min + '\n- 分けられる：' + (can ? 'はい' : 'いいえ') + '\n- 触る：' + file + '\n';
  let nf = 0; const small = text => { const p = path.join(tmp, 'p-' + (++nf) + '.md'); fs.writeFileSync(p, text); return p; };
  // 1. frame 9701: taken, then split at once into 3 papers; the first can not be done here
  putKami('w9701-j.md', paper('job 9701', 30, 1, 'f-9701-0'));
  say(K.ireruKami(st, '9701', 0, { kami: 'w9701-j.md' }).ireta === '9701', '1 frame 9701 is on the copy queue');
  const t1 = K.toruNa(st, 'ichidai', '9701', 'w9701-j.md'); const m1 = K.mite(st, 'ichidai', '9701', 'w9701-j.md');
  const w1 = K.wakeru(st, 'ichidai', '9701', [
    small(paper('9701 nai (a home this machine does not have)', 10, 0, '~/.claude/nai-w1309/koko.js')),
    small(paper('9701 a', 10, 0, '~/ari-w1309/a.txt')),
    small(paper('9701 b', 10, 0, 'f-9701-b'))], 'w9701-j.md');
  const pieces = w1.kami || [], naiK = pieces[0] || '';
  say(t1.waku === '9701' && m1.suru === 'wakeru' && w1.waketa === '9701' && pieces.length === 3 && kamiText(naiK).includes('nai-w1309'),
    '1 frame 9701 split into 3 papers, the first can not be done here: ' + pieces.join(','));
  // 2. retsuToreru() of the given idle-wake.js on this queue: 9701 is named (a paper that can be done is there)
  const R = require('./kumo1309/retsu.js');
  const root0 = path.join(tmp, 'root-L'); fs.mkdirSync(root0); fs.writeFileSync(path.join(root0, 'job-stack.json'), '{}');
  const L = R.load(IW0, bin).call(root0, T0);
  say(L.waku.includes('9701'), '2 retsuToreru() names frame 9701 (got [' + L.waku.join(',') + ']' + (L.why ? ' ' + L.why : '') + ')');
  if (MAE) {
    const binM = path.join(tmp, 'binM'); fs.mkdirSync(binM); fs.copyFileSync(KJ0, path.join(binM, 'kakari.js'));
    const rootM = path.join(tmp, 'root-M'); fs.mkdirSync(rootM); fs.writeFileSync(path.join(rootM, 'job-stack.json'), '{}');
    let LM; try { LM = R.load(MAE, binM).call(rootM, T0); } catch (e) { LM = { waku: ['?' + e.message] }; }
    console.log('INFO before the fix (' + MAE + '): retsuToreru() names [' + LM.waku.join(',') + '] on the same queue');
  }
  // 3. 12 frames more, 12 helpers at once
  const jobs = karui ? [[15, 1], [12, 0]] : [[15, 1], [25, 1], [40, 1], [50, 0], [70, 1], [90, 1], [20, 1], [60, 0], [45, 1], [35, 1], [200, 1], [240, 1]];
  jobs.forEach(([min, can], i) => { const w = String(9702 + i); putKami('w' + w + '-j.md', paper('job ' + w, min, can, 'f-' + w + '-0')); K.ireruKami(st, w, 0, { kami: 'w' + w + '-j.md' }); });
  const N = karui ? 2 : 12, runMs = karui ? 9000 : 21000;
  const start = Date.now() + 1500, endAt = start + runMs, logF = path.join(tmp, 'log.jsonl'); fs.writeFileSync(logF, '');
  const ps = [];
  for (let i = 0; i < N; i++) {
    const who = (i + kai) % 2 ? 'nidaime' : 'ichidai';
    ps.push(cp.spawn(process.execPath, [path.join(D, 'kumo1309', 'worker1309.js'), bin, path.join(bin, 'idle-wake.js'), storeDir, who, logF, tmp, String(start), String(i), String(endAt)],
      { env: Object.assign({}, process.env), stdio: 'ignore', windowsHide: true }));
  }
  const byes = () => fs.readFileSync(logF, 'utf8').split('\n').filter(l => /"ev":"bye"/.test(l)).length;
  const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  const lim = endAt + 3000; while (byes() < N && Date.now() < lim) sleep(200);
  const left = N - byes(); ps.forEach(p => { try { p.kill(); } catch (e) { } });
  const Lg = fs.readFileSync(logF, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  for (const e of Lg.filter(e => e.ev === 'crash' || e.ev === 'lookErr')) console.log(e.ev.toUpperCase() + ' ' + e.who + ' ' + e.id + ' ' + e.e);
  const its = narabi().items, x1 = item('9701');
  const iv = {}; for (const e of Lg) { if (e.ev === 'take') (iv[e.kami] = iv[e.kami] || []).push({ id: e.id, a: e.t, b: Infinity }); if (e.ev === 'end') { const r = (iv[e.kami] || []).find(z => z.id === e.id && z.b === Infinity); if (r) r.b = e.t; } }
  let dbl = 0; for (const k in iv) { const a = iv[k]; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i].a < a[j].b && a[j].a < a[i].b) dbl++; }
  const dekiru = k => !kamiText(k).includes('nai-w1309');
  const dekiruLeft = its.flatMap(x => (x.kami || []).filter(k => dekiru(k) && !(x.kamiSumi || []).includes(k)).map(k => x.waku + '|' + k));
  const miss = Lg.filter(e => e.ev === 'miss'), looks = Lg.filter(e => e.ev === 'look').length;
  const kaiAll = its.flatMap(x => x.wakeKai || []);
  say(left === 0, '3 every helper ended by itself (left ' + left + ')');
  say(dekiruLeft.length === 0, '3 every paper that can be done here is done (left ' + dekiruLeft.length + (dekiruLeft.length ? ': ' + dekiruLeft.slice(0, 6).join(' ') : '') + ')');
  say(its.filter(x => x.waku !== '9701').every(x => x.sumi), '3 the ' + (its.length - 1) + ' other frames are done: ' + its.filter(x => x.waku !== '9701' && x.sumi).length + '/' + (its.length - 1));
  say(!!x1 && !x1.sumi && !(x1.kamiSumi || []).includes(naiK) && !(x1.hashiru || []).some(h => h.kami === naiK), '3 the paper that can not be done stays (not done, not run, frame 9701 not done)');
  say(Lg.filter(e => e.ev === 'take' && !e.dekiru).length === 0, '3 the paper that can not be done was never taken');
  say(dbl === 0, '3 double takes of the same paper 0 (got ' + dbl + ')');
  say(miss.length === 0, '3 misses 0: no paper that can be done stayed free while retsuToreru() did not name its frame (got ' + miss.length + ' in ' + looks + ' looks)');
  if (miss.length) console.log('     first misses: ' + miss.slice(0, 3).map(e => e.vm + 'min ' + e.who + ' ' + e.kami.join(' ')).join(' / '));
  if (!karui) say(kaiAll.some(r => r.shu === '30') && kaiAll.some(r => r.shu === 'toru'), '3 both kinds of split happened (at the take / at 30 min)');
  const by = w => Lg.filter(e => e.ev === 'end' && e.how === 'sumi' && e.who === w).length;
  console.log('INFO helpers ' + N + ' / looks ' + looks + ' / takes ' + Lg.filter(e => e.ev === 'take').length + ' / splits at take ' + kaiAll.filter(r => r.shu === 'toru').length +
    ' at 30 min ' + kaiAll.filter(r => r.shu === '30').length + ' / papers done by ichidai ' + by('ichidai') + ' nidaime ' + by('nidaime') +
    ' / refused takes (hoka) ' + Lg.filter(e => e.ev === 'hoka').length + ' / reads refused (yomenai) ' + Lg.filter(e => e.ev === 'yomenai').length);
  console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')');
  process.exitCode = ng ? 1 : 0;
}
