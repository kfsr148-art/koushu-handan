// tome-stop.js — 紙 1992：Stop の見張り（#150 shouko.js の「押しを打った」）を前と後で並べる試し。命令は走らせない（字を渡すだけ）。
//   本物の ~/.claude/hooks-w1811/kai/lib は読むだけ：一時の置き場へ写し、shouko.js だけ前（mae/）か後（ato/）に替え、後には kugiri.js も置く。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const TOP = path.join(__dirname, '..');
const LIB = path.join(os.homedir(), '.claude', 'hooks-w1811', 'kai', 'lib');
const KUMI = [
  // [命令, 押しを打ったと取るべきか, 出どころ]
  ['diff moto/push-mine.ps1 ato/push-mine.ps1 | head -40', false, '12-30 18:41:36 紙 1905（#150 の 1 回目）'],
  ['grep -n "Invoke-GitLines" ato/push-mine.ps1 | head', false, '12-30 18:41:50 紙 1905（#150 の 2 回目）'],
  ['sed -n 220,230p C:/Users/k/.claude/push-mine.ps1', false, '12-30 18:54:13 紙 1907（#150 の 3 回目）'],
  ['powershell -NoProfile -ExecutionPolicy Bypass -File "C:\\Users\\k\\.claude\\push-mine.ps1" -Repo "C:\\r"', true, '作った（本当の押し）'],
  ['cd r && git -C "C:/a b" push origin HEAD:main', true, '作った'],
  ['bash ~/.claude/git-heavy.sh -- push origin main', true, '作った'],
  ['git push', true, '作った'],
  ['echo "git push" | bash', true, '作った（分からない→字全体）'],
  ['git commit -m "push-mine.ps1 で押す" -- a.js', false, '作った（commit の文の中の名）'],
  ['powershell -Command "& C:/k/.claude/push-mine.ps1 -Repo C:/r"', true, '作った（-Command の中）'],
  ['GIT_TRACE=\'1\' GIT_SSH_COMMAND="ssh -o x" git push origin HEAD:main', true, '紙 1996：作った（頭に引用の値の代入）']
];
function ba(k) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'w1992-stop-' + k + '-'));
  for (const n of fs.readdirSync(LIB)) if (/\.js$/.test(n)) fs.copyFileSync(path.join(LIB, n), path.join(d, n));
  fs.copyFileSync(path.join(TOP, k, 'kai', 'lib', 'shouko.js'), path.join(d, 'shouko.js'));
  if (k === 'ato') fs.copyFileSync(path.join(TOP, 'ato', 'kugiri.js'), path.join(d, 'kugiri.js'));
  return require(path.join(d, 'shouko.js'));
}
const S = { mae: ba('mae'), ato: ba('ato') };
const kazu = { mae: { ok: 0, ayamari: 0, minogashi: 0 }, ato: { ok: 0, ayamari: 0, minogashi: 0 } };
for (const [c, want, moto] of KUMI) {
  const row = [];
  for (const k of ['mae', 'ato']) {
    const ev = S[k].mitoshi({ tools: [{ name: 'Bash', input: { command: c }, kekka: '' }] });
    const got = !!ev.pushTry;
    if (got === want) kazu[k].ok++; else if (got) kazu[k].ayamari++; else kazu[k].minogashi++;
    row.push(k + '=' + (got ? '押した' : '押していない'));
  }
  console.log((want ? '押した  ' : '押さない') + '\t' + row.join('\t') + '\t' + moto);
}
console.log('前：合う ' + kazu.mae.ok + '・間違い止め ' + kazu.mae.ayamari + '・見逃し ' + kazu.mae.minogashi + ' ／ 後：合う ' + kazu.ato.ok + '・間違い止め ' + kazu.ato.ayamari + '・見逃し ' + kazu.ato.minogashi);
