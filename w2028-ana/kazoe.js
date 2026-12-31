#!/usr/bin/env node
'use strict';
// kazoe.js — 紙 2028「無駄」：入れた後の一日の止めを数える。ireru.ps1 が <家>/.claude/w2028-ana/ に置く。読むだけ（書くのは結果の md 一枚）。
//   使い方：node kazoe.js [<家の .claude>]   （既定 ~/.claude）
//   読む物：w2028-ana/ireta.txt（入れた刻）・mihari-tome/tome.log（止めの記録：刻・名・訳の種類）
//   出す物：入れた刻から 24 時間の止めを名と訳の種類ごとに数えた表と、紙 2028 で足した止め（#151-completion furui-kakunin・#172-shimasu・
//           #151-completion kanryou のうち「全部通った」で止めた物は tome.log では見分けられないので kanryou ごと）の一つずつの刻。
//           間違った止めかどうかは、その刻の会話の記録を読んで決める（この台本では決めない）。一手で増える秒は tameshi/kekka-byou.tsv（入れる前に測った）。
//   結果：w2028-ana/kazoe-<刻>.md と標準出力。
const fs = require('fs'), path = require('path'), os = require('os');
const C = process.argv[2] || path.join(os.homedir(), '.claude');
const it = path.join(C, 'w2028-ana', 'ireta.txt');
let t0; try { t0 = Date.parse(fs.readFileSync(it, 'utf8').trim().replace(' ', 'T') + '+09:00'); } catch (e) { console.log('ireta.txt が読めない：' + it); process.exit(2); }
const t1 = t0 + 24 * 3600 * 1000;
let rows = [];
try { rows = fs.readFileSync(path.join(C, 'mihari-tome', 'tome.log'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => l.split('\t')); } catch (e) { }
const naka = rows.filter(r => { const t = Date.parse(r[0]); return t >= t0 && t < t1; });
const kazu = new Map();
for (const r of naka) { const k = r[1] + '\t' + (r[2] || ''); kazu.set(k, (kazu.get(k) || 0) + 1); }
const atarashii = naka.filter(r => (r[1] === '#151-completion') || r[1] === '#172-shimasu');
const p = n => String(n).padStart(2, '0');
const d = new Date();
const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
const out = [
  `# w2028 kazoe / ${d.toISOString()} / 入れた刻 ${new Date(t0).toISOString()} から 24 時間${Date.now() < t1 ? '（まだ 24 時間経っていない・途中の数）' : ''}`,
  '', '| 名 | 訳の種類 | 数 |', '|---|---|---|',
  ...[...kazu.entries()].sort().map(([k, v]) => '| ' + k.replace('\t', ' | ') + ' | ' + v + ' |'),
  '', `- 紙 2028 で足した・変えた見張りの止め（#151-completion・#172-shimasu）：${atarashii.length} 回`,
  ...atarashii.map(r => `  - ${r[0]} ${r[1]} ${r[2] || ''}（正しいか間違いかは、この刻の会話の記録を読んで決める）`), ''
];
const md = path.join(C, 'w2028-ana', 'kazoe-' + stamp + '.md');
try { fs.writeFileSync(md, out.join('\n') + '\n', 'utf8'); } catch (e) { }
console.log(out.join('\n'));
