#!/usr/bin/env node
'use strict';
// w2014-jou/onaji.js — 紙 2014 の 12 人同時。三手に分けて一手ずつ打つ（一手は 60 秒の内）。
//   node onaji.js tsukuri <回>  写し作り：写しの倉（os.tmpdir()/w2014-onaji-k<回>）に作業場 16 を作る。続きから何度でも打てる
//                               （一手 20 秒で切って「続きあり」と出す。済めば「写し作り済み」）。最後に古い錠（答えの分かっている物）を置き、手掛けを入れる。
//   node onaji.js hashiri <回>  12 人の走り：1〜12 で 12 人（node の子）が本物の git で錠を作っては外す。一部の人は自分の場に古い錠を置いてから続ける。
//                               数える手（miru：12 人の兄弟の子。親の側だと jou.js が「自分の git」として外すので）が jou.js で数え続ける。
//   node onaji.js kazoeru <回>  数える：12 人を止めた後にもう一度数え、答え合わせと秒の並べを出す（kekka.json にも置く）。
//   錠を握る手掛け（写しの倉の hooks だけ）は時間では待たない：握ったら nigiri/<id> を置き、数える手が hanase/<id> を置くまで握る
//     （fs.watch で印の置かれるのを受けるだけ。終わりの stop の印でも離す）。
//   数える手は、数える前から握られていた錠の半分を、手の一覧を読む直前に離す。残りは数えた後に離す。
//   数える間に閉じた錠は、誰も走らない wt\16 の index.lock を毎回置き、錠の一覧の後・手の一覧の前に閉じて混ぜる（kieta のはず）。
//     間違い＝生きた錠（置いた古い錠でない物）を「古い」と言った数（0 のはず）
//     見逃し＝数える前から在った置いた古い錠を「古い」と言わなかった数（0 のはず）
//   本物の作業場・倉・~/.claude には触らない。写しは消さない。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ENV = Object.assign({}, process.env, { GIT_AUTHOR_NAME: 'onaji', GIT_AUTHOR_EMAIL: 'o@example.invalid', GIT_COMMITTER_NAME: 'onaji', GIT_COMMITTER_EMAIL: 'o@example.invalid', GIT_CONFIG_NOSYSTEM: '1' });
const ROOT = (kai) => path.join(os.tmpdir(), 'w2014-onaji-k' + kai);
function g(cwd, args, useC) {
  const a = ['-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main'].concat(args);
  const r = cp.spawnSync('git', useC === false ? a : ['-C', cwd].concat(a), { cwd, encoding: 'utf8', env: ENV, windowsHide: true });
  return { code: r.status, out: (r.stdout || '').trim(), err: r.stderr || '' };
}
function G(cwd, args) { const r = g(cwd, args); if (r.code !== 0) throw new Error('git ' + args.join(' ') + '：' + r.err); return r.out; }
function ga(cwd, args, useC) {   // 待たない git（子が握る間も数える手は進む）
  const a = ['-c', 'commit.gpgsign=false'].concat(args);
  return new Promise(res => { const ch = cp.spawn('git', useC ? ['-C', cwd].concat(a) : a, { cwd, env: ENV, windowsHide: true, stdio: 'ignore' }); ch.on('close', c => res(c)); ch.on('error', () => res(-1)); });
}
const W = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const OLD = (f) => { const t = (Date.now() - 3600e3) / 1000; fs.utimesSync(f, t, t); };
const RJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return d; } };
const P = (kai, i) => 'k' + kai + '-' + String(i).padStart(2, '0');
const fwd = (s) => s.replace(/\\/g, '/');

