#!/usr/bin/env node
// tameshi1265.js - the test of paper w1265-zenbu-miru (copies only: the queue is a local store KAKARI_STORE under %TEMP%,
//   homes are two fake ones KAKARI_HOME. The real queue and gh are not touched.)
//   Usage: node tameshi1265.js <kakari.js> [<nidaime-shigoto.ps1>]
//   Homes: the first machine has ~/.claude/only-ichidai.ps1, the second ~/.claude/only-nidaime.ps1.
//   A: 12 workers at once (first 6 / second 6; each machine 3 toru + 3 toru-na by every paper name in shigoto/),
//      two rounds. Each worker takes, makes it done at once (sumi), takes again, until 3 tries give nothing.
//      Queue: X1 (tier 2, only-ichidai), X2 (tier 2, only-nidaime), K1 (tier 0, paper not in shigoto/), N1-N4 (tier 0),
//      S1-S6 (last tier), I1 (last, only-ichidai), I2 (last, only-nidaime). Must: every frame but K1 taken exactly once,
//      X1/I1 by the first machine, X2/I2 by the second, K1 never.
//   B: the shape of 1-1 11:00: only frames this machine cannot do are left above, the last tier has work it can do.
//      Queue X1 (tier 2, only-ichidai), N1 (tier 0), S1-S3 (last). The first machine does not come. The second comes at
//      0 min, 30 min, 1 h, 2 h (toru / toru-na by turns, sumi after each): must take N1, S1, S2, S3 one by one and leave X1;
//      then 0 (nothing it can do). Then the first machine comes and takes X1.
//   B2: the same, but X1 is taken by the first machine and stays in progress 2 h (it stays alive by ima): the second goes
//      on taking S1-S3; the first, after X1 is done, takes what is left.
//   C: own work in progress still keeps the last tier waiting (w1176): the second holds N1 (not done) -> no S taken.
//   D: nidaime-shigoto.ps1 Get-NoToru (its node letters, put together as the ps1 does): on the queue of B after N1 is done,
//      the S papers are not in the "no" list (they can be taken).
//   E: the shape of the real queue (1263 / 1266 name scripts this machine does not have, 1262 temachi, 1177 / 1178 paper
//      not in shigoto/, 9194 last tier): with a 9194 paper in shigoto/ the second takes 9194; without, 0 (nashi).
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const KJ = path.resolve(process.argv[2] || path.join(__dirname, 'ato', 'kakari.js'));
const PS1 = process.argv[3] && process.argv[3] !== 'hataraki' ? path.resolve(process.argv[3]) : '';
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

if (process.argv[3] === 'hataraki') {   // one worker
  const K = require(KJ), st = K.dirStore(process.env.KAKARI_STORE), who = process.env.KAKARI_ME, how = process.argv[4];
  const names = fs.readdirSync(path.join(process.env.KAKARI_STORE, 'shigoto')).filter(n => /\.md$/.test(n)).sort();
  let nashi = 0, yomi = 0; const got = [];
  // the local store writes a file in place, so a read can meet half-written letters (the real store, GitHub, cannot):
  //   such a try is counted (yomi) and tried again; it is not a take
  const tr = f => { for (let i = 0; i < 20; i++) { try { return f(); } catch (e) { if (!/JSON/.test(String(e && e.message))) throw e; yomi++; wait(20); } } throw new Error('torn reads 20 times'); };
  while (nashi < 3) {
    let any = false;
    if (how === 'toru') tr(() => { const r = K.toru(st, who); if (r.waku && !r.tsuzuki) { got.push(r.waku); any = true; tr(() => K.sumi(st, who, r.waku, '')); } });
    else for (const n of names) tr(() => { const r = K.toruNa(st, who, K.wakuOfKami(n), n); if (r.waku && !r.tsuzuki) { got.push(r.waku); any = true; tr(() => K.sumi(st, who, r.waku, n)); } });
    nashi = any ? 0 : nashi + 1; wait(100 + Math.floor(Math.random() * 80));
  }
  console.log(JSON.stringify({ who, how, got, yomi })); process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1265-'));
const home = { ichidai: path.join(tmp, 'ie-ichidai'), nidaime: path.join(tmp, 'ie-nidaime') };
for (const h of Object.values(home)) fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
fs.writeFileSync(path.join(home.ichidai, '.claude', 'only-ichidai.ps1'), '# x\n');
fs.writeFileSync(path.join(home.nidaime, '.claude', 'only-nidaime.ps1'), '# x\n');
for (const w of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(tmp, 'saiyu-' + w), { recursive: true });
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + s); };
const BODY = { plain: '- read the notes and write a report\n', ichi: '- run ~/.claude/only-ichidai.ps1\n', ni: '- run ~/.claude/only-nidaime.ps1\n',
  saiki: '- run ~/.claude/jibun-saiki.ps1\n', stack: '- read ~/.claude/job-stack.json\n' };

