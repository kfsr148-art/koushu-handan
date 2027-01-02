#!/usr/bin/env node
// tameshi1330.js — 枠 1330 残り2：w1325-kimari-ichimai/tameshi1325.js の写し。違いは A の「mae の数」の見込みを --kimari の紙から取る所だけ（一代目は MEM_MIN 0）。
// tameshi1325.js - the test of paper w1325-kimari-a-atsume (frame 1325). Copies only: the queue is a local store
//   (KAKARI_STORE under %TEMP%), the clock is KAKARI_NOW, free memory is KAKARI_FREE_MB. The real queue, gh, ntfy,
//   the scheduled tasks and the restart are not touched.
//   Usage: node tameshi1325.js --mae <dir> --ato <dir> --kimari <kimari.json> [--part A|B|P|S|ABP]   (S: seconds of one take, before and after)
//     <dir> holds kakari.js (ato also kimari-yomu.js and hataraki-dai.ps1).
//   A (fast clock): every step is a NEW node process (= a restart: the rules are read again from the sheet).
//     The same steps at +0, +30 min, +1 h, +2 h with free memory 1000 / 1600 / 4000 MB; the other machine's alive
//     stamp goes stale; mite at 0 / 30 / 60 min; tochuu three times -> temachi. Four forms: mae (the script before),
//     ato+sheet, ato with a broken sheet, ato with no sheet. Each output is compared with mae: differences must be 0,
//     and every ato form must end every step (no stop when the sheet can not be read).
//   B (12 at once, two rounds, ichidai 6 / nidaime 6): take (toru-na), give back (kaesu), done (sumi), rest (tochuu),
//     ato+sheet and mae; double takes 0, not done 0, and the end state the same as mae.
//   P (PowerShell): hataraki-dai.ps1 Get-HatarakiDai n / yukaMB and Get-Kimari of the shigoto keys, with the sheet,
//     a broken sheet and no sheet, against the numbers written in the script before.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

