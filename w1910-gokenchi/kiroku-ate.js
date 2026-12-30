#!/usr/bin/env node
// kiroku-ate.js — 紙 1910：今日の止めの記録に、直す案の見分けを当てた目安を数える（読むだけ・数だけを出す・命令の字は出さない）。
//   node kiroku-ate.js <block-wait.log> <butsukari の kiroku.log> [日付 例 12-30]
//   block-wait.log：名前の決め（sleep・local-run・gh workflow run・panel-check・check-all・check.js）で止めた行のうち、
//     案 A の「何も走らせない一手」に当たる行を数える。記録の命令の字は 120 字で切れていて改行も潰れているので、ヒアドキュメントの中身は見分けられない（目安）。
//   kiroku.log（butsukari）：止めた行のうち、止めた側と札の持ち主の枠の番号が同じ行（案 B で通る行）を数える。
'use strict';
const fs = require('fs');
const [bw, bk, hi] = [process.argv[2], process.argv[3], process.argv[4] || '12-30'];
function hashiranai(t) {   // naoshi.js 案 A1 と同じ見分け（ヒアドキュメントを外す所だけ無い）
  if (/\$\(|`|<\(|>\(/.test(t)) return false;
  const s = t.replace(/'[^'\n]*'/g, "''").replace(/"[^"\n]*"/g, '""');
  const segs = s.split(/&&|\|\||[;|\r\n]/).map(x => x.trim()).filter(Boolean);
  if (!segs.length) return false;
  return segs.every(g => {
    const w = g.replace(/^timeout[ ]+[0-9]+[smh]?[ ]+/, '').split(/[ \t]+/);
    if (w[0] === 'git') return /^(log|show|diff|grep|status|ls-files|ls-tree)$/.test(w[1] || '');
    return /^(cat|head|tail|grep|egrep|fgrep|rg|wc|ls|cut|sort|uniq|cd)$/.test(w[0]);
  });
}
const NA = [['sleep', /弾いた（sleep）/], ['local-run', /弾いた（台帳に載せない手元の待ち/], ['gh workflow run', /弾いた（台帳に載せない雲の走り/],
  ['panel-check', /弾いた（前面の長い一手：panel-check/], ['check-all', /弾いた（前面の長い一手：check-all）/], ['check.js', /弾いた（前面の長い一手：check\.js/]];
const ls = fs.readFileSync(bw, 'utf8').split('\n').filter(l => l.startsWith(hi + ' '));
console.log('block-wait.log ' + hi + '：止めた行 ' + ls.filter(l => /弾いた（/.test(l)).length);
for (const [n, re] of NA) {
  const hit = ls.filter(l => re.test(l));
  const cmd = l => {   // 「弾いた（…）」の括弧の組を数えて閉じた後ろが命令の字
    let i = l.indexOf('弾いた（') + 3, d = 0;
    for (; i < l.length; i++) { if (l[i] === '（') d++; else if (l[i] === '）' && --d === 0) break; }
    return l.slice(i + 1).replace(/ \(js\)\s*$/, '');
  };
  const yomu = hit.filter(l => hashiranai(cmd(l)));
  console.log('  ' + n + '：止めた ' + hit.length + '・案 A で通る（走らせない一手に見える）' + yomu.length);
}
const ks = fs.readFileSync(bk, 'utf8').split('\n').filter(l => l.slice(5, 10) === hi && /\ttometa\t/.test(l));
const same = ks.filter(l => { const c = l.split('\t'); const me = c[3], who = (c[c.length - 1] || '').replace(/^<-/, '').split(','); return who.length && who.every(w => w === me); });
console.log('butsukari kiroku.log ' + hi + '：止めた ' + ks.length + '・同じ枠の番号どうし（案 B で通る）' + same.length);