// ---- 一手目：写し作り（続きから） ----
function tsukuri(kai) {
  const t0 = Date.now(), root = ROOT(kai);
  const origin = path.join(root, 'origin.git'), clone = path.join(root, 'clone'), base = path.join(root, 'wt');
  fs.mkdirSync(root, { recursive: true });
  if (fs.existsSync(path.join(root, 'tsukuri-sumi.json'))) { console.log('写し作り済み（前に済んだ）：' + root); return 0; }
  if (!fs.existsSync(path.join(origin, 'HEAD'))) { fs.mkdirSync(origin, { recursive: true }); G(origin, ['init', '-q', '--bare', '-b', 'main']); }
  if (!fs.existsSync(path.join(clone, '.git'))) {
    if (fs.existsSync(clone)) fs.renameSync(clone, clone + '-yoke-' + Date.now());   // 書きかけの写しは脇へ（消さない）
    G(root, ['clone', '-q', origin, clone]);
  }
  G(clone, ['config', 'core.hooksPath', fwd(path.join(clone, '.git', 'hooks'))]);   // 写しの倉だけ・手掛けは最後に入れる
  if (g(clone, ['rev-parse', '-q', '--verify', 'refs/remotes/origin/main']).code !== 0) {
    W(path.join(clone, 'a.txt'), 'a\n');
    for (let i = 0; i < 40; i++) { W(path.join(clone, 'oo', 'f' + i + '.txt'), 'o' + i); W(path.join(clone, 'pp', 'f' + i + '.txt'), 'p' + i); }   // sparse-checkout set が錠を握る間を作る
    if (g(clone, ['rev-parse', '-q', '--verify', 'HEAD']).code !== 0) { G(clone, ['add', '-A']); G(clone, ['commit', '-q', '-m', 'hajime']); }
    G(clone, ['push', '-q', 'origin', 'HEAD:main']); G(clone, ['fetch', '-q', 'origin']);
  }
  fs.mkdirSync(base, { recursive: true });
  let dekita = 0;
  for (let i = 1; i <= 16; i++) {
    const d = path.join(base, String(i)), mark = d + '.tsukau';
    if (fs.existsSync(mark)) { dekita++; continue; }   // 印は作業場が出来終わってから置く
    if (Date.now() - t0 > 20000) { console.log('続きあり：作業場 ' + dekita + '／16（' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒）。もう一度 tsukuri ' + kai + ' を打つ'); return 3; }
    const t1 = Date.now();
    if (fs.existsSync(d)) { fs.renameSync(d, d + '-yoke-' + Date.now()); g(clone, ['worktree', 'prune']); }   // 書きかけは脇へ（消さない）
    G(clone, ['worktree', 'add', '-q', '-B', 'nidaime/w' + P(kai, i), fwd(d), 'origin/main']);
    G(d, ['sparse-checkout', 'set', 'oo']);
    W(mark, 'free|x');
    dekita++;
    console.log('作業場 ' + i + '（' + ((Date.now() - t1) / 1000).toFixed(1) + ' 秒）');
  }
  // 13〜15 と倉そのもの：走っていない場の古い錠（答えの分かっている物）
  const gd = (i) => G(path.join(base, String(i)), ['rev-parse', '--absolute-git-dir']);
  const oita = [];
  const plantO = (f) => { if (!fs.existsSync(f)) W(f, ''); OLD(f); oita.push(f); };
  plantO(path.join(gd(13), 'index.lock')); plantO(path.join(gd(13), 'info', 'sparse-checkout.lock'));
  plantO(path.join(gd(14), 'HEAD.lock'));
  plantO(path.join(clone, '.git', 'refs', 'heads', 'nidaime', 'w' + P(kai, 15) + '.lock'));
  plantO(path.join(clone, '.git', 'info', 'sparse-checkout.lock'));
  // 錠を握る手掛け：時間では待たない。node onaji.js nigiri <root> <種> が「離せ」の印を受けるまで握る
  const hk = path.join(clone, '.git', 'hooks'), me = '"' + fwd(process.execPath) + '" "' + fwd(__filename) + '" nigiri "' + fwd(root) + '"';
  W(path.join(hk, 'pre-commit'), '#!/bin/sh\nexec ' + me + ' commit\n');
  W(path.join(hk, 'reference-transaction'), '#!/bin/sh\nif [ "$1" != prepared ]; then cat >/dev/null; exit 0; fi\nexec ' + me + ' ref\n');
  W(path.join(root, 'tsukuri-sumi.json'), JSON.stringify({ oita, base, clone, byou: (Date.now() - t0) / 1000 }));
  console.log('写し作り済み：' + root + '（作業場 16・置いた古い錠 ' + oita.length + '・' + ((Date.now() - t0) / 1000).toFixed(1) + ' 秒）');
  return 0;
}

// ---- 手掛けの中：離せの印まで握る（時間で待たない） ----
function nigiri(root, kind) {
  const id = process.pid + '-' + Date.now(), nd = path.join(root, 'nigiri'), hd = path.join(root, 'hanase'), stop = path.join(root, 'stop');
  const go = () => {
    if (!fs.existsSync(hd) || fs.existsSync(stop)) process.exit(0);   // 走りの外（写し作りの間・止めの後）では握らない
    W(path.join(nd, id), kind + '|' + process.cwd());
    const ws = [];
    const fin = () => {
      if (!fs.existsSync(path.join(hd, id)) && !fs.existsSync(stop)) return;
      for (const w of ws) { try { w.close(); } catch (e) { } }
      try { W(path.join(root, 'nigiri-sumi', id), ''); fs.renameSync(path.join(nd, id), path.join(root, 'nigiri-sumi', id)); } catch (e) { }
      process.exit(0);
    };
    ws.push(fs.watch(hd, fin), fs.watch(root, fin));
    fin();   // 見張りを掛けた後にもう一度見る（掛ける前に置かれた印を取りこぼさない）
  };
  if (kind === 'ref') { process.stdin.on('data', () => { }); process.stdin.on('end', go); process.stdin.resume(); } else go();
}

// ---- 子：一人分の紙 ----
async function ko(dir, idx, stopF, readyF, plantF) {
  const ticks = Math.round((Date.now() - process.uptime() * 1000 + 62135596800000) * 1e4);
  W(dir + '.tsukau', process.pid + '|' + ticks + '|' + new Date().toISOString());
  const gd = G(dir, ['rev-parse', '--absolute-git-dir']), cd = G(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  const useC = idx % 2 === 0;   // 半分は git -C <道>、半分は cwd だけ（命令の字に道が無い）
  const planted = [];
  // 古い錠は、先に名を知らせてから、刻を古くした写しを名替えで一度に置く（数える手が「置いた物か」を取り違えない）
  const plant = (f) => { planted.push(f); W(plantF, JSON.stringify(planted)); const t = plantF + '.' + planted.length; W(t, ''); OLD(t); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.renameSync(t, f); };
  // 古い錠を置く人：自分の動きを止めない種だけ（1：sparse-checkout.lock を置いて sparse は打たない／3・0：共通の refs の古い錠／
  //   5：HEAD.lock を置いて commit は打たない・ref の更新だけ）
  let noSparse = false, noCommit = false, done = false;
  let n = 0; const made = { index: 0, sparse: 0, ref: 0 };
  const t0 = Date.now();
  while (!fs.existsSync(stopF)) {
    if (!done) {   // 一手目の前に置く（手掛けで握られている間に置き損ねない）
      done = true;
      if (idx % 6 === 1) { plant(path.join(gd, 'info', 'sparse-checkout.lock')); noSparse = true; }
      if (idx % 6 === 3) plant(path.join(cd, 'refs', 'heads', 'nidaime', 'wfuru-' + idx + '.lock'));
      if (idx % 6 === 5) { plant(path.join(gd, 'HEAD.lock')); noCommit = true; }
      if (idx % 6 === 0) plant(path.join(cd, 'refs', 'remotes', 'origin', 'furu-' + idx + '.lock'));
      W(plantF, JSON.stringify(planted));
    }
    const op = (n++ + idx) % 3;   // 人ごとに手の順を変える（commit・sparse・ref の錠を同じ時に混ぜる）
    if (op === 0 && !noCommit) { W(path.join(dir, 'k' + idx + '.txt'), String(n)); await ga(dir, ['add', 'k' + idx + '.txt'], useC); if (!fs.existsSync(stopF) && await ga(dir, ['commit', '-q', '-m', 'ko ' + idx + ' ' + n], useC) === 0) made.index++; }
    else if (op === 1 && !noSparse) { if (await ga(dir, ['sparse-checkout', 'set', n % 2 ? 'oo' : 'pp'], useC) === 0) made.sparse++; }
    else { if (await ga(dir, ['update-ref', 'refs/heads/nidaime/wko-' + idx + '-x', 'HEAD'], useC) === 0) made.ref++; }
    if (Date.now() - t0 > 4000) W(readyF, JSON.stringify(made));
  }
  W(readyF, JSON.stringify(made));
  if (!fs.existsSync(plantF)) W(plantF, JSON.stringify(planted));
  process.exit(0);
}

// 置いた古い錠の全部（写し作りで置いた物＋12 人が置いた物）
function plantedAll(root) {
  let a = RJ(path.join(root, 'tsukuri-sumi.json'), {}).oita || [];
  for (let i = 1; i <= 12; i++) a = a.concat(RJ(path.join(root, 'plant-' + i + '.json'), []));
  return a;
}
const optOf = (root) => ({ base: path.join(root, 'wt'), n: 16, clone: path.join(root, 'clone'), kura: [], jouMin: 0 });

// ---- 数える手（12 人の兄弟） ----
async function miru(root) {
  const J = require('./jou.js');
  const nd = path.join(root, 'nigiri'), hd = path.join(root, 'hanase');
  const opt = optOf(root);
  const hanase = (ids) => { for (const id of ids) W(path.join(hd, id), ''); };
  const nigiriNow = () => { try { return fs.readdirSync(nd); } catch (e) { return []; } };
  // 数える間に閉じる錠：誰も走らない wt\16 の index.lock を数える前に置き、錠の一覧を拾った後・手の一覧を読む前に閉じる（git の終わりを真似る）
  const toji = path.join(G(path.join(root, 'wt', '16'), ['rev-parse', '--absolute-git-dir']), 'index.lock');
  let machigai = 0, minogashi = 0, scans = 0, ikiteruMita = 0, kietaMita = 0, nakaHanashita = 0, tojita = 0, tojitaKieta = 0;
  const scanMs = [], shuMita = {}, bads = [];
  const ready = () => { for (let i = 1; i <= 12; i++) if (!fs.existsSync(path.join(root, 'ready-' + i + '.json'))) return false; return true; };
  const tw = Date.now();
  while ((!ready() || Date.now() - tw < 5000) && Date.now() - tw < 8000) {
    const mae = new Set(plantedAll(root).filter(p => fs.existsSync(p)).map(J.norm));   // 数える前から在る置いた錠（見逃しはこれで見る）
    const held = nigiriNow();
    const naka = held.filter((_, k) => k % 2 === 0), ato = held.filter((_, k) => k % 2 === 1);
    // 手の一覧を読む直前に半分を離す：その錠は数える間に閉じる（kieta）か、git がまだ居れば ikiteru になる。どちらも「古い」ではない
    W(toji, '');
    opt.procs = async () => { hanase(naka); nakaHanashita += naka.length; fs.renameSync(toji, path.join(root, 'nigiri-sumi', 'tojita-' + scans)); tojita++; return J.readProcs({}); };
    const r = await J.kazoe(opt);
    hanase(ato);
    const planted = new Set(plantedAll(root).map(J.norm));   // 間違いは数えた後の知らせで見る（数える間に置かれた物も置いた物）
    scans++; scanMs.push(r.byou * 1000);
    for (const x of r.items) {
      if (J.norm(x.p) === J.norm(toji) && x.wake === 'kieta') tojitaKieta++;
      const isPlant = planted.has(J.norm(x.p));
      if (!isPlant && x.wake === 'furui') { machigai++; bads.push(['machigai', x.basho, x.name, x.wake]); }
      if (!isPlant && x.wake === 'ikiteru') ikiteruMita++;
      if (!isPlant && x.wake === 'kieta') kietaMita++;
      if (!isPlant && (x.wake === 'ikiteru' || x.wake === 'kieta')) { const s = x.name.replace(/^refs\/.*$/, 'refs/**') + ':' + x.wake; shuMita[s] = (shuMita[s] || 0) + 1; }
    }
    for (const p of mae) if (!r.items.some(x => J.norm(x.p) === p && x.wake === 'furui')) { minogashi++; bads.push(['minogashi', p]); }
  }
  W(path.join(root, 'miru.json'), JSON.stringify({ scans, machigai, minogashi, ikiteruMita, kietaMita, nakaHanashita, tojita, tojitaKieta, shuMita, scanMs, bads: bads.slice(0, 10), byou: (Date.now() - tw) / 1000 }));
  process.exit(0);
}

// ---- 二手目：12 人の走り ----
async function hashiri(kai) {
  const t0 = Date.now(), root = ROOT(kai);
  if (!fs.existsSync(path.join(root, 'tsukuri-sumi.json'))) { console.log('写し作りがまだ：先に tsukuri ' + kai); return 2; }
  if (fs.existsSync(path.join(root, 'hanase')) || fs.existsSync(path.join(root, 'stop'))) { console.log('この写しはもう走らせた（走りは一度きり）：' + root); return 2; }
  fs.mkdirSync(path.join(root, 'hanase'), { recursive: true }); fs.mkdirSync(path.join(root, 'nigiri'), { recursive: true }); fs.mkdirSync(path.join(root, 'nigiri-sumi'), { recursive: true });
  const base = path.join(root, 'wt'), stopF = path.join(root, 'stop');
  const ends = [];
  const spawn = (args) => { const ch = cp.spawn(process.execPath, [__filename].concat(args), { stdio: 'ignore', windowsHide: true }); ends.push(new Promise(r => ch.on('exit', r))); return ch; };
  try {
    for (let i = 1; i <= 12; i++) spawn(['ko', path.join(base, String(i)), String(i), stopF, path.join(root, 'ready-' + i + '.json'), path.join(root, 'plant-' + i + '.json')]);
    const m = spawn(['miru', root]);
    await new Promise(r => m.on('exit', r));
  } finally {
    W(stopF, '1');   // 12 人と手掛けを止める
  }
  await Promise.all(ends);
  const mr = RJ(path.join(root, 'miru.json'), null);
  console.log(JSON.stringify({ kai, hashiriByou: (Date.now() - t0) / 1000, miru: mr ? { scans: mr.scans, machigai: mr.machigai, minogashi: mr.minogashi, ikiteruMita: mr.ikiteruMita, kietaMita: mr.kietaMita } : null }));
  console.log(mr ? '走り済み：次に kazoeru ' + kai : '数える手の返りが無い');
  return mr ? 0 : 1;
}

// ---- 三手目：数える（止めた後・答え合わせ・秒の並べ） ----
async function kazoeru(kai) {
  const J = require('./jou.js'), root = ROOT(kai);
  const mr = RJ(path.join(root, 'miru.json'), null);
  if (!mr || !fs.existsSync(path.join(root, 'stop'))) { console.log('走りがまだ：先に hashiri ' + kai); return 2; }
  const opt = optOf(root);
  const planted = new Set(plantedAll(root).map(J.norm));
  const ato = await J.kazoe(opt);
  const atoFurui = ato.items.filter(x => x.wake === 'furui').map(x => J.norm(x.p));
  const atoMachigai = atoFurui.filter(p => !planted.has(p)).length, atoMinogashi = Array.from(planted).filter(p => !atoFurui.includes(p)).length;
  const sizuka = [ato.byou * 1000];   // 誰も git を打っていない時の一回（数える手だけ）
  for (let k = 0; k < 2; k++) sizuka.push((await J.kazoe(opt)).byou * 1000);
  const made = { index: 0, sparse: 0, ref: 0 };
  for (let i = 1; i <= 12; i++) { const m = RJ(path.join(root, 'ready-' + i + '.json'), {}); for (const k in made) made[k] += m[k] || 0; }
  const nig = (() => { try { return fs.readdirSync(path.join(root, 'nigiri-sumi')).length; } catch (e) { return 0; } })();
  const s = mr.scanMs.slice().sort((a, b) => a - b), z = sizuka.slice().sort((a, b) => a - b);
  const out = { kai, hito: 12, scans: mr.scans, machigai: mr.machigai, minogashi: mr.minogashi, oita: planted.size,
    ikiteruMita: mr.ikiteruMita, kietaMita: mr.kietaMita, nakaHanashita: mr.nakaHanashita, tojita: mr.tojita, tojitaKieta: mr.tojitaKieta, nigiri: nig, shuMita: mr.shuMita, gitNoTe: made,
    ato: { furui: atoFurui.length, machigai: atoMachigai, minogashi: atoMinogashi, hoka: ato.items.length - atoFurui.length },
    ichikaiMs12: { naka: Math.round(s[Math.floor(s.length / 2)]), saisho: Math.round(s[0]), saidai: Math.round(s[s.length - 1]) },
    ichikaiMsSizuka: { naka: Math.round(z[1]), saisho: Math.round(z[0]), saidai: Math.round(z[2]) }, utsushi: root, bads: mr.bads };
  W(path.join(root, 'kekka.json'), JSON.stringify(out));
  console.log(JSON.stringify(out));
  const ok = mr.machigai === 0 && mr.minogashi === 0 && atoMachigai === 0 && atoMinogashi === 0 && mr.ikiteruMita > 0 && mr.kietaMita > 0 && mr.tojitaKieta === mr.tojita && planted.size > 0 && mr.scans > 0;
  console.log(ok ? '合格（生きた錠を古いと言った数 0・見逃した古い錠 0・生きた錠と数える間に閉じた錠を見た）' : '不合格');
  return ok ? 0 : 1;
}

const A = process.argv.slice(2);
const fail = (e) => { console.log('落ちた：' + (e && e.stack || e)); process.exit(1); };
if (A[0] === 'ko') ko(A[1], Number(A[2]), A[3], A[4], A[5]).catch(e => { try { fs.writeFileSync(A[4], JSON.stringify({ err: String(e) })); } catch (er) { } process.exit(1); });
else if (A[0] === 'nigiri') nigiri(A[1], A[2]);
else if (A[0] === 'miru') miru(A[1]).catch(e => { try { W(path.join(A[1], 'miru-err.txt'), String(e && e.stack || e)); } catch (er) { } process.exit(1); });
else if (A[0] === 'tsukuri') { try { process.exit(tsukuri(A[1] || '1')); } catch (e) { fail(e); } }
else if (A[0] === 'hashiri') hashiri(A[1] || '1').then(c => process.exit(c), fail);
else if (A[0] === 'kazoeru') kazoeru(A[1] || '1').then(c => process.exit(c), fail);
else { console.log('使い方：node onaji.js tsukuri|hashiri|kazoeru <回>'); process.exit(2); }
