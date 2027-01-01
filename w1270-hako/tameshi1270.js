#!/usr/bin/env node
// tameshi1270.js - the test of paper w1270-hako (copies only: the queue is a local store KAKARI_STORE under %TEMP%,
//   homes are two fake ones KAKARI_HOME. The real queue and gh are not touched.)
//   Usage: node tameshi1270.js <kakari.js> [<nidaime-shigoto.ps1>]
//   Homes: the first machine has ~/.claude/only-ichidai.ps1, the second ~/.claude/only-nidaime.ps1.
//   A paper of the shape of 1263 names both (each machine lacks one of them): neither machine can do it.
//   F (paper step 5, end to end): the shape of 10:49 frame 1263. Queue H (tier 2, both paths), N (tier 0), S (last).
//      10:49 the second looks (note yarenai.nidaime, takes N); the first looks: H falls into the box, the panel count
//      (panel-view.js hakoOf + panel-core.js hakoView) goes 0 -> 1; at 30 min / 1 h / 2 h both machines try toru and
//      toru-na by the paper name: H is never taken and stays in the box; Get-NoToru says no for its paper; ireru does
//      not add it again. Then the paper is fixed (only paths both machines have) and modosu puts it back on tier 2:
//      the panel count goes to 0 and the second machine takes H.
//   G: the shape of 1266: only the second left its note (the first has not looked): it stays in the queue (no box).
//   H: both machines lack the same path (a thing to make, ikkaNai): taken, not boxed.
//   A: 12 workers at once (first 6 / second 6; each 3 toru + 3 toru-na by every paper name), two rounds, with two
//      frames of the 1263 shape: they end in the box once each, never taken; every other frame taken exactly once by
//      a machine that can do it; no frame lost (items + box = all).
//   M: modosu on a frame not in the box -> nashi (exit 6 from the command); modosu --kami with a new paper name.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const KJ = path.resolve(process.argv[2] || path.join(__dirname, 'ato', 'kakari.js'));
const PS1 = process.argv[3] && process.argv[3] !== 'hataraki' ? path.resolve(process.argv[3]) : '';
const ROOT = path.resolve(__dirname, '..');
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

if (process.argv[3] === 'hataraki') {   // one worker
  const K = require(KJ), st = K.dirStore(process.env.KAKARI_STORE), who = process.env.KAKARI_ME, how = process.argv[4];
  const names = fs.readdirSync(path.join(process.env.KAKARI_STORE, 'shigoto')).filter(n => /\.md$/.test(n)).sort();
  let nashi = 0, yomi = 0; const got = [], hako = [];
  // the local store writes a file in place, so a read can meet half-written letters (the real store, GitHub, cannot):
  //   such a try is counted (yomi) and tried again; it is not a take
  const tr = f => { for (let i = 0; i < 20; i++) { try { return f(); } catch (e) { if (!/JSON/.test(String(e && e.message))) throw e; yomi++; wait(20); } } throw new Error('torn reads 20 times'); };
  while (nashi < 3) {
    let any = false;
    if (how === 'toru') tr(() => { const r = K.toru(st, who); if (r.hako) hako.push(...r.hako); if (r.waku && !r.tsuzuki) { got.push(r.waku); any = true; tr(() => K.sumi(st, who, r.waku, '')); } });
    else for (const n of names) tr(() => { const r = K.toruNa(st, who, K.wakuOfKami(n), n); if (r.hako && r.yarenai) hako.push(K.wakuOfKami(n)); if (r.waku && !r.tsuzuki) { got.push(r.waku); any = true; tr(() => K.sumi(st, who, r.waku, n)); } });
    nashi = any ? 0 : nashi + 1; wait(100 + Math.floor(Math.random() * 80));
  }
  console.log(JSON.stringify({ who, how, got, hako, yomi })); process.exit(0);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tameshi1270-'));
const home = { ichidai: path.join(tmp, 'ie-ichidai'), nidaime: path.join(tmp, 'ie-nidaime') };
for (const h of Object.values(home)) fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
fs.writeFileSync(path.join(home.ichidai, '.claude', 'only-ichidai.ps1'), '# x\n');
fs.writeFileSync(path.join(home.nidaime, '.claude', 'only-nidaime.ps1'), '# x\n');
for (const h of Object.values(home)) fs.writeFileSync(path.join(h, '.claude', 'both.js'), '// x\n');
for (const w of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(tmp, 'saiyu-' + w), { recursive: true });
let bad = 0; const say = (ok, s) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + s); };
const BODY = { plain: '- read the notes and write a report\n', ichi: '- run ~/.claude/only-ichidai.ps1\n', ni: '- run ~/.claude/only-nidaime.ps1\n',
  ryou: '- run ~/.claude/only-ichidai.ps1 on the first machine\n- run ~/.claude/only-nidaime.ps1 on the second machine\n',
  naosu: '- run ~/.claude/both.js on each machine\n', tsukuru: '- make ~/.claude/new-thing.js\n' };

