#!/usr/bin/env node
// 紙 1890：返りの終わりの「確かめ：<命令>」を走らせ直し、「出るはず：<字か数>」と照らす。
// 元の考え：Kayaba-Attribution/claude-cheap-agents の oc_verify.py（commit b6803f1605d2746c70e48d751089c52e610dd409）。
// 違い：シェルを通さず引数の並びで起こす（元は shell=True）。一覧は git の読むだけの物と node --check だけ。
//
// 使い方：node kensan.js <返りのファイル> [--dir <走らせる所>] [--json]
// 結果（終わりの番号）：合う 0・合わない 1・走らせない 2・形が無い 3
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
    const n = lines.length === 1 && /^\d+$/.test(lines[0]) ? +lines[0] : lines.length;
    return { kekka: n === +want ? '合う' : '合わない', why: `出た数 ${n}`, cmd, want, got: out.slice(0, 200) };
  }
  return { kekka: out.includes(want) ? '合う' : '合わない', why: out.includes(want) ? '字が在る' : '字が無い', cmd, want, got: out.slice(0, 200) };
}

if (require.main === module) {
  const a = process.argv.slice(2);
  const file = a.find(x => !x.startsWith('--') && a[a.indexOf(x) - 1] !== '--dir');
  const di = a.indexOf('--dir');
  const dir = di >= 0 ? a[di + 1] : process.cwd();
  if (!file) { console.error('使い方：node kensan.js <返りのファイル> [--dir <所>] [--json]'); process.exit(3); }
  const res = judge(fs.readFileSync(file, 'utf8'), dir);
  if (a.includes('--json')) console.log(JSON.stringify(res));
  else console.log(`${res.kekka}\t${res.why}\t${res.cmd || ''}`);
  process.exit({ '合う': 0, '合わない': 1, '走らせない': 2, '形が無い': 3 }[res.kekka]);
}
module.exports = { judge, allowed, extract, split };
