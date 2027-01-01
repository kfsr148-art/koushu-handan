#!/usr/bin/env node
// tameshi1294.js - the test of paper w1294-surechigai (copies only: the queue is a local store KAKARI_STORE under %TEMP%,
//   homes are fake KAKARI_HOME, the clock is KAKARI_NOW. The real queue, gh, ntfy and the restart are not touched.)
//   Usage: node tameshi1294.js <kakari.js> [--part A|B|AB] [--tebanasu <tebanasu.js>]
//   w1297 (this copy, tameshi1297.js): --step 30|60|120 runs one clock step of A only; --kai 1|2 runs one round of B only
//     (so each run fits in the 30 s of a foreground call). Nothing else is changed from tameshi1294.js.
//     kakari.js and tebanasu.js are copied side by side into a temp bin/ (tebanasu.js requires ./kakari.js).
//   The calls are the ones of nidaime-shigoto.ps1 Close-Waku: toru-na <frame> --kami <paper>, then at the end of the
//   answer MARK: OWARI -> sumi <frame> --kami <paper>, MARK: TOCHUU -> tochuu <frame> --kami <rest file> --moto <paper>.
//   A paper with an answer (kekka/<paper>) is not taken again (the runner's kekka list), as on the real machines.
//   The let-go (tebanasu) comes in two forms: the restart path (nidaime-jibun-saiki.ps1, its node lines as they are)
//   and tebanasu.js (after the boot, its narabi step).
//   A (the clock moves 30 min / 1 h / 2 h between the steps):
//     S1 let go (restart path) while the paper runs, then TOCHUU -> the rest paper is in the queue, the other machine takes it, OWARI -> done
//     S2 the same with tebanasu.js, the rest done on the same machine
//     S3 let go, the other machine takes the paper again (from zero) before the answer -> the late TOCHUU is refused, nothing put,
//        the other machine's OWARI -> done (the mark is never on both)
//     S4 split frame (a, b on one machine), let go, a TOCHUU, b OWARI -> not done yet; the rest of a OWARI -> done
//     S5 let go on the 3rd half-done answer -> temachi (w1175, as before), the rest paper in temachi/
//     S6 no let-go: TOCHUU then OWARI (w1277 as before) -> done
//     S7 let go, then OWARI (one paper) -> done
//   B (12 workers at once, first 6 / second 6, two rounds): 20 frames (OWARI at once / half done once / twice / split).
//     While the workers run, a machine is restarted: its workers take nothing new (the ones running finish and answer),
//     its marks are let go, then it comes back. Round 1: the second by the restart path, then the first by tebanasu.js;
//     round 2 the other way. Counted: frames whose papers all have an answer but not done (MUDA), rest papers lost,
//     papers taken twice without a let-go between (double takes), papers taken again after their machine let go.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const kaisuu = n => { const m = /-k([0-9])(-tsuzuki-[0-9]+)*\.md$/.exec(n); return m ? Number(m[1]) : 0; };
const tsuzukiN = n => { const m = /-tsuzuki-([0-9]+)\.md$/.exec(n); return m ? Number(m[1]) : 0; };

