#!/usr/bin/env node
// 紙 2015：手元の origin/main が本当の main から何 commit・何分遅れているかを出す。止めない・取り込まない。
//
// 使い方：node okure.js --dir <作業場> [--ref origin/main] [--moto origin] [--kizashi <数>] [--json]
//                       [--kiroku <置き場> --na <紙の名> --toki <hajime|kensan>]
//   出る物：遅れが --kizashi（既定 1）commit 以上の時だけ「遅れ：…」の一行（--json の時は毎回 JSON 一つ）。
//   終わりの番号はいつも 0（知らせるだけ。数えられない時も 0 で、その時は「遅れ：数えられない…」）。
//
// 数え方（書き込む git は一つも打たない。fetch しない・ref を書かない・作業の木に触らない）：
//   1. 手元 = git rev-parse <ref>。
//   2. 本当 = git ls-remote <moto> refs/heads/main（通信 1 回・10 秒で切る）。
//   3. 本当 = 手元 → 0 commit・0 分（通信はここまで 1 回）。
//   4. 本当の commit が手元の物の置き場に在る（cat-file -e）→ rev-list --count 手元..本当 と、
//      手元に無かった一番古い commit の刻から今までの分（通信 1 回のまま）。
//   5. 無い → gh api repos/<持ち主>/<名>/compare/<手元>...<本当> で ahead_by と一番古い commit の刻（通信 2 回目）。
//      gh の代わりは env OKURE_GH（試しの写しだけ：同じ引数で起こす node の台本）。
//      GitHub でない moto で gh も無い → 「数えられない」（本当の hash だけ出す）。
//   分 = 今 − 手元に無かった一番古い commit の committer の刻（手元が古いままになってからの長さ）。
//   --kiroku の時は <置き場>/okure.jsonl に一行を一度の追い書きで足す（日・刻・紙・どこで・commit・分・知らせたか・秒・通信）。
'use strict';
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const ENV = Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0', GIT_PAGER: 'cat' });

function run(exe, args, cwd, ms) {
  const r = cp.spawnSync(exe, args, { cwd, shell: false, timeout: ms || 10000, encoding: 'utf8', windowsHide: true, env: ENV, maxBuffer: 16 * 1024 * 1024 });
  return { code: r.error ? -1 : r.status, out: (r.stdout || '').trim(), err: r.error ? (r.error.code || r.error.message) : (r.stderr || '').trim() };
}
function git(dir, args, ms) { return run('git', ['-C', dir, ...args], dir, ms); }

function ghRepo(url) {
  const m = String(url || '').match(/github\.com[/:]([^/]+)\/([^/]+?)(\.git)?\/?$/);
  return m ? m[1] + '/' + m[2] : '';
}

