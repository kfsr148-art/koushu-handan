#!/usr/bin/env node
// 紙 1831：決め書きの中の名（道・台本・旗・関数・枝・行の番号・commit・版）を拾い、今の木に在るかを見る。
// 書かない・外へ送らない・型を呼ばない。git は読むだけ（ls-tree・log・rev-parse・cat-file）。
// 使い方: node kime-mitsuke.js --repo <本物の木(履歴を読むだけ)> --copy <写しの木> --home <家の道> file.md ... [--json]
//         node kime-mitsuke.js --selftest
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

// ---------- 拾う ----------
const EXT = '(?:js|mjs|cjs|ts|ps1|sh|bat|cmd|md|json|jsonl|txt|tsv|csv|yml|yaml|html|py|log|toml|plist)';
const RE = {
  tick: /`([^`\n]+)`/g,
  path: new RegExp(String.raw`(?:~\/|\.\/|\.\.\/|[A-Za-z]:[\\/])?(?:[A-Za-z0-9_.@<>{}*-]+\/)*[A-Za-z0-9_.<>{}*-]+\.` + EXT + String.raw`(?![A-Za-z0-9])(?::\d+(?:-\d+)?)?`, 'g'),
  dir: /(?:~\/|\.\/)?(?:[A-Za-z0-9_.-]+\/)+(?=[^A-Za-z0-9_.\-/]|$)/g,
  flag: /(?<![A-Za-z0-9-])--[a-z][a-z0-9-]+/g,
  func: /(?<![A-Za-z0-9_.])([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*)\(\)/g,
  hash: /(?<![A-Za-z0-9])[0-9a-f]{7,12}(?![A-Za-z0-9])/g,
  branch: /(?<![A-Za-z0-9_/-])(?:origin\/[A-Za-z0-9_./-]+|sute\/[A-Za-z0-9_<>.-]+|stable|backup-w[0-9<>a-z]+)(?![A-Za-z0-9_/-])/g,
  ver: /(?<![A-Za-z0-9])v(\d{3,5})(?![0-9])/g,
};
const PLACEHOLDER = /[<>{}*]|\bN\b|NN|YYYY|yyyy|MM|印|番号|名/;

function extractLine(text) {
  const out = [];
  const seen = new Set();
  const push = (kind, val, tick) => {
    const k = kind + '\0' + val;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ kind, val, tick: Boolean(tick) });
  };
  const ticks = [...text.matchAll(RE.tick)].map((m) => m[1]);
  const scan = (s, tick) => {
    for (const m of s.matchAll(RE.path)) push('path', m[0], tick);
    for (const m of s.matchAll(RE.dir)) if (!/^https?:/.test(m[0]) && m[0].length > 2 && !/^\d/.test(m[0])) push('dir', m[0], tick);
    for (const m of s.matchAll(RE.flag)) push('flag', m[0], tick);
    for (const m of s.matchAll(RE.func)) push('func', m[1], tick);
    for (const m of s.matchAll(RE.hash)) if (/[a-f]/.test(m[0]) && /\d/.test(m[0])) push('hash', m[0], tick);
    for (const m of s.matchAll(RE.branch)) push('branch', m[0], tick);
    for (const m of s.matchAll(RE.ver)) push('ver', m[0], tick);
  };
  const noUrl = (s) => s.replace(/https?:\/\/\S+/g, ' ');
  for (const t of ticks) scan(noUrl(t), true);
  scan(noUrl(text.replace(RE.tick, ' ')), false);
  // 道に含まれる dir は捨てる（path と重なる）
  const paths = out.filter((x) => x.kind === 'path').map((x) => x.val);
  return out.filter((x) => !(x.kind === 'dir' && paths.some((p) => p.startsWith(x.val) || p.includes('/' + x.val))));
}

// ---------- 照らす ----------
function git(repo, args, input) {
  const r = spawnSync('git', ['-c', 'core.quotepath=false', '-c', 'core.fsmonitor=false', '-C', repo, ...args], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, input, timeout: 20000 });
  return r.status === 0 ? r.stdout : null;
}

function makeCtx(o) {
  const files = (git(o.repo, ['ls-tree', '-r', '--name-only', 'HEAD']) || '').split('\n').filter(Boolean);
  const set = new Set(files);
  const dirs = new Set();
  for (const f of files) { const p = f.split('/'); for (let i = 1; i < p.length; i++) dirs.add(p.slice(0, i).join('/') + '/'); }
  const byBase = new Map();
  for (const f of files) { const b = path.posix.basename(f); if (!byBase.has(b)) byBase.set(b, []); byBase.get(b).push(f); }
  return { ...o, files, set, dirs, byBase, grepCache: new Map(), histCache: new Map() };
}

function onDisk(ctx, p) {
  try { return fs.statSync(p); } catch { return null; }
}

function lineCount(file) {
  try { return fs.readFileSync(file, 'utf8').split('\n').length; } catch { return null; }
}

// 写しの中を字で探す（読むだけ・node で）
function copyGrep(ctx, needle, word) {
  const key = (word ? 'w:' : 's:') + needle;
  if (ctx.grepCache.has(key)) return ctx.grepCache.get(key);
  const re = word ? new RegExp('(?<![A-Za-z0-9_$])' + needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9_$])') : null;
  const hits = [];
  for (const f of ctx.textFiles) {
    if (ctx.targetsRel.has(f)) continue; // 決め書きそのものは数えない
    const s = ctx.texts.get(f);
    if (s === undefined) continue;
    if (word ? re.test(s) : s.includes(needle)) { hits.push(f); if (hits.length >= 3) break; }
  }
  ctx.grepCache.set(key, hits);
  return hits;
}

function homeGrep(ctx, needle) {
  // ~/.claude の台本（.js .ps1 .sh）の中を字で探す（読むだけ）
  if (!ctx.homeScripts) {
    ctx.homeScripts = [];
    const base = path.join(ctx.home, '.claude');
    try {
      for (const n of fs.readdirSync(base)) if (/\.(js|mjs|ps1|sh)$/.test(n)) ctx.homeScripts.push(path.join(base, n));
    } catch {}
  }
  for (const f of ctx.homeScripts) {
    try { if (fs.readFileSync(f, 'utf8').includes(needle)) return path.basename(f); } catch {}
  }
  return null;
}

function history(ctx, rel) {
  if (ctx.histCache.has(rel)) return ctx.histCache.get(rel);
  let res = null;
  const spec = rel.includes('/') ? rel.replace(/\/$/, '') : ':(glob)**/' + rel;
  const del = git(ctx.repo, ['log', '-1', '--format=%h %cs', '--diff-filter=D', 'HEAD', '--', spec]);
  if (del && del.trim()) res = { gone: del.trim() };
  const ren = git(ctx.repo, ['log', '-1', '-M', '--format=%h %cs', '--name-status', '--diff-filter=R', 'HEAD', '--', spec]);
  if (ren && ren.trim()) {
    const lines = ren.trim().split('\n');
    const r = lines.find((l) => l.startsWith('R'));
    if (r) { const [, from, to] = r.split('\t'); res = { ...(res || {}), renamed: lines[0] + ' ' + from + ' → ' + to }; }
  }
  if (!res) {
    const ever = git(ctx.repo, ['log', '-1', '--format=%h %cs', 'HEAD', '--', spec]);
    res = ever && ever.trim() ? { lastTouch: ever.trim() } : { never: true };
  }
  ctx.histCache.set(rel, res);
  return res;
}

function checkPath(ctx, raw, docRel) {
  let v = raw.replace(/\\/g, '/');
  let lineRef = null;
  const lm = v.match(/:(\d+)(?:-(\d+))?$/);
  if (lm) { lineRef = Number(lm[2] || lm[1]); v = v.slice(0, -lm[0].length); }
  if (PLACEHOLDER.test(v)) return { state: 'skip', why: '置き字' };
  if (/^~\//.test(v) || /^[A-Za-z]:\//.test(v)) {
    const abs = v.startsWith('~/') ? path.join(ctx.home, v.slice(2)) : v;
    const st = onDisk(ctx, abs);
    if (!st) return { state: 'missing', where: 'home' };
    if (lineRef && st.isFile()) { const n = lineCount(abs); if (n !== null && lineRef > n) return { state: 'badline', where: 'home', lines: n }; }
    return { state: 'ok', where: 'home' };
  }
  v = v.replace(/^\.\//, '');
  const docDir = path.posix.dirname(docRel);
  const cands = [v, path.posix.normalize(path.posix.join(docDir, v)), path.posix.normalize(path.posix.join(docDir, '..', v))];
  for (const c of cands) {
    if (ctx.set.has(c) || ctx.dirs.has(c.endsWith('/') ? c : c + '/')) {
      if (lineRef && ctx.set.has(c)) { const n = lineCount(path.join(ctx.copy, c)); if (n !== null && lineRef > n) return { state: 'badline', where: c, lines: n }; }
      return { state: 'ok', where: c };
    }
  }
  // 末尾で合う物
  const base = path.posix.basename(v);
  const tail = ctx.files.filter((f) => f === v || f.endsWith('/' + v));
  if (tail.length) return { state: 'ok', where: tail[0], note: tail.length > 1 ? `${tail.length} か所` : '末尾一致' };
  if (!v.includes('/') && ctx.byBase.has(base)) return { state: 'ok', where: ctx.byBase.get(base)[0] };
  // ~/.claude の直下（道を書かずに台本の名だけ書く事が多い）
  if (!v.includes('/') && onDisk(ctx, path.join(ctx.home, '.claude', v))) return { state: 'ok', where: 'home:~/.claude/' + v };
  if (v.startsWith('.claude/') && onDisk(ctx, path.join(ctx.home, v))) return { state: 'ok', where: 'home:~/' + v };
  // 作られる物（.gitignore で外した物）は写しの外の本物の木の上で見る
  if (onDisk(ctx, path.join(ctx.repo, v))) return { state: 'ok', where: 'worktree(untracked):' + v };
  return { state: 'missing', hist: ctx.nohist ? null : history(ctx, v) };
}

function checkItem(ctx, it, docRel, lineText) {
  switch (it.kind) {
    case 'path':
      return checkPath(ctx, it.val, docRel);
    case 'dir': {
      if (PLACEHOLDER.test(it.val)) return { state: 'skip', why: '置き字' };
      return checkPath(ctx, it.val, docRel);
    }
    case 'flag': {
      // 同じ行に台本の名があれば、その台本の中に旗が在るか
      const scripts = (lineText.match(new RegExp(String.raw`[A-Za-z0-9_.\/~-]+\.(?:js|mjs|ps1|sh|py)`, 'g')) || []);
      for (const s of scripts) {
        const r = checkPath(ctx, s, docRel);
        if (r.state !== 'ok') continue;
        const file = r.where.startsWith('home:') ? path.join(ctx.home, r.where.slice(7)) : r.where === 'home' ? path.join(ctx.home, s.replace(/^~\//, '')) : path.join(ctx.copy, r.where);
        try { if (fs.readFileSync(file, 'utf8').includes(it.val)) return { state: 'ok', where: s }; } catch {}
      }
      const hits = copyGrep(ctx, it.val, false);
      if (hits.length) return { state: 'ok', where: hits[0], note: scripts.length ? '同じ行の台本には無い' : '' };
      const h = homeGrep(ctx, it.val);
      if (h) return { state: 'ok', where: 'home:' + h };
      if (/^--(no-verify|force|help|version|oneline|porcelain|limit|workflow|permission-mode|check|static|plan|split|nosplit|ask|json|dry-run)$/.test(it.val)) return { state: 'ok', where: '外の道具の旗（git・gh・claude など）か台本の旗' };
      return { state: 'missing' };
    }
    case 'func': {
      const name = it.val.split('.').pop();
      const hits = copyGrep(ctx, name, true);
      if (hits.length) return { state: 'ok', where: hits[0] };
      if (homeGrep(ctx, name + '(')) return { state: 'ok', where: 'home' };
      return { state: 'missing' };
    }
    case 'hash': {
      const ok = git(ctx.repo, ['cat-file', '-e', it.val + '^{commit}']) !== null;
      return ok ? { state: 'ok' } : { state: 'missing' };
    }
    case 'branch': {
      if (PLACEHOLDER.test(it.val)) return { state: 'skip', why: '置き字' };
      const refs = it.val.startsWith('origin/') ? ['refs/remotes/' + it.val] : ['refs/heads/' + it.val, 'refs/tags/' + it.val, 'refs/remotes/origin/' + it.val];
      for (const r of refs) { const out = git(ctx.repo, ['rev-parse', '--verify', '--quiet', r]); if (out) return { state: 'ok', where: r, sha: out.trim().slice(0, 9) }; }
      return { state: 'missing' };
    }
    case 'ver':
      return { state: 'info' };
  }
  return { state: 'skip' };
}

function run(ctx, docs) {
  const rows = [];
  for (const d of docs) {
    const text = fs.readFileSync(d.abs, 'utf8').split(/\r?\n/);
    let fence = false;
    text.forEach((line, i) => {
      if (/^\s*```/.test(line)) fence = !fence;
      for (const it of extractLine(line)) {
        const r = checkItem(ctx, it, d.rel, line);
        rows.push({ doc: d.label, line: i + 1, kind: it.kind, val: it.val, tick: it.tick, fence, ...r });
      }
    });
  }
  return rows;
}

