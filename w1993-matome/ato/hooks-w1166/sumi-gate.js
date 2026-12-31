// sumi-gate.js — Stop の hook の写し（紙 1861・2026-12-30／紙 1981 で一枚ごとの作業場に合わせ直し・12-31）。検査に通らないと「済んだ」と終われない仕組み。
//   元：actually-done/getactuallydone（commit 3e9548f37e595b49cbd00900fc26d9d2f4ba8e9f・Apache-2.0）の
//   src/actually_done/cli.py（_hook_stop_body）・fast.py・state.py・plugin/scripts/stop.sh の「働き」だけを node に写した。
//   コードは写していない（Python→node の書き直し）。断りは同じ置き場の NOTICE と README.md。
//
// 働きは三つだけ：
//   1) 終わる前に決めた検査を回す（この手番に変えたファイルに当たる物だけ：.js→node --check／parts/<名>→split-build check <名>／
//      本体・二冊・serifu-extract.js→serifu-extract.js --check）。何も変えていない手番では何もしない。
//   2) 落ちたら終わらせない（{"decision":"block","reason":…}）。
//   3) 同じ失敗が三回続いたら終わらせて「人へ」と書く（systemMessage と記録）。
// 止まり切りにしない決め（元の D2・D3・D4・D10 を写した）：
//   ・この hook 自身が壊れた・読めない・状態を書けない → 止めずに通す（exit 0 と systemMessage）。
//   ・検査が固まる → 一つ SUMI_CHECK_SEC 秒（既定 20）・全部で SUMI_TOTAL_SEC 秒（既定 40）で切って通す（落ちに数えない）。
//   ・同じ手番で止めるのは SUMI_MAX_BLOCKS 回（既定 5）まで。失敗の中身が毎回違っても 6 回目は「人へ」で通す。
//   ・答えの最後の行が MARK: TOCHUU、または裏の走り（background_tasks）が残っている → 止めない（裏を待って閉じる手番）。
// 状態は手番（session_id）ごとの一枚（SUMI_STATE_DIR・既定 ~/.claude/sumi-gate/）。同時に何本走っても書き先が重ならない。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');

const CHECK_SEC = +process.env.SUMI_CHECK_SEC || 20;
const TOTAL_SEC = +process.env.SUMI_TOTAL_SEC || 40;
const MAX_BLOCKS = +process.env.SUMI_MAX_BLOCKS || 5;
const SAME_LIMIT = 3;
const STATE_DIR = process.env.SUMI_STATE_DIR || path.join(os.homedir(), '.claude', 'sumi-gate');
const EDIT_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const SERIFU_FILES = new Set(['koushu-handan.html', 'serifu.txt', 'serifu-adv.txt', 'serifu-extract.js']);

function out(o) { process.stdout.write(JSON.stringify(o)); }
function norm(p) { return String(p || '').replace(/\\/g, '/'); }
function logLine(m) { try { fs.mkdirSync(STATE_DIR, { recursive: true }); fs.appendFileSync(path.join(STATE_DIR, 'sumi-gate.log'), new Date().toISOString() + ' ' + m + '\n'); } catch (e) { } }

// この手番（最後の本人の言葉から後）に Edit／Write で変えたファイルと、手番の始まりの刻。
function turnEdits(transcript) {
  const files = new Set(); let t0 = 0;
  if (!transcript || !fs.existsSync(transcript)) return { files, t0, ok: false };
  const lines = fs.readFileSync(transcript, 'utf8').split('\n');
  let start = 0;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i]) continue; let o; try { o = JSON.parse(lines[i]); } catch (e) { continue; }
    if (o.type !== 'user' || o.isSidechain) continue;
    const c = o.message && o.message.content;
    const txt = typeof c === 'string' ? c : (Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : '');
    // この hook が止めた時に返る字（「Stop hook feedback」・sumi-gate: を含む）は本人の言葉に数えない（数えると手番の数えが毎回戻り、止まり切りになる）
    const human = !!txt && !o.isMeta && !/sumi-gate:|Stop hook feedback/.test(txt);
    if (human) { start = i; t0 = Date.parse(o.timestamp) || 0; break; }
  }
  for (let i = start; i < lines.length; i++) {
    if (!lines[i]) continue; let o; try { o = JSON.parse(lines[i]); } catch (e) { continue; }
    const c = o.type === 'assistant' && o.message && o.message.content;
    if (!Array.isArray(c)) continue;
    for (const x of c) if (x.type === 'tool_use' && EDIT_TOOLS.has(x.name) && x.input) {
      const p = x.input.file_path || x.input.notebook_path; if (p) files.add(path.resolve(String(p)));
    }
  }
  return { files, t0, ok: true };
}