if (argv[0] === 'hataraki') {   // one worker of B: node tameshi1294.js hataraki <bin/kakari.js> <me> <ctl dir>
  const K = require(argv[1]), who = process.env.KAKARI_ME, sd = process.env.KAKARI_STORE, me = argv[2], ctl = argv[3];
  const tr = f => { for (let i = 0; i < 30; i++) { try { return f(); } catch (e) { if (!/JSON|EBUSY|EPERM|ENOENT/.test(String(e && e.message))) throw e; wait(20); } } throw new Error('torn 30 times'); };
  const takes = [], dame = [], lost = []; let idle = 0;
  while (idle < 10) {
    if (fs.existsSync(path.join(ctl, 'stop-' + who)) || !fs.existsSync(path.join(ctl, 'go'))) { idle = 0; wait(40); continue; }   // restarting: nothing new
    const kekka = new Set(fs.readdirSync(path.join(sd, 'kekka')));
    const names = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /\.md$/.test(n) && !kekka.has(n));
    for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
    let any = false;
    for (const n of names) {
      if (fs.existsSync(path.join(ctl, 'stop-' + who))) break;
      const w = K.wakuOfKami(n), r = tr(() => K.toruNa(K.dirStore(sd), who, w, n));
      if (!r.waku || (r.tsuzuki && !r.kami)) continue;
      any = true; takes.push({ n, who, t0: Date.now() });
      wait(40 + Math.floor(Math.random() * 160));   // the run (a restart may come now)
      fs.writeFileSync(path.join(sd, 'kekka', n), 'answer\n');   // the answer is put into kekka/ first (as the runner does)
      takes[takes.length - 1].t1 = Date.now();
      if (tsuzukiN(n) < kaisuu(n)) {   // MARK: TOCHUU
        const f = path.join(ctl, 'rest-' + who + '-' + me + '.md'); fs.writeFileSync(f, '# rest of ' + n + '\n');
        const t = tr(() => K.tochuu(K.dirStore(sd), who, w, f, n));
        if (t.dame) { dame.push('tochuu ' + n + ' ' + t.why); lost.push(n); }
      } else {
        const t = tr(() => K.sumi(K.dirStore(sd), who, w, n)); if (t.dame) dame.push('sumi ' + n + ' ' + t.why);
      }
      break;
    }
    idle = any ? 0 : idle + 1; wait(30 + Math.floor(Math.random() * 40));
  }
  console.log(JSON.stringify({ who, me, takes, dame, lost })); process.exit(0);
}

const KJ0 = path.resolve(argv[0] || ''), PART = argOf('--part') || 'AB';
const TB0 = path.resolve(argOf('--tebanasu') || path.join(__dirname, 'moto', 'tebanasu.js'));
const T0 = Math.floor(Date.UTC(2027, 0, 1, 12, 40) / 1000);   // 1-1 21:40 JST
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1294-'));
const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin); fs.copyFileSync(KJ0, path.join(bin, 'kakari.js')); fs.copyFileSync(TB0, path.join(bin, 'tebanasu.js'));
const KJ = path.join(bin, 'kakari.js'), TB = path.join(bin, 'tebanasu.js');
const home = { ichidai: path.join(tmp, 'ie-ichidai'), nidaime: path.join(tmp, 'ie-nidaime') };
for (const h of Object.values(home)) fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
for (const w of ['ichidai', 'nidaime']) { fs.mkdirSync(path.join(tmp, 'saiyu-' + w), { recursive: true }); fs.mkdirSync(path.join(tmp, 'root-' + w), { recursive: true }); }
let bad = 0, okN = 0; const say = (ok, s) => { if (!ok) bad++; else okN++; console.log((ok ? 'OK   ' : 'FAIL ') + s); };