function okure(dir, o = {}) {
  const ref = o.ref || 'origin/main', moto = o.moto || 'origin';
  const now = o.now || Date.now();
  const res = { temae: '', honto: '', commit: null, fun: null, tsuushin: 0, michi: '', why: '' };
  const t = git(dir, ['rev-parse', '--verify', '-q', ref + '^{commit}']);
  if (t.code !== 0 || !t.out) { res.why = ref + ' が手元に無い'; return res; }
  res.temae = t.out;
  res.tsuushin++;
  const l = git(dir, ['ls-remote', moto, 'refs/heads/main'], 10000);
  const h = l.code === 0 ? l.out.split(/\s+/)[0] : '';
  if (!/^[0-9a-f]{40}$/.test(h)) { res.why = '本当の main が読めない（ls-remote ' + l.code + '）'; return res; }
  res.honto = h;
  if (h === res.temae) { res.commit = 0; res.fun = 0; res.michi = 'onaji'; return res; }
  if (git(dir, ['cat-file', '-e', h + '^{commit}']).code === 0) {
    const c = git(dir, ['rev-list', '--count', res.temae + '..' + h]);
    const f = git(dir, ['rev-list', '--reverse', '--format=%ct', '--no-commit-header', res.temae + '..' + h]);
    if (c.code === 0 && /^\d+$/.test(c.out)) {
      res.commit = +c.out; res.michi = 'temoto';
      const first = (f.out.split(/\r?\n/)[0] || '').trim();
      res.fun = res.commit === 0 ? 0 : (/^\d+$/.test(first) ? Math.max(0, Math.floor((now - first * 1000) / 60000)) : null);
      return res;
    }
  }
  const u = git(dir, ['remote', 'get-url', moto]);
  const repo = ghRepo(u.out);
  const gh = process.env.OKURE_GH;
  if (!repo && !gh) { res.why = '本当の commit が手元に無く、GitHub でもない'; return res; }
  res.tsuushin++;
  const args = ['api', 'repos/' + (repo || 'x/x') + '/compare/' + res.temae + '...' + h, '--jq', '[.status, .ahead_by, .commits[0].commit.committer.date] | @tsv'];
  const g = gh ? run(process.execPath, [gh, ...args], dir, 15000) : run('gh', args, dir, 15000);
  const p = g.code === 0 ? g.out.split('\t') : [];
  if (p.length >= 2 && /^\d+$/.test(p[1])) {
    res.commit = +p[1]; res.michi = 'gh';
    const ts = Date.parse(p[2] || '');
    res.fun = res.commit === 0 ? 0 : (isNaN(ts) ? null : Math.max(0, Math.floor((now - ts) / 60000)));
    if (p[0] === 'diverged') res.why = '手元が本当の main に無い commit を持つ（diverged）';
    return res;
  }
  res.why = 'gh で数えられない（' + g.code + '）';
  return res;
}

function ichigyou(r, kizashi) {
  if (r.commit === null) return r.honto && r.honto !== r.temae ? '遅れ：数えられない（手元 ' + r.temae.slice(0, 9) + '・本当 ' + r.honto.slice(0, 9) + '・' + r.why + '）' : '';
  if (r.commit < kizashi) return '';
  return '遅れ：手元の origin/main は本当の main から ' + r.commit + ' commit・' + (r.fun === null ? '?' : r.fun) + ' 分遅れています（手元 ' + r.temae.slice(0, 9) + '・本当 ' + r.honto.slice(0, 9) + '・取り込んでいません）';
}

function pad(n) { return String(n).padStart(2, '0'); }
function kiroku(dir, row) {
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, 'okure.jsonl'), JSON.stringify(row) + '\n', 'utf8');   // 一度の追い書き
}

if (require.main === module) {
  const a = process.argv.slice(2);
  const opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const dir = opt('--dir') || process.cwd();
  const kizashi = opt('--kizashi') !== undefined ? Math.max(1, parseInt(opt('--kizashi'), 10) || 1) : 1;
  const t0 = Date.now();
  let r;
  try { r = okure(dir, { ref: opt('--ref'), moto: opt('--moto') }); } catch (e) { r = { temae: '', honto: '', commit: null, fun: null, tsuushin: 0, why: '落ちた：' + e.message }; }
  r.ms = Date.now() - t0;
  r.ichigyou = ichigyou(r, kizashi);
  const kd = opt('--kiroku');
  if (kd) {
    const d = new Date();
    try {
      kiroku(kd, { hi: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), toki: pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()),
        na: String(opt('--na') || '').slice(0, 80), doko: opt('--toki') || '', commit: r.commit, fun: r.fun, shirase: r.ichigyou ? 1 : 0, ms: r.ms, tsuushin: r.tsuushin, michi: r.michi || '', why: r.why || '' });
      r.kiroku = 'ok';
    } catch (e) { r.kiroku = 'kakenai:' + (e.code || e.message); }
  }
  if (a.includes('--json')) console.log(JSON.stringify(r));
  else if (r.ichigyou) console.log(r.ichigyou);
  process.exit(0);
}
module.exports = { okure, ichigyou, ghRepo };