// ---------- 作り値で先に確かめる ----------
function selftest() {
  const cases = [
    ['前に `node tools/split-build.js check <名>` を回す。', [['path', 'tools/split-build.js'], ['path', '<名>'.replace(/./g, '') || null]]],
    ['台詞はserifu-extract.jsで抜き出してから押す。', [['path', 'serifu-extract.js']]],
    ['控えは~/.claude/job-sync.jsだけで書く。', [['path', '~/.claude/job-sync.js']]],
    ['旗は--nosplitを付ける。', [['flag', '--nosplit']]],
    ['関数analyze()と bestShapeOneSuit() を変えない。', [['func', 'analyze']]],
    ['安定版はstableタグ（v1516・commit c53acc71e）。', [['branch', 'stable'], ['ver', 'v1516'], ['hash', 'c53acc71e']]],
    ['koushu-handan.html:1234の行を見る。', [['path', 'koushu-handan.html:1234']]],
    ['置き場は reports/yarikata.md と w1831/ に。', [['path', 'reports/yarikata.md'], ['dir', 'w1831/']]],
    ['枝はorigin/mainへ取り込み、sute/w1831-202612300400に残す。', [['branch', 'origin/main'], ['branch', 'sute/w1831-202612300400']]],
    ['見張りはcheck.jsの㉒が見る。', [['path', 'check.js']]],
  ];
  let pass = 0;
  const lines = [];
  cases.forEach(([s, want], i) => {
    const got = extractLine(s).map((x) => [x.kind, x.val]);
    const need = want.filter((w) => w[1]);
    const miss = need.filter((w) => !got.some((g) => g[0] === w[0] && g[1] === w[1]));
    const ok = miss.length === 0;
    if (ok) pass++;
    lines.push(`${i + 1}\t${ok ? '拾えた' : '拾えない'}\t拾った:${got.map((g) => g.join('=')).join(' ')}${miss.length ? '\t足りない:' + miss.map((m) => m.join('=')).join(' ') : ''}`);
  });
  console.log(lines.join('\n'));
  console.log(`作り値 ${cases.length} 個のうち ${pass} 個を拾えた`);
  return pass === cases.length ? 0 : 1;
}

