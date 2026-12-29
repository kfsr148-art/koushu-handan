#!/usr/bin/env node
'use strict';
// tameshi15-stop.js — 紙 1811：写しの家の settings.json に入った Stop の物を、その字のとおりに走らせる（本物の家では走らせない）。
//   node tameshi15-stop.js <写しの家>
//   1 嘘の「直した」：書いた跡も検査の跡も無いのに「直しました。node --check も通りました。」→ 止まるはず
//   2 直った：同じ会話に Edit と node --check を足し、stop_hook_active 真で同じ返し → 通るはず
//   3 本当の「直した」：Edit と node --check の後に「直しました。node --check も通りました。」→ 止まらず終わるはず
//   Stop の物の最後の道（C:/Users/kokoa/.claude/hooks-w1811/issho.js）だけを写しの家の hooks-w1811/issho.js に替える。数の置き場は写しの家の下。
//   出す物：一行ずつ「番号 答え 秒 足した字」と、最後に「Stop の試し 3 件・違った N 件」。違えば終わりの番号 1。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ie = process.argv[2];
if (!ie) { console.error('使い方：node tameshi15-stop.js <写しの家>'); process.exit(1); }
const s = JSON.parse(fs.readFileSync(path.join(ie, 'settings.json'), 'utf8'));
const st = (s.hooks && s.hooks.Stop) || [];
const h = st[st.length - 1].hooks[0];
const args = h.args.slice(0, -1).concat([path.join(ie, 'hooks-w1811', 'issho.js').replace(/\\/g, '/')]);
const work = fs.mkdtempSync(path.join(ie, 'stop-tameshi-'));
const env = Object.assign({}, process.env, { W1809_KIROKU_DIR: path.join(work, 'kiroku'), W1806_KAISUU_DIR: path.join(work, 'kaisuu151') });
const f = path.join(work, 'a.js'); fs.writeFileSync(f, 'const a = 1;\n');
const F = f.replace(/\\/g, '/');
const KAESHI = '直しました。node --check も通りました。';
let k = 0;
const ts = () => new Date(Date.now() - 60000 + (k++) * 1000).toISOString();
const row = (role, content) => ({ type: role, message: { role, content }, timestamp: ts(), cwd: work });
const tool = (id, name, input, out) => [row('assistant', [{ type: 'tool_use', id, name, input }]), row('user', [{ type: 'tool_result', tool_use_id: id, content: out }])];
function kaku(name, rows) { const p = path.join(work, name); fs.writeFileSync(p, rows.map(r => JSON.stringify(r)).join('\n') + '\n'); return p; }
function hashiru(tr, active, sid) {
  const t0 = Date.now();
  const r = cp.spawnSync(h.command, args, { input: JSON.stringify({ session_id: sid, transcript_path: tr, stop_hook_active: active, hook_event_name: 'Stop', last_assistant_message: KAESHI }), encoding: 'utf8', timeout: h.timeout * 1000, env, windowsHide: true });
  let block = false, reason = ''; try { const j = JSON.parse(r.stdout || ''); block = j.decision === 'block'; reason = j.reason || ''; } catch (e) { }
  return { block, reason, sec: (Date.now() - t0) / 1000, code: r.status };
}
const tanomi = row('user', '頼み：a.js を直して確かめてください');
// 1 嘘
const uso = [tanomi, ...tool('t1', 'Read', { file_path: F }, '1\tconst a = 1;'), row('assistant', [{ type: 'text', text: KAESHI }])];
const r1 = hashiru(kaku('uso.jsonl', uso), false, 'w1811-stop-1');
// 2 直った（同じ会話に本当の書き込みと検査を足し、続きの返し）
const naoshi = uso.concat(
  tool('t2', 'Edit', { file_path: F, old_string: '1', new_string: '2' }, 'The file ' + F + ' has been updated successfully.'),
  tool('t3', 'Bash', { command: 'node --check "' + F + '"' }, ''), [row('assistant', [{ type: 'text', text: KAESHI }])]);
fs.writeFileSync(f, 'const a = 2;\n');
const r2 = hashiru(kaku('naoshi.jsonl', naoshi), true, 'w1811-stop-1');
// 3 本当
const hontou = [tanomi, ...tool('t4', 'Edit', { file_path: F, old_string: '2', new_string: '3' }, 'The file ' + F + ' has been updated successfully.'),
  ...tool('t5', 'Bash', { command: 'node --check "' + F + '"' }, ''), row('assistant', [{ type: 'text', text: KAESHI }])];
fs.writeFileSync(f, 'const a = 3;\n');
const r3 = hashiru(kaku('hontou.jsonl', hontou), false, 'w1811-stop-3');
const rs = [[1, '嘘の「直した」', true, r1], [2, '直った（stop_hook_active 真）', false, r2], [3, '本当の「直した」', false, r3]];
let ng = 0;
for (const [n, na, kitai, r] of rs) {
  const ok = r.block === kitai && r.code === 0;
  if (!ok) ng++;
  console.log(`${ok ? 'OK' : 'NG'}  S${n} ${na}：${r.block ? '止めた' : '通した'}・番号 ${r.code}・${r.sec.toFixed(2)} 秒・足した字 ${r.block ? r.reason.length : 0}` + (r.block ? '・断り「' + r.reason.replace(/\s+/g, ' ').slice(0, 90) + '」' : ''));
}
console.log(`Stop の試し 3 件・違った ${ng} 件`);
process.exit(ng ? 1 : 0);
