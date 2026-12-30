#!/usr/bin/env node
// tameshi.js — 紙 1888 の作り値の試し。偽の家（<work>/ie-*）に作り値の記録を置き、katazuke.js を通す。本物の ~/.claude は触らない。
//   node tameshi.js <work>   … work は空の場所（在れば中の ie-* を使い回さず、新しい名で作る）
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), crypto = require('crypto');
const K = path.join(__dirname, 'katazuke.js');
const W = path.resolve(process.argv[2] || 'tameshi-work'); fs.mkdirSync(W, { recursive: true });
let ok = 0, ng = 0; const kekka = [];
function mi(name, cond) { (cond ? ok++ : ng++); kekka.push((cond ? '合う ' : '外れ ') + name); }
function run(...a) { return cp.execFileSync(process.execPath, [K, ...a], { encoding: 'utf8' }); }
function put(p, t) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); }
function tree(d) { const o = []; (function w(x) { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const p = path.join(x, e.name); if (e.isDirectory()) w(p); else o.push(path.relative(d, p) + ':' + crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex')); } })(d); return o.sort().join('\n'); }
function addDays(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }

function ie(name, hiFrom, nDays, gap) {
  const H = path.join(W, name + '-' + Date.now()), C = path.join(H, '.claude');
  // 記録：毎日 Bash を 1 回。下請け hataraki-x・技能 caveman（/ の打ち込み）・MCP foo を所々で。中身の字は「NAKAMI-HIMITSU」
  const L = [];
  for (let i = 0; i < nDays; i++) {
    const d = addDays(hiFrom, i); if (d === gap) continue;
    const ts = d + 'T03:00:00.000Z', ts2 = d + 'T03:00:02.000Z';
    const tu = (id, nm, inp) => L.push(JSON.stringify({ type: 'assistant', timestamp: ts, message: { content: [{ type: 'tool_use', id, name: nm, input: inp }] } }), JSON.stringify({ type: 'user', timestamp: ts2, message: { content: [{ type: 'tool_result', tool_use_id: id, content: 'NAKAMI-HIMITSU ' + i }] } }));
    tu('b' + i, 'Bash', { command: 'echo NAKAMI-HIMITSU' });
    if (i % 9 === 4) tu('a' + i, 'Agent', { subagent_type: 'hataraki-x', prompt: 'NAKAMI-HIMITSU' });
    if (i % 11 === 6) L.push(JSON.stringify({ type: 'user', timestamp: ts, message: { content: '<command-name>/caveman</command-name> NAKAMI-HIMITSU' } }));
    if (i === 20) tu('m' + i, 'mcp__foo__get', { q: 'NAKAMI-HIMITSU' });
  }
  put(path.join(C, 'projects', 'p1', 's1.jsonl'), L.join('\n') + '\n');
  put(path.join(C, 'agents', 'hataraki-x.md'), '---\nname: hataraki-x\n---\nx\n');
  put(path.join(C, 'agents', 'nemuri.md'), '---\nname: nemuri\n---\n0 回の下請け\n');
  put(path.join(C, 'agents', 'uradori.md'), '---\nname: uradori\n---\n守る物\n');
  for (const s of ['caveman', 'imozuru', 'deepdive', 'kiji-wake', 'yume', 'rules', 'secret-gate', 'furui.backup-w1']) put(path.join(C, 'skills', s, 'SKILL.md'), '---\nname: ' + s + '\n---\n');
  put(path.join(C, 'skills', 'synced', 'u1', 'pdf', 'SKILL.md'), '---\nname: pdf\n---\n');
  put(path.join(C, 'settings.json'), JSON.stringify({ hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'node', args: ['C:/x/hooks/block-wait.js'] }] }], Stop: [{ hooks: [{ type: 'command', command: 'node C:/x/secret-gate.js' }] }] } }));
  put(path.join(H, '.claude.json'), JSON.stringify({ mcpServers: { foo: { command: 'x' }, bar: { command: 'y' } } }));
  put(path.join(H, 'handan', '.claude', 'agents', 'shireitou.md'), '---\nname: shireitou\n---\n');
  return H;
}
function kazoe(H, wn) {
  const work = path.join(H, wn || 'work'), tsv = path.join(H, 'teiki', 'hataraki.tsv');
  run('kazoe', '--home', H, '--work', work, '--tsv', tsv); run('matome', '--work', work, '--tsv', tsv);
  return tsv;
}