function newStore(base, spec) {   // spec: [waku, tier, body, dir('shigoto'|'shigoto-yasumi'), extra]
  const st = path.join(tmp, base);
  for (const d of ['shigoto', 'shigoto-yasumi', 'narabi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [waku, tier, body, dir, extra] of spec) {
    seq++; const name = 'w' + waku + '-t.md';
    fs.writeFileSync(path.join(st, dir || 'shigoto', name), '# paper ' + name + '\n\n' + BODY[body]);
    items.push(Object.assign({ waku, tier, sys: 0, seq, at: 1798527800 + seq, taken: null, sumi: null, bubun: [], kami: [name] }, extra || {}));
  }
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq, saisaki: null, items }, null, 1));
  return st;
}
const env = (st, who, extra) => Object.assign({}, process.env, { KAKARI_STORE: st, KAKARI_ME: who, KAKARI_HOME: home[who], KAKARI_FREE_MB: '4000', KAKARI_SAIYUSEN_DIR: path.join(tmp, 'saiyu-' + who), KAKARI_NOW: '' }, extra || {});
const readQ = st => JSON.parse(fs.readFileSync(path.join(st, 'narabi', 'narabi.json'), 'utf8'));
function naka(st, who, fn, now) {   // one call in this process with the env of that machine
  const e = env(st, who, { KAKARI_NOW: now ? String(now) : '' }), keep = {};
  for (const k of Object.keys(e)) if (/^KAKARI_/.test(k)) { keep[k] = process.env[k]; process.env[k] = e[k]; }
  try { const K = require(KJ); return fn(K, K.dirStore(st)); } finally { for (const k of Object.keys(keep)) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
}
function douji(st) {
  const plan = [];
  for (const who of ['ichidai', 'nidaime']) { for (let i = 0; i < 3; i++) plan.push([who, 'toru']); for (let i = 0; i < 3; i++) plan.push([who, 'toru-na']); }
  return Promise.all(plan.map(([who, how]) => new Promise(res => {
    const c = cp.spawn(process.execPath, [__filename, KJ, 'hataraki', how], { env: env(st, who), windowsHide: true });
    let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
    const to = setTimeout(() => c.kill(), 25000);
    c.on('close', () => { clearTimeout(to); try { res(JSON.parse(o.trim().split('\n').pop())); } catch (e) { res({ who, how, got: [], err: o.slice(0, 200) }); } });
  })));
}
// one try of the second machine at a time: toru or toru-na by every name; sumi what it took
function hitoTe(st, who, how, now) {
  return naka(st, who, (K, S) => {
    if (how === 'toru') { const r = K.toru(S, who); if (r.waku && !r.tsuzuki) { K.sumi(S, who, r.waku, ''); return r.waku; } return null; }
    for (const n of fs.readdirSync(path.join(st, 'shigoto')).sort()) { const r = K.toruNa(S, who, K.wakuOfKami(n), n); if (r.waku && !r.tsuzuki) { K.sumi(S, who, r.waku, n); return r.waku; } }
    return null;
  }, now);
}
function getNoToru(st, names) {   // D: the node letters of Get-NoToru, put together the way nidaime-shigoto.ps1 does
  const src = fs.readFileSync(PS1, 'utf8');
  const i0 = src.indexOf('function Get-NoToru('), body = src.slice(i0, src.indexOf('\n}\n', i0));
  const arr = body.slice(body.indexOf('$js = @('), body.indexOf(') -join', body.indexOf('$js = @(')));
  const strs = s => [...s.matchAll(/"((?:[^"`]|`.)*)"/g)].map(m => m[1]);
  let js = strs(arr).join('');
  const n0 = body.indexOf('$nt17 = '), n1 = body.indexOf('\n  if (', n0);
  const nt17 = strs(body.slice(n0, n1)).join('');
  js = js.replace('const o=[];', () => nt17 + 'const o=[];').replace('if(x&&nt(x))', () => 'if(x&&nt17(x,n))');
  const r = cp.spawnSync(process.execPath, ['-e', js, KJ], { input: names.join('\n'), encoding: 'utf8', env: env(st, 'nidaime'), timeout: 20000, windowsHide: true });
  return (r.stdout || '') + (r.stderr ? ' ERR ' + r.stderr.split('\n')[0] : '');
}

(async () => {
  console.log('kakari.js: ' + KJ + (PS1 ? '\nps1: ' + PS1 : ''));
  // A
  const specA = [['3001', 2, 'ichi'], ['3002', 2, 'ni'], ['3003', 0, 'plain', 'shigoto-yasumi'], ['3011', 0, 'plain'], ['3012', 0, 'plain'], ['3013', 0, 'plain'], ['3014', 0, 'plain'],
    ['3021', -1, 'plain'], ['3022', -1, 'plain'], ['3023', -1, 'plain'], ['3024', -1, 'plain'], ['3025', -1, 'plain'], ['3026', -1, 'plain'], ['3031', -1, 'ichi'], ['3032', -1, 'ni']];
  for (const round of [1, 2]) {
    const st = newStore('A' + round, specA), rs = await douji(st), all = [];
    for (const r of rs) all.push(...r.got.map(w => ({ w, who: r.who })));
    console.log('     A' + round + ': torn reads of the local store tried again: ' + rs.reduce((s, r) => s + (r.yomi || 0), 0));
    say(!rs.some(r => r.err), 'A' + round + ': 12 workers answered ' + rs.filter(r => !r.err).length + '/12' + rs.filter(r => r.err).map(r => ' [' + r.who + '/' + r.how + ': ' + JSON.stringify(r.err) + ']').join(''));
    const want = specA.filter(s => s[3] !== 'shigoto-yasumi').map(s => s[0]);
    const once = want.filter(w => all.filter(g => g.w === w).length === 1);
    say(once.length === want.length, 'A' + round + ': frames taken exactly once ' + once.length + '/' + want.length + (once.length < want.length ? ' (not: ' + want.filter(w => !once.includes(w)).map(w => w + 'x' + all.filter(g => g.w === w).length).join(' ') + ')' : ''));
    const wrong = all.filter(g => (['3001', '3031'].includes(g.w) && g.who !== 'ichidai') || (['3002', '3032'].includes(g.w) && g.who !== 'nidaime'));
    say(!wrong.length, 'A' + round + ': frames of one machine only taken by the other machine: ' + wrong.length);
    say(!all.some(g => g.w === '3003'), 'A' + round + ': the frame whose paper is not in shigoto/ taken: ' + all.filter(g => g.w === '3003').length);
    const bySide = w => all.filter(g => g.who === w).length;
    say(bySide('ichidai') > 0 && bySide('nidaime') > 0, 'A' + round + ': both machines took work (first ' + bySide('ichidai') + ', second ' + bySide('nidaime') + ')');
  }
  // B
  const specB = [['3101', 2, 'ichi'], ['3111', 0, 'plain'], ['3121', -1, 'plain'], ['3122', -1, 'plain'], ['3123', -1, 'plain']];
  const t0 = Math.floor(Date.now() / 1000);
  {
    const st = newStore('B', specB), got = [];
    const steps = [[0, '0 min', 'toru'], [30, '30 min', 'toru-na'], [60, '1 h', 'toru'], [120, '2 h', 'toru-na']];
    for (const [m, lab, how] of steps) { const w = hitoTe(st, 'nidaime', how, t0 + m * 60); got.push(w); say(!!w && w !== '3101', 'B ' + lab + ' (' + how + '): the second took ' + (w || 'nothing') + ' with 3101 (only-ichidai) left above'); }
    say(got.join(' ') === '3111 3121 3122 3123', 'B: order taken ' + got.join(' ') + ' (must be 3111 3121 3122 3123: tier high first, down to the last tier)');
    const z1 = hitoTe(st, 'nidaime', 'toru', t0 + 121 * 60), z2 = hitoTe(st, 'nidaime', 'toru-na', t0 + 121 * 60);
    say(!z1 && !z2, 'B: nothing left it can do -> 0 taken (toru ' + (z1 || 'none') + ', toru-na ' + (z2 || 'none') + ')');
    const q = readQ(st), x1 = q.items.find(x => x.waku === '3101');
    say(!x1.taken && !x1.sumi, 'B: 3101 still in the queue with no mark after 2 h');
    const wi = hitoTe(st, 'ichidai', 'toru', t0 + 122 * 60);
    say(wi === '3101', 'B: then the first machine takes ' + (wi || 'nothing') + ' (must be 3101)');
  }
  // B2
  {
    const st = newStore('B2', specB);
    const rI = naka(st, 'ichidai', (K, S) => K.toruNa(S, 'ichidai', '3101', 'w3101-t.md'), t0);
    say(rI.waku === '3101', 'B2: the first machine takes 3101 and keeps it in progress');
    const got = [];
    for (const [m, how] of [[0, 'toru'], [30, 'toru-na'], [60, 'toru'], [120, 'toru-na']]) {
      naka(st, 'ichidai', (K, S) => K.ima(S, 'ichidai'), t0 + m * 60);   // the first stays alive
      got.push(hitoTe(st, 'nidaime', how, t0 + m * 60 + 5));
    }
    say(got.join(' ') === '3111 3121 3122 3123', 'B2: with 3101 in progress on the first machine for 2 h, the second took ' + got.join(' '));
    const q = readQ(st); say(q.items.find(x => x.waku === '3101').taken && q.items.find(x => x.waku === '3101').taken.by === 'ichidai', 'B2: 3101 is still the first machine\'s');
  }
  // C
  {
    const st = newStore('C', specB.slice(1));
    const r = naka(st, 'nidaime', (K, S) => K.toruNa(S, 'nidaime', '3111', 'w3111-t.md'));
    const r2 = naka(st, 'nidaime', (K, S) => K.toru(S, 'nidaime'));
    const r3 = naka(st, 'nidaime', (K, S) => K.toruNa(S, 'nidaime', '3121', 'w3121-t.md'));
    say(r.waku === '3111' && !r2.waku && r3.saigoMatsu, 'C: own work in progress (3111) keeps the last tier waiting: toru ' + (r2.waku || 'nothing') + ', toru-na 3121 ' + (r3.saigoMatsu ? 'saigoMatsu' : JSON.stringify(r3)));
  }
  // D
  if (PS1) {
    const st = newStore('D', specB);
    naka(st, 'nidaime', (K, S) => { const r = K.toru(S, 'nidaime'); K.sumi(S, 'nidaime', r.waku, ''); });
    const names = fs.readdirSync(path.join(st, 'shigoto')).sort();
    const ans = getNoToru(st, names), no = ans.split('\n').filter(l => l.startsWith('no ')).map(l => l.slice(3));
    say(/ok$/.test(ans.trim()) && !no.some(n => /^w312/.test(n)), 'D: Get-NoToru (ps1 letters) on the queue of B after 3111 done: not takeable = [' + no.join(' ') + '] (the last tier w312x must not be there)' + (/ok$/.test(ans.trim()) ? '' : ' answer: ' + ans.slice(0, 200)));
  }
  // E
  {
    const specE = [['1263', 2, 'saiki'], ['1266', 2, 'stack'], ['1262', 0, 'plain', 'shigoto', { temachi: { at: 1, why: 'x' } }], ['1177', -1, 'plain', 'shigoto-yasumi'], ['1178', -1, 'plain', 'shigoto-yasumi'], ['9194', -1, 'plain', 'shigoto-yasumi']];
    const st = newStore('E', specE);
    const r0 = naka(st, 'nidaime', (K, S) => K.toru(S, 'nidaime'));
    say(!r0.waku && r0.nashi, 'E: real shape, no paper of 9194 in shigoto/: the second takes ' + (r0.waku || 'nothing (0)'));
    fs.writeFileSync(path.join(st, 'shigoto', 'w9194-yomu-44.md'), '# paper\n\n' + BODY.plain);
    const d = readQ(st); d.items.find(x => x.waku === '9194').kami.push('w9194-yomu-44.md'); fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify(d, null, 1));
    const r1 = naka(st, 'nidaime', (K, S) => K.toruNa(S, 'nidaime', '9194', 'w9194-yomu-44.md'));
    say(r1.waku === '9194', 'E: with a 9194 paper in shigoto/, toru-na 9194 --kami w9194-yomu-44.md takes ' + (r1.waku || JSON.stringify(r1)) + ' (1263 / 1266 left above)');
    const q = readQ(st); say(!JSON.stringify(q).includes(os.userInfo().username), 'no home name in the queue');
  }
  console.log(bad ? 'RESULT: FAIL ' + bad : 'RESULT: ALL OK');
  process.exit(bad ? 1 : 0);
})();
