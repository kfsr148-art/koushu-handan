#!/usr/bin/env node
// kazoeru.js — 紙 1946 の「無駄」：入れた後の一日（--kara の刻から 24 時間）に、次の三つを数える。読むだけ（何も書かない・消さない）。
//   1 秒の書き忘れ：<見張り>/block-wait.log の「弾いた（時間切れの前置き」（弾いた）と「足した（時間切れの前置き」（秒を足して通した）
//   2 途中で切れた git：<家>/git-push.log の「時間切れで切った」（切った）と「切らずに待つ」（紙 1909 で待った）、
//      <家>/git-heavy-run/*.done の OK・FAIL と、.done の無い台本（裏で続いているか、途中で消えた）
//   3 残った錠：--repo で渡した置き場の今の index.lock・rebase-merge・rebase-apply・MERGE_HEAD
//   使い方：node kazoeru.js --mihari <見張り> --ie <~/.claude> --kara "2026-12-31 09:00" [--repo <置き場>]…
'use strict';
const fs = require('fs'), path = require('path');
const A = process.argv.slice(2), opt = k => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const MIHARI = opt('--mihari'), IE = opt('--ie'), KARA = opt('--kara');
const REPOS = A.map((x, i) => x === '--repo' ? A[i + 1] : null).filter(Boolean);
if (!MIHARI || !IE || !KARA) { console.error('使い方：node kazoeru.js --mihari <見張り> --ie <~/.claude> --kara "YYYY-MM-DD HH:MM" [--repo <置き場>]…'); process.exit(1); }
const t0 = new Date(KARA.replace(' ', 'T')).getTime(), t1 = t0 + 86400000;
if (!isFinite(t0)) { console.error('--kara が読めない：' + KARA); process.exit(1); }
const y0 = new Date(t0).getFullYear();
const naka = t => t >= t0 && t < t1;
const gyou = f => { try { return fs.readFileSync(f, 'utf8').split(/\r?\n/); } catch (e) { return null; } };
// block-wait.log の刻は「MM-DD HH:MM:SS」（年が無い）。--kara の年か、その次の年（12 月から 1 月へ跨ぐ時）に置く。
const bwT = l => { const m = /^([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(l); if (!m) return NaN; for (const y of [y0, y0 + 1]) { const t = new Date(y, m[1] - 1, m[2], m[3], m[4], m[5]).getTime(); if (naka(t)) return t; } return NaN; };
const bw = gyou(path.join(MIHARI, 'block-wait.log'));
const hajiki = bw ? bw.filter(l => naka(bwT(l)) && l.includes('弾いた（時間切れの前置き')).length : '記録が無い';
const tashi = bw ? bw.filter(l => naka(bwT(l)) && l.includes('足した（時間切れの前置き')).length : '記録が無い';
const gp = gyou(path.join(IE, 'git-push.log'));
const gpT = l => { const m = /^([0-9]{4}-[0-9]{2}-[0-9]{2}) ([0-9]{2}:[0-9]{2}:[0-9]{2})/.exec(l); return m ? new Date(m[1] + 'T' + m[2]).getTime() : NaN; };
const kitta = gp ? gp.filter(l => naka(gpT(l)) && l.includes('時間切れで切った')).length : '記録が無い';
const matta = gp ? gp.filter(l => naka(gpT(l)) && l.includes('切らずに待つ')).length : '記録が無い';
const RD = path.join(IE, 'git-heavy-run');
let ok = 0, fail = 0, nashi = 0;
try {
  for (const n of fs.readdirSync(RD)) {
    if (!/\.sh$/.test(n)) continue;
    const sh = path.join(RD, n), done = sh.replace(/\.sh$/, '.done');
    if (!naka(fs.statSync(sh).mtimeMs)) continue;
    let d = null; try { d = fs.readFileSync(done, 'utf8').trim(); } catch (e) { }
    if (d === null) nashi++; else if (d === 'OK') ok++; else fail++;
  }
} catch (e) { }
console.log('一日：' + new Date(t0).toLocaleString() + ' 〜 ' + new Date(t1).toLocaleString());
console.log('1 秒の書き忘れ：弾いた ' + hajiki + '・秒を足して通した ' + tashi + '（前は一日 113〜189 回弾いていた）');
console.log('2 途中で切れた git：git-push の時間切れで切った ' + kitta + '・切らずに待った ' + matta + '／git-heavy の終わり OK ' + ok + '・FAIL ' + fail + '・終わりの印が無い ' + nashi);
for (const r of REPOS) {
  const g = path.join(r, '.git');
  const nokori = ['index.lock', 'rebase-merge', 'rebase-apply', 'MERGE_HEAD'].filter(n => fs.existsSync(path.join(g, n)));
  console.log('3 残った錠（' + path.basename(r) + '）：' + (nokori.length ? nokori.join('・') : '無し'));
}
if (!REPOS.length) console.log('3 残った錠：--repo を渡していないので見ていない');