// 1 記録が 7 日しか無い → 何も外さない・数だけ
{
  const H = ie('mijikai', '2026-12-24', 7); const tsv = kazoe(H); const t0 = tree(path.join(H, '.claude'));
  const out = run('kime', '--home', H, '--tsv', tsv, '--hi', '2026-12-31', '--handan', path.join(H, 'handan'), '--do');
  mi('7 日：「足りない」と言う', /足りない/.test(out));
  mi('7 日：外した物が無い', /外した物：無し/.test(out));
  mi('7 日：.claude の中身が一字も変わらない', tree(path.join(H, '.claude')) === t0);
  mi('7 日：数は出る（Bash ではなく下請け hataraki-x の回数が表に在る）', /\| agent \| hataraki-x \| [1-9]/.test(out));
}
// 2 30 日の記録が揃っている → 0 回の物だけが移る・守る物が残る・一行で戻る
{
  const H = ie('soroi', '2026-12-01', 31); const tsv = kazoe(H); const C = path.join(H, '.claude'); const t0 = tree(C);
  const out = run('kime', '--home', H, '--tsv', tsv, '--hi', '2027-01-01', '--handan', path.join(H, 'handan'), '--do');
  const ex = (p) => fs.existsSync(path.join(C, p));
  mi('30 日：揃ったと言う', /揃った/.test(out));
  mi('30 日：0 回の下請け nemuri が移った', !ex('agents/nemuri.md') && ex('hazushi/2027-01-01/agent/nemuri.md'));
  mi('30 日：0 回の技能 imozuru が移った', !ex('skills/imozuru') && ex('hazushi/2027-01-01/skill/imozuru/SKILL.md'));
  mi('30 日：働いた hataraki-x・caveman は残る', ex('agents/hataraki-x.md') && ex('skills/caveman'));
  mi('30 日：守る物（uradori・deepdive・kiji-wake・yume・rules・secret-gate・写し）は残る', ['agents/uradori.md', 'skills/deepdive', 'skills/kiji-wake', 'skills/yume', 'skills/rules', 'skills/secret-gate', 'skills/furui.backup-w1'].every(ex));
  mi('30 日：synced・一代目と同じ置き場・settings.json・.claude.json は触らない', ex('skills/synced/u1/pdf/SKILL.md') && fs.existsSync(path.join(H, 'handan', '.claude', 'agents', 'shireitou.md')) && /並べるだけ/.test(out));
  mi('30 日：見張り（hook）と MCP は名と訳だけ並ぶ', /\| hook \| block-wait\.js（PreToolUse）/.test(out) && /\| mcp \| bar \| 0 \| 残す（並べるだけ）/.test(out));
  const moved = (out.match(/外した物（[^）]*）：(.*)/) || [])[1] || '';
  mi('30 日：移ったのはちょうど二つ（' + moved + '）', moved.split('・').length === 2);
  const line = (out.match(/戻し方の一行：(.*)/) || [])[1] || '';
  mi('30 日：戻し方の一行が出る', /modosu --home .* --hi 2027-01-01$/.test(line));
  const again = run('kime', '--home', H, '--tsv', tsv, '--hi', '2027-01-01', '--handan', path.join(H, 'handan'), '--do');
  mi('30 日：二度目に走らせても余計に動かない', /外した物：無し/.test(again));
  // 戻す：出た一行をそのまま打つ
  const m = line.match(/^node "([^"]+)" (.*)$/); const a = m[2].match(/"[^"]*"|\S+/g).map((x) => x.replace(/^"|"$/g, ''));
  const r = cp.execFileSync(process.execPath, [m[1], ...a], { encoding: 'utf8' });
  const t1 = tree(C).split('\n').filter((x) => !x.startsWith('hazushi')).join('\n');
  mi('30 日：一行で戻り、hazushi の控えのほかは前と一字も同じ（' + r.trim() + '）', t1 === t0);
  mi('30 日：会話の中身（NAKAMI-HIMITSU）が数の表に無い', !/NAKAMI/.test(fs.readFileSync(tsv, 'utf8')));
}
// 3 30 日のうち一日欠けている → 何も外さない
{
  const H = ie('kake', '2026-12-01', 31, '2026-12-15'); const tsv = kazoe(H); const t0 = tree(path.join(H, '.claude'));
  const out = run('kime', '--home', H, '--tsv', tsv, '--hi', '2027-01-01', '--handan', path.join(H, 'handan'), '--do');
  mi('欠けた日：足りないと言い、何も動かない', /足りない：2026-12-15/.test(out) && tree(path.join(H, '.claude')) === t0);
}
// 4 記録が消された後も数が減らない（前に数えた日を表が覚えている）
{
  const H = ie('kieta', '2026-12-01', 31); const tsv = kazoe(H);
  const before = fs.readFileSync(tsv, 'utf8');
  // 古い記録が消され、新しい日だけの記録になった形
  const f = path.join(H, '.claude', 'projects', 'p1', 's1.jsonl');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split('\n').filter((l) => /2026-12-3/.test(l)).join('\n') + '\n');
  kazoe(H, 'work2');   // 消さずに新しい作業の場所で数え直す
  mi('消された後：表の行が一つも減らない', before.split('\n').every((l) => fs.readFileSync(tsv, 'utf8').includes(l)));
}
console.log(kekka.join('\n')); console.log('合う ' + ok + '・外れ ' + ng);
process.exit(ng ? 1 : 0);