function newStore(base, spec, tier) {
  const st = path.join(tmp, base);
  for (const d of ['shigoto', 'narabi', 'kekka', 'temachi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [waku, names] of spec) {
    seq++;
    for (const n of names) fs.writeFileSync(path.join(st, 'shigoto', n), '# paper ' + n + '\n\n- read the notes and write a report\n');
    items.push({ waku, tier: tier == null ? 2 : tier, sys: 0, seq, at: T0 - 600 + seq, taken: null, sumi: null, bubun: [], kami: names.slice() });
  }
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items, iki: { ichidai: { at: T0 - 60 }, nidaime: { at: T0 - 60 } } }, null, 1));
  return st;
}
const env = (st, who, extra) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home[who], KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu-' + who), KAKARI_NOW: '' }, extra || {});
const readQ = st => JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
const item = (st, w) => readQ(st).items.find(x => x.waku === w) || null;
function naka(st, who, fn, now) {
  const e = env(st, who, { KAKARI_NOW: now ? String(now) : '' }), keep = {};
  for (const k of Object.keys(e)) if (/^KAKARI_/.test(k)) { keep[k] = process.env[k]; process.env[k] = e[k]; }
  try { const K = require(KJ); return fn(K, K.dirStore(st)); } finally { for (const k of Object.keys(keep)) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
}
// the restart path: the node lines of nidaime-jibun-saiki.ps1 (w2053) as they are
const SAIKI_JS = "const K=require(process.argv[1]);" +
  "let ME=process.env.KAKARI_ME||'';" +
  "const st=process.env.KAKARI_STORE?K.dirStore(process.env.KAKARI_STORE):K.ghStore();" +
  "const now=Number(process.env.KAKARI_NOW)||Math.floor(Date.now()/1000);const end=Date.now()+30000;let o='TEBANASU dame';" +
  "for(let i=0;i<12&&Date.now()<end;i++){const g=st.get('narabi/narabi.json');if(!g){o='TEBANASU yomenai';break;}" +
  "const d=JSON.parse(g.text);if(!Array.isArray(d.items)){o='TEBANASU yomenai';break;}" +
  "const hs=d.items.filter(x=>x.taken&&x.taken.by===ME&&!x.sumi);if(!hs.length){o='TEBANASHITA';break;}" +
  "d.kiroku=d.kiroku||[];for(const x of hs){x.taken=null;if(x.hashiru)x.hashiru=[];d.kiroku.push({at:now,ji:'tebanasu',waku:x.waku,by:ME});}" +
  "if(d.kiroku.length>200)d.kiroku.splice(0,d.kiroku.length-200);" +
  "const w=st.put('narabi/narabi.json',JSON.stringify(d,null,1)+String.fromCharCode(10),g.sha);" +
  "if(w==='ok'){o='TEBANASHITA '+hs.map(x=>x.waku).join(' ');break;}if(w==='dame')break;" +
  "Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,50+Math.floor(Math.random()*300));}" +
  "process.stdout.write(o);";
let bootN = 0;
function letGo(st, who, how, now) {
  if (how === 'saiki') {
    const r = cp.spawnSync(process.execPath, ['-e', SAIKI_JS, KJ], { encoding: 'utf8', env: env(st, who, { KAKARI_NOW: now ? String(now) : '' }), timeout: 30000, windowsHide: true });
    return (r.stdout || '').trim();
  }
  const t = now || Math.floor(Date.now() / 1000);
  const r = cp.spawnSync(process.execPath, [TB], { encoding: 'utf8', env: env(st, who, { KAKARI_NOW: now ? String(now) : '', TEBANASU_ROOT: path.join(tmp, 'root-' + who), TEBANASU_NOW: String(t), TEBANASU_BOOT: String(t - 30 - 1000 * (++bootN)) }), timeout: 30000, windowsHide: true });
  return (r.stdout || '').trim();
}
const answered = new Set();   // kekka/ of part A
function toruNa(st, who, w, n, now) { return naka(st, who, (K, S) => K.toruNa(S, who, w, n), now); }
function owari(st, who, w, n, now) { fs.writeFileSync(path.join(st, 'kekka', n), 'OWARI\n'); return naka(st, who, (K, S) => K.sumi(S, who, w, n), now); }
function tochuu(st, who, w, n, now) {   // as Close-Waku: the answer to kekka/, the rest paper file, then kakari tochuu --kami <file> --moto <paper>
  fs.writeFileSync(path.join(st, 'kekka', n), 'TOCHUU\n');
  const f = path.join(tmp, 'rest-' + w + '.md'); fs.writeFileSync(f, '# rest of ' + n + '\n\n- go on\n');
  return naka(st, who, (K, S) => K.tochuu(S, who, w, f, n), now);
}
function toruTsugi(st, who, now, only) {   // the runner: the first paper in shigoto/ with no answer in kekka/ that toru-na gives
  const kk = new Set(fs.readdirSync(path.join(st, 'kekka')));
  for (const n of fs.readdirSync(path.join(st, 'shigoto')).filter(n => /\.md$/.test(n) && !kk.has(n)).sort()) {
    if (only && !n.startsWith('w' + only + '-')) continue;
    const r = toruNa(st, who, n.slice(1, 5), n, now); if (r.waku) return { n, r };
  }
  return null;
}
function mudaOf(st) {   // frames not done whose every paper (x.kami) has an answer in kekka/ and none is running, not temachi
  const kk = new Set(fs.readdirSync(path.join(st, 'kekka')));
  return readQ(st).items.filter(x => !x.sumi && !x.temachi && !x.taken && (x.kami || []).length && (x.kami || []).every(k => kk.has(k))).map(x => x.waku);
}

function partA() {
  const MIN = 60; let mudaAll = 0;
  for (const [lab, dt] of [['30 min', 30 * MIN], ['1 h', 60 * MIN], ['2 h', 120 * MIN]].filter(s => !argOf('--step') || s[1] === Number(argOf('--step')) * MIN)) {
    const spec = [['1601', ['w1601-a.md']], ['1602', ['w1602-a.md']], ['1603', ['w1603-a.md']], ['1604', ['w1604-a.md', 'w1604-b.md']],
                  ['1605', ['w1605-a.md']], ['1606', ['w1606-a.md']], ['1607', ['w1607-a.md']]];
    const st = newStore('A-' + dt, spec); let t = T0, r;
    const at = () => (t += dt), L = 'A ' + lab + ' ';
    // S1 / S2
    for (const [w, how, rest] of [['1601', 'saiki', 'ichidai'], ['1602', 'boot', 'nidaime']]) {
      const n = 'w' + w + '-a.md';
      r = toruNa(st, 'nidaime', w, n, at()); if (!r.waku) { say(false, L + w + ' toru-na ' + JSON.stringify(r)); continue; }
      const lg = letGo(st, 'nidaime', how, at());
      say(!item(st, w).taken, L + 'S' + (w === '1601' ? 1 : 2) + ' let go by ' + (how === 'saiki' ? 'the restart path' : 'tebanasu.js') + ': ' + lg.slice(0, 80));
      r = tochuu(st, 'nidaime', w, n, at());
      const x = item(st, w), rn = r.kami;
      say(!r.dame && (x.kami || []).includes(rn) && (x.kamiSumi || []).includes(n) && fs.existsSync(path.join(st, 'shigoto', rn || '-')), L + 'TOCHUU after the let-go: the rest paper ' + rn + ' is in the queue and shigoto/, ' + n + ' in kamiSumi (' + JSON.stringify(r) + ')');
      const mu = mudaOf(st).includes(w); if (mu) mudaAll++;
      say(!mu, L + w + ' is not a frame with every paper answered but not done');
      const g = toruTsugi(st, rest, at(), w);
      say(!!g && g.n === rn, L + 'the next taker (' + rest + ') takes the rest paper ' + (g ? g.n : 'none'));
      if (g) { r = owari(st, rest, w, g.n, at()); say(!!item(st, w).sumi, L + 'rest paper OWARI -> frame ' + w + ' done'); }
      const h = toruTsugi(st, 'ichidai', at(), w) || toruTsugi(st, 'nidaime', at(), w);
      say(!h, L + 'after done nothing of ' + w + ' is left to take');
    }
    // S3: let go, the other machine takes the paper again before the late answer
    { const w = '1603', n = 'w1603-a.md';
      toruNa(st, 'nidaime', w, n, at()); letGo(st, 'nidaime', 'saiki', at());
      r = toruNa(st, 'ichidai', w, n, at()); say(r.waku === w, L + 'S3 the first takes ' + n + ' again after the let-go');
      fs.writeFileSync(path.join(tmp, 'rest-1603.md'), '# rest\n');
      r = naka(st, 'nidaime', (K, S) => K.tochuu(S, 'nidaime', w, path.join(tmp, 'rest-1603.md'), n), at());
      const x = item(st, w), put = fs.readdirSync(path.join(st, 'shigoto')).filter(k => k.startsWith('w1603-a-tsuzuki'));
      say(!!r.dame && x.taken && x.taken.by === 'ichidai' && !put.length && !(x.kamiSumi || []).includes(n), L + 'S3 the late TOCHUU of the second is refused, nothing put, the mark stays on the first (' + JSON.stringify(r) + ')');
      r = owari(st, 'ichidai', w, n, at()); say(!!item(st, w).sumi, L + 'S3 the first OWARI -> frame 1603 done'); }
    // S4: split frame
    { const w = '1604', a = 'w1604-a.md', b = 'w1604-b.md';
      toruNa(st, 'nidaime', w, a, at()); r = toruNa(st, 'nidaime', w, b, at());
      letGo(st, 'nidaime', 'boot', at());
      r = tochuu(st, 'nidaime', w, a, at()); const ra = r.kami;
      say(!r.dame && !!ra, L + 'S4 a TOCHUU after the let-go -> rest ' + ra);
      r = owari(st, 'nidaime', w, b, at());
      say(!r.dame && !item(st, w).sumi && (item(st, w).kamiSumi || []).includes(b), L + 'S4 b OWARI after the let-go -> b in kamiSumi, frame not done yet (' + JSON.stringify(r) + ')');
      const g = toruTsugi(st, 'ichidai', at(), w); say(!!g && g.n === ra, L + 'S4 the first takes the rest ' + (g ? g.n : 'none'));
      if (g) owari(st, 'ichidai', w, g.n, at());
      say(!!item(st, w).sumi, L + 'S4 -> frame 1604 done'); }
    // S5: 3rd half-done answer after the let-go -> temachi
    { const w = '1605'; let n = 'w1605-a.md';
      for (let k = 0; k < 2; k++) { toruNa(st, 'nidaime', w, n, at()); r = tochuu(st, 'nidaime', w, n, at()); n = r.kami || n; }
      toruNa(st, 'nidaime', w, n, at()); letGo(st, 'nidaime', 'saiki', at());
      r = tochuu(st, 'nidaime', w, n, at()); const x = item(st, w);
      say(!r.dame && !!x.temachi && !x.sumi && fs.existsSync(path.join(st, 'temachi', r.kami || '-')), L + 'S5 3rd TOCHUU after the let-go -> temachi, rest in temachi/ (' + JSON.stringify({ n: r.n, kami: r.kami, dir: r.dir }) + ')'); }
    // S6: no let-go (w1277 as before)
    { const w = '1606', n = 'w1606-a.md';
      toruNa(st, 'nidaime', w, n, at()); r = tochuu(st, 'nidaime', w, n, at()); const rn = r.kami;
      const g = toruTsugi(st, 'nidaime', at(), w); if (g) owari(st, 'nidaime', w, g.n, at());
      say(!!g && g.n === rn && !!item(st, w).sumi, L + 'S6 no let-go: TOCHUU, rest OWARI -> frame 1606 done'); }
    // S7: let go, then OWARI
    { const w = '1607', n = 'w1607-a.md';
      toruNa(st, 'ichidai', w, n, at()); letGo(st, 'ichidai', 'boot', at());
      r = owari(st, 'ichidai', w, n, at());
      const mu = mudaOf(st).includes(w); if (mu) mudaAll++;
      say(!!item(st, w).sumi, L + 'S7 let go on the first, then OWARI -> frame 1607 done (' + JSON.stringify(r) + ')'); }
    const mu = mudaOf(st); mudaAll += mu.filter(w => w !== '1601' && w !== '1602' && w !== '1607').length;
    say(!mu.length, L + 'at the end no frame has every paper answered but is not done (' + JSON.stringify(mu) + ')');
  }
  console.log('MUDA A (frames with every paper answered but not done, summed over the 3 steps): ' + mudaAll);
}

async function partB() {
  for (const kai of [1, 2].filter(k => !argOf('--kai') || k === Number(argOf('--kai')))) {
    const spec = []; for (let i = 0; i < 20; i++) { const w = String(1701 + i), k = i % 4;
      spec.push([w, k === 3 ? ['w' + w + '-a-k1.md', 'w' + w + '-b-k0.md'] : ['w' + w + '-k' + k + '.md']]); }
    const sd = newStore('B' + kai, spec), ctl = path.join(tmp, 'ctl' + kai); fs.mkdirSync(ctl);
    const plan = []; for (const who of ['ichidai', 'nidaime']) for (let i = 0; i < 6; i++) plan.push([who, String(i)]);
    const kids = plan.map(([who, me]) => new Promise(done => {
      const c = cp.spawn(process.execPath, [__filename, 'hataraki', KJ, me, ctl], { env: env(sd, who), windowsHide: true });
      let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
      const to = setTimeout(() => c.kill(), 90000);
      c.on('close', () => { clearTimeout(to); try { done(JSON.parse(o.trim().split('\n').pop())); } catch (e) { done({ who, takes: [], dame: ['no answer ' + o.slice(0, 200)], lost: [] }); } });
    }));
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const lets = [];
    await sleep(1500); fs.writeFileSync(path.join(ctl, 'go'), '');
    const order = kai === 1 ? [['nidaime', 'saiki'], ['ichidai', 'boot']] : [['ichidai', 'saiki'], ['nidaime', 'boot']];
    for (const [who, how] of order) {
      await sleep(150 + Math.floor(Math.random() * 200));
      fs.writeFileSync(path.join(ctl, 'stop-' + who), '');   // the restart is coming: nothing new on this machine
      const at = Date.now(); const o = letGo(sd, who, how); lets.push({ who, at, made: Date.now(), o });
      console.log('  round ' + kai + ' let go ' + who + ' (' + how + '): ' + o.slice(0, 100));
      await sleep(400); fs.unlinkSync(path.join(ctl, 'stop-' + who));   // back after the boot
    }
    const res = await Promise.all(kids);
    const takes = [], dame = [], lost = []; for (const x of res) { takes.push(...(x.takes || [])); dame.push(...(x.dame || [])); lost.push(...(x.lost || [])); }
    const by = {}; for (const k of takes) (by[k.n] = by[k.n] || []).push(k);
    let niju = 0, yarinaoshi = 0;
    const sure = takes.filter(k => lets.some(l => l.who === k.who && l.made >= k.t0 && l.at <= k.t1));   // answered after its machine let go
    for (const [n, ks] of Object.entries(by)) { ks.sort((p, q) => p.t0 - q.t0); for (let i = 1; i < ks.length; i++) {
      const p = ks[i - 1], q = ks[i], lg = lets.some(l => l.who === p.who && l.made >= p.t0 && l.at <= q.t0);
      if (lg) yarinaoshi++; else { niju++; console.log('  double take ' + n + ' ' + JSON.stringify(ks)); } } }
    const lost2 = lost.filter(n => (by[n] || []).length < 2);   // a refused TOCHUU is lost only when no other take of the paper answered it
    const q = readQ(sd), notDone = q.items.filter(x => !x.sumi).map(x => x.waku), mu = mudaOf(sd);
    for (const w of notDone) { const x = q.items.find(y => y.waku === w); console.log('  not done ' + JSON.stringify({ waku: w, kami: x.kami, kamiSumi: x.kamiSumi, taken: x.taken, hashiru: x.hashiru, tochuu: x.tochuu, temachi: !!x.temachi })); }
    console.log('  round ' + kai + ': takes ' + takes.length + ' (first ' + takes.filter(k => k.who === 'ichidai').length + ' / second ' + takes.filter(k => k.who === 'nidaime').length + '), refused ' + dame.length + ' ' + JSON.stringify(dame.slice(0, 6)));
    say(sure.length > 0, 'B round ' + kai + ': papers that came back after their machine let go (the crossing of this paper) = ' + sure.length + ' ' + JSON.stringify(sure.map(k => k.n)));
    say(!notDone.length, 'B round ' + kai + ': all 20 frames done (not done: ' + JSON.stringify(notDone) + ')');
    say(!mu.length, 'B round ' + kai + ': MUDA (every paper answered, frame not done) = ' + mu.length);
    say(!lost2.length, 'B round ' + kai + ': rest papers lost (TOCHUU refused, the paper not answered by another take) = ' + lost2.length + ' ' + JSON.stringify(lost2) + ' (refused in all: ' + lost.length + ')');
    say(!niju, 'B round ' + kai + ': double takes with no let-go between = ' + niju + ' (taken again after their machine let go: ' + yarinaoshi + ')');
    say(q.items.length === 20, 'B round ' + kai + ': no frame lost (20)');
    console.log('MUDA B round ' + kai + ': ' + mu.length);
  }
}

(async () => {
  console.log('kakari.js: ' + KJ0 + '\ntebanasu.js: ' + TB0);
  if (PART.includes('A')) partA();
  if (PART.includes('B')) await partB();
  console.log('RESULT: ' + (bad ? 'FAIL ' + bad + ' (' + okN + ' OK)' : 'ALL OK (' + okN + ')'));
  process.exit(bad ? 1 : 0);
})();
