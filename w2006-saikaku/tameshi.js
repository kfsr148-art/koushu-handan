#!/usr/bin/env node
// 紙 2006：saikaku.js の作り値の試し。一時の置き場（os.tmpdir の下）に小さな git を作り、
//   後の人が前の人の行を消す・版が進む・数が増える・ファイルが消える・構文が壊れる、を順に commit して、
//   済んだ紙 17 枚の見立て（崩れ・どの commit で崩れたか・当たり前・流せない）が決めた答えと合うかを見る。
// 使い方：node tameshi.js [--json]   終わりの番号：全部合う 0・違う 1
// 作り値の置き場は終わりに消さない（一時の置き場の中だけ・OS が片付ける）。本物の写し・台帳・知らせには触らない。
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');

const D = fs.mkdtempSync(path.join(os.tmpdir(), 'saikaku-tameshi-'));
const g = (args, date) => {
  const env = Object.assign({}, process.env, { GIT_AUTHOR_NAME: 'tameshi', GIT_AUTHOR_EMAIL: 'tameshi@example.invalid', GIT_COMMITTER_NAME: 'tameshi', GIT_COMMITTER_EMAIL: 'tameshi@example.invalid' });
  if (date) { env.GIT_AUTHOR_DATE = date; env.GIT_COMMITTER_DATE = date; }
  const r = cp.spawnSync('git', args, { cwd: D, encoding: 'utf8', env, windowsHide: true });
  if (r.status !== 0) throw new Error('git ' + args.join(' ') + '：' + r.stderr);
  return r.stdout.trim();
};
const put = (f, s) => fs.writeFileSync(path.join(D, f), s);
const commit = (msg, hhmm) => { g(['add', '-A']); g(['commit', '-q', '-m', msg], '2026-12-31T' + hhmm + ':00+09:00'); return g(['rev-parse', 'HEAD']); };

g(['init', '-q', '-b', 'main']);
put('f.txt', 'ichi\nni\nsan\n'); put('ver.txt', 'v100\n'); put('a.js', 'let x = 1;\n');
put('log.txt', 'k\nk\nk\n'); put('keep.txt', 'nokoru\n'); put('gone.txt', 'kieru\n'); put('cnt.txt', 'z\nz\nz\nz\n');
const C1 = commit('C1 hajime', '10:00');
put('ver.txt', 'v101\n'); put('log.txt', 'k\nk\nk\nk\nk\n');
const C2 = commit('C2 ban ga susumu', '10:10');
put('f.txt', 'ichi\nsan\n');
const C3 = commit('C3 ato no hito ga ni wo kesu', '10:20');
put('a.js', 'let x = ;\n');
const C4 = commit('C4 kouzou ga kowareru', '10:30');
fs.unlinkSync(path.join(D, 'gone.txt'));
const C5 = commit('C5 gone wo kesu', '10:40');
put('cnt.txt', 'z\nz\nz\n'); put('other.txt', 'betsu\n');
const C6 = commit('C6 z wo hitotsu kesu', '10:50');
const s = h => h.slice(0, 9);

// 紙：na・済んだ刻・確かめ・出るはず・答え（kekka と、崩れなら最初に崩れた commit）
const K = [
  ['p01-ato-ga-kesu', '10:05', 'git grep -n ni HEAD -- f.txt', 'f.txt:2:ni', 'kuzure', C3],
  ['p02-ban', '10:05', 'git show HEAD:ver.txt', 'v100', 'atarimae'],
  ['p03-kazu-fueta', '10:05', 'git grep -c k HEAD -- log.txt', 'log.txt:3', 'atarimae'],
  ['p04-cat', '10:05', 'cat f.txt', 'ichi', 'hashiranai'],
  ['p05-katanashi', '10:05', null, null, 'katanashi'],
  ['p06-commit-sonomono', '10:05', 'git show -s --format=%s ' + s(C1), 'C1 hajime', 'au'],
  ['p07-file-kieta', '10:05', 'git ls-tree --name-only ' + s(C1) + ' gone.txt', 'gone.txt', 'kuzure', C5],
  ['p08-maekara', '10:05', 'git grep -n yon HEAD -- f.txt', 'yon', 'maekara'],
  ['p09-node-check', '10:05', 'node --check a.js', '通る', 'kuzure', C4],
  ['p10-koteino-bangou', '10:05', 'git grep -n nokoru ' + C1 + ' -- keep.txt', 'nokoru', 'au'],
  ['p11-ato-de-sumu', '10:45', 'git grep -c san HEAD -- f.txt', 'f.txt:1', 'au'],
  ['p12-kazu-hetta', '10:05', 'git grep -c z HEAD -- cnt.txt', 'cnt.txt:4', 'kuzure', C6],
  ['p13-atama', '10:05', 'git rev-parse HEAD', C1, 'atarimae'],
  ['p14-ls-files', '10:05', 'git ls-files f.txt', 'f.txt', 'au'],
  ['p15-sagyou-no-ki', '10:05', 'git grep -n ichi -- f.txt', 'f.txt:1:ichi', 'au'],
  ['p16-ato-kara-haitta', '10:05', 'git grep -n betsu HEAD -- other.txt', 'betsu', 'au'],
  ['p17-hajime-yori-mae', '09:55', 'git grep -n nokoru HEAD -- keep.txt', 'nokoru', 'au'],
];
const kami = K.map(([na, t, cmd, want]) => ({ na, toki: '2026-12-31 ' + t, cmd, want }));
const kf = path.join(D, '..', path.basename(D) + '-kami.json');
fs.writeFileSync(kf, JSON.stringify(kami));
const kio = path.join(D, '..', path.basename(D) + '-kioku.json');
const jo = path.join(D, '..', path.basename(D) + '-jotai.txt');
// onaji.js から：作り値の git と紙と答えだけ作って返す（流すのは呼んだ側）
if (process.argv.includes('--tsukuru-dake')) { console.log(JSON.stringify({ D, kf, K })); process.exit(0); }