if (argv[0] === 'step') {   // one step of A: node tameshi1325.js step <kakari.js> <json of the call>
  const K = require(argv[1]), c = JSON.parse(argv[2]), st = K.dirStore(process.env.KAKARI_STORE); let r;
  try {
    if (c.f === 'toruNa') r = K.toruNa(st, c.who, c.w, c.kami);
    else if (c.f === 'ima') r = K.ima(st, c.who);
    else if (c.f === 'mite') r = K.mite(st, c.who, c.w, c.kami);
    else if (c.f === 'wakenai') r = K.wakenai(st, c.who, c.w, c.kami, 'tameshi');
    else if (c.f === 'kaesu') r = K.kaesu(st, c.who, c.w, c.kami);
    else if (c.f === 'sumi') r = K.sumi(st, c.who, c.w, c.kami);
    else if (c.f === 'tochuu') r = K.tochuu(st, c.who, c.w, c.rest, c.kami);
    else if (c.f === 'kazu') r = { MEM_MIN: K.MEM_MIN, IKI_KIRE: K.IKI_KIRE, WAKE_FUN: K.WAKE_FUN, TOCHUU_MAX: K.TOCHUU_MAX };
  } catch (e) { r = { nageta: String(e && e.message || e).slice(0, 120) }; }
  console.log(JSON.stringify(r === undefined ? null : r)); process.exit(0);
}
if (argv[0] === 'hataraki') {   // one worker of B: node tameshi1325.js hataraki <kakari.js> <me> <ctl dir>
  const K = require(argv[1]), who = process.env.KAKARI_ME, sd = process.env.KAKARI_STORE, me = argv[2], ctl = argv[3];
  const tr = f => { for (let i = 0; i < 40; i++) { try { return f(); } catch (e) { if (!/JSON|EBUSY|EPERM|ENOENT|EACCES/.test(String(e && e.message))) throw e; wait(15); } } throw new Error('torn 40 times'); };
  const takes = [], dame = []; let idle = 0;
  while (!fs.existsSync(path.join(ctl, 'go'))) wait(20);
  while (idle < 8) {
    const kekka = new Set(fs.readdirSync(path.join(sd, 'kekka')));
    const names = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /\.md$/.test(n) && !kekka.has(n));
    for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
    let any = false;
    for (const n of names) {
      const w = K.wakuOfKami(n), r = tr(() => K.toruNa(K.dirStore(sd), who, w, n));
      if (!r.waku || (r.tsuzuki && !r.kami)) continue;
      any = true; const k = { n, who, t0: Date.now() }; takes.push(k);
      wait(20 + Math.floor(Math.random() * 60));
      const kaeshita = path.join(ctl, 'kaeshita-' + n);
      if (/-kaesu\.md$/.test(n) && !fs.existsSync(kaeshita)) {   // give it back once (not working on it now)
        fs.writeFileSync(kaeshita, ''); k.t1 = Date.now(); k.how = 'kaesu';
        const t = tr(() => K.kaesu(K.dirStore(sd), who, w, n)); if (t && t.dame) dame.push('kaesu ' + n + ' ' + t.why);
      } else if (/-tochuu\.md$/.test(n)) {   // MARK: TOCHUU with a rest paper
        fs.writeFileSync(path.join(sd, 'kekka', n), 'answer\n'); k.t1 = Date.now(); k.how = 'tochuu';
        const f = path.join(ctl, 'rest-' + who + '-' + me + '-' + takes.length + '.md'); fs.writeFileSync(f, '# rest of ' + n + '\n');
        const t = tr(() => K.tochuu(K.dirStore(sd), who, w, f, n)); if (t && t.dame) dame.push('tochuu ' + n + ' ' + t.why);
      } else {
        fs.writeFileSync(path.join(sd, 'kekka', n), 'answer\n'); k.t1 = Date.now(); k.how = 'sumi';
        const t = tr(() => K.sumi(K.dirStore(sd), who, w, n)); if (t && t.dame) dame.push('sumi ' + n + ' ' + t.why);
      }
      break;
    }
    idle = any ? 0 : idle + 1; wait(20 + Math.floor(Math.random() * 30));
  }
  console.log(JSON.stringify({ who, me, takes, dame })); process.exit(0);
}

const MAE = path.resolve(argOf('--mae') || ''), ATO = path.resolve(argOf('--ato') || ''), KIMARI = path.resolve(argOf('--kimari') || ''), PART = argOf('--part') || 'ABP';
const T0 = Math.floor(Date.UTC(2027, 0, 2, 3, 0) / 1000), MIN = 60;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1325-'));
const KOWARETA = path.join(tmp, 'kimari-kowareta.json'); fs.writeFileSync(KOWARETA, '{ "v": 1, "kimari": { kowareta');
const NASHI = path.join(tmp, 'kimari-nai.json');
let bad = 0, okN = 0; const say = (ok, s) => { if (!ok) bad++; else okN++; console.log((ok ? 'OK   ' : 'FAIL ') + s); };
const home = path.join(tmp, 'ie'); fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
const FORMS = [['mae', path.join(MAE, 'kakari.js'), NASHI], ['ato+kami', path.join(ATO, 'kakari.js'), KIMARI], ['ato+kowareta', path.join(ATO, 'kakari.js'), KOWARETA], ['ato+nashi', path.join(ATO, 'kakari.js'), NASHI]];

function newStore(base, spec, iki) {
  const st = path.join(tmp, base);
  for (const d of ['shigoto', 'narabi', 'kekka', 'temachi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [waku, names, taken] of spec) {
    seq++;
    for (const n of names) fs.writeFileSync(path.join(st, 'shigoto', n), '# paper ' + n + '\n\n- read the notes and write a report\n');
    items.push({ waku, tier: 0, sys: 0, seq, at: T0 - 600 + seq, taken: taken || null, sumi: null, bubun: [], kami: names.slice() });
  }
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items, iki: iki || { ichidai: { at: T0 - 60 }, nidaime: { at: T0 - 60 } } }, null, 1));
  return st;
}
const envOf = (st, who, now, free, kimari) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home, KAKARI_FREE_MB: String(free), KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu'), KAKARI_NOW: String(now), KAKARI_IKI_MAI_S: '', KIMARI_JSON: kimari });
const norm = v => JSON.stringify(v, (k, x) => (k === 'at' || k === 'until' || k === 'sha') ? undefined : x);

