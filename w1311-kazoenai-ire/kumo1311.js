#!/usr/bin/env node
// kumo1311.js - the test of paper w1311-kazoenai-ire-wake-2 (frame 1311, split 2): copies only.
//   Part A of ../w1310-korekara-michi/kumo1310.js, the same papers and the same count, for two texts:
//     mae = mae/kakari.js (a copy of this machine's ~/.claude/kakari.js before the fix goes in)
//     ato = ato/kakari.js (a copy of main's w1310-korekara-michi/ato/kakari.js)
//   The queue is a local store (KAKARI_STORE) under a temp dir, the home is a temp home (KAKARI_HOME), the clock is KAKARI_NOW.
//   The real queue, gh, ntfy and the real ~/.claude are not touched.
//   Fast-forward: 12 frames, each split into 2 papers (a plain one + one of the mix), 4 workers (ichidai 2 / nidaime 2),
//   the clock moved by 30 / 60 / 120 minutes a tick, 10 ticks.
//   The count (the same for mae and ato): the split papers no one took by the end (left), by kind of paper.
//   node kumo1311.js [--form mae|ato] [--work <dir>]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const D = __dirname, FORMS = { mae: path.join(D, 'mae', 'kakari.js'), ato: path.join(D, 'ato', 'kakari.js') };
const work = path.resolve(argOf('--work') || os.tmpdir());
const T0 = 1800000000;
const MIX = [
  ['tsukuru-kaku', n => '- 結果を `~/.claude/w' + n + '-kekka.md` に書く。'],
  ['tsukuru-atarashii', n => '- `~/.claude/w' + n + '-shin.js` を新しく作る。'],
  ['tsukuru-oya-nai', n => '- 調べた訳を `~/.claude/w' + n + '/kekka.md` に書く。'],
  ['yomu-aru', () => '- `~/.claude/aru.ps1` を読む。'],
  ['yomu-nai', () => '- `~/.claude/nai-dake.ps1` を直す。'],
  ['michi-nashi', () => '- 道の無い紙。'],
];
function setup(form, tag) {
  const tmp = fs.mkdtempSync(path.join(work, 't1311-' + tag + '-'));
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
    for (const w of W) {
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
// the wanted numbers (the same as kumo1310.js): mae leaves the papers of files to make; ato leaves none of them; no double take.
const want = (c, form) => {
  const k = c.byKind, tk = (k['tsukuru-kaku'] || 0) + (k['tsukuru-atarashii'] || 0);
  const nonaI = (k['michi-nashi'] || 0) + (k['yomu-aru'] || 0);
  return !c.dbl && nonaI === 0 && (form === 'mae' ? tk > 0 : tk === 0) && (k['yomu-nai'] || 0) > 0;
};
const R = [], forms = argOf('--form') ? [argOf('--form')] : ['mae', 'ato'];
for (const step of [30, 60, 120]) for (const form of forms) { const c = partA(form, step); R.push(['A' + step + ' ' + form, want(c, form)]); }
const bad = R.filter(r => !r[1]);
console.log(bad.length ? 'NG ' + bad.map(r => r[0]).join(', ') : 'ALL OK (' + R.length + '/' + R.length + ')');
process.exitCode = bad.length ? 1 : 0;
