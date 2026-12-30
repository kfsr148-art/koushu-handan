// ＊使わなかった案（比べた一つ目・当てない）：node の detached で切り離すと、窓の一手が終わる時に子ごと消え、
//   試しで rebase-merge の跡が残った（tameshi/kekka-heavy.txt の一回目）。当てるのは git-heavy.sh の Start-Process の形（local-run.ps1 と同じ）。
// git-heavy-run.js — 紙 1909（案 362）：git-heavy.sh の git を、包みから切り離して最後まで走らせる。
//   取り込み（rebase・merge・pull）や押しの途中で、前面の timeout（rc=124）に切られて跡（rebase-merge・index.lock）が残るのを防ぐ。
//   使い方（git-heavy.sh から）：node git-heavy-run.js start <git> <repo> <log> <rc> -- <git の引数…>
//     start … 子を切り離して起こし（親の印の群れから外れる・detached）、すぐ返る。子の pid を出す。
//     run   … （子の中）git を走らせ、出た字を <log> へ、終わりの番号を <rc> へ書く。<rc> は書き終えてから名を変えて置く。
//   切らない：この子は時間で切らない。出し（<log>）が増えているかは git-heavy.sh が見る。
'use strict';
const fs = require('fs');
const cp = require('child_process');
const [mode, git, repo, logF, rcF, sep, ...args] = process.argv.slice(2);
if (!mode || !git || !repo || !logF || !rcF || sep !== '--') { console.error('使い方：node git-heavy-run.js start|run <git> <repo> <log> <rc> -- <引数…>'); process.exit(2); }
if (mode === 'start') {
  const out = fs.openSync(logF, 'a');
  const c = cp.spawn(process.execPath, [__filename, 'run', git, repo, logF, rcF, '--', ...args], { detached: true, stdio: ['ignore', out, out], windowsHide: true });
  c.unref();
  console.log(String(c.pid));
  process.exit(0);
}
if (mode === 'run') {
  const r = cp.spawnSync(git, ['-C', repo, ...args], { stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true });
  const rc = r.error ? 127 : (r.status === null ? 128 : r.status);
  if (r.error) process.stdout.write('git を起こせなかった：' + r.error.message + '\n');
  fs.writeFileSync(rcF + '.tmp', String(rc));
  fs.renameSync(rcF + '.tmp', rcF);
  process.exit(0);
}
console.error('mode は start か run'); process.exit(2);