function partA() {
  fs.mkdirSync(path.join(tmp, 'saiyu'), { recursive: true });
  const outs = {}, ms = {};
  for (const [lab, kj, kimari] of FORMS) {
    const t0 = Date.now();
    const spec = []; for (let i = 0; i < 8; i++) spec.push([String(1801 + i), ['w' + (1801 + i) + '-a.md']]);
    spec.push(['1809', ['w1809-a.md'], { by: 'ichidai', at: T0 - 60 }]);   // held by the first machine (its stamp will go stale)
    const st = newStore('A-' + lab.replace(/[^a-z]/g, ''), spec);
    const rest = path.join(tmp, 'rest-' + lab.replace(/[^a-z]/g, '') + '.md'); fs.writeFileSync(rest, '# rest\n');
    const steps = [];
    const at = (dt, free, who, c) => steps.push({ dt, free, who, c: Object.assign({ who }, c) });
    at(0, 4000, 'nidaime', { f: 'kazu' });
    for (const [dt, free] of [[0, 1000], [0, 1600], [0, 4000], [30 * MIN, 1000], [30 * MIN, 1600], [30 * MIN, 4000], [60 * MIN, 1600], [120 * MIN, 4000]]) at(dt, free, 'nidaime', { f: 'ima' });
    at(0, 1000, 'nidaime', { f: 'toruNa', w: '1801', kami: 'w1801-a.md' });     // under the memory floor (1.5 GB on the second machine)
    at(0, 1600, 'nidaime', { f: 'toruNa', w: '1801', kami: 'w1801-a.md' });     // over it
    at(0, 4000, 'nidaime', { f: 'mite', w: '1801', kami: 'w1801-a.md' });
    at(1, 4000, 'nidaime', { f: 'wakenai', w: '1801', kami: 'w1801-a.md' });   // after this, mite asks again 30 min later
    at(29 * MIN, 4000, 'nidaime', { f: 'mite', w: '1801', kami: 'w1801-a.md' });
    at(30 * MIN, 4000, 'nidaime', { f: 'mite', w: '1801', kami: 'w1801-a.md' });
    at(30 * MIN, 1000, 'nidaime', { f: 'toruNa', w: '1802', kami: 'w1802-a.md' });
    at(30 * MIN, 4000, 'nidaime', { f: 'toruNa', w: '1802', kami: 'w1802-a.md' });
    at(30 * MIN, 4000, 'nidaime', { f: 'kaesu', w: '1802', kami: 'w1802-a.md' });
    at(59 * MIN, 4000, 'nidaime', { f: 'toruNa', w: '1809', kami: 'w1809-a.md' }); // the other machine 59 min quiet: still its own
    at(61 * MIN, 4000, 'nidaime', { f: 'ima' });                                   // 61 min: its mark goes back
    at(61 * MIN, 4000, 'nidaime', { f: 'toruNa', w: '1809', kami: 'w1809-a.md' });
    at(60 * MIN, 4000, 'nidaime', { f: 'mite', w: '1801', kami: 'w1801-a.md' });
    for (let i = 0; i < 3; i++) { at((61 + i) * MIN, 4000, 'nidaime', { f: 'toruNa', w: '1803', kami: i ? 'w1803-a-tsuzuki-' + i + '.md' : 'w1803-a.md' }); at((61 + i) * MIN, 4000, 'nidaime', { f: 'tochuu', w: '1803', rest, kami: i ? 'w1803-a-tsuzuki-' + i + '.md' : 'w1803-a.md' }); }
    at(62 * MIN, 4000, 'ichidai', { f: 'ima' });
    at(62 * MIN + 29 * MIN, 4000, 'ichidai', { f: 'toruNa', w: '1801', kami: 'w1801-a.md' });   // second machine 29 min quiet: still its own
    at(120 * MIN, 4000, 'ichidai', { f: 'ima' });                                              // 2 h: back to the queue
    at(120 * MIN, 1000, 'ichidai', { f: 'toruNa', w: '1801', kami: 'w1801-a.md' });
    at(120 * MIN, 4000, 'ichidai', { f: 'toruNa', w: '1801', kami: 'w1801-a.md' });
    at(120 * MIN, 4000, 'ichidai', { f: 'sumi', w: '1801', kami: 'w1801-a.md' });
    const o = [];
    for (const s of steps) {
      const r = cp.spawnSync(process.execPath, [__filename, 'step', kj, JSON.stringify(s.c)], { encoding: 'utf8', env: envOf(st, s.who, T0 + s.dt, s.free, kimari), timeout: 20000, windowsHide: true });
      o.push({ s: s.who + ' ' + s.c.f + ' ' + (s.c.w || '') + ' +' + (s.dt / 60) + 'm ' + s.free + 'MB', ended: r.status === 0, out: String(r.stdout || '').trim() });
    }
    const q = JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
    o.push({ s: 'end state', ended: true, out: norm(q.items.map(x => ({ waku: x.waku, by: x.taken && x.taken.by, sumi: !!x.sumi, temachi: !!x.temachi, tochuu: x.tochuu && x.tochuu.n, kami: x.kami }))) });
    outs[lab] = o; ms[lab] = Date.now() - t0;
  }
  const mae = outs.mae;
  for (const lab of Object.keys(outs)) {
    const o = outs[lab]; let diff = 0, noEnd = 0;
    o.forEach((x, i) => { if (!x.ended) noEnd++; if (lab !== 'mae' && norm(JSON.parse(x.out || 'null')) !== norm(JSON.parse(mae[i].out || 'null'))) { diff++; console.log('  diff ' + lab + ' [' + x.s + ']\n    mae ' + mae[i].out.slice(0, 300) + '\n    ato ' + x.out.slice(0, 300)); } });
    say(noEnd === 0, 'A ' + lab + ': every step ended (' + o.length + ' steps, not ended ' + noEnd + ')');
    if (lab !== 'mae') say(diff === 0, 'A ' + lab + ': differences from mae = ' + diff);
    console.log('SEC A ' + lab + ': ' + (ms[lab] / 1000).toFixed(2) + ' s for ' + o.length + ' steps (' + (ms[lab] / o.length).toFixed(0) + ' ms a step)');
  }
  const k0 = JSON.parse(mae[0].out);
  console.log('  numbers (mae): ' + JSON.stringify(k0));
  // 枠 1330 残り2：見込む数は --kimari の紙（その台の値）から取る（tameshi1325 は二代目の値 1.5 GB を書き込んでいた）
  const KM = JSON.parse(fs.readFileSync(KIMARI, 'utf8')).kimari, av = n => KM[n] && KM[n].atai;
  const mk = { MEM_MIN: av('kakari.MEM_MIN_MB') * 1024 * 1024, IKI_KIRE: av('kakari.IKI_KIRE_S'), WAKE_FUN: av('kakari.WAKE_FUN'), TOCHUU_MAX: av('kakari.TOCHUU_MAX') };
  console.log('  numbers (sheet ' + path.basename(KIMARI) + '): ' + JSON.stringify(mk));
  say(k0.MEM_MIN === mk.MEM_MIN && k0.IKI_KIRE.ichidai === mk.IKI_KIRE.ichidai && k0.IKI_KIRE.nidaime === mk.IKI_KIRE.nidaime && k0.WAKE_FUN === mk.WAKE_FUN && k0.TOCHUU_MAX === mk.TOCHUU_MAX, 'A the numbers of mae are the ones on the sheet (' + (mk.MEM_MIN / 1048576) + ' MB / ' + (mk.IKI_KIRE.ichidai / 60) + ' min / ' + (mk.IKI_KIRE.nidaime / 60) + ' min / ' + mk.WAKE_FUN + ' / ' + mk.TOCHUU_MAX + ')');
  const lines = mae.map(x => x.s + ' -> ' + x.out.slice(0, 140));
  console.log('  what happened (mae = ato):\n    ' + lines.join('\n    '));
}