function newStore(base, spec) {   // spec: [waku, tier, body, extra]
  const st = path.join(tmp, base);
  for (const d of ['shigoto', 'narabi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  const items = []; let seq = 0;
  for (const [waku, tier, body, extra] of spec) {
    seq++; const name = 'w' + waku + '-t.md';
    fs.writeFileSync(path.join(st, 'shigoto', name), '# paper ' + name + '\n\n' + BODY[body]);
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
function cmd(st, who, args, now) {   // the command line (exit codes)
  const r = cp.spawnSync(process.execPath, [KJ, ...args], { encoding: 'utf8', env: env(st, who, { KAKARI_NOW: now ? String(now) : '' }), timeout: 20000, windowsHide: true });
  let j = null; try { j = JSON.parse((r.stdout || '').trim().split('\n').pop()); } catch (e) { j = null; }
  return { code: r.status, j, err: (r.stderr || '').trim() };
}
function douji(st) {
  const plan = [];
  for (const who of ['ichidai', 'nidaime']) { for (let i = 0; i < 3; i++) plan.push([who, 'toru']); for (let i = 0; i < 3; i++) plan.push([who, 'toru-na']); }
  return Promise.all(plan.map(([who, how]) => new Promise(res => {
    const c = cp.spawn(process.execPath, [__filename, KJ, 'hataraki', how], { env: env(st, who), windowsHide: true });
    let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
    const to = setTimeout(() => c.kill(), 25000);
    c.on('close', () => { clearTimeout(to); try { res(JSON.parse(o.trim().split('\n').pop())); } catch (e) { res({ who, how, got: [], hako: [], err: o.slice(0, 200) }); } });
  })));
}
// one try of a machine: toru, or toru-na by every paper name; sumi what it took. Returns the frame or null
function hitoTe(st, who, how, now) {
  return naka(st, who, (K, S) => {
    if (how === 'toru') { const r = K.toru(S, who); if (r.waku && !r.tsuzuki) { K.sumi(S, who, r.waku, ''); return r.waku; } return null; }
    for (const n of fs.readdirSync(path.join(st, 'shigoto')).sort()) { const r = K.toruNa(S, who, K.wakuOfKami(n), n); if (r.waku && !r.tsuzuki) { K.sumi(S, who, r.waku, n); return r.waku; } }
    return null;
  }, now);
}
function getNoToru(st, names) {   // the node letters of Get-NoToru, put together the way nidaime-shigoto.ps1 does
  const src = fs.readFileSync(PS1, 'utf8');
  const i0 = src.indexOf('function Get-NoToru('), body = src.slice(i0, src.indexOf('\n}\n', i0) > 0 ? src.indexOf('\n}\n', i0) : src.indexOf('\r\n}\r\n', i0));
  const arr = body.slice(body.indexOf('$js = @('), body.indexOf(') -join', body.indexOf('$js = @(')));
  const strs = s => [...s.matchAll(/"((?:[^"`]|`.)*)"/g)].map(m => m[1]);
  let js = strs(arr).join('');
  const n0 = body.indexOf('$nt17 = '), n1 = body.indexOf('  if (', n0);
  const nt17 = strs(body.slice(n0, n1)).join('');
  js = js.replace('const o=[];', () => nt17 + 'const o=[];').replace('if(x&&nt(x))', () => 'if(x&&nt17(x,n))');
  const r = cp.spawnSync(process.execPath, ['-e', js, KJ], { input: names.join('\n'), encoding: 'utf8', env: env(st, 'nidaime'), timeout: 20000, windowsHide: true });
  return (r.stdout || '') + (r.stderr ? ' ERR ' + r.stderr.split('\n')[0] : '');
}
// the panel: panel-view.js hakoOf (narabi.json -> panelView.nidaime.hako) and panel-core.js hakoView (the letters)
let PV = null, PC = null; try { PV = require(path.join(ROOT, 'panel-view.js')); PC = require(path.join(ROOT, 'panel-core.js')); } catch (e) { PV = null; }
function panel(st) {
  if (!PV || !PV.hakoOf || !PC || !PC.hakoView) return { n: -1, t: 'panel-view.js hakoOf / panel-core.js hakoView not there' };
  const hk = PV.hakoOf(readQ(st)), v = PC.hakoView({ hako: hk });
  return { n: hk.n, t: JSON.stringify(v), hk };
}

(async () => {
  console.log('kakari.js: ' + KJ + (PS1 ? '\nps1: ' + PS1 : ''));
  const t0 = Math.floor(Date.UTC(2027, 0, 1, 1, 49) / 1000);   // 1-1 10:49 JST
  // F
  {
    const st = newStore('F', [['1263', 2, 'ryou'], ['3111', 0, 'plain'], ['3121', -1, 'plain']]);
    const P0 = panel(st); say(P0.n === 0, 'F 10:49 before: panel box count ' + P0.n + ' (must be 0)' + (P0.n < 0 ? ' ' + P0.t : ''));
    const w1 = hitoTe(st, 'nidaime', 'toru', t0);
    let q = readQ(st), h = q.items.find(x => x.waku === '1263');
    say(w1 === '3111' && h && h.yarenai && h.yarenai.nidaime && !(q.hako || []).length, 'F 10:49 the second looks: takes ' + w1 + ', 1263 stays in the queue with its note (' + (h && h.yarenai ? Object.keys(h.yarenai).join(',') : 'no note') + '), box ' + (q.hako || []).length);
    const w2 = hitoTe(st, 'ichidai', 'toru', t0 + 60);
    q = readQ(st);
    const inBox = (q.hako || []).filter(x => x.waku === '1263'), inQ = q.items.filter(x => x.waku === '1263');
    say(inBox.length === 1 && !inQ.length, 'F 10:50 the first looks: 1263 falls into the box (box ' + inBox.length + ', queue ' + inQ.length + ')');
    say(w2 === '3121', 'F 10:50 the first then takes ' + (w2 || 'nothing') + ' (the last tier no longer waits for 1263; must be 3121)');
    say(inBox.length === 1 && inBox[0].hakoIri && inBox[0].hakoIri.by === 'ichidai' && inBox[0].tier === 2, 'F the box item keeps tier 2 and says who put it in (' + JSON.stringify(inBox[0] && inBox[0].hakoIri) + ')');
    const P1 = panel(st);
    say(P1.n === 1 && /1263/.test(P1.t) && /only-ichidai\.ps1/.test(P1.t) && /only-nidaime\.ps1/.test(P1.t) && /w1263-t\.md/.test(P1.t), 'F panel: box count ' + P1.n + ' (must be 1), frame / paper name / both reasons shown: ' + P1.t.slice(0, 300));
    say(q.hakoKazu && Object.values(q.hakoKazu).reduce((s, c) => s + (c.ochi || 0), 0) === 1, 'F hakoKazu ochi = 1: ' + JSON.stringify(q.hakoKazu));
    for (const [m, lab] of [[30, '30 min'], [60, '1 h'], [120, '2 h']]) {
      const got = [hitoTe(st, 'ichidai', 'toru', t0 + m * 60), hitoTe(st, 'ichidai', 'toru-na', t0 + m * 60), hitoTe(st, 'nidaime', 'toru', t0 + m * 60), hitoTe(st, 'nidaime', 'toru-na', t0 + m * 60)];
      const rn = naka(st, 'nidaime', (K, S) => K.toruNa(S, 'nidaime', '1263', 'w1263-t.md'), t0 + m * 60);
      q = readQ(st);
      say(!got.includes('1263') && rn.hako && !rn.nashi && (q.hako || []).filter(x => x.waku === '1263').length === 1 && !q.items.some(x => x.waku === '1263'), 'F ' + lab + ': nobody takes 1263 (took ' + got.map(g => g || '-').join(' ') + '; toru-na 1263 says ' + JSON.stringify({ hako: rn.hako, nashi: rn.nashi }) + '), it stays in the box');
    }
    if (PS1) {
      const ans = getNoToru(st, ['w1263-t.md']);
      say(/(^|\n)no w1263-t\.md(\n|$)/.test(ans) && /ok$/.test(ans.trim()), 'F Get-NoToru (ps1 letters): the paper of the box counts as not takeable: ' + JSON.stringify(ans.slice(0, 120)));
    }
    const ri = cmd(st, 'nidaime', ['ireru', '1263', '--yuusen'], t0 + 7300);
    q = readQ(st);
    say(ri.code === 7 && ri.j && ri.j.hako && !q.items.some(x => x.waku === '1263'), 'F ireru of a frame in the box: exit ' + ri.code + ' ' + JSON.stringify(ri.j) + ' (must be 7, not added)');
    const rh = cmd(st, 'nidaime', ['hako'], t0 + 7300);
    say(rh.code === 0 && rh.j && rh.j.hako.length === 1 && rh.j.hako[0].waku === '1263' && rh.j.hako[0].nai.ichidai.length === 1 && rh.j.hako[0].nai.nidaime.length === 1, 'F kakari.js hako: ' + JSON.stringify(rh.j).slice(0, 260));
    // fix the paper (the way of saying), then put it back
    fs.writeFileSync(path.join(st, 'shigoto', 'w1263-t.md'), '# paper w1263-t.md\n\n' + BODY.naosu);
    const rm = cmd(st, 'nidaime', ['modosu', '1263'], t0 + 7400);
    q = readQ(st); const back = q.items.find(x => x.waku === '1263');
    say(rm.code === 0 && rm.j && rm.j.modoshita === '1263' && back && back.tier === 2 && back.seq === 1 && !back.yarenai && !back.hakoIri && !(q.hako || []).length, 'F modosu 1263: exit ' + rm.code + ' ' + JSON.stringify(rm.j) + ' -> back on tier 2 with seq 1, notes cleared, box 0');
    const P2 = panel(st); say(P2.n === 0, 'F panel after modosu: box count ' + P2.n + ' (must be 0) ' + P2.t.slice(0, 120));
    const w3 = hitoTe(st, 'nidaime', 'toru', t0 + 7460);
    say(w3 === '1263', 'F then the second machine takes ' + (w3 || 'nothing') + ' (must be 1263)');
    q = readQ(st); const kz = Object.values(q.hakoKazu || {});
    say(kz.reduce((s, c) => s + (c.ochi || 0), 0) === 1 && kz.reduce((s, c) => s + (c.modoshi || 0), 0) === 1, 'F hakoKazu: ' + JSON.stringify(q.hakoKazu) + ' (ochi 1, modoshi 1)');
  }
  // G
  {
    const st = newStore('G', [['1266', 2, 'ni'], ['3111', 0, 'plain']]);
    const got = [];
    for (const m of [0, 30, 60, 120]) got.push(hitoTe(st, 'ichidai', m % 60 ? 'toru-na' : 'toru', t0 + m * 60));
    const q = readQ(st);
    say(q.items.some(x => x.waku === '1266') && !(q.hako || []).length, 'G 1266 shape (only one machine left a note): the first never takes it, it stays in the queue, box ' + (q.hako || []).length + ' (took ' + got.map(g => g || '-').join(' ') + ')');
    const w = hitoTe(st, 'nidaime', 'toru', t0 + 7300); say(w === '1266', 'G the second machine (which has the path) takes ' + (w || 'nothing'));
  }
  // H
  {
    const st = newStore('H', [['3201', 0, 'tsukuru']]);
    const w1 = hitoTe(st, 'nidaime', 'toru', t0), w2 = hitoTe(st, 'ichidai', 'toru', t0 + 60);
    const q = readQ(st);
    say(!w1 && w2 === '3201' && !(q.hako || []).length, 'H both lack the same path (a thing to make): not boxed, taken by the one that looks second (' + (w1 || '-') + ' / ' + (w2 || '-') + ')');
  }
  // A
  const specA = [['3001', 2, 'ichi'], ['3002', 2, 'ni'], ['3003', 2, 'ryou'], ['3004', 0, 'ryou'], ['3011', 0, 'plain'], ['3012', 0, 'plain'], ['3013', 0, 'plain'], ['3014', 0, 'plain'],
    ['3021', -1, 'plain'], ['3022', -1, 'plain'], ['3023', -1, 'plain'], ['3024', -1, 'plain'], ['3031', -1, 'ichi'], ['3032', -1, 'ni']];
  for (const round of [1, 2]) {
    const st = newStore('A' + round, specA), rs = await douji(st), all = [];
    for (const r of rs) all.push(...r.got.map(w => ({ w, who: r.who })));
    console.log('     A' + round + ': torn reads of the local store tried again: ' + rs.reduce((s, r) => s + (r.yomi || 0), 0));
    say(!rs.some(r => r.err), 'A' + round + ': 12 workers answered ' + rs.filter(r => !r.err).length + '/12' + rs.filter(r => r.err).map(r => ' [' + r.who + '/' + r.how + ': ' + JSON.stringify(r.err) + ']').join(''));
    const boxW = ['3003', '3004'], want = specA.map(s => s[0]).filter(w => !boxW.includes(w));
    const once = want.filter(w => all.filter(g => g.w === w).length === 1);
    say(once.length === want.length, 'A' + round + ': frames taken exactly once ' + once.length + '/' + want.length + (once.length < want.length ? ' (not: ' + want.filter(w => !once.includes(w)).map(w => w + 'x' + all.filter(g => g.w === w).length).join(' ') + ')' : ''));
    const wrong = all.filter(g => (['3001', '3031'].includes(g.w) && g.who !== 'ichidai') || (['3002', '3032'].includes(g.w) && g.who !== 'nidaime'));
    say(!wrong.length, 'A' + round + ': frames of one machine only taken by the other machine: ' + wrong.length);
    say(!all.some(g => boxW.includes(g.w)), 'A' + round + ': frames of the 1263 shape taken: ' + all.filter(g => boxW.includes(g.w)).length + ' (must be 0)');
    const q = readQ(st), hk = (q.hako || []).map(x => x.waku).sort();
    say(hk.join(' ') === '3003 3004' && !q.items.some(x => boxW.includes(x.waku)), 'A' + round + ': the box holds ' + (hk.join(' ') || 'nothing') + ' once each (must be 3003 3004) and the queue does not');
    const ids = q.items.map(x => x.waku).concat(hk).sort();
    say(ids.join(' ') === specA.map(s => s[0]).sort().join(' '), 'A' + round + ': no frame lost or doubled (queue + box = ' + ids.length + '/' + specA.length + ')');
    const bySide = w => all.filter(g => g.who === w).length;
    say(bySide('ichidai') > 0 && bySide('nidaime') > 0, 'A' + round + ': both machines took work (first ' + bySide('ichidai') + ', second ' + bySide('nidaime') + ')');
    const P = panel(st); say(P.n === 2, 'A' + round + ': panel box count ' + P.n + ' (must be 2)');
  }
  // M
  {
    const st = newStore('M', [['3301', 0, 'ryou']]);
    const r0 = cmd(st, 'nidaime', ['modosu', '3301'], t0);
    say(r0.code === 6 && r0.j && r0.j.nashi, 'M modosu of a frame not in the box: exit ' + r0.code + ' ' + JSON.stringify(r0.j));
    hitoTe(st, 'nidaime', 'toru', t0); hitoTe(st, 'ichidai', 'toru', t0 + 60);
    let q = readQ(st); say((q.hako || []).length === 1, 'M 3301 in the box');
    const r1 = cmd(st, 'nidaime', ['modosu', '3301', '--kami', 'w3301-naoshita.md'], t0 + 120);
    say(r1.code === 6 && r1.j && r1.j.nai && (readQ(st).hako || []).length === 1, 'M modosu --kami with a paper not in shigoto/: exit ' + r1.code + ' (stays in the box)');
    fs.writeFileSync(path.join(st, 'shigoto', 'w3301-naoshita.md'), '# paper\n\n' + BODY.plain);
    const r2 = cmd(st, 'nidaime', ['modosu', '3301', '--kami', 'w3301-naoshita.md'], t0 + 180);
    q = readQ(st); const x = q.items.find(y => y.waku === '3301');
    say(r2.code === 0 && x && x.kami.join(',') === 'w3301-naoshita.md', 'M modosu --kami w3301-naoshita.md: exit ' + r2.code + ', papers ' + (x ? x.kami.join(',') : '-'));
    const w = hitoTe(st, 'ichidai', 'toru', t0 + 240); say(w === '3301', 'M then the first machine takes ' + (w || 'nothing'));
    say(!JSON.stringify(q).includes(os.userInfo().username), 'no home name in the queue');
  }
  console.log(bad ? 'RESULT: FAIL ' + bad : 'RESULT: ALL OK');
  process.exit(bad ? 1 : 0);
})();