const SK = path.join(__dirname, 'saikaku.js');
const ichido = () => {
  const r = cp.spawnSync(process.execPath, [SK, '--kami', kf, '--dir', D, '--main', 'main', '--json', '--kioku', kio], { encoding: 'utf8', windowsHide: true });
  try { return JSON.parse(r.stdout); } catch { throw new Error('saikaku.js が読めない字を返した：' + r.stdout + r.stderr); }
};
const res = [ichido(), ichido()];   // 二回目は覚え（kioku）を使う：同じ答えになるはず
let miss = 0, wrong = 0, chigai = 0, bad = [];
for (const [ri, R] of res.entries()) {
  R.rows.forEach((row, i) => {
    const [na, , , , kekka, doko] = K[i];
    const okK = row.kekka === kekka;
    const okD = kekka !== 'kuzure' || (row.doko && doko.startsWith(row.doko.commit));
    if (okK && okD) return;
    if (kekka === 'kuzure') miss++; else if (row.kekka === 'kuzure') wrong++; else chigai++;
    bad.push(`${ri + 1} 回目 ${na}：答え ${kekka}${doko ? ' ' + s(doko) : ''}／出た ${row.kekka}${row.doko ? ' ' + row.doko.commit : ''}（${row.why || ''}）`);
  });
}
// 状態の覚え：同じ main では二度流さない
const j1 = cp.spawnSync(process.execPath, [SK, '--kami', kf, '--dir', D, '--main', 'main', '--jotai', jo], { encoding: 'utf8', windowsHide: true });
const j2 = cp.spawnSync(process.execPath, [SK, '--kami', kf, '--dir', D, '--main', 'main', '--jotai', jo], { encoding: 'utf8', windowsHide: true });
const jotaiOk = j1.status === 1 && /崩れ：p01-ato-ga-kesu/.test(j1.stdout) && j2.status === 0 && /進んでいない/.test(j2.stdout);
if (!jotaiOk) bad.push('状態の覚え：一回目 ' + j1.status + '・二回目 ' + j2.status + ' ' + j2.stdout.trim());
const kuzureN = K.filter(k => k[4] === 'kuzure').length;
const sum = { kami: K.length, kuzure_kotae: kuzureN, kuzure_deta: res[0].kazu.kuzure, atarimae: res[0].kazu.atarimae, nagasenai: res[0].kazu.katanashi + res[0].kazu.hashiranai + res[0].kazu.yomenai, minogashi: miss, machigai: wrong, mitate_chigai: chigai, jotai: jotaiOk, runs: [res[0].runs, res[1].runs], ms: [res[0].ms, res[1].ms], bad };
if (process.argv.includes('--json')) console.log(JSON.stringify(sum));
else {
  for (const b of bad) console.log('違う：' + b);
  console.log(`作り値 ${K.length} 枚（崩れの答え ${kuzureN}）・崩れ ${sum.kuzure_deta}・当たり前 ${sum.atarimae}・流せない ${sum.nagasenai}・見逃した崩れ ${miss}・間違った知らせ ${wrong}・ほかの見立て違い ${chigai}・状態の覚え ${jotaiOk ? '合う' : '違う'}・流した命令 ${sum.runs.join('/')}・${sum.ms.join('/')} ms`);
}
process.exit(bad.length ? 1 : 0);