async function partB() {
  const sum = {};
  for (const [lab, kj, kimari] of [FORMS[1], FORMS[0]]) for (const kai of [1, 2]) {
    const t0 = Date.now();
    const spec = []; for (let i = 0; i < 24; i++) { const w = String(1901 + i), k = i % 3; spec.push([w, ['w' + w + (k === 0 ? '-a.md' : k === 1 ? '-a-kaesu.md' : '-a-tochuu.md')]]); }
    const name = 'B-' + lab.replace(/[^a-z]/g, '') + kai, sd = newStore(name, spec, { ichidai: { at: T0 }, nidaime: { at: T0 } }), ctl = path.join(tmp, 'ctl-' + name); fs.mkdirSync(ctl);
    const plan = []; for (const who of ['ichidai', 'nidaime']) for (let i = 0; i < 6; i++) plan.push([who, String(i)]);
    const kids = plan.map(([who, me]) => new Promise(done => {
      const e = envOf(sd, who, '', 4000, kimari); e.KAKARI_NOW = '';
      const c = cp.spawn(process.execPath, [__filename, 'hataraki', kj, me, ctl], { env: e, windowsHide: true });
      let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
      const to = setTimeout(() => c.kill(), 25000);
      c.on('close', () => { clearTimeout(to); try { done(JSON.parse(o.trim().split('\n').pop())); } catch (err) { done({ who, takes: [], dame: ['no answer ' + o.slice(0, 200)] }); } });
    }));
    await new Promise(r => setTimeout(r, 800)); fs.writeFileSync(path.join(ctl, 'go'), '');
    const res = await Promise.all(kids);
    const takes = [], dame = []; for (const x of res) { takes.push(...(x.takes || [])); dame.push(...(x.dame || [])); }
    const by = {}; for (const k of takes) (by[k.n] = by[k.n] || []).push(k);
    let niju = 0;
    for (const [n, ks] of Object.entries(by)) { ks.sort((p, q) => p.t0 - q.t0); for (let i = 1; i < ks.length; i++) if (ks[i].t0 < ks[i - 1].t1) { niju++; console.log('  double take ' + n + ' ' + JSON.stringify(ks)); } }
    const q = JSON.parse(fs.readFileSync(path.join(sd, 'narabi', 'narabi.json'), 'utf8'));
    const notDone = q.items.filter(x => !x.sumi).map(x => x.waku), kaesu = takes.filter(k => k.how === 'kaesu').length, toch = takes.filter(k => k.how === 'tochuu').length, sumiN = takes.filter(k => k.how === 'sumi').length;
    const s = { frames: q.items.length, notDone: notDone.length, temachi: q.items.filter(x => x.temachi).length, kaesu, tochuu: toch, sumi: sumiN, dame: dame.length };
    const sec = (Date.now() - t0) / 1000;
    say(niju === 0, 'B ' + lab + ' round ' + kai + ': double takes = ' + niju);
    say(notDone.length === 0 && dame.length === 0, 'B ' + lab + ' round ' + kai + ': ' + JSON.stringify(s) + (dame.length ? ' ' + JSON.stringify(dame.slice(0, 3)) : ''));
    console.log('SEC B ' + lab + ' round ' + kai + ': ' + sec.toFixed(2) + ' s, ' + takes.length + ' takes (' + (sec * 1000 / Math.max(1, s.sumi + s.tochuu)).toFixed(0) + ' ms a finished paper)');
    sum[lab + kai] = norm(s);
  }
  let diff = 0; for (const kai of [1, 2]) if (sum['ato+kami' + kai] !== sum['mae' + kai]) { diff++; console.log('  diff round ' + kai + ': ato ' + sum['ato+kami' + kai] + ' / mae ' + sum['mae' + kai]); }
  say(diff === 0, 'B end state ato+sheet vs mae: differences = ' + diff);
}

