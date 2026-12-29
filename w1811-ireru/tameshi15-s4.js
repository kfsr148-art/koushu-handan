#!/usr/bin/env node
'use strict';
// tameshi15-s4.js — 紙 1811 の S4：今ある Stop の物が残るか（消さない・順を変えない）と、取り外しで元どおりになるか。
//   node tameshi15-s4.js <紙 1805 の settings.json（読むだけ）> <moto> <作業のフォルダ>
//   1 Stop が二つある settings を作り、ireru15-settings.js make → check。Stop が [前の二つ（同じ順・同じ字）, issho.js] か。
//   2 その形を hazusu → 1 の元と一字も違わないか。
//   3 紙 1805 の settings（Stop 無し）を make → hazusu → PreToolUse の args の二つだけが違い、Stop が無いか（取り外しは足した Stop だけを外す）。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const [src, moto, work] = process.argv.slice(2);
const H = path.join(moto, 'ireru15-settings.js');
const run = (...a) => cp.spawnSync(process.execPath, [H, ...a], { encoding: 'utf8' });
const katachi = o => JSON.stringify(o, null, 2) + '\n';
let ng = 0;
const say = (ok, m) => { if (!ok) ng++; console.log((ok ? 'OK  ' : 'NG  ') + m); };
const o = JSON.parse(fs.readFileSync(src, 'utf8'));
const X = { matcher: '', hooks: [{ type: 'command', command: 'node', args: ['C:/x/mae-1.js'], timeout: 5 }] };
const Y = { hooks: [{ type: 'command', command: 'powershell', args: ['-File', 'C:/x/mae-2.ps1'] }] };
o.hooks.Stop = [X, Y];
const s1 = path.join(work, 'futatsu.json'); fs.writeFileSync(s1, katachi(o));
const s2 = path.join(work, 'futatsu-ato.json');
let r = run('make', s1, path.join(moto, 'kakoi.json'), path.join(moto, 'kakoi-stop.json'), s2);
say(r.status === 0, 'make（Stop が二つある settings）' + (r.stderr || '').trim());
r = run('check', s1, s2, path.join(moto, 'kakoi.json'), path.join(moto, 'kakoi-stop.json'));
say(r.status === 0, 'check（args の二つと Stop の一つだけ）' + (r.stderr || '').trim());
const b = JSON.parse(fs.readFileSync(s2, 'utf8'));
say(b.hooks.Stop.length === 3 && JSON.stringify(b.hooks.Stop[0]) === JSON.stringify(X) && JSON.stringify(b.hooks.Stop[1]) === JSON.stringify(Y) && b.hooks.Stop[2].hooks[0].args.slice(-1)[0] === 'C:/Users/kokoa/.claude/hooks-w1811/issho.js', '前の二つが同じ順で残り、issho.js が一番後ろ');
r = run('make', s2, path.join(moto, 'kakoi.json'), path.join(moto, 'kakoi-stop.json'), path.join(work, 'nido.json'));
say(r.status !== 0, '二度目の make は断る（' + (r.stderr || '').trim() + '）');
const s3 = path.join(work, 'futatsu-hazushi.json');
r = run('hazusu', s2, s3);
const h3 = JSON.parse(fs.readFileSync(s3, 'utf8'));
const want = JSON.parse(fs.readFileSync(s1, 'utf8'));
say(r.status === 0 && JSON.stringify(h3.hooks.Stop) === JSON.stringify(want.hooks.Stop), '取り外しで足した Stop だけが外れ、前の二つが残る');
// 3 紙 1805 の settings
const t1 = path.join(work, 'hon-ato.json'), t2 = path.join(work, 'hon-hazushi.json');
r = run('make', src, path.join(moto, 'kakoi.json'), path.join(moto, 'kakoi-stop.json'), t1);
const r2 = run('hazusu', t1, t2);
const a0 = JSON.parse(fs.readFileSync(src, 'utf8')), a2 = JSON.parse(fs.readFileSync(t2, 'utf8'));
const k = JSON.parse(fs.readFileSync(path.join(moto, 'kakoi.json'), 'utf8'));
a0.hooks.PreToolUse[0].hooks[0].args = k.args_block_wait; a0.hooks.PreToolUse[1].hooks[0].args = k.args_grep_gate;
say(r.status === 0 && r2.status === 0 && !('Stop' in a2.hooks) && JSON.stringify(a0) === JSON.stringify(a2), '紙 1805 の settings：入れて外すと、args の二つのほかは元どおりで Stop が無い');
console.log(`S4 ${ng ? '違った ' + ng + ' 件' : '全部合った'}`);
process.exit(ng ? 1 : 0);