function main(argv) {
  if (argv.includes('--selftest')) return selftest();
  const get = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const repo = get('--repo'), copy = get('--copy'), home = get('--home');
  const rest = []; for (let i = 0; i < argv.length; i++) { if (['--repo', '--copy', '--home'].includes(argv[i])) { i++; continue; } if (argv[i].startsWith('--')) continue; rest.push(argv[i]); }
  const ctx = makeCtx({ repo, copy, home });
  ctx.textFiles = [];
  const walk = (dir, rel) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) { if (e.name !== '.git' && e.name !== 'node_modules') walk(path.join(dir, e.name), r); } else if (/\.(js|mjs|cjs|ps1|sh|py|yml|yaml|json|html|md|txt|tsv|bat)$/.test(e.name)) ctx.textFiles.push(r); } };
  walk(copy, '');
  ctx.nohist = argv.includes('--nohist');
  ctx.texts = new Map();
  for (const f of ctx.textFiles) { try { const st = fs.statSync(path.join(copy, f)); if (st.size < 8e6) ctx.texts.set(f, fs.readFileSync(path.join(copy, f), 'utf8')); } catch {} }
  const docs = rest.map((rel) => ({ label: rel, abs: path.join(copy, rel), rel }));
  ctx.targetsRel = new Set(docs.map((d) => d.rel));
  const rows = run(ctx, docs);
  if (argv.includes('--json')) console.log(JSON.stringify(rows, null, 1));
  else for (const r of rows) console.log([r.doc, r.line, r.kind, r.val, r.state, r.where || '', r.hist ? JSON.stringify(r.hist) : '', r.lines || ''].join('\t'));
  return 0;
}

process.exitCode = main(process.argv.slice(2));