function partP() {
  const ps = path.join(tmp, 'p1325.ps1');
  fs.writeFileSync(ps, [
    'param([string]$Dir, [string]$Root)',
    '. (Join-Path $Dir "hataraki-dai.ps1")',
    '$d = Get-HatarakiDai $Root',
    '$o = @("n=" + $d.n, "yukaMB=" + $d.yukaMB)',
    'foreach ($k in @("TimeoutMin:60","StallMin:12","MemWaitSec:30","MinLeftSec:480","TailSec:240","RelistSec:120","CutSec:60","GhSec:240","PoolStepMs:3000","SOTO_MAX:3","RUN_MAX_MIN:70","KakariSec:90","TebanasuSec:150","IkiSec:300","YasumiSec:30","MEM_GATE_MB:600","MEM_HARD_MB:250","MEM_SLACK_MB:30","MEM_WAIT_N:3","MEM_ROUNDS:2","MEM_SLOT_MB:1000","MEM_NEXT_SEC:60")) { $a = $k.Split(":"); $o += ($a[0] + "=" + (Get-Kimari $Root ("shigoto." + $a[0]) ([int]$a[1]))) }',
    '$o -join " "'
  ].join('\r\n'));
  const before = 'n=12 yukaMB=1500 TimeoutMin=60 StallMin=12 MemWaitSec=30 MinLeftSec=480 TailSec=240 RelistSec=120 CutSec=60 GhSec=240 PoolStepMs=3000 SOTO_MAX=3 RUN_MAX_MIN=70 KakariSec=90 TebanasuSec=150 IkiSec=300 YasumiSec=30 MEM_GATE_MB=600 MEM_HARD_MB=250 MEM_SLACK_MB=30 MEM_WAIT_N=3 MEM_ROUNDS=2 MEM_SLOT_MB=1000 MEM_NEXT_SEC=60';
  for (const [lab, kimari] of [['sheet', KIMARI], ['broken sheet', KOWARETA], ['no sheet', NASHI]]) {
    const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps, '-Dir', ATO, '-Root', tmp], { encoding: 'utf8', env: Object.assign({}, process.env, { KIMARI_JSON: kimari }), timeout: 25000, windowsHide: true });
    const got = String(r.stdout || '').trim();
    say(got === before, 'P ' + lab + ': the numbers the PowerShell scripts use = the numbers written before (' + (got === before ? 'same' : got.slice(0, 200) + ' ' + String(r.stderr || '').slice(0, 200)) + ')');
  }
}

