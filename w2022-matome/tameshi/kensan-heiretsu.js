#!/usr/bin/env node
// 紙 1890：返りの終わりの「確かめ：<命令>」を走らせ直し、「出るはず：<字か数>」と照らす。
// 元の考え：Kayaba-Attribution/claude-cheap-agents の oc_verify.py（commit b6803f1605d2746c70e48d751089c52e610dd409）。
// 違い：シェルを通さず引数の並びで起こす（元は shell=True）。一覧は git の読むだけの物と node --check だけ。
//
// 使い方：node kensan.js <返りのファイル> [--dir <走らせる所>] [--json] [--kiroku <置き場> --na <紙の名>]
// 結果（終わりの番号）：合う 0・合わない 1・走らせない 2・形が無い 3
// 紙 1982：--kiroku の時は <置き場>/kensan.jsonl に一行（日・刻・紙の名・結果・秒）を足し、
//   <置き場>/kensan-hi.json に日ごとの数（au 合う・awanai 合わない・hashiranai 走らせない・katanashi 形が無い・kei 計）を書き直す。
//   jsonl は一行を一度の追い書きで足す（何人同時でも行は混ざらない）。日ごとの数は jsonl から数え直し、写しに書いてから名を替え、
//   書いた後に jsonl の行の数と合わなければ数え直す（後から書いた人の数が残る）。記録に書けなくても結果の番号は変えない。
//
// 照らし方：
//   出るはず が 通る / 落ちる → 終わりの番号が 0 か 0 でないか。
//   出るはず が数だけ        → 出た字が数一つならその数、でなければ空でない行の数、と同じか。
//   出るはず がそれ以外の字  → 出た字（前後の空白を除く）のどこかにその字がそのまま在るか。
//   命令が 0 でない番号で終わり、出るはず が「落ちる」でない → 合わない（git grep の見つからず＝1 で何も出ない時だけ「0」と同じに扱う）。
'use strict';
const fs = require('fs');
const cp = require('child_process');

const FORBID = [';', '&&', '||', '|', '>', '<', '$(', '`', '&', '\n', '\r'];
const GIT_SUB = new Set(['show', 'log', 'ls-tree', 'grep', 'rev-parse', 'cat-file', 'ls-files', 'diff', 'status', 'blame', 'rev-list', 'describe', 'shortlog']);
// 読むだけの git でも外へ書く・別の物を起こす手がある物は止める。
const GIT_BAD_OPT = [/^--output/, /^-O/, /^--open-files-in-pager/, /^--ext-diff/, /^--textconv/, /^--exec/, /^--upload-pack/, /^--no-index$/];

function split(s) {
  const out = []; let cur = ''; let q = null; let any = false;
  for (const ch of s) {
    if (q) { if (ch === q) q = null; else cur += ch; continue; }
    if (ch === '"' || ch === "'") { q = ch; any = true; continue; }
    if (ch === ' ' || ch === '\t') { if (cur || any) out.push(cur); cur = ''; any = false; continue; }
    cur += ch;
  }
  if (q) return null;
  if (cur || any) out.push(cur);
  return out;
}

function extract(text) {
  const lines = text.split(/\r?\n/);
  let cmd = null, want = null;
  for (const l of lines) {
    const m = l.match(/^\s*確かめ[：:]\s*(.+?)\s*$/); if (m) cmd = m[1].replace(/^`+|`+$/g, '');
    const w = l.match(/^\s*出るはず[：:]\s*(.+?)\s*$/); if (w) want = w[1].replace(/^`+|`+$/g, '');
  }
  return { cmd, want };
}

