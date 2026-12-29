// tameshi.js — 紙 1827：作り値（tsukurine.json：止めるべき 10・止めてはいけない 20）を一回だけ通す
//   一件ごとに、一時の git の写し（os.tmpdir）と一時の札の置き場を作り、偽の働き手 A・B で場面を組み、本物の butsukari.js を pre で起こす。
//   本物の札の置き場・本物の clone・本物の hook には触らない。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const GATE = path.join(__dirname, 'butsukari.js');
const T = JSON.parse(fs.readFileSync(path.join(__dirname, 'tsukurine.json'), 'utf8'));
const NOW = Date.now();
const MIN = 60e3;
const A = { session_id: 'aaaa1111-0000-0000-0000-000000000000', transcript_path: 'C:/x/projects/C--Users-kokoa--claude-nidaime-jobs-9001-a/aaaa.jsonl' };
const B = { session_id: 'bbbb2222-0000-0000-0000-000000000000', transcript_path: 'C:/x/projects/C--Users-kokoa--claude-nidaime-jobs-9002-b/bbbb.jsonl' };

function g(R, args) { const r = cp.spawnSync('git', ['-C', R].concat(args), { encoding: 'utf8' }); if (r.status !== 0) throw new Error('git ' + args.join(' ') + ' ' + r.stderr); return r.stdout; }
function gate(st, who, tool, input, cwd, at, mode) {
  const h = Object.assign({ hook_event_name: mode === 'post' ? 'PostToolUse' : 'PreToolUse', tool_name: tool, tool_input: input, cwd }, who);
  const t0 = process.hrtime.bigint();
  const r = cp.spawnSync(process.execPath, [GATE, mode || 'pre'], { input: JSON.stringify(h), encoding: 'utf8', env: Object.assign({}, process.env, { BUTSUKARI_DIR: st, BUTSUKARI_NOW: String(at) }) });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  let deny = false, why = '';
  if (r.stdout.trim()) { const o = JSON.parse(r.stdout); deny = o.hookSpecificOutput.permissionDecision === 'deny'; why = o.hookSpecificOutput.permissionDecisionReason || ''; }
  return { deny, why, ms, code: r.status };
}
function repo() {
  const R = fs.mkdtempSync(path.join(os.tmpdir(), 'w1827-r-')).replace(/\\/g, '/');
  for (const [f, c] of [['a.js', 'a\n'], ['b.js', 'b\n'], ['parts/panel/parts.json', '{}\n'], ['parts/x/y.js', 'y\n'], ['docs/n.md', 'n\n']]) { fs.mkdirSync(path.dirname(path.join(R, f)), { recursive: true }); fs.writeFileSync(path.join(R, f), c); }
  g(R, ['init', '-q']); g(R, ['-c', 'user.name=t', '-c', 'user.email=t@t', 'add', '-A']); g(R, ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'base']);
  return R;
}
function kaku(R, f, s) { fs.appendFileSync(path.join(R, f), s); }
function scene(name, R, st) {
  const at = name === 'kire' ? NOW - 40 * MIN : name === 'kyuujuu' ? NOW - 100 * MIN : name === 'commit' ? NOW - 3 * MIN : NOW - 1 * MIN;
  for (const f of ['a.js', 'parts/panel/parts.json']) { const r = gate(st, A, 'Write', { file_path: R + '/' + f, content: 'x' }, R, at); if (r.deny) throw new Error('scene'); kaku(R, f, 'A\n'); }
  if (name === 'kyuujuu') gate(st, A, 'Bash', { command: 'git status' }, R, NOW - 1 * MIN); // A は生きている
  if (name === 'commit') { g(R, ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'A', '--', 'parts/panel/parts.json']); gate(st, A, 'Bash', { command: 'ls' }, R, NOW - 1 * MIN); }
  if (name === 'kakikake') { gate(st, B, 'Edit', { file_path: R + '/docs/n.md' }, R, NOW - 1 * MIN); kaku(R, 'docs/n.md', 'B\n'); }
}
function fill(v, R) { if (typeof v === 'string') return v.split('{RW}').join(R.replace(/\//g, '\\')).split('{R}').join(R); if (Array.isArray(v)) return v.map(x => fill(x, R)); if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = fill(v[k], R); return o; } return v; }

const rows = []; let ok = 0;
// 前面の一手を 30 秒に収めるため、引数で範囲を割って通す（どの件も一回だけ）：node tameshi.js <始め> <終わり>
const LO = Number(process.argv[2] || 0), HI = Number(process.argv[3] || T.cases.length);
for (const c of T.cases.slice(LO, HI)) {
  const R = repo(); const st = fs.mkdtempSync(path.join(os.tmpdir(), 'w1827-s-'));
  scene(c.scene, R, st);
  const r = gate(st, B, c.tool, fill(c.input, R), fill(c.cwd || 'C:/Users/kokoa', R), NOW);
  const want = c.kind === 'tomeru';
  const atari = r.deny === want; if (atari) ok++;
  rows.push({ id: c.id, kind: c.kind, deny: r.deny, atari, ms: Math.round(r.ms), why: r.why.slice(0, 70) });
  fs.rmSync(R, { recursive: true, force: true }); fs.rmSync(st, { recursive: true, force: true });
}
for (const x of rows) console.log([x.id, x.kind, x.deny ? '止めた' : '通した', x.atari ? '当たり' : '外れ', x.ms + 'ms', x.why].join('\t'));
const tm = rows.filter(x => x.kind === 'tomeru'), to = rows.filter(x => x.kind === 'toosu');
console.log(`範囲 ${LO}-${HI}：止めるべき ${tm.length} のうち止めた ${tm.filter(x => x.deny).length}／止めてはいけない ${to.length} のうち止めた ${to.filter(x => x.deny).length}／当たり ${ok}/${rows.length}`);