function partS() {   // the seconds one take costs, counted the same way before and after: a new process loads kakari.js and takes one paper (20 each, in turn)
  const t = { mae: [], ato: [] };
  for (let i = 0; i < 20; i++) for (const [lab, kj, kimari] of [['mae', FORMS[0][1], NASHI], ['ato', FORMS[1][1], KIMARI]]) {
    const st = newStore('S-' + lab + i, [['1990', ['w1990-a.md']]]), t0 = process.hrtime.bigint();
    cp.spawnSync(process.execPath, [__filename, 'step', kj, JSON.stringify({ f: 'toruNa', who: 'nidaime', w: '1990', kami: 'w1990-a.md' })], { encoding: 'utf8', env: envOf(st, 'nidaime', T0, 4000, kimari), timeout: 20000, windowsHide: true });
    t[lab].push(Number(process.hrtime.bigint() - t0) / 1e9);
  }
  for (const lab of ['mae', 'ato']) { const v = t[lab].slice().sort((p, q) => p - q); console.log('SEC S ' + lab + ': one take (new process + toru-na) median ' + v[10].toFixed(3) + ' s, min ' + v[0].toFixed(3) + ' s, max ' + v[19].toFixed(3) + ' s (20 takes)'); }
}

(async () => {
  if (PART.includes('S')) partS();
  if (PART.includes('A')) partA();
  if (PART.includes('P')) partP();
  if (PART.includes('B')) await partB();
  console.log('TOTAL ' + okN + ' ok / ' + bad + ' fail');
  process.exit(bad ? 1 : 0);
})();
