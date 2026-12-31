#!/usr/bin/env node
'use strict';
// w2011-nokori/nokori.js — 紙 2011：作業場（wt\1..N と窓の倉）に、書きかけや送り忘れが残っていないかを数える。
//   読むだけ。消さない・移さない・commit しない・錠を外さない・fetch しない（ls-remote は見るだけ）。
//   書くのは --jou <覚え> を渡した時の、その覚えのファイル一つだけ（前の数を覚えて、増えた時だけ一行知らせる）。
//
//   数える物（作業場ごと）：
//     kaki  まだ commit していない変更（git status --porcelain・未追跡も）
//     eda   commit したが遠く（refs/remotes）に無い枝（commit の数・main に同じ中身が在るかは git cherry で見る）
//     stash stash（倉ごと・"On <枝>:" から紙を出す）
//     jou   古い錠と途中の git（index.lock・HEAD.lock・*.lock・rebase-merge など）と、それを名指す git が動いているか
//   残りごとに：どの紙の物か（枝の名 nidaime/w<紙>・sute/w<枠>-<刻>）・その紙は済んだか（返り kekka/<紙>.md の
//   終わりの MARK）・いつの物か（ファイルの刻・commit の刻・stash の刻・錠の刻）を付け、
//     hashiru  走っている紙の物（作業場の印 <n>.tsukau が生きた手を指す）＝忘れ物に数えない
//     ugoku    錠だが、それを名指す git が今動いている＝忘れ物に数えない
//     sunda    済んだ紙（MARK: OWARI）の残り
//     tochuu   途中で列に戻った紙（MARK: TOCHUU）の残り
//     nashi    返りが無く、走ってもいない紙の残り
//     mado     窓の物（main・枝の名から紙が出ない物）
//   に分ける。忘れ物＝hashiru・ugoku 以外。
//
//   使い方：node nokori.js [--json] [--jou <覚え>] [--clone C] [--base B] [--n 12] [--kura a,b]
//                          [--kekka-repo R --kekka-ref origin/nidaime | --kekka-dir D] [--no-ls-remote]
//                          [--jou-min 2] [--ichinichi]
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');

