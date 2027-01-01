#!/usr/bin/env node
// tameshi1277.js - the test of paper w1277-tsuzuki-sumi (copies only: the queue is a local store KAKARI_STORE under %TEMP%,
//   homes are fake KAKARI_HOME, the clock is KAKARI_NOW. The real queue and gh are not touched.)
//   Usage: node tameshi1277.js [<kakari.js>]   (default ato-b/kakari.js; give moto-a/ or moto-b/ to see the letters before fail)
//   The calls are the ones of nidaime-shigoto.ps1: toru-na <frame> --kami <paper>, then at the end of the answer
//   MARK: OWARI -> sumi <frame> --kami <paper>, MARK: TOCHUU -> tochuu <frame> --kami <rest file> --moto <paper>.
//   ATO (paper "after"): the clock moves 30 min / 1 h / 2 h between the steps.
//     K1  half done once, the rest paper OWARI                          -> done
//     K2  half done twice, the 2nd rest paper OWARI                      -> done
//     K3  half done three times                                          -> temachi, not done
//     KH  half done on the second machine, the rest paper OWARI on the first -> done
//     KI  after tochuu, ireru of the frame again (the first paper still lies in shigoto/), then the rest OWARI -> done
//     W1  split frame (a, b, both running on one machine): a half done while b runs; b OWARI -> not done; rest of a OWARI -> done
//     W2  split frame: a half done while b runs; rest of a OWARI first -> not done; b OWARI -> done
//     W3  split frame: a half done, rest of a OWARI, b never done (given back) -> not done
//   DOUJI (paper "same"): 12 workers at once (first 6 / second 6), two rounds, on 10 frames (single papers done at once /
//     half done once / twice, split frames with one paper half done, one frame with a paper nobody takes).
//     Every paper is taken once, frames whose papers all ended OWARI are done, the frame with the paper left is not done.
//   MUDA: the count of frames that ended (every paper OWARI) but have no sumi is printed for this kakari.js.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const KJ = path.resolve(process.argv[2] || path.join(__dirname, 'ato-b', 'kakari.js'));
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const tsuzukiN = n => { const m = /-tsuzuki-([0-9]+)\.md$/.exec(n); return m ? Number(m[1]) : 0; };
const kaisuu = n => { const m = /-k([0-9])(-tsuzuki-[0-9]+)*\.md$/.exec(n); return m ? Number(m[1]) : 0; };   // times this paper comes back half done

if (process.argv[3] === 'hataraki') {   // one worker of DOUJI
  const K = require(KJ), who = process.env.KAKARI_ME, sd = process.env.KAKARI_STORE, me = process.argv[4];
  let nashi = 0, yomi = 0; const got = [], dame = [];
  const tr = f => { for (let i = 0; i < 20; i++) { try { return f(); } catch (e) { if (!/JSON/.test(String(e && e.message))) throw e; yomi++; wait(20); } } throw new Error('torn reads 20 times'); };
  while (nashi < 4) {
    let any = false;
    const names = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /\.md$/.test(n) && !/-nokosu\.md$/.test(n)).sort();
    for (const n of names) {
      const s = K.dirStore(sd), w = K.wakuOfKami(n);
      const r = tr(() => K.toruNa(s, who, w, n));
      if (!r.waku || (r.tsuzuki && !r.kami)) continue;
      any = true; got.push(n);
      if (tsuzukiN(n) < kaisuu(n)) {   // MARK: TOCHUU -> the rest paper
        const f = path.join(sd, '..', 'rest-' + who + '-' + me + '.md'); fs.writeFileSync(f, '# rest of ' + n + '\n');
        const t = tr(() => K.tochuu(K.dirStore(sd), who, w, f, n)); if (t.dame) dame.push('tochuu ' + n + ' ' + t.why);
      } else {
        const t = tr(() => K.sumi(K.dirStore(sd), who, w, n)); if (t.dame) dame.push('sumi ' + n + ' ' + t.why);
      }
    }
    nashi = any ? 0 : nashi + 1; wait(80 + Math.floor(Math.random() * 60));
  }
  console.log(JSON.stringify({ who, got, dame, yomi })); process.exit(0);
}

