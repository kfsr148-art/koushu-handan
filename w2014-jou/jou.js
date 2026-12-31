#!/usr/bin/env node
'use strict';
// w2014-jou/jou.js — 紙 2014：作業場（wt\1..N）と窓の倉の古い錠を数え、持ち主の git が動いているかを付ける。
//   読むだけ。錠は外さない・名も変えない・ファイルは消さない（外してよいかは本人の決め。並べるだけ）。
//   数える錠：その場の git dir と共通の git dir の index.lock・info/sparse-checkout.lock・HEAD.lock・refs/**/*.lock
//   持ち主＝次のどちらかに当たり、しかも錠の刻より前に始まった git（git.exe）：
//     ア 命令の字に、その場の道・git dir・共通の git dir の道が在る（git -C <道> …）
//     イ その場の印 <n>.tsukau が指す生きた手の子孫（紙が cwd で打つ git は命令の字に道が無い）。
//        共通の git dir の錠は、同じ倉を使う場のどれかの印の子孫なら持ち主に数える。
//     錠は git が始まってから作るので、錠より後に始まった git はその錠の持ち主ではない（古い錠を新しい git で隠さない）。
//   分け方：
//     ikiteru   持ち主が居る
//     kieta     手の一覧を読む間に消えた・刻が変わった（数える間に閉じた生きた錠）
//     atarashii 持ち主は見えないが、出来て jouMin 分に満たない（今閉じる所かもしれない）
//     wakaranai 手の一覧が読めなかった（古いとは言わない）
//     furui     古い錠（持ち主が居ない・jouMin 分より古い）
//   使い方：node jou.js [--json] [--jou-min 2] [--base B] [--n 12] [--clone C] [--kura a,b]
//           node jou.js --hajime <作業場>   … 紙の始め：その場（と共通の git dir）に jouMin 分より古い錠が在れば一行、無ければ何も出さない
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');

const MAHJONG = path.join(os.homedir(), 'Desktop', 'mahjong');
const OWN = ['index.lock', 'info/sparse-checkout.lock', 'HEAD.lock'];
const TICK0 = 621355968000000000;   // .NET の 0001-01-01 から 1970-01-01 までの tick
const YURUMI = 2 * 1e7;             // 2 秒（tick）