function allowed(cmd) {
  for (const b of FORBID) if (cmd.includes(b)) return [false, `「${b === '\n' ? '改行' : b}」が在る`];
  const argv = split(cmd);
  if (!argv || !argv.length) return [false, '引数に割れない'];
  const prog = argv[0].toLowerCase().replace(/\.exe$/, '');
  if (prog === 'git') {
    let i = 1;
    while (i < argv.length && argv[i].startsWith('-')) {
      if (argv[i] === '--no-pager') { i++; continue; }
      return [false, `git の前の手 ${argv[i]} は許さない`];
    }
    const sub = argv[i];
    if (!GIT_SUB.has(sub)) return [false, `git ${sub || '(無し)'} は一覧に無い`];
    for (const a of argv.slice(i + 1)) for (const r of GIT_BAD_OPT) if (r.test(a)) return [false, `git の手 ${a} は許さない`];
    return [true, '', 'git', ['--no-pager', ...argv.slice(i)]];
  }
  if (prog === 'node') {
    if (argv.length === 3 && (argv[1] === '--check' || argv[1] === '-c')) return [true, '', process.execPath, ['--check', argv[2]]];
    return [false, 'node は --check <ファイル> 一つだけ'];
  }
  return [false, `${argv[0]} は一覧に無い`];
}

