#!/usr/bin/env node
'use strict';
// w2014-jou/onaji.js — 紙 2014 の 12 人同時：写しの倉（os.tmpdir()）に作業場 16 を作り、1〜12 で 12 人（node の子）が
//   本物の git で錠を作っては外す（pre-commit と reference-transaction の手掛けで 0.5〜2 秒握る・sparse-checkout set で
//   info/sparse-checkout.lock を握る）。一部の人は自分の場に古い錠（1 時間前の刻）を置いてから続ける。13〜15 にも古い錠を置く。
//   親は jou.js で数え続け（jouMin 0：刻の古さに頼らず、持ち主の見分けだけで見る）、
//     間違い＝生きた錠（置いた古い錠でない物）を「古い」と言った数（0 のはず）
//     見逃し＝置いた古い錠を「古い」と言わなかった数（0 のはず）
//   を数える。12 人を止めた後にもう一度数え、古い錠が置いた物ちょうどになるかも見る。
//   使い方：node onaji.js <回の番号>（一回ずつ打つ）。写しは消さない。本物の作業場・倉には触らない。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ENV = Object.assign({}, process.env, { GIT_AUTHOR_NAME: 'onaji', GIT_AUTHOR_EMAIL: 'o@example.invalid', GIT_COMMITTER_NAME: 'onaji', GIT_COMMITTER_EMAIL: 'o@example.invalid', GIT_CONFIG_NOSYSTEM: '1' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
function g(cwd, args, useC) {
  const a = ['-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main'].concat(args);
  const r = cp.spawnSync('git', useC === false ? a : ['-C', cwd].concat(a), { cwd, encoding: 'utf8', env: ENV, windowsHide: true });
  return { code: r.status, out: (r.stdout || '').trim(), err: r.stderr || '' };
}
function G(cwd, args) { const r = g(cwd, args); if (r.code !== 0) throw new Error('git ' + args.join(' ') + '：' + r.err); return r.out; }
function ga(cwd, args, useC) {   // 待たない git（子が握る間も親の数えは進む）
  const a = ['-c', 'commit.gpgsign=false'].concat(args);
  return new Promise(res => { const ch = cp.spawn('git', useC ? ['-C', cwd].concat(a) : a, { cwd, env: ENV, windowsHide: true, stdio: 'ignore' }); ch.on('close', c => res(c)); ch.on('error', () => res(-1)); });
}
const W = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const OLD = (f) => { const t = (Date.now() - 3600e3) / 1000; fs.utimesSync(f, t, t); };