function norm(p) { return String(p || '').trim().replace(/\\/g, '/').replace(/^\/([a-zA-Z])\//, '$1:/').replace(/\/+$/, '').toLowerCase(); }
function iso(ms) { return ms ? new Date(ms).toISOString().replace(/\.[0-9]+Z$/, 'Z') : ''; }
function run(file, args, opt) {
  opt = opt || {};
  return new Promise((res) => {
    const ch = cp.spawn(file, args, { windowsHide: true, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' }) });
    const o = []; let done = false;
    const tm = setTimeout(() => { try { ch.kill(); } catch (e) { } }, opt.timeout || 20000);
    ch.stdout.on('data', d => o.push(d)); ch.stderr.on('data', () => { });
    const end = (c) => { if (done) return; done = true; clearTimeout(tm); res({ code: c, out: Buffer.concat(o).toString('utf8') }); };
    ch.on('error', () => end(-1)); ch.on('close', end); ch.stdin.end();
  });
}
async function readProcs(opt) {
  if (opt.procs) return typeof opt.procs === 'function' ? opt.procs() : opt.procs;   // 作り値
  const ps = [
    "$ErrorActionPreference='SilentlyContinue'",
    "$a=@(Get-CimInstance Win32_Process | ForEach-Object { $t=0; if ($_.CreationDate) { $t=$_.CreationDate.ToUniversalTime().Ticks }; [pscustomobject]@{ i=[int]$_.ProcessId; pp=[int]$_.ParentProcessId; n=[string]$_.Name; c=[string]$_.CommandLine; t=[string]$t } })",
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8",
    "ConvertTo-Json -InputObject $a -Compress",
  ].join('; ');
  const r = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { timeout: 30000 });
  try { return JSON.parse(r.out).map(p => ({ i: p.i, pp: p.pp || 0, n: String(p.n || '').toLowerCase(), c: p.c || '', t: Number(p.t) || 0 })); }
  catch (e) { return null; }
}
function markOf(file) {
  let t; try { t = fs.readFileSync(file, 'utf8').trim(); } catch (e) { return null; }
  const f = t.split('|');
  return /^[0-9]+$/.test(f[0] || '') && /^[0-9]+$/.test(f[1] || '') ? { pid: Number(f[0]), ticks: Number(f[1]) } : null;
}
function statMt(f) { try { return fs.statSync(f).mtimeMs; } catch (e) { return null; } }
function walkLocks(dir, rel, acc, depth) {
  if (depth > 12) return;
  let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const d of ents) {
    const f = path.join(dir, d.name), r = rel + '/' + d.name;
    if (d.isDirectory()) walkLocks(f, r, acc, depth + 1);
    else if (d.name.endsWith('.lock')) acc.push({ name: r, p: f });
  }
}
function locksIn(gitdir) {
  const acc = [];
  for (const n of OWN) { const f = path.join(gitdir, n); if (statMt(f) !== null) acc.push({ name: n, p: f }); }
  walkLocks(path.join(gitdir, 'refs'), 'refs', acc, 0);
  return acc;
}

// ---- 数える ----
async function kazoe(o) {
  const t0 = Date.now();
  o = Object.assign({ base: path.join(MAHJONG, 'wt'), n: 12, clone: path.join(MAHJONG, 'koushu-handan'),
    kura: [path.join(MAHJONG, 'koushu-state'), path.join(MAHJONG, 'koushu-voice')], jouMin: 2, only: null }, o || {});
  let places = [];
  for (let i = 1; i <= o.n; i++) places.push({ basho: 'wt\\' + i, dir: path.join(o.base, String(i)), mark: path.join(o.base, String(i)) + '.tsukau' });
  for (const d of [o.clone].concat(o.kura || [])) if (d) places.push({ basho: path.basename(d), dir: d, mark: null });
  places = places.filter(P => fs.existsSync(P.dir));
  if (o.only) places = places.filter(P => norm(P.dir) === norm(o.only));
  await Promise.all(places.map(async P => {
    const r = await run('git', ['-C', P.dir, 'rev-parse', '--path-format=absolute', '--git-common-dir', '--absolute-git-dir']);
    const l = r.out.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (r.code === 0 && l.length >= 2) { P.common = l[0]; P.gitdir = l[1]; }
  }));
  places = places.filter(P => P.gitdir);
  // 錠を拾う（その場の git dir と、共通の git dir を一回ずつ）
  const locks = [], seen = new Set();
  const put = (L, P, kyoutsuu) => { const k = norm(L.p); if (seen.has(k)) return; seen.add(k); const mt = statMt(L.p); if (mt === null) return; locks.push(Object.assign(L, { mt, P, kyoutsuu })); };
  for (const P of places) for (const L of locksIn(P.gitdir)) put(L, P, norm(P.gitdir) === norm(P.common));
  for (const P of places) if (norm(P.gitdir) !== norm(P.common)) for (const L of locksIn(P.common)) put(L, P, true);
  // 手の一覧は錠を拾った後に読む（錠を作った git が、読む前に始まっている側に倒れる）
  const procs = locks.length ? await readProcs(o) : [];
  const by = procs ? new Map(procs.map(p => [p.i, p])) : new Map();
  const live = (m) => { if (!m || !procs) return null; const p = by.get(m.pid); return p && Math.abs(p.t - m.ticks) <= YURUMI ? m.pid : null; };
  for (const P of places) P.livePid = P.mark ? live(markOf(P.mark)) : null;
  const mine = (p) => { for (let q = p, k = 0; q && k < 32; q = by.get(q.pp), k++) if (q.i === process.pid || q.pp === process.pid) return true; return false; };
  const kodomo = (p, pids) => {   // 親をたどる（親は子より先に始まっている物だけ・pid の使い回しを避ける）
    for (let q = p, k = 0; q && k < 32; k++) { if (pids.has(q.i)) return true; const u = by.get(q.pp); if (!u || u.t > q.t + YURUMI) return false; q = u; }
    return false;
  };
  const gits = procs ? procs.filter(p => (p.n === 'git.exe' || p.n === 'git') && !mine(p)) : [];
  const now = o.now || Date.now();
  for (const L of locks) {
    const fam = L.kyoutsuu ? places.filter(Q => norm(Q.common) === norm(L.P.common)) : [L.P];
    const keys = [].concat.apply([], fam.map(Q => [Q.dir, Q.gitdir, Q.common])).map(norm);
    const pids = new Set(fam.map(Q => Q.livePid).filter(Boolean));
    const mtT = L.mt * 1e4 + TICK0;
    L.owners = gits.filter(g => g.t <= mtT + YURUMI && (keys.some(k => { const c = norm(g.c); return c.includes(k + '/') || c.includes(k + ' ') || c.includes(k + '"') || c.endsWith(k); }) || kodomo(g, pids))).map(g => g.i);
    const mt2 = statMt(L.p);
    if (L.owners.length) L.wake = 'ikiteru';
    else if (mt2 === null || mt2 !== L.mt) L.wake = 'kieta';
    else if (!procs) L.wake = 'wakaranai';
    else if (now - L.mt < o.jouMin * 60000) L.wake = 'atarashii';
    else L.wake = 'furui';
  }
  const items = locks.map(L => ({ basho: L.P.basho, name: L.name, p: L.p, kyoutsuu: L.kyoutsuu, at: iso(L.mt), mt: L.mt, fun: Math.floor((now - L.mt) / 60000), owners: L.owners, wake: L.wake }));
  const count = {}; for (const x of items) count[x.wake] = (count[x.wake] || 0) + 1;
  return { v: 1, at: iso(now), jouMin: o.jouMin, byou: (Date.now() - t0) / 1000, basho: places.length, procs: procs ? procs.length : null, count, furui: count.furui || 0, items };
}

const WAKE_JP = { furui: '古い錠（持ち主の git 無し）', atarashii: '出来て間もない錠', ikiteru: '持ち主の git が動いている錠', kieta: '数える間に閉じた錠', wakaranai: '手の一覧が読めなかった錠' };
function hyou(res) {
  const L = ['錠（' + res.at + '・' + res.byou.toFixed(1) + ' 秒・場 ' + res.basho + '・古い錠 ' + res.furui + ' 件・錠は外していない）'];
  for (const w of Object.keys(WAKE_JP)) {
    const xs = res.items.filter(x => x.wake === w); if (!xs.length) continue;
    L.push('## ' + WAKE_JP[w] + '（' + xs.length + '）');
    for (const x of xs) L.push('- ' + x.basho + '｜' + (x.kyoutsuu ? '共通 ' : '') + x.name + '｜' + x.at + '（' + x.fun + ' 分前）｜git ' + x.owners.length + ' 本');
  }
  if (!res.items.length) L.push('（錠は一つも無い）');
  return L.join('\n');
}
// 紙の始めの一行：jouMin 分より古い錠（持ち主が居ても居なくても）を、名・刻・持ち主の有る無しで並べる。無ければ ''。
function hajimeLine(res) {
  const xs = res.items.filter(x => x.wake === 'furui' || ((x.wake === 'ikiteru' || x.wake === 'wakaranai') && x.fun >= res.jouMin));
  if (!xs.length) return '';
  return '古い錠 ' + xs.length + ' 件（外していない）：' + xs.map(x => (x.kyoutsuu ? '共通 ' : '') + x.name + ' ' + x.at + ' 持ち主' + (x.wake === 'furui' ? '無し' : x.wake === 'ikiteru' ? '居る' : '不明')).join('・');
}

async function main(argv) {
  const o = {}; let json = false, hajime = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => argv[++i];
    if (a === '--json') json = true; else if (a === '--hajime') hajime = v();
    else if (a === '--base') o.base = v(); else if (a === '--n') o.n = Number(v()); else if (a === '--clone') o.clone = v();
    else if (a === '--kura') o.kura = v().split(',').filter(Boolean); else if (a === '--jou-min') o.jouMin = Number(v());
    else { process.stderr.write('知らない引数：' + a + '\n'); process.exit(2); }
  }
  if (hajime) {
    // その場だけを見る（場が wt\<n> なら印も見る）
    const d = path.resolve(hajime), b = path.dirname(d), n = path.basename(d);
    const res = await kazoe(Object.assign({}, o, /^[0-9]+$/.test(n) ? { base: b, n: Number(n), kura: [], clone: null, only: d } : { n: 0, clone: d, kura: [], only: d }));
    const line = hajimeLine(res);
    if (json) process.stdout.write(JSON.stringify({ line, res }) + '\n'); else if (line) process.stdout.write(line + '\n');
    return;
  }
  const res = await kazoe(o);
  process.stdout.write(json ? JSON.stringify(res) + '\n' : hyou(res) + '\n');
}

module.exports = { kazoe, hyou, hajimeLine, norm, markOf, locksIn, readProcs };
if (require.main === module) main(process.argv.slice(2)).catch(e => { process.stderr.write(String(e && e.stack || e) + '\n'); process.exit(1); });
