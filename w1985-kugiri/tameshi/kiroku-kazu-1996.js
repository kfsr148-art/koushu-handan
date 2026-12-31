// kiroku-kazu-1996.js — 紙 1996：~/.claude/hooks-w1166/block-wait.log（読むだけ）の「弾いた」行を、日（既定 12-29 12-30 12-31）ごと・訳ごとに数える。
//   名の決め（名で止めた訳）に当たる行がいくつあるかを見る。命令の字は出さない（訳と数だけ）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { NA_NO_KIME } = require(path.join(__dirname, 'kiroku-kime-1996.js'));
const days = process.argv.slice(2).length ? process.argv.slice(2) : ['12-29', '12-30', '12-31'];
const lines = fs.readFileSync(path.join(os.homedir(), '.claude', 'hooks-w1166', 'block-wait.log'), 'utf8').split(/\r?\n/);
const why = new Map(); let all = 0, na = 0;
for (const l of lines) {
  const m = /^([0-9]{2}-[0-9]{2}) [0-9:]{8}  弾いた（(.*)$/.exec(l); if (!m || !days.includes(m[1])) continue;
  let depth = 1, i = 0; const s = m[2];
  for (; i < s.length && depth > 0; i++) { if (s[i] === '（') depth++; else if (s[i] === '）') depth--; }
  const w = s.slice(0, i - 1); all++;
  const key = m[1] + ' ' + w.slice(0, 40);
  why.set(key, (why.get(key) || 0) + 1);
  if (NA_NO_KIME.test(w)) na++;
}
for (const [k, n] of [...why.entries()].sort()) console.log(n + '\t' + (NA_NO_KIME.test(k.slice(6)) ? '名\t' : '\t') + k);
console.log('弾いた ' + all + '・名の決め ' + na);