function judge(text, dir) {
  const { cmd, want } = extract(text);
  if (!cmd || !want) return { kekka: '形が無い', why: !cmd ? '確かめ の行が無い' : '出るはず の行が無い', cmd, want };
  const [ok, why, exe, args] = allowed(cmd);
  if (!ok) return { kekka: '走らせない', why, cmd, want };
  const r = cp.spawnSync(exe, args, {
    cwd: dir, shell: false, timeout: 20000, encoding: 'utf8', windowsHide: true, maxBuffer: 64 * 1024 * 1024,
    env: Object.assign({}, process.env, { GIT_PAGER: 'cat', PAGER: 'cat', GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' }),
  });
  if (r.error) return { kekka: '合わない', why: r.error.code === 'ETIMEDOUT' ? '20 秒で切った' : '起こせない：' + r.error.message, cmd, want };
  const out = (r.stdout || '').trim();
  const code = r.status;
  if (want === '通る' || want === '落ちる') {
    const hit = (code === 0) === (want === '通る');
    return { kekka: hit ? '合う' : '合わない', why: `終わりの番号 ${code}`, cmd, want, got: out.slice(0, 200) };
  }
  const emptyOk = code === 1 && !out && !(r.stderr || '').trim() && args.includes('grep');
  if (code !== 0 && !emptyOk) return { kekka: '合わない', why: `命令が落ちた（番号 ${code}）：${(r.stderr || '').trim().slice(0, 160)}`, cmd, want };
  if (/^\d+$/.test(want)) {
    const lines = out ? out.split(/\r?\n/).map(s => s.trim()).filter(Boolean) : [];
    // 紙 2015：git grep -c（--count）は「<木>:<道>:<数>」の行を出すので、行の終わりの数を足した物を出た数にする。
    const cnt = args.includes('grep') && (args.includes('-c') || args.includes('--count')) && lines.length && lines.every(s => /:\d+$/.test(s));
    const n = cnt ? lines.reduce((s, x) => s + +x.match(/:(\d+)$/)[1], 0) : lines.length === 1 && /^\d+$/.test(lines[0]) ? +lines[0] : lines.length;
    return { kekka: n === +want ? '合う' : '合わない', why: `出た数 ${n}`, cmd, want, got: out.slice(0, 200) };
  }
  return { kekka: out.includes(want) ? '合う' : '合わない', why: out.includes(want) ? '字が在る' : '字が無い', cmd, want, got: out.slice(0, 200) };
}

// 紙 1982：記録（日ごと）。kekka の名 → 数の欄の名
const RAN = { '合う': 'au', '合わない': 'awanai', '走らせない': 'hashiranai', '形が無い': 'katanashi' };
function pad(n) { return String(n).padStart(2, '0'); }
function hiOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function kazoe(jl) {
  const hi = {}; let n = 0;
  let t = ''; try { t = fs.readFileSync(jl, 'utf8'); } catch { return { hi, n }; }
  for (const l of t.split('\n')) {
    if (!l.trim()) continue;
    let r; try { r = JSON.parse(l); } catch { continue; }
    const k = RAN[r.kekka]; if (!k || !r.hi) continue;
    n++;
    const h = hi[r.hi] || (hi[r.hi] = { au: 0, awanai: 0, hashiranai: 0, katanashi: 0, kei: 0 });
    h[k]++; h.kei++;
  }
  return { hi, n };
}
// 紙 2017：確かめを走らせた所の版（head・om＝origin/main・kaki＝書きかけの行の数）。読めない欄は null。
function g(dir, args) {
  const r = cp.spawnSync('git', args, { cwd: dir, shell: false, timeout: 10000, encoding: 'utf8', windowsHide: true, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' }) });
  return r.error ? { code: -1, out: '' } : { code: r.status, out: (r.stdout || '').trim() };
}
function ban(dir, kakimo) {
  const t = g(dir, ['rev-parse', 'HEAD', 'refs/remotes/origin/main']), two = t.code === 0 ? t.out.split(/\r?\n/) : [];
  const one = k => { const r = g(dir, ['rev-parse', '--verify', '-q', k]); return r.code === 0 ? r.out : null; };
  const b = two.length === 2 ? { head: two[0], om: two[1] } : { head: one('HEAD'), om: one('refs/remotes/origin/main') };
  if (kakimo) { const s = g(dir, ['status', '--porcelain', '--untracked-files=normal']); b.kaki = s.code === 0 ? (s.out ? s.out.split(/\r?\n/).length : 0) : null; }
  return b;
}
// 紙 2022：走らせる前の版は、二つの git（rev-parse と status）を同時に起こして待つ（字と欄は ban(dir, true) と同じ・掛かる秒だけ縮める）。
function gA(dir, args) {
  return new Promise(res => {
    let out = '', done = false; const fin = v => { if (!done) { done = true; clearTimeout(tm); res(v); } };
    let ch; try { ch = cp.spawn('git', args, { cwd: dir, shell: false, windowsHide: true, env: Object.assign({}, process.env, { GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' }) }); } catch { return res({ code: -1, out: '' }); }
    const tm = setTimeout(() => { try { ch.kill(); } catch { } fin({ code: -1, out: '' }); }, 10000);
    ch.stdout.setEncoding('utf8'); ch.stdout.on('data', d => { out += d; }); ch.stderr.on('data', () => { });
    ch.on('error', () => fin({ code: -1, out: '' }));
    ch.on('close', c => fin({ code: c, out: out.trim() }));
  });
}
async function banMae(dir) {
  const [t, s] = await Promise.all([gA(dir, ['rev-parse', 'HEAD', 'refs/remotes/origin/main']), gA(dir, ['status', '--porcelain', '--untracked-files=normal'])]);
  const two = t.code === 0 ? t.out.split(/\r?\n/) : [];
  const one = k => { const r = g(dir, ['rev-parse', '--verify', '-q', k]); return r.code === 0 ? r.out : null; };
  const b = two.length === 2 ? { head: two[0], om: two[1] } : { head: one('HEAD'), om: one('refs/remotes/origin/main') };
  b.kaki = s.code === 0 ? (s.out ? s.out.split(/\r?\n/).length : 0) : null;
  return b;
}
// 紙 2017：確かめた後に版が main で替わっていれば訳を並べる（止めない・取り消さない・結果は変えない）。
function maeOf(dir, b0, omAto, cmd) {
  const mae = [], s = x => String(x).slice(0, 9);
  if (b0.om && omAto && b0.om !== omAto) mae.push('om-susunda:' + s(b0.om) + '..' + s(omAto));
  if (omAto && b0.head && b0.head !== omAto && g(dir, ['merge-base', '--is-ancestor', b0.head, omAto]).code === 1) mae.push('head-nashi:' + s(b0.head));
  for (const t of (cmd && split(cmd)) || []) {
    const m = t.match(/^([0-9a-f]{7,40})(?=$|[:^~])/); if (!m || !omAto) continue;
    const c = g(dir, ['rev-parse', '--verify', '-q', m[1] + '^{commit}']);
    if (c.code === 0 && g(dir, ['merge-base', '--is-ancestor', c.out, omAto]).code === 1) mae.push('mei-nashi:' + m[1]);
  }
  return mae;
}
// 紙 2016：締まった日の当たりを紙の種ごとに <置き場>/atari-hi.tsv へ足す（日に一度だけ行が増える・atari.js が横に在る時だけ・
//   書けなくても結果の番号と記録は変えない）
function atariTasu(dir) {
  try {
    const path = require('path'), f = path.join(__dirname, 'atari.js');
    if (fs.existsSync(f)) require(f).tasu(path.join(dir, 'atari-hi.tsv'), { kiroku: dir, jobs: path.join(dir, '..', 'nidaime-jobs') });
  } catch { }
}
function kiroku(dir, na, res, ms) {
  const path = require('path');
  const jl = path.join(dir, 'kensan.jsonl'), hj = path.join(dir, 'kensan-hi.json');
  const d = new Date();
  const row = { hi: hiOf(d), toki: pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()), na: String(na || '').slice(0, 80), kekka: res.kekka, ms };
  if (res.ban) { row.head = res.ban.head; row.om = res.ban.om; row.kaki = res.ban.kaki; if (res.mae && res.mae.length) row.mae = res.mae; }   // 紙 2017
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(jl, JSON.stringify(row) + '\n', 'utf8');   // 一度の追い書き（O_APPEND）
  for (let i = 0; i < 20; i++) {
    const { hi, n } = kazoe(jl);
    const tmp = hj + '.' + process.pid + '.' + i + '.kaki';
    try {
      fs.writeFileSync(tmp, JSON.stringify({ gyou: n, hi }, null, 1) + '\n', 'utf8');
      fs.renameSync(tmp, hj);
    } catch { try { fs.unlinkSync(tmp); } catch { } }
    let ok = false;
    try { ok = JSON.parse(fs.readFileSync(hj, 'utf8')).gyou === kazoe(jl).n; } catch { ok = false; }
    if (ok) { atariTasu(dir); return true; }
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 + Math.floor(Math.random() * 60));
  }
  return false;
}

if (require.main === module) {
  const a = process.argv.slice(2);
  const VAL = new Set(['--dir', '--kiroku', '--na']);
  const opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const file = a.find((x, i) => !x.startsWith('--') && !VAL.has(a[i - 1]));
  const dir = opt('--dir') || process.cwd();
  if (!file) { console.error('使い方：node kensan.js <返りのファイル> [--dir <所>] [--json] [--kiroku <置き場> --na <名>]'); process.exit(3); }
  (async () => {
  const t0 = Date.now();
  let res, b0 = null;
  try { b0 = await banMae(dir); } catch { b0 = null; }   // 紙 2017：走らせる前の版（紙 2022：二つの git を同時に）
  try { res = judge(fs.readFileSync(file, 'utf8'), dir); } catch (e) { res = { kekka: '形が無い', why: '返りが読めない：' + e.code }; }
  if (b0) { try { res.ban = b0; const m = maeOf(dir, b0, ban(dir, false).om, res.cmd); if (m.length) res.mae = m; } catch { } }
  const ms = Date.now() - t0;
  res.ms = ms;
  const kd = opt('--kiroku');
  if (kd) { try { res.kiroku = kiroku(kd, opt('--na'), res, ms) ? 'ok' : 'kazu-zure'; } catch (e) { res.kiroku = 'kakenai:' + (e.code || e.message); } }
  if (a.includes('--json')) console.log(JSON.stringify(res));
  else console.log(`${res.kekka}\t${res.why}\t${res.cmd || ''}` + (res.mae ? `\t前の版で確かめた（${res.mae.join('・')}）` : ''));
  process.exit({ '合う': 0, '合わない': 1, '走らせない': 2, '形が無い': 3 }[res.kekka]);
  })();
}
module.exports = { judge, allowed, extract, split, kiroku, kazoe, ban, banMae, maeOf };
