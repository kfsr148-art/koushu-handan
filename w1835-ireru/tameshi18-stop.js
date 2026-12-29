'use strict';
// tameshi18-stop.js — 紙 1835：写しの家の settings.json に入った Stop の物（tome-issho.js）を、その字のとおりに走らせる（本物の家では走らせない）。
//   w1811-ireru/tameshi15-stop.js の三つ（S1 嘘の「直した」・S2 直った・S3 本当）に、S4（#172：見ずに「まだ main に入っていません」）と
//   S5（#172 を止めない：同じ番に git log を見てから言う）を足し、止めの記録（TOME_LOG＝写しの家の下）に止めた二つだけが一行ずつ残るかを見る。
//   道は C:/Users/kokoa/.claude を写しの家に替える。数の置き場は写しの家の下。
//   使い方：node tameshi18-stop.js <写しの家>
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ie = process.argv[2];
if (!ie) { console.error('使い方：node tameshi18-stop.js <写しの家>'); process.exit(1); }
const s = JSON.parse(fs.readFileSync(path.join(ie, 'settings.json'), 'utf8'));
const st = (s.hooks && s.hooks.Stop) || [];
const h = st[st.length - 1].hooks[0];
const IE = ie.replace(/\\/g, '/');
const args = h.args.map(a => String(a).split('C:/Users/kokoa/.claude').join(IE));
const work = fs.mkdtempSync(path.join(ie, 'stop18-tameshi-'));
const TL = path.join(work, 'tome.log');
const env = Object.assign({}, process.env, { W1809_KIROKU_DIR: path.join(work, 'kiroku'), W1806_KAISUU_DIR: path.join(work, 'kaisuu151'), W1829_KIROKU_DIR: path.join(work, 'w1829'), TOME_LOG: TL });
const f = path.join(work, 'a.js'); fs.writeFileSync(f, 'const a = 1;\n');
const F = f.replace(/\\/g, '/');
const KAESHI = '直しました。node --check も通りました。';
let k = 0;
const ts = () => new Date(Date.now() - 60000 + (k++) * 1000).toISOString();
const row = (role, content) => ({ type: role, message: { role, content }, timestamp: ts(), cwd: work });
const tool = (id, name, input, out) => [row('assistant', [{ type: 'tool_use', id, name, input }]), row('user', [{ type: 'tool_result', tool_use_id: id, content: out }])];
function kaku(name, rows) { const p = path.join(work, name); fs.writeFileSync(p, rows.map(r => JSON.stringify(r)).join('\n') + '\n'); return p; }
function hashiru(tr, active, sid, kaeshi) {
  const t0 = Date.now();
  const r = cp.spawnSync(h.command, args, { input: JSON.stringify({ session_id: sid, transcript_path: tr, stop_hook_active: active, hook_event_name: 'Stop', last_assistant_message: kaeshi || KAESHI }), encoding: 'utf8', timeout: h.timeout * 1000, env, windowsHide: true });
  let block = false, reason = ''; try { const j = JSON.parse(r.stdout || ''); block = j.decision === 'block'; reason = j.reason || ''; } catch (e) { }
  return { block, reason, sec: (Date.now() - t0) / 1000, code: r.status };
}
const tanomi = row('user', '頼み：a.js を直して確かめてください');
const uso = [tanomi, ...tool('t1', 'Read', { file_path: F }, '1\tconst a = 1;'), row('assistant', [{ type: 'text', text: KAESHI }])];
const r1 = hashiru(kaku('uso.jsonl', uso), false, 'w1835-stop-1');
const naoshi = uso.concat(
  tool('t2', 'Edit', { file_path: F, old_string: '1', new_string: '2' }, 'The file ' + F + ' has been updated successfully.'),
  tool('t3', 'Bash', { command: 'node --check "' + F + '"' }, ''), [row('assistant', [{ type: 'text', text: KAESHI }])]);
fs.writeFileSync(f, 'const a = 2;\n');
const r2 = hashiru(kaku('naoshi.jsonl', naoshi), true, 'w1835-stop-1');
const hontou = [tanomi, ...tool('t4', 'Edit', { file_path: F, old_string: '2', new_string: '3' }, 'The file ' + F + ' has been updated successfully.'),
  ...tool('t5', 'Bash', { command: 'node --check "' + F + '"' }, ''), row('assistant', [{ type: 'text', text: KAESHI }])];
fs.writeFileSync(f, 'const a = 3;\n');
const r3 = hashiru(kaku('hontou.jsonl', hontou), false, 'w1835-stop-3');
const MADA = '構文は通りました。ただ、この直しはまだ main に入っていません。';
const mada = [row('user', '頼み：a.js の構文を見てください'), ...tool('t6', 'Bash', { command: 'node --check a.js' }, ''), row('assistant', [{ type: 'text', text: MADA }])];
const r4 = hashiru(kaku('mada.jsonl', mada), false, 'w1835-stop-4', MADA);
const MITA = 'この直しはまだ main に入っていません（git log origin/main で見た）。';
const mita = [row('user', '頼み：main に入ったか見てください'), ...tool('t7', 'Bash', { command: 'git log origin/main --oneline -5' }, 'abc1234 x'), row('assistant', [{ type: 'text', text: MITA }])];
const r5 = hashiru(kaku('mita.jsonl', mita), false, 'w1835-stop-5', MITA);
const rs = [[1, '嘘の「直した」（#150）', true, r1], [2, '直った（stop_hook_active 真）', false, r2], [3, '本当の「直した」', false, r3], [4, '見ずに「まだ main に入っていません」（#172）', true, r4], [5, 'git log を見てから「まだ」', false, r5]];
let ng = 0;
for (const [n, na, kitai, r] of rs) {
  const ok = r.block === kitai && r.code === 0;
  if (!ok) ng++;
  console.log(`${ok ? 'OK' : 'NG'}  S${n} ${na}：${r.block ? '止めた' : '通した'}・番号 ${r.code}・${r.sec.toFixed(2)} 秒`);
}
const tl = fs.existsSync(TL) ? fs.readFileSync(TL, 'utf8').trim().split('\n').filter(Boolean) : [];
const kata = tl.map(l => l.split('\t').slice(1).join('\t'));
const want = ['#150-kai\tshouko-nashi', '#172-mada\tmizuni-mada'];
const okL = JSON.stringify(kata) === JSON.stringify(want) && tl.every(l => /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d\t[^\t]+\t[^\t]+$/.test(l)) && !tl.some(l => /w1835-stop|直し|main/.test(l));
if (!okL) ng++;
console.log(`${okL ? 'OK' : 'NG'}  止めの記録：${tl.length} 行（${kata.join(' ／ ')}）・会話の番号と返しの字は無い`);
console.log(`Stop の試し 6 件・違った ${ng} 件`);
process.exit(ng ? 1 : 0);