const T0 = Math.floor(Date.UTC(2027, 0, 1, 5, 30) / 1000);   // 1-1 14:30 JST
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1277-'));
const home = { ichidai: path.join(tmp, 'ie-ichidai'), nidaime: path.join(tmp, 'ie-nidaime') };
for (const h of Object.values(home)) fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
for (const w of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(tmp, 'saiyu-' + w), { recursive: true });
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + s); };

function newStore(base, spec) {   // spec: [waku, [paper names]]
  const st = path.join(tmp, base);
  for (const d of ['shigoto', 'narabi', 'kekka', 'temachi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [waku, names] of spec) {
    seq++;
    for (const n of names) fs.writeFileSync(path.join(st, 'shigoto', n), '# paper ' + n + '\n\n- read the notes and write a report\n');
    items.push({ waku, tier: 2, sys: 0, seq, at: T0 - 600 + seq, taken: null, sumi: null, bubun: [], kami: names.slice() });
  }
  const iki = { ichidai: { at: T0 - 60 }, nidaime: { at: T0 - 60 } };
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items, iki }, null, 1));
  return st;
}
const env = (st, who, extra) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home[who], KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu-' + who), KAKARI_NOW: '' }, extra || {});
const readQ = st => JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
const item = (st, w) => readQ(st).items.find(x => x.waku === w) || null;
function naka(st, who, fn, now) {   // one call in this process with the env of that machine
  const e = env(st, who, { KAKARI_NOW: now ? String(now) : '' }), keep = {};
  for (const k of Object.keys(e)) if (/^KAKARI_/.test(k)) { keep[k] = process.env[k]; process.env[k] = e[k]; }
  try { const K = require(KJ); return fn(K, K.dirStore(st)); } finally { for (const k of Object.keys(keep)) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
}
function cmd(st, who, args, now) {
  const r = cp.spawnSync(process.execPath, [KJ, ...args], { encoding: 'utf8', env: env(st, who, { KAKARI_NOW: now ? String(now) : '' }), timeout: 20000, windowsHide: true });
  let j = null; try { j = JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch (e) { j = null; }
  return { code: r.status, j };
}
const toruNa = (st, who, w, n, now) => naka(st, who, (K, S) => K.toruNa(S, who, w, n), now);
const sumi = (st, who, w, n, now) => naka(st, who, (K, S) => K.sumi(S, who, w, n), now);
const kaesu = (st, who, w, n, now) => naka(st, who, (K, S) => K.kaesu(S, who, w, n), now);
function tochuu(st, who, w, n, now) {   // as Close-Waku: the rest paper, then kakari tochuu <frame> --kami <file> --moto <paper>
  const f = path.join(tmp, 'rest-' + w + '.md'); fs.writeFileSync(f, '# rest of ' + n + '\n\n- go on\n');
  return naka(st, who, (K, S) => K.tochuu(S, who, w, f, n), now);
}
const sunda = (st, w) => { const x = item(st, w); return !!(x && x.sumi); };
let muda = 0; const owatta = (st, w, lab) => { if (!sunda(st, w)) muda++; };   // every paper of this frame ended OWARI

(async () => {
  console.log('kakari.js: ' + KJ);
  const MIN = 60, steps = [['30 min', 30 * MIN], ['1 h', 60 * MIN], ['2 h', 120 * MIN]];
  const spec = [['1401', ['w1401-k1.md']], ['1402', ['w1402-k2.md']], ['1403', ['w1403-k3.md']], ['1404', ['w1404-kh.md']], ['1405', ['w1405-ki.md']],
                ['1406', ['w1406-a.md', 'w1406-b.md']], ['1407', ['w1407-a.md', 'w1407-b.md']], ['1408', ['w1408-a.md', 'w1408-b.md']]];
  for (const [lab, dt] of steps) {
    const st = newStore('ATO-' + dt, spec); let t = T0, r;
    const at = () => (t += dt);
    // K1 / K2 / K3: half done 1 / 2 / 3 times in a row on the second machine
    for (const [w, times] of [['1401', 1], ['1402', 2], ['1403', 3]]) {
      let n = 'w' + w + '-k' + times + '.md';
      for (let k = 1; k <= times; k++) {
        r = toruNa(st, 'nidaime', w, n, at()); if (!r.waku) { say(false, 'ATO ' + lab + ' ' + w + ' toru-na ' + n + ' ' + JSON.stringify(r)); break; }
        r = tochuu(st, 'nidaime', w, n, at()); n = r.kami || n;
      }
      if (times < 3) {
        r = toruNa(st, 'nidaime', w, n, at());
        r = sumi(st, 'nidaime', w, n, at());
        owatta(st, w);
        say(sunda(st, w), 'ATO ' + lab + ' K' + times + ': half done ' + times + ' time(s), rest paper ' + n + ' OWARI -> frame ' + w + ' done (' + JSON.stringify(r) + ')');
      } else {
        const x = item(st, w);
        say(!!x.temachi && !x.sumi, 'ATO ' + lab + ' K3: half done 3 times -> temachi, frame ' + w + ' not done');
      }
    }
    // KH: half done on the second, the rest OWARI on the first
    toruNa(st, 'nidaime', '1404', 'w1404-kh.md', at()); r = tochuu(st, 'nidaime', '1404', 'w1404-kh.md', at());
    const nh = r.kami; r = toruNa(st, 'ichidai', '1404', nh, at());
    say(r.waku === '1404', 'ATO ' + lab + ' KH: the first takes the rest paper ' + nh);
    r = sumi(st, 'ichidai', '1404', nh, at()); owatta(st, '1404');
    say(sunda(st, '1404'), 'ATO ' + lab + ' KH: rest paper OWARI on the first -> frame 1404 done');
    // KI: ireru again after tochuu (the first paper still lies in shigoto/)
    toruNa(st, 'nidaime', '1405', 'w1405-ki.md', at()); r = tochuu(st, 'nidaime', '1405', 'w1405-ki.md', at());
    const ni = r.kami; const ir = cmd(st, 'ichidai', ['ireru', '1405', '--yuusen'], at());
    toruNa(st, 'nidaime', '1405', ni, at()); sumi(st, 'nidaime', '1405', ni, at()); owatta(st, '1405');
    say(sunda(st, '1405'), 'ATO ' + lab + ' KI: ireru again (exit ' + ir.code + ') then rest OWARI -> frame 1405 done');
    // W1 / W2 / W3: split frames, both papers running on the second
    for (const [w, how] of [['1406', 'W1'], ['1407', 'W2'], ['1408', 'W3']]) {
      const pa = 'w' + w + '-a.md', pb = 'w' + w + '-b.md';
      toruNa(st, 'nidaime', w, pa, at()); r = toruNa(st, 'nidaime', w, pb, at());
      if (!r.waku) { say(false, 'ATO ' + lab + ' ' + how + ' second paper not taken ' + JSON.stringify(r)); continue; }
      r = tochuu(st, 'nidaime', w, pa, at()); const ra = r.kami;
      if (how === 'W1') {
        r = sumi(st, 'nidaime', w, pb, at());
        say(!r.dame && !sunda(st, w), 'ATO ' + lab + ' W1: b OWARI while the rest of a is left -> frame ' + w + ' not done (' + JSON.stringify(r) + ')');
        toruNa(st, 'nidaime', w, ra, at()); sumi(st, 'nidaime', w, ra, at()); owatta(st, w);
        say(sunda(st, w), 'ATO ' + lab + ' W1: rest of a OWARI -> frame ' + w + ' done');
      } else if (how === 'W2') {
        r = toruNa(st, 'nidaime', w, ra, at()); r = sumi(st, 'nidaime', w, ra, at());
        say(!r.dame && !sunda(st, w), 'ATO ' + lab + ' W2: rest of a OWARI while b runs -> frame ' + w + ' not done');
        r = sumi(st, 'nidaime', w, pb, at()); owatta(st, w);
        say(sunda(st, w), 'ATO ' + lab + ' W2: b OWARI -> frame ' + w + ' done (' + JSON.stringify(r) + ')');
      } else {
        r = toruNa(st, 'nidaime', w, ra, at()); sumi(st, 'nidaime', w, ra, at()); kaesu(st, 'nidaime', w, pb, at());
        say(!sunda(st, w), 'ATO ' + lab + ' W3: rest of a OWARI, b given back -> frame ' + w + ' not done');
      }
    }
  }
  // DOUJI
  for (const kai of [1, 2]) {
    const spec2 = [['1501', ['w1501-k0.md']], ['1502', ['w1502-k1.md']], ['1503', ['w1503-k2.md']], ['1504', ['w1504-k0.md']], ['1505', ['w1505-k1.md']],
                   ['1506', ['w1506-a-k1.md', 'w1506-b-k0.md']], ['1507', ['w1507-a-k0.md', 'w1507-b-k1.md']], ['1508', ['w1508-a-k1.md', 'w1508-b-k1.md']],
                   ['1509', ['w1509-a-k1.md', 'w1509-b-nokosu.md']], ['1510', ['w1510-k2.md']]];
    const sd = newStore('DOUJI' + kai, spec2);
    const plan = []; for (const who of ['ichidai', 'nidaime']) for (let i = 0; i < 6; i++) plan.push([who, String(i)]);
    const res = await Promise.all(plan.map(([who, me]) => new Promise(done => {
      const c = cp.spawn(process.execPath, [__filename, KJ, 'hataraki', me], { env: env(sd, who), windowsHide: true });
      let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
      const to = setTimeout(() => c.kill(), 40000);
      c.on('close', () => { clearTimeout(to); try { done(JSON.parse(o.trim().split('\n').pop())); } catch (e) { done({ who, got: [], dame: ['no answer ' + o.slice(0, 200)] }); } });
    })));
    const got = [], dame = []; for (const x of res) { got.push(...(x.got || [])); dame.push(...(x.dame || [])); }
    const all = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /\.md$/.test(n) && !/-nokosu\.md$/.test(n));
    const once = all.every(n => got.filter(g => g === n).length === 1);
    for (const n of all) if (got.filter(g => g === n).length !== 1) { const x = readQ(sd).items.find(y => y.waku === n.slice(1, 5)) || {}; console.log('  paper ' + n + ' taken ' + got.filter(g => g === n).length + ' ' + JSON.stringify({ kami: x.kami, kamiSumi: x.kamiSumi, taken: x.taken, hashiru: x.hashiru, tochuu: x.tochuu, sumi: x.sumi })); }
    say(once && got.length === all.length, 'DOUJI round ' + kai + ': every paper (with the rest papers) taken once (' + got.length + ' takes of ' + all.length + ' papers, by first ' + res.filter(x => x.who === 'ichidai').reduce((s, x) => s + x.got.length, 0) + ')');
    say(!dame.length, 'DOUJI round ' + kai + ': no sumi / tochuu refused' + (dame.length ? ' ' + JSON.stringify(dame.slice(0, 4)) : ''));
    const q = readQ(sd);
    const owa = spec2.map(s => s[0]).filter(w => w !== '1509');
    for (const w of owa) if (!(q.items.find(x => x.waku === w) || {}).sumi) muda++;
    for (const w of owa) { const x = q.items.find(y => y.waku === w) || {}; if (!x.sumi) console.log('  not done ' + JSON.stringify({ waku: w, kami: x.kami, kamiSumi: x.kamiSumi, taken: x.taken, hashiru: x.hashiru, tochuu: x.tochuu })); }
    say(owa.every(w => (q.items.find(x => x.waku === w) || {}).sumi),'DOUJI round ' + kai + ': the 9 frames whose papers all ended OWARI are done (not done: ' + JSON.stringify(owa.filter(w => !(q.items.find(x => x.waku === w) || {}).sumi)) + ')');
    say(!(q.items.find(x => x.waku === '1509') || {}).sumi, 'DOUJI round ' + kai + ': frame 1509 with a paper nobody took is not done');
    say(q.items.length === 10, 'DOUJI round ' + kai + ': no frame lost (10)');
  }
  console.log('MUDA: frames that ended (every paper OWARI) with no sumi = ' + muda);
  console.log('RESULT: ' + (bad ? 'FAIL ' + bad : 'ALL OK'));
  process.exit(bad ? 1 : 0);
})();