// ---- 子：一人分の紙 ----
async function ko(dir, idx, stopF, readyF, plantF) {
  const ticks = Math.round((Date.now() - process.uptime() * 1000 + 62135596800000) * 1e4);
  W(dir + '.tsukau', process.pid + '|' + ticks + '|' + new Date().toISOString());
  const gd = G(dir, ['rev-parse', '--absolute-git-dir']), cd = G(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  const useC = idx % 2 === 0;   // 半分は git -C <道>、半分は cwd だけ（命令の字に道が無い）
  const planted = [];
  // 古い錠は、先に名を知らせてから、刻を古くした写しを名替えで一度に置く（親が「置いた物か」を取り違えない）
  const plant = (f) => { planted.push(f); W(plantF, JSON.stringify(planted)); const t = plantF + '.' + planted.length; W(t, ''); OLD(t); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.renameSync(t, f); };
  // 古い錠を置く人：自分の動きを止めない種だけ（1：sparse-checkout.lock を置いて sparse は打たない／3：共通の refs の古い錠／
  //   5：HEAD.lock を置いて commit は打たない・ref の更新だけ）
  let noSparse = false, noCommit = false;
  let n = 0, made = { index: 0, sparse: 0, ref: 0 };
  const t0 = Date.now();
  while (!fs.existsSync(stopF)) {
    if (Date.now() - t0 > 1500 && !planted.length && !fs.existsSync(readyF)) {
      if (idx % 6 === 1) { plant(path.join(gd, 'info', 'sparse-checkout.lock')); noSparse = true; }
      if (idx % 6 === 3) plant(path.join(cd, 'refs', 'heads', 'nidaime', 'wfuru-' + idx + '.lock'));
      if (idx % 6 === 5) { plant(path.join(gd, 'HEAD.lock')); noCommit = true; }
      if (idx % 6 === 0) plant(path.join(cd, 'refs', 'remotes', 'origin', 'furu-' + idx + '.lock'));
      W(plantF, JSON.stringify(planted));
    }
    const op = n++ % 3;
    if (op === 0 && !noCommit) { W(path.join(dir, 'k' + idx + '.txt'), String(n)); await ga(dir, ['add', 'k' + idx + '.txt'], useC); if (await ga(dir, ['commit', '-q', '-m', 'ko ' + idx + ' ' + n], useC) === 0) made.index++; }
    else if (op === 1 && !noSparse) { if (await ga(dir, ['sparse-checkout', 'set', n % 2 ? 'oo' : 'pp'], useC) === 0) made.sparse++; }
    else { if (await ga(dir, ['update-ref', 'refs/heads/nidaime/wko-' + idx + '-x', 'HEAD'], useC) === 0) made.ref++; }
    if (Date.now() - t0 > 4000 && !fs.existsSync(readyF)) W(readyF, JSON.stringify(made));
  }
  W(readyF, JSON.stringify(made));
  if (!fs.existsSync(plantF)) W(plantF, JSON.stringify(planted));
  process.exit(0);
}

// ---- 親 ----
async function oya(kai) {
  const J = require('./jou.js');
  const t0 = Date.now();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'w2014-onaji-' + kai + '-'));
  const origin = path.join(root, 'origin.git'), clone = path.join(root, 'clone'), base = path.join(root, 'wt');
  fs.mkdirSync(origin); G(origin, ['init', '-q', '--bare', '-b', 'main']);
  G(root, ['clone', '-q', origin, clone]);
  W(path.join(clone, 'a.txt'), 'a\n');
  for (let i = 0; i < 40; i++) { W(path.join(clone, 'oo', 'f' + i + '.txt'), 'o' + i); W(path.join(clone, 'pp', 'f' + i + '.txt'), 'p' + i); }   // sparse-checkout set が錠を握る間を作る
  G(clone, ['add', '-A']); G(clone, ['commit', '-q', '-m', 'hajime']); G(clone, ['push', '-q', 'origin', 'HEAD:main']); G(clone, ['fetch', '-q', 'origin']);
  // 錠を握る手掛け（写しの倉の .git/hooks だけ・sh の sleep）
  const hk = path.join(clone, '.git', 'hooks');
  W(path.join(hk, 'pre-commit'), '#!/bin/sh\nsleep 1\n');
  W(path.join(hk, 'reference-transaction'), '#!/bin/sh\ncat >/dev/null\n[ "$1" = prepared ] && sleep 1\nexit 0\n');
  fs.mkdirSync(base);
  const P = (i) => 'k' + kai + '-' + String(i).padStart(2, '0');
  const mk = (i) => { const d = path.join(base, String(i)); G(clone, ['worktree', 'add', '-q', '-b', 'nidaime/w' + P(i), d.replace(/\\/g, '/'), 'origin/main']); G(d, ['sparse-checkout', 'set', 'oo']); W(d + '.tsukau', 'free|x'); return d; };
  for (let i = 1; i <= 16; i++) mk(i);
  // 13〜15：走っていない場の古い錠（答えの分かっている物）
  const plantedOya = [];
  const plantO = (f) => { W(f, ''); OLD(f); plantedOya.push(f); };
  const gd = (i) => G(path.join(base, String(i)), ['rev-parse', '--absolute-git-dir']);
  plantO(path.join(gd(13), 'index.lock')); plantO(path.join(gd(13), 'info', 'sparse-checkout.lock'));
  plantO(path.join(gd(14), 'HEAD.lock'));
  plantO(path.join(clone, '.git', 'refs', 'heads', 'nidaime', 'w' + P(15) + '.lock'));
  plantO(path.join(clone, '.git', 'info', 'sparse-checkout.lock'));
  const tukuri = (Date.now() - t0) / 1000;

  const stopF = path.join(root, 'stop'), rd = (i) => path.join(root, 'ready-' + i + '.json'), pl = (i) => path.join(root, 'plant-' + i + '.json');
  const kids = [];
  for (let i = 1; i <= 12; i++) kids.push(cp.spawn(process.execPath, [__filename, 'ko', path.join(base, String(i)), String(i), stopF, rd(i), pl(i)], { stdio: 'ignore', windowsHide: true }));
  const opt = { base, n: 16, clone, kura: [], jouMin: 0 };
  const plantedAll = () => { let a = plantedOya.slice(); for (let i = 1; i <= 12; i++) { try { a = a.concat(JSON.parse(fs.readFileSync(pl(i), 'utf8'))); } catch (e) { } } return new Set(a.map(J.norm)); };
  let machigai = 0, minogashi = 0, scans = 0, scanMs = [], ikiteruMita = 0, kietaMita = 0;
  const shuMita = {}, bads = [];
  const check = (r, planted, mae) => {
    scans++; scanMs.push(r.byou * 1000);
    for (const x of r.items) {
      const isPlant = planted.has(J.norm(x.p));
      if (!isPlant && x.wake === 'furui') { machigai++; bads.push(['machigai', x.basho, x.name, x.wake]); }
      if (!isPlant && (x.wake === 'ikiteru' || x.wake === 'kieta')) { if (x.wake === 'ikiteru') ikiteruMita++; else kietaMita++; const s = x.name.replace(/^refs\/.*$/, 'refs/**'); shuMita[s] = (shuMita[s] || 0) + 1; }
    }
    for (const p of mae) if (!r.items.some(x => J.norm(x.p) === p && x.wake === 'furui')) { minogashi++; bads.push(['minogashi', p]); }
  };
  const allReady = () => Array.from({ length: 12 }, (_, k) => fs.existsSync(rd(k + 1)) && fs.existsSync(pl(k + 1))).every(Boolean);
  const tw = Date.now();
  await sleep(300);
  while ((!allReady() || Date.now() - tw < 10000) && Date.now() - tw < 18000) {
    const mae = new Set(Array.from(plantedAll()).filter(p => fs.existsSync(p)));   // 数える前から在る置いた錠（見逃しはこれで見る）
    const r = await J.kazoe(opt);
    check(r, plantedAll(), mae);   // 間違いは数えた後の知らせで見る（数える間に置かれた物も置いた物）
  }
  W(stopF, '1');
  await Promise.all(kids.map(k => new Promise(r => k.on('exit', r))));
  const planted = plantedAll();
  const ato = await J.kazoe(opt);
  const atoFurui = ato.items.filter(x => x.wake === 'furui').map(x => J.norm(x.p));
  const atoMachigai = atoFurui.filter(p => !planted.has(p)).length, atoMinogashi = Array.from(planted).filter(p => !atoFurui.includes(p)).length;
  let made = { index: 0, sparse: 0, ref: 0 };
  for (let i = 1; i <= 12; i++) { try { const m = JSON.parse(fs.readFileSync(rd(i), 'utf8')); for (const k in made) made[k] += m[k] || 0; } catch (e) { } }
  const s = scanMs.slice().sort((a, b) => a - b);
  const out = { kai, hito: 12, scans, machigai, minogashi, oita: planted.size, ikiteruMita, kietaMita, shuMita, gitNoTe: made,
    ato: { furui: atoFurui.length, machigai: atoMachigai, minogashi: atoMinogashi }, ichikaiMs: { naka: Math.round(s[Math.floor(s.length / 2)]), saidai: Math.round(s[s.length - 1]) },
    tukuriByou: tukuri, zenbuByou: (Date.now() - t0) / 1000, utsushi: root, bads: bads.slice(0, 10) };
  console.log(JSON.stringify(out));
  const ok = machigai === 0 && minogashi === 0 && atoMachigai === 0 && atoMinogashi === 0 && ikiteruMita > 0 && planted.size > 0;
  console.log(ok ? '合格（生きた錠を古いと言った数 0・見逃した古い錠 0）' : '不合格');
  process.exit(ok ? 0 : 1);
}

if (process.argv[2] === 'ko') ko(process.argv[3], Number(process.argv[4]), process.argv[5], process.argv[6], process.argv[7]).catch(e => { try { fs.writeFileSync(process.argv[6], JSON.stringify({ err: String(e) })); } catch (er) { } process.exit(1); });
else oya(process.argv[2] || '1').catch(e => { console.log('落ちた：' + e.stack); process.exit(1); });
