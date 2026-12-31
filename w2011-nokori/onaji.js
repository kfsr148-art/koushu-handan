#!/usr/bin/env node
'use strict';
// w2011-nokori/onaji.js — 12 人同時：写しの倉（os.tmpdir()）に作業場 16 を作り、1〜12 で 12 人（node の子）が同時に
//   書きかけ・commit・stash・錠を作る間、親が nokori.js で何度も数える。13〜15 には済んだ紙・途中の紙・返りの無い紙の
//   残りを先に置く（答えの分かっている忘れ物）。見る物：
//     間違い＝走っている紙の書きかけを忘れ物と言った数（0 のはず）
//     見逃し＝置いた忘れ物を数え落とした数（0 のはず）・12 人が止まった後に、12 人の残りを数え落とした数（0 のはず）
//   使い方：node onaji.js <回の番号>（一回ずつ打つ。本物の手の一覧＝PowerShell で生き死にを見る）。写しは消さない。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ENV = Object.assign({}, process.env, { GIT_AUTHOR_NAME: 'onaji', GIT_AUTHOR_EMAIL: 'o@example.invalid', GIT_COMMITTER_NAME: 'onaji', GIT_COMMITTER_EMAIL: 'o@example.invalid', GIT_CONFIG_NOSYSTEM: '1' });
function g(cwd, args) {
  const r = cp.spawnSync('git', ['-C', cwd, '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main'].concat(args), { encoding: 'utf8', env: ENV, windowsHide: true });
  return { code: r.status, out: (r.stdout || '').trim(), err: r.stderr || '' };
}
function G(cwd, args) { const r = g(cwd, args); if (r.code !== 0) throw new Error('git ' + args.join(' ') + '：' + r.err); return r.out; }
const W = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const OLD = (f) => { const t = (Date.now() - 3600e3) / 1000; fs.utimesSync(f, t, t); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ---- 子：一人分の紙 ----
async function ko(dir, idx, stopF, readyF) {
  const ticks = Math.round((Date.now() - process.uptime() * 1000 + 62135596800000) * 1e4);
  W(dir + '.tsukau', process.pid + '|' + ticks + '|' + new Date().toISOString());   // 作業場の印（はじめに）
  const made = { kaki: 0, eda: 0, stash: 0, jou: 0 };
  const rnd = () => 500 + Math.floor(Math.random() * 2500);   // 一手ごとに間を空ける（数える間に紙が進む）
  await sleep(rnd());
  W(path.join(dir, 'kaki-' + idx + '.txt'), 'k'); made.kaki = 1;                               // 未追跡
  await sleep(rnd());
  if (idx % 2 === 0) { W(path.join(dir, 'e' + idx + '.txt'), 'e'); G(dir, ['add', 'e' + idx + '.txt']); G(dir, ['commit', '-q', '-m', 'ko ' + idx]); made.eda = 1; }
  await sleep(rnd());
  if (idx % 3 === 0) {                                                                       // stash（皆で一つの refs/stash・取り合いはやり直す）
    W(path.join(dir, 'a.txt'), 'stash ' + idx + '\n');
    for (let k = 0; k < 40; k++) { const r = g(dir, ['stash', 'push', '-q', '-m', 'ko ' + idx, '--', 'a.txt']); if (r.code === 0) { made.stash = 1; break; } await sleep(100 + Math.random() * 200); }
  }
  W(path.join(dir, 'a.txt'), 'kaki ' + idx + '\n');                                            // 追跡しているファイルの書きかけ
  if (idx % 4 === 1) { W(path.join(G(dir, ['rev-parse', '--absolute-git-dir']), 'index.lock'), ''); made.jou = 1; }   // git が錠を握っている形（最後に）
  W(readyF, JSON.stringify(made));
  while (!fs.existsSync(stopF)) await sleep(100);
  process.exit(0);
}

// ---- 親 ----
async function oya(kai) {
  const N = require('./nokori.js');
  const t0 = Date.now();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'w2011-onaji-' + kai + '-'));
  const origin = path.join(root, 'origin.git'), clone = path.join(root, 'clone'), base = path.join(root, 'wt'), kekka = path.join(root, 'kekka');
  fs.mkdirSync(origin); G(origin, ['init', '-q', '--bare', '-b', 'main']);
  G(root, ['clone', '-q', origin, clone]);
  W(path.join(clone, 'a.txt'), 'a\n'); G(clone, ['add', 'a.txt']); G(clone, ['commit', '-q', '-m', 'hajime']); G(clone, ['push', '-q', 'origin', 'HEAD:main']); G(clone, ['fetch', '-q', 'origin']);
  fs.mkdirSync(base); fs.mkdirSync(kekka);
  const K = (n, m) => W(path.join(kekka, n + '.md'), 'x\n\nMARK: ' + m + '\n');
  const P = (i) => 'k' + kai + '-' + String(i).padStart(2, '0');   // 紙の名（回ごとに違う）
  const mk = (i, eda) => { const d = path.join(base, String(i)); G(clone, ['worktree', 'add', '-q', '-b', eda, d.replace(/\\/g, '/'), 'origin/main']); W(d + '.tsukau', 'free|x'); return d; };
  for (let i = 1; i <= 12; i++) mk(i, 'nidaime/w' + P(i));
  // 答えの分かっている忘れ物
  const truth = [];
  const d13 = mk(13, 'nidaime/w' + P(13)); K(P(13), 'OWARI'); W(path.join(d13, 'nokori.txt'), 'n'); truth.push({ shu: 'kaki', kami: P(13), wake: 'sunda' });
  W(path.join(d13, 'a.txt'), 's\n'); G(d13, ['stash', 'push', '-q', '-m', 'ato']); truth.push({ shu: 'stash', kami: P(13), wake: 'sunda' });
  const d14 = mk(14, 'nidaime/w' + P(14)); K(P(14), 'TOCHUU'); W(path.join(d14, 'c.txt'), 'c'); G(d14, ['add', 'c.txt']); G(d14, ['commit', '-q', '-m', 'tochuu']);
  truth.push({ shu: 'eda', kami: P(14), wake: 'tochuu' });
  const l14 = path.join(G(d14, ['rev-parse', '--absolute-git-dir']), 'index.lock'); W(l14, ''); OLD(l14); truth.push({ shu: 'jou', kami: P(14), wake: 'tochuu' });
  const d15 = mk(15, 'nidaime/w' + P(15)); W(path.join(d15, 'a.txt'), 'nashi\n'); truth.push({ shu: 'kaki', kami: P(15), wake: 'nashi' });
  mk(16, 'nidaime/w' + P(16)); K(P(16), 'OWARI');   // きれいな作業場（数えない）
  G(clone, ['branch', 'nidaime/w' + P(20), 'nidaime/w' + P(14)]); K(P(20), 'OWARI'); truth.push({ shu: 'eda', kami: P(20), wake: 'sunda' });
  const tukuri = (Date.now() - t0) / 1000;

  // 12 人を同時に
  const stopF = path.join(root, 'stop'), rd = (i) => path.join(root, 'ready-' + i + '.json');
  const kids = [];
  for (let i = 1; i <= 12; i++) kids.push(cp.spawn(process.execPath, [__filename, 'ko', path.join(base, String(i)), String(i), stopF, rd(i)], { stdio: 'ignore', windowsHide: true }));
  const hashiruNa = new Set(Array.from({ length: 12 }, (_, k) => P(k + 1)));
  const opt = { clone, base, n: 16, kura: [], kekkaDir: kekka, lsRemote: false };
  let machigai = 0, minogashi = 0, scans = 0, scanMs = [], hashiruMitsuketa = 0;
  const check = (r) => {
    scans++; scanMs.push(r.byou * 1000);
    const bad = r.items.filter(x => hashiruNa.has(x.kami) && x.wake !== 'hashiru');
    machigai += bad.length;
    for (const t of truth) if (!r.items.some(x => x.shu === t.shu && x.kami === t.kami && x.wake === t.wake)) minogashi++;
    const yobun = r.items.filter(x => !['hashiru', 'ugoku', 'onaji'].includes(x.wake) && !hashiruNa.has(x.kami) && !truth.some(t => t.shu === x.shu && t.kami === x.kami));
    machigai += yobun.length;
    if (process.env.ONAJI_MI && (bad.length || yobun.length)) console.error(JSON.stringify({ scan: scans, bad: bad.concat(yobun).map(x => [x.shu, x.basho, x.kami, x.wake]), basho: r.basho.map(b => [b.n, b.mark, b.live]).filter(b => !b[2]) }));
  };
  const allReady = () => Array.from({ length: 12 }, (_, k) => fs.existsSync(rd(k + 1))).every(Boolean);
  const tw = Date.now();
  await sleep(150);   // 子が印を書くまで（印より先に数えると、まだ紙が始まっていない）
  while (!allReady() && Date.now() - tw < 15000) check(await N.kazoe(opt));
  const last = await N.kazoe(opt); check(last);
  // 12 人の作った物が、走っている側で全部見えたか
  let kidMade = 0;
  for (let i = 1; i <= 12; i++) {
    const m = JSON.parse(fs.readFileSync(rd(i), 'utf8'));
    for (const shu of ['kaki', 'eda', 'stash', 'jou']) if (m[shu]) { kidMade++; if (last.items.some(x => x.shu === shu && x.kami === P(i) && x.wake === 'hashiru')) hashiruMitsuketa++; }
  }
  // 止めた後：12 人の残りは全部「返りの無い紙の残り」になるはず（錠は出来て間もないので jouMin 0 で見る）
  W(stopF, '1');
  await Promise.all(kids.map(k => new Promise(r => k.on('exit', r))));
  const ato = await N.kazoe(Object.assign({}, opt, { jouMin: 0 }));
  let atoMinogashi = 0, atoMachigai = 0;
  for (let i = 1; i <= 12; i++) {
    const m = JSON.parse(fs.readFileSync(rd(i), 'utf8'));
    for (const shu of ['kaki', 'eda', 'stash', 'jou']) if (m[shu] && !ato.items.some(x => x.shu === shu && x.kami === P(i) && x.wake === 'nashi')) atoMinogashi++;
  }
  for (const t of truth) if (!ato.items.some(x => x.shu === t.shu && x.kami === t.kami && x.wake === t.wake)) atoMinogashi++;
  atoMachigai = ato.items.filter(x => x.wake === 'hashiru').length;
  const s = scanMs.slice().sort((a, b) => a - b);
  const out = { kai, hito: 12, scans, machigai, minogashi, hashiru: hashiruMitsuketa + '/' + kidMade, ato: { wasure: ato.wasure, minogashi: atoMinogashi, machigai: atoMachigai },
    ichikaiMs: { naka: Math.round(s[Math.floor(s.length / 2)]), saidai: Math.round(s[s.length - 1]) }, tukuriByou: tukuri, zenbuByou: (Date.now() - t0) / 1000, utsushi: root };
  console.log(JSON.stringify(out));
  const ok = machigai === 0 && minogashi === 0 && hashiruMitsuketa === kidMade && atoMinogashi === 0 && atoMachigai === 0;
  console.log(ok ? '合格（間違い 0・見逃し 0）' : '不合格');
  process.exit(ok ? 0 : 1);
}

if (process.argv[2] === 'ko') ko(process.argv[3], Number(process.argv[4]), process.argv[5], process.argv[6]).catch(e => { console.error(e); process.exit(1); });
else oya(process.argv[2] || '1').catch(e => { console.log('落ちた：' + e.stack); process.exit(1); });