function gitRoot(dir) {
  try { const r = cp.spawnSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', timeout: 5000 }); return r.status === 0 ? path.resolve(r.stdout.trim()) : null; } catch (e) { return null; }
}
// 紙 1981：木の根と、それが一枚の紙だけの作業場（git worktree add で作った枝の木＝wt\1〜12 など）かどうか。
//   git-dir と git-common-dir が違えば枝の木。元の写し（koushu-handan）・koushu-state のような皆で使う木は枝の木でない。
function gitPlace(dir) {
  try {
    const r = cp.spawnSync('git', ['-C', dir, 'rev-parse', '--path-format=absolute', '--show-toplevel', '--git-dir', '--git-common-dir'], { encoding: 'utf8', timeout: 5000, windowsHide: true });
    if (r.status !== 0) return null;
    const [top, gd, cd] = r.stdout.split('\n').map(s => s.trim());
    if (!top || !gd || !cd) return null;
    return { root: path.resolve(top), linked: path.resolve(gd).toLowerCase() !== path.resolve(cd).toLowerCase() };
  } catch (e) { return null; }
}
// 枝の木で、手番の始まりより後に書かれた変更（Bash で書いた物も拾う）。手番より前から有る他人の変更は拾わない。
//   紙 1981：拾うのは枝の木（一枚の紙だけの作業場）だけ。皆で使う木では、隣の書きかけを拾わないよう Edit／Write の道だけを見る。
//   --no-optional-locks：見るだけの status で index.lock を取らない（sagyouba.ps1 の見方と同じ）。
function gitTouched(root, t0) {
  const set = new Set(); if (!root || !t0) return set;
  try {
    const r = cp.spawnSync('git', ['--no-optional-locks', '-C', root, 'status', '--porcelain=v1', '-z', '-uall'], { encoding: 'utf8', timeout: 8000, maxBuffer: 1 << 26, windowsHide: true });
    if (r.status !== 0) return set;
    const parts = r.stdout.split('\0');
    for (let i = 0; i < parts.length; i++) {
      const e = parts[i]; if (!e) continue; const st = e.slice(0, 2), p = path.join(root, e.slice(3));
      if (st[0] === 'R' || st[1] === 'R') i++;
      try { if (fs.statSync(p).mtimeMs >= t0) set.add(path.resolve(p)); } catch (x) { }
    }
  } catch (e) { }
  return set;
}

// 変えたファイル → 回す検査の一覧（重なりは一つに）。
function plan(files) {
  const checks = new Map();
  for (const f of files) {
    if (!fs.existsSync(f)) continue; // 消した物は見ない
    const n = norm(f), base = path.basename(f), dir = path.dirname(f);
    if (/\.(c|m)?js$/.test(base)) checks.set('js:' + n, { kind: 'node --check', file: f, cwd: dir, args: ['--check', f], label: 'node --check ' + base });
    const root = gitRoot(dir); if (!root) continue;
    const rel = norm(path.relative(root, f));
    const m = rel.match(/^parts\/([^/]+)\//);
    if (m && fs.existsSync(path.join(root, 'tools', 'split-build.js'))) checks.set('sb:' + root + m[1], { kind: 'split-build', cwd: root, args: ['tools/split-build.js', 'check', m[1]], label: 'split-build check ' + m[1] });
    if ((SERIFU_FILES.has(rel) || m) && fs.existsSync(path.join(root, 'serifu-extract.js'))) checks.set('sr:' + root, { kind: 'serifu', cwd: root, args: ['serifu-extract.js', '--check'], label: 'serifu-extract --check' });
  }
  return [...checks.values()];
}

function runOne(c, leftMs) {
  const t = Math.max(1000, Math.min(CHECK_SEC * 1000, leftMs));
  const s = Date.now();
  const r = cp.spawnSync(process.execPath, c.args, { cwd: c.cwd, encoding: 'utf8', timeout: t, killSignal: 'SIGKILL', maxBuffer: 1 << 24, windowsHide: true });
  const ms = Date.now() - s;
  if (r.error && /ETIMEDOUT/.test(String(r.error.code || r.error))) return { st: 'cut', ms };
  if (r.signal) return { st: 'cut', ms };
  if (r.status === 0) return { st: 'ok', ms };
  if (c.kind === 'node --check') { // 頭に await のある ESM（pre-push と同じ扱い）は .mjs として見直す
    try {
      const tmp = path.join(os.tmpdir(), 'sumi-' + process.pid + '-' + path.basename(c.file) + '.mjs');
      fs.writeFileSync(tmp, fs.readFileSync(c.file));
      const r2 = cp.spawnSync(process.execPath, ['--check', tmp], { encoding: 'utf8', timeout: t, windowsHide: true });
      try { fs.unlinkSync(tmp); } catch (e) { }
      if (r2.status === 0) return { st: 'ok', ms: Date.now() - s };
    } catch (e) { }
  }
  return { st: 'ng', ms, text: String((r.stderr || '') + (r.stdout || '')).split('\n').slice(-12).join('\n') };
}

function statePath(sid) { return path.join(STATE_DIR, 'st-' + String(sid || 'nosession').replace(/[^A-Za-z0-9_-]/g, '_') + '.json'); }
function loadState(sid) { try { return JSON.parse(fs.readFileSync(statePath(sid), 'utf8')); } catch (e) { return { same: 0, sig: '', blocks: 0 }; } }
function saveState(sid, s) { // 書けなければ投げる（呼ぶ側は止めずに通す）
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const p = statePath(sid), tmp = p + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s)); fs.renameSync(tmp, p);
}