const HOME = os.homedir();
const MAHJONG = path.join(HOME, 'Desktop', 'mahjong');
// 紙 2014：sparse-checkout の錠（作業場の git dir の info/sparse-checkout.lock）も数える（古いと sparse-checkout add が止まる）
const WT_LEFT = ['index.lock', 'info/sparse-checkout.lock', 'HEAD.lock', 'ORIG_HEAD.lock', 'rebase-merge', 'rebase-apply', 'MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'BISECT_LOG', 'sequencer'];
const COMMON_LEFT = ['packed-refs.lock', 'config.lock', 'shallow.lock', 'FETCH_HEAD.lock'];

function norm(p) { return String(p || '').trim().replace(/\\/g, '/').replace(/^\/([a-zA-Z])\//, '$1:/').replace(/\/+$/, '').toLowerCase(); }

const TOKI = process.env.NOKORI_TOKI ? [] : null;   // 一手ごとの刻（遅い所を探す時だけ・stderr）
// git は並べて走らせる（一つずつ待つと作業場 12 と倉 3 で遅い）
async function git(cwd, args, opt) {
  opt = opt || {};
  const t = Date.now();
  const r = await run('git', ['-C', cwd].concat(args), opt);
  if (TOKI) process.stderr.write((Date.now() - t) + 'ms ' + path.basename(cwd) + ' ' + args.slice(0, 2).join(' ') + '\n');
  return { code: r.code, out: r.out.toString('utf8'), err: r.err, buf: r.out };
}
function run(file, args, opt) {
  return new Promise((res) => {
    const ch = cp.spawn(file, args, { windowsHide: true, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' }) });
    const o = [], e = []; let done = false;
    const tm = setTimeout(() => { try { ch.kill(); } catch (er) { } }, opt.timeout || 30000);
    ch.stdout.on('data', d => o.push(d)); ch.stderr.on('data', d => e.push(d));
    ch.on('error', er => { if (done) return; done = true; clearTimeout(tm); res({ code: -1, out: Buffer.alloc(0), err: String(er.message) }); });
    ch.on('close', c => { if (done) return; done = true; clearTimeout(tm); res({ code: c, out: Buffer.concat(o), err: Buffer.concat(e).toString() }); });
    if (opt.input != null) ch.stdin.end(opt.input); else ch.stdin.end();
  });
}

// ---- 手（process）の一覧：一回だけ PowerShell で読む ----
async function readProcs(opt) {
  if (opt.procs) return typeof opt.procs === 'function' ? opt.procs() : opt.procs;   // 作り値
  const ps = [
    "$ErrorActionPreference='SilentlyContinue'",
    "$a=@(Get-CimInstance Win32_Process | ForEach-Object { $t=0; if ($_.CreationDate) { $t=$_.CreationDate.ToUniversalTime().Ticks }; [pscustomobject]@{ i=[int]$_.ProcessId; pp=[int]$_.ParentProcessId; n=[string]$_.Name; c=[string]$_.CommandLine; t=[string]$t } })",
    "[Console]::OutputEncoding=[Text.Encoding]::UTF8",
    "ConvertTo-Json -InputObject $a -Compress",
  ].join('; ');
  const r = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { timeout: 30000 });
  try { return JSON.parse(r.out.toString('utf8')).map(p => ({ i: p.i, pp: p.pp || 0, n: p.n || '', c: p.c || '', t: Number(p.t) || 0 })); }
  catch (e) { return null; }
}
const TICK_YURUMI = 2 * 1e7;   // 2 秒（.NET の StartTime と CIM の CreationDate の差・node が自分で出す刻の差）
function markOf(file) {
  let t;
  try { t = fs.readFileSync(file, 'utf8').trim(); } catch (e) { return { ari: false }; }
  const f = t.split('|');
  if (/^[0-9]+$/.test(f[0] || '') && /^[0-9]+$/.test(f[1] || '')) return { ari: true, pid: Number(f[0]), ticks: Number(f[1]), at: f[2] || '' };
  return { ari: true, free: true, at: f[1] || '' };
}
function markLive(m, procs) {
  if (!m || !m.pid) return false;
  if (!procs) return true;   // 手の一覧が読めない時は走っているとみなす（走っている紙を忘れ物と言わない側）
  const p = procs.find(x => x.i === m.pid);
  return !!p && Math.abs(p.t - m.ticks) <= TICK_YURUMI;
}

// ---- 返り（kekka）：紙 → 'OWARI' | 'TOCHUU' | '' ----
async function readKekka(opt) {
  const m = new Map();
  const put = (name, text) => {
    const lines = String(text).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const last = lines[lines.length - 1] || '';
    const k = /^MARK:\s*(OWARI|TOCHUU)\b/.exec(last);
    m.set(name, k ? k[1] : '?');
  };
  if (opt.kekkaDir) {
    let names = [];
    try { names = fs.readdirSync(opt.kekkaDir).filter(n => n.endsWith('.md')); } catch (e) { return { m, note: 'kekka の場が読めない' }; }
    for (const n of names) put(n.replace(/\.md$/, ''), fs.readFileSync(path.join(opt.kekkaDir, n), 'utf8'));
    return { m, note: 'kekka：' + opt.kekkaDir };
  }
  const repo = opt.kekkaRepo, ref = opt.kekkaRef;
  if (!repo || !fs.existsSync(repo)) return { m, note: 'kekka の倉が無い' };
  const ls = await git(repo, ['ls-tree', '-z', ref, '--', 'kekka/']);
  if (ls.code !== 0) return { m, note: 'kekka を読めない（' + ref + '）' };
  const ents = ls.out.split('\0').filter(Boolean).map(l => { const t = l.indexOf('\t'); const h = l.slice(0, t).split(' '); return { oid: h[2], p: l.slice(t + 1) }; }).filter(e => e.p.endsWith('.md'));
  const want = opt.kekkaWant;   // 要る紙だけ読む
  const wantOf = (n) => { if (!want || want.has(n)) return true; const i = n.indexOf('-tsuzuki-'); return i > 0 && want.has(n.slice(0, i)); };
  const pick = ents.filter(e => wantOf(path.posix.basename(e.p, '.md')));
  if (pick.length) {
    const r = await git(repo, ['cat-file', '--batch'], { input: pick.map(e => e.oid).join('\n') + '\n' });
    const buf = r.buf; let pos = 0;
    for (const e of pick) {
      const nl = buf.indexOf(10, pos); if (nl < 0) break;
      const head = buf.slice(pos, nl).toString().split(' '); const size = Number(head[2]) || 0;
      put(path.posix.basename(e.p, '.md'), buf.slice(nl + 1, nl + 1 + size).toString('utf8'));
      pos = nl + 1 + size + 1;
    }
  }
  for (const e of ents) { const n = path.posix.basename(e.p, '.md'); if (!m.has(n)) m.set(n, '…'); }   // 在るが読んでいない（要らない紙）
  return { m, note: 'kekka：' + ref + '（' + ents.length + ' 本）' };
}

// ---- 枝の名 → 紙 ----
function paperOf(ref) {
  const b = String(ref || '').replace(/^refs\/heads\//, '');
  let x = /^(?:nidaime|ichidai)\/w(.+)$/.exec(b);
  if (x) return { paper: x[1].replace(/-[0-9]{14}$/, ''), eda: b };
  x = /^sute\/w([0-9]+)-[0-9]{8,14}$/.exec(b);
  if (x) return { waku: x[1], eda: b };
  return { mado: true, eda: b };
}
function stashPaper(gs) {
  const x = /^(?:WIP on|On) ([^:]+):/.exec(gs || '');
  return x ? paperOf(x[1]) : { mado: true, eda: '' };
}

function age(ms, now) { const s = Math.max(0, Math.round((now - ms) / 1000)); return s; }
function iso(ms) { return ms ? new Date(ms).toISOString().replace(/\.[0-9]+Z$/, 'Z') : ''; }

// ---- 一つの作業場：書きかけと錠 ----
async function lookPlace(dir, out) {
  const r = await git(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir', '--absolute-git-dir', '--symbolic-full-name', 'HEAD']);
  const l = r.out.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (r.code !== 0 || l.length < 2) { out.note = 'git の作業場ではない'; return null; }
  out.common = l[0]; out.gitdir = l[1]; out.head = l[2] && l[2] !== 'HEAD' ? l[2] : '(detached)';
  const s = await git(dir, ['--no-optional-locks', 'status', '--porcelain=v1', '-z', '--untracked-files=all']);
  out.kaki = [];
  if (s.code !== 0) { out.note = 'git status が落ちた'; }
  else {
    const e = s.out.split('\0');
    for (let i = 0; i < e.length; i++) {
      const t = e[i]; if (!t) continue;
      const xy = t.slice(0, 2), p = t.slice(3);
      if (xy[0] === 'R' || xy[0] === 'C') i++;   // 元の名が次に来る
      let mt = 0; try { mt = fs.statSync(path.join(dir, p)).mtimeMs; } catch (er) { }
      out.kaki.push({ p, xy, mt });
    }
  }
  out.jou = [];
  for (const n of WT_LEFT) { const f = path.join(l[1], n); try { const st = fs.statSync(f); out.jou.push({ p: f, name: n, mt: st.mtimeMs }); } catch (er) { } }
  return out;
}
function walkLocks(dir, acc, depth) {
  if (depth > 12) return;
  let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const d of ents) {
    const f = path.join(dir, d.name);
    if (d.isDirectory()) walkLocks(f, acc, depth + 1);
    else if (d.name.endsWith('.lock')) { try { acc.push({ p: f, name: path.relative(path.dirname(dir), f).replace(/\\/g, '/'), mt: fs.statSync(f).mtimeMs }); } catch (e) { } }
  }
}

// ---- 一つの倉（共通の git dir）：枝・stash・共通の錠 ----
async function lookRepo(repo, opt) {
  const R = { repo, eda: [], stash: [], jou: [], note: [] };
  const [fr, rem, rl, bs, sl, cdr, lr] = await Promise.all([
    git(repo, ['for-each-ref', '--format=%(refname)%00%(objectname)%00%(committerdate:unix)%00%(worktreepath)', 'refs/heads']),
    git(repo, ['for-each-ref', '--count=1', '--format=%(refname)', 'refs/remotes']),
    git(repo, ['rev-list', '--branches', '--not', '--remotes', '--parents']),
    git(repo, ['rev-parse', '-q', '--verify', 'refs/remotes/origin/main']),
    git(repo, ['stash', 'list', '--format=%H%x00%ct%x00%gs']),
    git(repo, ['rev-parse', '--path-format=absolute', '--git-common-dir']),
    opt.lsRemote ? git(repo, ['ls-remote', '--heads', 'origin'], { timeout: 20000 }) : null,
  ]);
  const tips = fr.out.split(/\r?\n/).filter(Boolean).map(l => { const f = l.split('\0'); return { ref: f[0], oid: f[1], ct: Number(f[2]) * 1000, wt: f[3] || '' }; });
  const hasRemote = rem.out.trim().length > 0;
  const base = bs.out.trim();
  if (!hasRemote) R.note.push('遠くの写し（refs/remotes）が無い：枝は数えない');
  else {
    const par = new Map();
    for (const l of rl.out.split(/\r?\n/).filter(Boolean)) { const f = l.split(' '); par.set(f[0], f.slice(1)); }
    // main に同じ commit が在るか：取り込み（rebase）で名が変わっても、作者の刻と題はそのまま残る。
    //   git cherry（中身の比べ）は大きな本体の差分で一本 1〜6 秒掛かったので、作者の刻＋題で比べる。
    let ue = null;
    if (par.size && base) {
      const [mine, oldest] = await (async () => {
        const r = await git(repo, ['log', '--no-walk=unsorted', '--format=%H%x00%at%x00%s', '--stdin'], { input: Array.from(par.keys()).join('\n') + '\n' });
        const m = new Map(); let lo = Infinity;
        for (const l of r.out.split(/\r?\n/).filter(Boolean)) { const f = l.split('\0'); m.set(f[0], f[1] + '\0' + f[2]); lo = Math.min(lo, Number(f[1])); }
        return [m, lo];
      })();
      const ml = await git(repo, ['log', base, '--since=' + Math.max(0, oldest - 86400), '--format=%at%x00%s']);
      const inMain = new Set(ml.out.split(/\r?\n/).filter(Boolean));
      ue = (c) => inMain.has(mine.get(c));
    }
    for (const t of tips) {
      if (!par.has(t.oid)) continue;
      const seen = new Set([t.oid]); const st = [t.oid];
      while (st.length) { const c = st.pop(); for (const p of par.get(c) || []) if (par.has(p) && !seen.has(p)) { seen.add(p); st.push(p); } }
      const onaji = ue ? Array.from(seen).every(ue) : null;
      R.eda.push({ ref: t.ref.replace(/^refs\/heads\//, ''), oid: t.oid, n: seen.size, ct: t.ct, wt: t.wt, onaji });
    }
  }
  if (lr && hasRemote) {
    if (lr.code === 0) {
      const m = new Map(lr.out.split(/\r?\n/).filter(Boolean).map(l => { const f = l.split('\t'); return [f[1].replace(/^refs\/heads\//, ''), f[0]]; }));
      R.lsRemote = { heads: m.size, mainOnaji: !!base && m.get('main') === base };
      if (!R.lsRemote.mainOnaji) R.note.push('遠くの main が手元の写し（origin/main）と違う（数は手元の写しで出した）');
      for (const e of R.eda) e.tooku = m.has(e.ref) ? (m.get(e.ref) === e.oid ? 'onaji' : 'chigau') : 'nai';
    } else R.note.push('ls-remote が通らなかった');
  }
  if (sl.code === 0) R.stash = sl.out.split(/\r?\n/).filter(Boolean).map((l, i) => { const f = l.split('\0'); return { i, oid: f[0], ct: Number(f[1]) * 1000, gs: f[2] || '' }; });
  const cd = cdr.out.trim();
  R.common = cd;
  if (cd) {
    for (const n of COMMON_LEFT.concat(WT_LEFT)) { const f = path.join(cd, n); try { R.jou.push({ p: f, name: n, mt: fs.statSync(f).mtimeMs }); } catch (e) { } }
    walkLocks(path.join(cd, 'refs'), R.jou, 0);
    R.jou = R.jou.filter((j, i, a) => a.findIndex(x => norm(x.p) === norm(j.p)) === i);
  }
  return R;
}

// 忘れ物＝走っている紙の物・動いている git の錠・main に同じ commit が在る枝 の外
const WASURE = (x) => x.wake !== 'hashiru' && x.wake !== 'ugoku' && x.wake !== 'onaji';
// 返り：TOCHUU でも <紙>-tsuzuki-* の返りが OWARI なら続きで済んだ
function kekkaOf(m, name) {
  const v = m.get(name) || '';
  if (v === 'OWARI') return v;
  for (const [n, x] of m) if (x === 'OWARI' && n.startsWith(name + '-tsuzuki-')) return 'OWARI（続き）';
  return v;
}
function gitOwners(procs, names, keys) {
  if (!procs) return null;
  // この台本が自分で起こした git（数える間に並べて走る status など）は持ち主に数えない（親をたどって外す）
  const by = new Map(procs.map(p => [p.i, p]));
  const mine = (p) => { for (let q = p, k = 0; q && k < 16; q = by.get(q.pp), k++) if (q.pp === process.pid) return true; return false; };
  const ks = keys.map(norm).filter(Boolean);
  return procs.filter(p => names.some(n => p.n.toLowerCase() === n) && !mine(p) && ks.some(k => norm(p.c).includes(k + '/') || norm(p.c).endsWith(k) || norm(p.c).includes(k + ' ') || norm(p.c).includes(k + '"'))).map(p => p.i);
}

// ---- 数える ----
async function kazoe(o) {
  const t0 = Date.now();
  o = Object.assign({
    clone: path.join(MAHJONG, 'koushu-handan'), base: path.join(MAHJONG, 'wt'), n: 12,
    kura: [path.join(MAHJONG, 'koushu-state'), path.join(MAHJONG, 'koushu-voice')],
    kekkaRepo: path.join(MAHJONG, 'koushu-state'), kekkaRef: 'origin/nidaime', kekkaDir: null,
    lsRemote: true, jouMin: 2, ownerNames: ['git.exe', 'git'], now: Date.now(),
  }, o || {});
  const now = o.now;
  const places = [];
  const job = [];
  for (let i = 1; i <= o.n; i++) {
    const dir = path.join(o.base, String(i));
    const P = { n: i, dir };
    places.push(P);
    if (!fs.existsSync(dir)) { P.note = '無い'; continue; }
    job.push(lookPlace(dir, P));
  }
  const kuraDirs = [o.clone].concat(o.kura || []).filter(d => d && fs.existsSync(d));
  const kuraP = kuraDirs.map(d => { const P = { n: 'kura', dir: d, mado: true }; job.push(lookPlace(d, P)); return P; });
  const reposP = Promise.all(kuraDirs.map(d => lookRepo(d, Object.assign({}, o, { lsRemote: o.lsRemote && norm(d) === norm(o.clone) }))));
  const [repos] = await Promise.all([reposP, Promise.all(job)]);
  // 印と手の一覧は git を読み終えてから読む（先に読むと、その間に始まった紙の書きかけを「走っていない紙の物」と言う・紙 2011 の 12 人で出た）
  for (const P of places) P.mark = markOf(P.dir + '.tsukau');
  const procs = await readProcs(o);
  for (const P of places) P.live = markLive(P.mark, procs);

  // 走っている紙（生きた印の作業場が立っている枝の紙）
  const hashiru = new Map();   // 紙 → 作業場
  const liveEda = new Set();
  for (const P of places) if (P.live && P.head) { const x = paperOf(P.head); if (x.paper) hashiru.set(x.paper, P.n); liveEda.add(P.head.replace(/^refs\/heads\//, '')); }

  const items = [];
  const add = (it) => items.push(it);
  for (const P of places.concat(kuraP)) {
    if (!P.kaki && !P.jou) continue;
    const who = P.mado ? { mado: true, eda: P.head } : paperOf(P.head);
    const basho = P.mado ? path.basename(P.dir) : 'wt\\' + P.n;
    if (P.kaki && P.kaki.length) {
      const mt = Math.max.apply(null, P.kaki.map(k => k.mt || 0));
      add({ shu: 'kaki', basho, who, live: !!P.live, kazu: P.kaki.length, mt, michi: P.kaki.map(k => k.xy.trim() + ' ' + k.p) });
    }
    for (const j of P.jou || []) add({ shu: 'jou', basho, who, live: !!P.live, name: j.name, p: j.p, mt: j.mt, keys: [P.dir, P.gitdir] });
  }
  for (const R of repos) {
    const rb = path.basename(R.repo);
    for (const e of R.eda) add({ shu: 'eda', basho: rb, who: paperOf(e.ref), live: liveEda.has(e.ref), eda: e.ref, kazu: e.n, mt: e.ct, onaji: e.onaji, tooku: e.tooku, wt: e.wt });
    for (const s of R.stash) add({ shu: 'stash', basho: rb, who: stashPaper(s.gs), live: false, name: 'stash@{' + s.i + '}', gs: s.gs, mt: s.ct, oid: s.oid });
    for (const j of R.jou) {
      if (items.some(x => x.shu === 'jou' && norm(x.p) === norm(j.p))) continue;
      add({ shu: 'jou', basho: rb, who: { mado: true, eda: '' }, live: false, name: j.name, p: j.p, mt: j.mt, keys: [R.repo, R.common] });
    }
  }

  const want = new Set(items.map(x => x.who.paper).filter(Boolean));
  const K = await readKekka(Object.assign({}, o, { kekkaWant: want }));
  const findWaku = (w) => { for (const [n, v] of K.m) if (n === String(w) || n.startsWith(w + '-') || n.startsWith('w' + w + '-')) return { n, v }; return null; };
  for (const it of items) {
    const w = it.who;
    if (w.paper && hashiru.has(w.paper)) it.live = true;   // 同じ紙が別の場で走っている（stash もこれで拾う）
    if (it.shu === 'stash' && w.eda && liveEda.has(w.eda)) it.live = true;
    let kekka = '';
    if (w.paper) kekka = kekkaOf(K.m, w.paper);
    else if (w.waku) { const f = findWaku(w.waku); kekka = f ? kekkaOf(K.m, f.n) : ''; it.kami = f ? f.n : ''; }
    it.kekka = kekka;
    if (it.shu === 'jou') {
      it.owners = gitOwners(procs, o.ownerNames, it.keys);
      it.aged = age(it.mt, now) >= o.jouMin * 60;
    }
    if (it.live) it.wake = 'hashiru';
    else if (it.shu === 'jou' && (it.owners === null ? true : it.owners.length > 0)) it.wake = 'ugoku';
    else if (it.shu === 'jou' && !it.aged) it.wake = 'ugoku';   // 出来たばかりの錠：git が今閉じた所かもしれない
    else if (it.shu === 'eda' && it.onaji === true) it.wake = 'onaji';
    else if (w.mado) it.wake = 'mado';
    else if (kekka === 'OWARI' || kekka === 'OWARI（続き）') it.wake = 'sunda';
    else if (kekka === 'TOCHUU') it.wake = 'tochuu';
    else it.wake = 'nashi';
    it.kami = it.kami || w.paper || (w.waku ? 'w' + w.waku : '');
    it.at = iso(it.mt);
    it.key = [it.shu, it.basho, it.eda || it.name || '', it.kami].join(':');
    delete it.keys;
  }
  const wasure = items.filter(x => WASURE(x));
  const count = {}; for (const x of items) count[x.wake] = (count[x.wake] || 0) + 1;
  const res = {
    v: 1, at: iso(now), byou: 0, procs: procs ? procs.length : null,
    basho: places.map(P => ({ n: P.n, head: P.head || '', mark: P.mark.free ? 'free' : (P.mark.pid ? 'pid' : (P.mark.ari ? '?' : 'nashi')), live: P.live, note: P.note || '', kaki: P.kaki ? P.kaki.length : 0 })),
    hashiru: Array.from(hashiru.entries()).map(([k, v]) => ({ kami: k, basho: v })),
    count, wasure: wasure.length, items, kekka: K.note, note: [].concat.apply(procs ? [] : ['手の一覧が読めなかった：印の在る作業場は走っているとみなした'], repos.map(r => r.note.map(s => path.basename(r.repo) + '：' + s))),
  };
  res.byou = (Date.now() - t0) / 1000;
  return res;
}

// ---- 覚え：前より増えた時だけ一行 ----
function shirase(res, jouFile, opt) {
  opt = opt || {};
  let prev = null; try { prev = JSON.parse(fs.readFileSync(jouFile, 'utf8')); } catch (e) { }
  // 書きかけはファイル一つずつ数える（同じ作業場に一つ増えても気づく）
  const keys = [].concat.apply([], res.items.filter(x => WASURE(x)).map(x => x.shu === 'kaki' ? x.michi.map(m => x.key + ':' + m.replace(/^[^ ]* /, '')) : [x.key])).sort();
  const next = { v: 1, at: res.at, n: keys.length, keys, byou: res.byou };
  fs.writeFileSync(jouFile, JSON.stringify(next));
  if (!prev) return { line: '', first: true };
  if (keys.length <= prev.n) return { line: '' };
  const old = new Set(prev.keys || []); const nw = keys.filter(k => !old.has(k));
  const by = {}; for (const x of res.items) for (const k of nw) if (k === x.key || k.startsWith(x.key + ':')) by[x.wake] = (by[x.wake] || 0) + 1;
  const nm = { sunda: '済んだ紙', tochuu: '途中の紙', nashi: '返り無し', mado: '窓', onaji: 'main に同じ中身' };
  const parts = Object.keys(by).map(k => (nm[k] || k) + ' ' + by[k]).join('・');
  return { line: '作業場の残り ' + keys.length + ' 件（前 ' + prev.n + ' 件・新しく ' + nw.length + ' 件：' + parts + '）' };
}
function ichinichiSkip(jouFile, now) {
  try { const p = JSON.parse(fs.readFileSync(jouFile, 'utf8')); return p.at && new Date(p.at).toDateString() === new Date(now).toDateString(); } catch (e) { return false; }
}

const WAKE_JP = { hashiru: '走っている紙の物', ugoku: '動いている git の錠', sunda: '済んだ紙の残り', tochuu: '途中で戻った紙の残り', nashi: '返りの無い紙の残り', mado: '窓の残り', onaji: 'main に同じ中身が在る枝' };
const SHU_JP = { kaki: '書きかけ', eda: '遠くに無い枝', stash: 'stash', jou: '錠' };
function hyou(res) {
  const L = [];
  L.push('作業場の残り（' + res.at + '・' + res.byou.toFixed(1) + ' 秒・忘れ物 ' + res.wasure + ' 件）');
  for (const w of Object.keys(WAKE_JP)) {
    const xs = res.items.filter(x => x.wake === w); if (!xs.length) continue;
    L.push('## ' + WAKE_JP[w] + '（' + xs.length + '）');
    for (const x of xs) {
      const what = x.shu === 'kaki' ? x.kazu + ' 個' : x.shu === 'eda' ? x.eda + '・' + x.kazu + ' commit' + (x.tooku ? '・遠くに同名 ' + x.tooku : '') : x.shu === 'stash' ? x.name : x.name + (x.owners && x.owners.length ? '・git ' + x.owners.length + ' 本' : '');
      L.push('- ' + SHU_JP[x.shu] + '｜' + x.basho + '｜' + (x.kami || '-') + '｜返り ' + (x.kekka || '無し') + '｜' + x.at + '｜' + what);
    }
  }
  for (const n of res.note) L.push('（' + n + '）');
  return L.join('\n');
}

async function main(argv) {
  const o = {}; let json = false, jou = null, ichi = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], v = () => argv[++i];
    if (a === '--json') json = true; else if (a === '--jou') jou = v(); else if (a === '--ichinichi') ichi = true;
    else if (a === '--clone') o.clone = v(); else if (a === '--base') o.base = v(); else if (a === '--n') o.n = Number(v());
    else if (a === '--kura') o.kura = v().split(',').filter(Boolean); else if (a === '--kekka-repo') o.kekkaRepo = v();
    else if (a === '--kekka-ref') o.kekkaRef = v(); else if (a === '--kekka-dir') o.kekkaDir = v();
    else if (a === '--no-ls-remote') o.lsRemote = false; else if (a === '--jou-min') o.jouMin = Number(v());
    else { process.stderr.write('知らない引数：' + a + '\n'); process.exit(2); }
  }
  if (ichi && jou && ichinichiSkip(jou, Date.now())) { process.stdout.write(json ? '{"skip":"ichinichi"}\n' : '（今日はもう数えた）\n'); return; }
  const res = await kazoe(o);
  let s = null; if (jou) { s = shirase(res, jou); res.shirase = s.line; }
  if (json) process.stdout.write(JSON.stringify(res) + '\n');
  else { process.stdout.write(hyou(res) + '\n'); if (s && s.line) process.stdout.write(s.line + '\n'); }
}

module.exports = { kazoe, shirase, paperOf, stashPaper, markOf, markLive, norm, hyou, ichinichiSkip };
if (require.main === module) main(process.argv.slice(2));
