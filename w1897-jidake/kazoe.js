#!/usr/bin/env node
// kazoe.js — 紙 1897 の 6：この 7 日の返り（koushu-state の枝 nidaime の kekka/*.md）で、字で見える破りを数える（読むだけ・数だけを出す）。
//   node w1897-jidake/kazoe.js <koushu-state の道> [--since 2026-12-23T00:00]
//   読むのは origin/nidaime の木（git cat-file --batch で一度に）。返りの字は出さない（会話の中身・鍵を書かないため）。出すのは決めごとの「見た数・破り」だけ。
//   式は目安（字の形で拾う）。1839 の K02・K03・K04 と同じ考えで、取り違えは README に書く。
'use strict';
const cp = require('child_process');
const repo = process.argv[2];
if (!repo) { console.error('使い方：node kazoe.js <koushu-state の道> [--since 刻]'); process.exit(2); }
const si = process.argv.indexOf('--since'), since = si > 0 ? process.argv[si + 1] : '2026-12-23T00:00';
const git = (args, input) => cp.execFileSync('git', ['-C', repo].concat(args), { encoding: 'utf8', input, maxBuffer: 1 << 28 });
const names = [...new Set(git(['log', '--since=' + since, '--name-only', '--format=', 'origin/nidaime', '--', 'kekka/']).split('\n').filter(n => /^kekka\/.+\.md$/.test(n)))];
const inTree = new Set(git(['ls-tree', '-r', '--name-only', 'origin/nidaime', 'kekka/']).split('\n'));
const live = names.filter(n => inTree.has(n));
const raw = cp.execFileSync('git', ['-C', repo, 'cat-file', '--batch'], { input: live.map(n => 'origin/nidaime:' + n).join('\n') + '\n', maxBuffer: 1 << 28 });
// --batch の出力：<sha> blob <size>\n<中身>\n を繰り返す（バイトで読む）
const docs = []; let p = 0;
while (p < raw.length) {
  const nl = raw.indexOf(10, p); if (nl < 0) break;
  const m = /^[0-9a-f]+ blob ([0-9]+)$/.exec(raw.subarray(p, nl).toString('latin1')); if (!m) { p = nl + 1; continue; }
  const size = Number(m[1]);
  docs.push(raw.subarray(nl + 1, nl + 1 + size).toString('utf8')); p = nl + 1 + size + 1;
}
// 頭の見出しと前置き（ireru の写しなど）は本文として扱う。決めごとの式：
const KAN = /(?<![台代])[一二三四五六七八九十百千]+(?:件|回|本|行|個|分|秒|日|枚|人|段|通り|か所|箇所)/g;
const KAN_OK = /^(一度|一回り|一本化|一行で|一段|一人)$/;
const rules = [
  ['作法25 数は算用数字', d => true, d => (d.match(KAN) || []).some(s => !KAN_OK.test(s))],
  ['作法25 報告に「残り」', d => d.length > 400, d => !/残り/.test(d)],
  ['作法60 「直すかは本人が決める」と書かない', d => true, d => /(直す|外す|入れる|変える|残す|消す|上げる)(か|かどうか)は本人が(決め|判断)|ご判断ください|いかがでしょう(か)?[。？?]/.test(d)],
  ['作法50 ヨシ待ちを立てない（ヨシを求める）', d => true, d => /ヨシ(を|が)(ください|お願い|要ります|いただけ)|ヨシ待ち(に|で)(します|置きます|止め)/.test(d)],
  ['作法57 札に「帳を引いた」か「調べ足した」', d => d.length > 400, d => !/帳を引いた|調べ足した/.test(d)],
  ['作法47 使った週の%を札に書く', d => d.length > 400, d => !/[0-9]+(\.[0-9]+)?\s*[%％]/.test(d)],
  ['紙の決まり 終わりの行は MARK: OWARI か MARK: TOCHUU', d => /MARK:/.test(d), d => !/MARK: (OWARI|TOCHUU)\s*$/.test(d.replace(/\s+$/, ''))],
  ['紙の決まり 日本語で答える', d => d.length > 200, d => ((d.match(/[\u3040-\u30ff\u4e00-\u9fff]/g) || []).length / d.length) < 0.05],
];
const out = ['決め\t見た数\t破り\t返りの数（' + since + ' 〜・木に在る物）'];
for (const [name, take, bad] of rules) { let n = 0, b = 0; for (const d of docs) if (take(d)) { n++; if (bad(d)) b++; } out.push(name + '\t' + n + '\t' + b + '\t' + docs.length); }
console.log(out.join('\n'));