function main(raw) {
  let j = {}; try { j = JSON.parse(raw || '{}') || {}; } catch (e) { j = {}; }
  const sid = j.session_id || '';
  const last = String(j.last_assistant_message || '').trim().split('\n').filter(s => s.trim()).pop() || '';
  const bg = Array.isArray(j.background_tasks) ? j.background_tasks.length : 0;
  if (last.trim() === 'MARK: TOCHUU' || bg > 0) { logLine(sid + ' pass tochuu/bg=' + bg); return out({}); }

  const te = turnEdits(j.transcript_path);
  const cwd = j.cwd || process.cwd();
  const files = new Set(te.files);
  // 紙 1981：見る木は cwd の木と、この手番に Edit／Write した道の木（cwd が ~/.claude などへ移っていても自分の作業場を見る）。そのうち枝の木だけ。
  const places = new Map(), seenDir = new Set();
  for (const d of [cwd, ...[...te.files].map(f => path.dirname(f))]) {
    if (seenDir.has(d) || !fs.existsSync(d)) continue; seenDir.add(d);
    const g = gitPlace(d); if (g && g.linked) places.set(g.root.toLowerCase(), g.root);
  }
  for (const root of places.values()) for (const f of gitTouched(root, te.t0)) files.add(f);
  if (!files.size) return out({}); // 何も変えていない手番：何もしない

  const checks = plan(files);
  if (!checks.length) return out({});
  const st0 = Date.now(), ng = [], cut = [];
  for (const c of checks) {
    const left = TOTAL_SEC * 1000 - (Date.now() - st0);
    if (left <= 0) { cut.push(c.label + '（全体の秒切れで回さず）'); continue; }
    const r = runOne(c, left);
    if (r.st === 'ng') ng.push({ label: c.label, text: r.text });
    else if (r.st === 'cut') cut.push(c.label);
  }
  const ms = Date.now() - st0;
  const cutMsg = cut.length ? 'sumi-gate: 検査が時間内に終わらず通した：' + cut.join('・') : '';
  let s = loadState(sid);
  if (!ng.length) {
    s.same = 0; s.sig = ''; s.blocks = 0; // 数え直すのは通った時だけ（元の reset_attempts と同じ）
    try { saveState(sid, s); } catch (e) { }
    logLine(sid + ' ok checks=' + checks.length + ' ms=' + ms + (cut.length ? ' cut=' + cut.length : ''));
    return out(cutMsg ? { systemMessage: cutMsg } : {});
  }
  const sig = crypto.createHash('sha1').update(ng.map(x => x.label + '\n' + x.text).join('\n')).digest('hex');
  s.same = s.sig === sig ? s.same + 1 : 1; s.sig = sig; s.blocks++;
  try { saveState(sid, s); } catch (e) {
    logLine(sid + ' 人へ state-unwritable');
    return out({ systemMessage: 'sumi-gate: 人へ。状態を書けないので止めずに通した（数えられないまま止め続けないため）。落ちた検査：' + ng.map(x => x.label).join('・') });
  }
  if (s.same >= SAME_LIMIT || s.blocks > MAX_BLOCKS) {
    logLine(sid + ' 人へ same=' + s.same + ' blocks=' + s.blocks + ' ' + ng.map(x => x.label).join('|'));
    return out({ systemMessage: 'sumi-gate: 人へ。同じ検査が ' + s.same + ' 回続けて落ちた（止めた数 ' + s.blocks + '）ので、止めずに終わらせた。落ちた検査：' + ng.map(x => x.label).join('・') });
  }
  logLine(sid + ' block same=' + s.same + ' ms=' + ms + ' ' + ng.map(x => x.label).join('|'));
  return out({ decision: 'block', reason: 'sumi-gate: 変えたファイルの検査が落ちたので、まだ「済み」にできない（' + s.same + '/' + SAME_LIMIT + ' 回目）。直してから終えること。\n' + ng.map(x => '■ ' + x.label + '\n' + x.text).join('\n') + (cutMsg ? '\n' + cutMsg : '') });
}

// 何が起きても exit 0（元の D3・D10：Stop の hook が壊れて黙って通る／止まり切りになるのを避ける）
let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', d => { buf += d; });
process.stdin.on('end', () => {
  try { main(buf); } catch (e) { try { out({ systemMessage: 'sumi-gate: 検査の仕組みが壊れたので止めずに通した（' + String(e && e.message || e).slice(0, 200) + '）。手で確かめること。' }); } catch (x) { } }
  process.exitCode = 0;
});
