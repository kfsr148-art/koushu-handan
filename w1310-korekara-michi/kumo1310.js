#!/usr/bin/env node
// kumo1310.js - the test of paper w1310-korekara-michi-wake-2 (frame 1310, split 2): copies only.
//   The queue is a local store (KAKARI_STORE) under a temp dir, the home is a temp home (KAKARI_HOME), the clock is KAKARI_NOW.
//   The real queue (koushu-state nidaime narabi/), gh, ntfy and the real ~/.claude are not touched.
//   The same papers, the same count, for the text before (mae/kakari.js) and after (ato/kakari.js = split 1):
//     A  fast-forward: 6 frames, each split into 2 papers (a plain one + one of the mix below), 4 workers
//        (ichidai 2 / nidaime 2), the clock moved by 30 / 60 / 120 minutes a tick, 10 ticks (5 / 10 / 20 hours).
//     B  12 worker processes at once (ichidai 6 / nidaime 6, worker1310.js), two rounds: split, take, done.
//        A paper taken twice (two takes with no end between, or by two workers) is counted as a double take.
//   The count (the same for mae and ato): the split papers no one took by the end (left), by kind of paper.
//   node kumo1310.js [--A] [--B] [--form mae|ato] [--kai 1|2] [--work <dir>]   (no --A/--B: both; no --form: both; no --kai: 1 and 2)
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2), has = k => argv.includes(k), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const D = __dirname, FORMS = { mae: path.join(D, 'mae', 'kakari.js'), ato: path.join(D, 'ato', 'kakari.js') };
const work = path.resolve(argOf('--work') || os.tmpdir());
const doA = has('--A') || !has('--B'), doB = has('--B') || !has('--A');
const T0 = 1800000000;
// the mix: kind -> the line of the paper. The temp home has ~/.claude/ and ~/.claude/aru.ps1 only.
const MIX = [
  ['tsukuru-kaku', n => '- 結果を `~/.claude/w' + n + '-kekka.md` に書く。'],              // a file to make (書く), its folder is there
  ['tsukuru-atarashii', n => '- `~/.claude/w' + n + '-shin.js` を新しく作る。'],           // a file to make (新しく), its folder is there
  ['tsukuru-oya-nai', n => '- 調べた訳を `~/.claude/w' + n + '/kekka.md` に書く。'],       // a file to make, its folder is not there either
  ['yomu-aru', () => '- `~/.claude/aru.ps1` を読む。'],                                   // a path that is there
  ['yomu-nai', () => '- `~/.claude/nai-dake.ps1` を直す。'],                              // a path to read that is not there
  ['michi-nashi', () => '- 道の無い紙。'],
];
function setup(form, tag) {
  const tmp = fs.mkdtempSync(path.join(work, 't1310-' + tag + '-'));
  const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin); fs.copyFileSync(FORMS[form], path.join(bin, 'kakari.js'));
  const home = path.join(tmp, 'home'); fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
  fs.writeFileSync(path.join(home, '.claude', 'aru.ps1'), '# there\n');
  const storeDir = path.join(tmp, 'store');
  for (const d of ['narabi', 'shigoto', 'kekka', 'temachi', '_main']) fs.mkdirSync(path.join(storeDir, d), { recursive: true });
  Object.assign(process.env, { KAKARI_STORE: storeDir, KAKARI_SAIYUSEN_DIR: tmp, KAKARI_FREE_MB: '8000', KAKARI_IKI_MAI_S: '0', KAKARI_HOME: home, KAKARI_NOFETCH: '1', KAKARI_JIBUN_DIR: tmp, KAKARI_NOW: String(T0) });
  const kj = path.join(bin, 'kakari.js'); delete require.cache[kj];
  const K = require(kj), st = K.dirStore(storeDir);
  return { tmp, storeDir, kj, K, st };
}
// frames 9601..: the parent paper goes in, nidaime takes it and splits it into [plain, mix kind]
function fill(E, nFrames) {
  const { K, st, storeDir, tmp } = E; let nf = 0;
  for (let i = 0; i < nFrames; i++) {
    const w = String(9601 + i), kind = MIX[i % MIX.length];
    fs.writeFileSync(path.join(storeDir, 'shigoto', 'w' + w + '-oya.md'), '# parent ' + w + '\n- 道の無い紙。\n');
    K.ireruKami(st, w, 0, { kami: 'w' + w + '-oya.md' });
    const t = K.toruNa(st, 'nidaime', w, 'w' + w + '-oya.md');
    if (t.waku !== w) throw new Error('parent not taken ' + w + ' ' + JSON.stringify(t));
    const ps = [['michi-nashi', MIX[5][1]], kind].map(([kn, f]) => { const p = path.join(tmp, 'p' + (++nf) + '-k' + kn + '.md'); fs.writeFileSync(p, '# piece of ' + w + ' (' + kn + ')\n' + f(w) + '\n'); return p; });
    const r = K.wakeru(st, 'nidaime', w, ps, 'w' + w + '-oya.md');
    if (!r.waketa) throw new Error('not split ' + w + ' ' + JSON.stringify(r));
    // the names in the queue are <parent>-wake-N.md: keep the kind by the order (1 plain, 2 the mix)
    E.kinds = E.kinds || {}; E.kinds[r.kami[0]] = 'michi-nashi'; E.kinds[r.kami[1]] = kind[0];
  }
}
const narabiOf = E => JSON.parse(E.st.get('narabi/narabi.json').text);
function pieces(E) { const out = []; for (const x of narabiOf(E).items.concat(narabiOf(E).hako || [])) if (x.wake) for (const k of x.wake.kami) out.push({ waku: x.waku, kami: k }); return out; }
function count(E, taken) {
  const left = {}; let all = 0, n = 0;
  for (const p of pieces(E)) { n++; if (!taken.has(p.waku + '/' + p.kami)) { all++; const k = E.kinds[p.kami]; left[k] = (left[k] || 0) + 1; } }
  return { pieces: n, left: all, byKind: left };
}
function partA(form, step) {
  const E = setup(form, 'A' + step + form), { K, st } = E; fill(E, 12);
  let t = T0 + 60; const taken = new Set(); let dbl = 0;
  const W = [0, 1, 2, 3].map(i => ({ who: i % 2 ? 'nidaime' : 'ichidai' }));
  for (let n = 0; n < 10; n++) {
    t += step * 60; process.env.KAKARI_NOW = String(t);
    const held = [];
    for (const w of W) {   // as the runner: the free papers in queue order, toru-na <frame> --kami <paper>
      let got = null;
      for (const x of K.juni(narabiOf(E).items)) {
        if (x.sumi || x.temachi || !x.wake || x.taken) continue;
        for (const k of K.wakeAki(x)) { const r = K.toruNa(st, w.who, x.waku, k); if (r.waku && r.kami === k && !r.tsuzuki) { got = { waku: x.waku, kami: k }; break; } }
        if (got) break;
      }
      if (got) { const key = got.waku + '/' + got.kami; if (taken.has(key)) dbl++; taken.add(key); held.push([w, got]); }
    }
    for (const [w, g] of held) K.sumi(st, w.who, g.waku, g.kami);
  }
  const c = count(E, taken);
  console.log('A ' + form + ' step ' + step + ': pieces ' + c.pieces + ' taken ' + taken.size + ' left ' + c.left + ' ' + JSON.stringify(c.byKind) + ' double ' + dbl);
  return Object.assign(c, { dbl });
}
function partB(form, kai) {
  const E = setup(form, 'B' + kai + form); fill(E, 24);
  const logF = path.join(E.tmp, 'log.jsonl'); fs.writeFileSync(logF, '');
  const start = Date.now() + 1500, ws = [];
  for (let i = 0; i < 12; i++) ws.push(cp.spawn(process.execPath, [path.join(D, 'worker1310.js'), E.kj, E.storeDir, i % 2 ? 'nidaime' : 'ichidai', logF, String(start), String(i)], { env: process.env, stdio: 'inherit' }));
  return Promise.all(ws.map(p => new Promise(r => p.on('exit', r)))).then(() => {
    const ev = fs.readFileSync(logF, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
    const taken = new Set(), holder = new Map(); let dbl = 0, crash = 0, sumiDame = 0;
    for (const e of ev.sort((a, b) => a.t - b.t || (a.ev === 'end' ? -1 : 1))) {
      if (e.ev === 'crash') crash++;
      if (e.ev === 'sumiDame') sumiDame++;
      if (e.ev === 'take') { const key = e.waku + '/' + e.kami; if (holder.has(key) || taken.has(key)) dbl++; taken.add(key); holder.set(key, e.id); }
      if (e.ev === 'end') holder.delete(e.waku + '/' + e.kami);
    }
    const c = count(E, taken);
    console.log('B ' + form + ' kai ' + kai + ': workers 12 pieces ' + c.pieces + ' taken ' + taken.size + ' left ' + c.left + ' ' + JSON.stringify(c.byKind) + ' double ' + dbl + ' crash ' + crash + ' sumiDame ' + sumiDame);
    return Object.assign(c, { dbl, crash, sumiDame });
  });
}
(async () => {
  const R = [];
  // the wanted numbers: mae leaves the papers of files to make; ato leaves only the paths that can not be done here
  //   (yomu-nai and tsukuru-oya-nai: split 1 keeps them as "yarenai"); no double take; no crash.
  const want = (c, form) => {
    const k = c.byKind, tk = (k['tsukuru-kaku'] || 0) + (k['tsukuru-atarashii'] || 0);
    const nonaI = (k['michi-nashi'] || 0) + (k['yomu-aru'] || 0);
    return !c.dbl && !c.crash && nonaI === 0 && (form === 'mae' ? tk > 0 : tk === 0) && (k['yomu-nai'] || 0) > 0;
  };
  const forms = argOf('--form') ? [argOf('--form')] : ['mae', 'ato'], kais = argOf('--kai') ? [Number(argOf('--kai'))] : [1, 2];
  if (doA) for (const step of [30, 60, 120]) for (const form of forms) { const c = partA(form, step); R.push(['A' + step + ' ' + form, want(c, form)]); }
  if (doB) for (const kai of kais) for (const form of forms) { const c = await partB(form, kai); R.push(['B' + kai + ' ' + form, want(c, form)]); }
  const bad = R.filter(r => !r[1]);
  console.log(bad.length ? 'NG ' + bad.map(r => r[0]).join(', ') : 'ALL OK (' + R.length + '/' + R.length + ')');
  process.exitCode = bad.length ? 1 : 0;
})();
