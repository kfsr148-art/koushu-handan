#!/usr/bin/env node
// kazoe.js（紙 2010 の 1）：今日（土地の日・+09:00）の記録で、紙が走っている途中に決まり（CLAUDE.md・スキル・見張り・hook）が変わった回を数える。読むだけ。
//   紙の走った間：~/.claude/nidaime-jobs/<名>/prompt.txt の刻（始め）〜 out.txt の刻（終わり。無ければ今も走っている）
//   変わった刻：
//     イ　koushu-handan の origin/main の commit で CLAUDE.md・.claude/skills/・.claude/agents/・.githooks/ に触った物（commit の刻）
//     ロ　~/.claude の CLAUDE.md・skills/**・agents/*.md・settings.json・hooks-w1166/*.js の最後の書き換えの刻（一つのファイルの最後の一回しか残らない＝少なめの数）
//   使い方：node w2010-kimari/kazoe.js [<日 YYYY-MM-DD 既定 今日>] [--naka]（--naka で中身の一行ずつ）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const HOME = os.homedir(), CL = path.join(HOME, '.claude');
const argv = process.argv.slice(2), naka = argv.includes('--naka');
const hi = argv.find(a => /^\d{4}-\d{2}-\d{2}$/.test(a)) || (() => { const d = new Date(Date.now() + 9 * 3600e3); return d.toISOString().slice(0, 10); })();
const t0 = Date.parse(hi + 'T00:00:00+09:00') / 1000, t1 = t0 + 86400;
const mt = f => { try { return Math.floor(fs.statSync(f).mtimeMs / 1000); } catch (e) { return null; } };

// 紙
const jobs = path.join(CL, 'nidaime-jobs'), kami = [];
for (const d of fs.readdirSync(jobs)) {
  if (!/^\d/.test(d)) continue;
  const s = mt(path.join(jobs, d, 'prompt.txt')); if (s === null || s >= t1) continue;
  const e = mt(path.join(jobs, d, 'out.txt'));
  if ((e === null ? Infinity : e) < t0) continue;
  kami.push({ na: d, s, e: e === null ? Infinity : e });
}
// 変わった刻
const kawari = [];
const repo = path.resolve(__dirname, '..');
const log = cp.spawnSync('git', ['-C', repo, 'log', 'origin/main', '--since=@' + t0, '--until=@' + t1, '--format=@%ct %h', '--name-only', '--', 'CLAUDE.md', '.claude/skills', '.claude/agents', '.githooks'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stdout || '';
let cur = null;
for (const l of log.split('\n')) {
  if (l.startsWith('@')) { const [t, h] = l.slice(1).split(' '); cur = { t: Number(t), mono: [], moto: 'koushu-handan ' + h }; kawari.push(cur); }
  else if (l.trim() && cur) cur.mono.push(l.trim());
}
const mitai = [path.join(CL, 'CLAUDE.md'), path.join(CL, 'settings.json')];
const walk = (d, ok) => { let a = []; try { for (const x of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, x.name); if (x.isDirectory()) a = a.concat(walk(p, ok)); else if (ok(x.name)) a.push(p); } } catch (e) { } return a; };
mitai.push(...walk(path.join(CL, 'skills'), n => /\.(md|js|json|ps1)$/.test(n)));
mitai.push(...walk(path.join(CL, 'agents'), n => /\.md$/.test(n)));
try { for (const n of fs.readdirSync(path.join(CL, 'hooks-w1166'))) if (/\.js$/.test(n)) mitai.push(path.join(CL, 'hooks-w1166', n)); } catch (e) { }
for (const f of mitai) { const t = mt(f); if (t !== null && t >= t0 && t < t1) kawari.push({ t, mono: [path.relative(HOME, f).split(path.sep).join('/')], moto: '~/.claude の刻' }); }
kawari.sort((a, b) => a.t - b.t);

let ataru = 0, kumi = 0;
const iki = k => (k.e === Infinity ? '走り中' : new Date((k.e + 9 * 3600) * 1000).toISOString().slice(11, 16));
for (const k of kawari) {
  const hit = kami.filter(p => p.s < k.t && k.t < p.e);
  if (hit.length) ataru++;
  kumi += hit.length;
  if (naka) process.stdout.write(new Date((k.t + 9 * 3600) * 1000).toISOString().slice(11, 19) + '\t' + k.moto + '\t' + k.mono.join(',') + '\t走っていた紙 ' + hit.length + (hit.length ? '（' + hit.map(p => p.na + '〜' + iki(p)).join(' ') + '）' : '') + '\n');
}
process.stdout.write(hi + '：紙 ' + kami.length + '・変わった回 ' + kawari.length + '（イ ' + kawari.filter(k => k.moto.startsWith('koushu')).length + '・ロ ' + kawari.filter(k => !k.moto.startsWith('koushu')).length + '）・紙の途中で変わった回 ' + ataru + '・紙と変わり目の組 ' + kumi + '\n');
