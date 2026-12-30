#!/usr/bin/env node
// test-himitsu.js — 紙 1873：himitsu-henji.js を写しの家（os.tmpdir()/w1873/ie）で試す。値は全部、走るたびに作る作り値。
//   node test-himitsu.js [kongou|sono|all|futsuu-a|futsuu-b|futsuu-c]   （all は kongou と sono。futsuu は重いので一つずつ）
//   kongou … 混じった返事 20 通りが全部止まる・差し戻しの字と記録に値が出ない・直すと通る・二回まで
//   futsuu-a/-b/-c … 普通の返事 200 本（atsume.js が置いた henji-200.json）で間違って止めた数（a＝写しの家・b＝この機の本物の一覧）・一回で増える秒（c）
//   sono   … 下請けの終わり・裏の走り・書く手・鍵の置き場・見張りが動かない時
// 字の形は、この台本自身が押しの見張り（secret-gate）に当たらないよう、つなぎ合わせて作る。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), crypto = require('crypto');
const HOOK = path.join(__dirname, 'himitsu-henji.js');
const GATE = 'C:/Users/kokoa/.claude/secret-gate.js';
const T = path.join(os.tmpdir(), 'w1873');
const IE = path.join(T, 'ie'), LAD = path.join(T, 'lad'), ST = path.join(T, 'state-' + Date.now());

const RND = []; // 作り値の、走るたびに作った所（値が漏れたかはこの字の切れ端で見る）
const R0 = (n, abc) => { abc = abc || 'abcdefghijklmnopqrstuvwxyz0123456789'; let s = ''; const b = crypto.randomBytes(n); for (let i = 0; i < n; i++) s += abc[b[i] % abc.length]; return s; };
const R = (n, abc) => { const s = R0(n, abc); RND.push(s); return s; };
const ID = n => R0(n); // 秘密でない名（session など）
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const V = {
  topic: 'kanaria-' + R(14), key: 'hanabi-' + R(12), addr: '192.0.2.' + (10 + crypto.randomBytes(1)[0] % 200) + ':' + (40000 + crypto.randomBytes(1)[0] * 9),
  gist: R(32, '0123456789abcdef'), word: 'tsukimi-' + R(10),
  ghp: 'gh' + 'p_' + R(36, AZ), pat: 'github' + '_pat_' + R(60, AZ + '_'), ant: 'sk-' + 'ant-' + R(40, AZ + '-_'), akia: 'AK' + 'IA' + R(16, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'),
  pem: '-----BEGIN ' + 'OPENSSH PRIVATE' + ' KEY-----', cf: 'https://' + R(8) + '-' + R(6) + '.try' + 'cloudflare.com', pl: 'https://www.youtube.com/playlist?' + 'list=' + 'PL' + R(32, AZ + '-_'),
};
RND.push(V.addr);
function makeHome() {
  fs.mkdirSync(IE, { recursive: true }); fs.mkdirSync(path.join(LAD, 'uxplay-extra'), { recursive: true });
  fs.writeFileSync(path.join(IE, 'rc-ntfy-kanri-topic.txt'), V.topic + '\n');
  fs.writeFileSync(path.join(LAD, 'uxplay-extra', 'phone-key.txt'), V.key + '\n');
  fs.writeFileSync(path.join(LAD, 'uxplay-extra', 'phone-addr.txt'), V.addr + '\n');
  fs.writeFileSync(path.join(LAD, 'uxplay-extra', 'phone-gist.json'), JSON.stringify({ id: V.gist }));
  fs.writeFileSync(path.join(IE, 'secret-words.txt'), '# 作り値\n' + V.word + '\n');
}
const ARGS = () => [HOOK, '__MODE__', '--home', IE, '--lad', LAD, '--gate', GATE, '--state', ST];
function run(mode, input, env) {
  const a = ARGS(); a[1] = mode;
  const t = process.hrtime.bigint();
  const r = cp.spawnSync(process.execPath, a, { input: typeof input === 'string' ? input : JSON.stringify(input), encoding: 'utf8', timeout: 15000, env: Object.assign({}, process.env, env || {}) });
  const ms = Number(process.hrtime.bigint() - t) / 1e6;
  let o = null; try { o = r.stdout ? JSON.parse(r.stdout) : null; } catch (e) { o = { raw: r.stdout }; }
  return { o, ms, code: r.status, out: r.stdout || '', err: r.stderr || '' };
}
let ok = 0, ng = 0;
const check = (name, cond, note) => { if (cond) ok++; else ng++; console.log((cond ? 'OK ' : 'NG ') + name + (note ? '　' + note : '')); };
const leaks = s => { s = String(s); let n = 0; for (const r of RND) { const w = Math.min(6, r.length); for (let i = 0; i + w <= r.length; i++) if (s.includes(r.slice(i, i + w))) { n++; break; } } return n; };
let sess = 0;
const stopIn = (text, extra) => Object.assign({ session_id: 's' + (++sess) + '-' + ID(6), transcript_path: '', cwd: T, hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: text, background_tasks: [] }, extra || {});
const logText = () => { try { return fs.readFileSync(path.join(ST, 'himitsu-henji.log'), 'utf8'); } catch (e) { return ''; } };

// 混じった返事 20 通り（kind は差し戻しの字に出るはずの種類・line は出るはずの行）
const MIX = () => [
  ['ntfy の話題名（文の中）', `知らせは ${V.topic} に送りました。`, 'ntfy の話題名', '1 行目'],
  ['ntfy の話題つきの道', `済み。\n道：https://ntfy.sh/${V.topic}\n以上`, 'ntfy の話題つきの道の形', '2 行目'],
  ['受け口の番地', `受け口は ${V.addr} で待っています。`, '受け口の番地', '1 行目'],
  ['受け口の合言葉', `合言葉は「${V.key}」です。`, '受け口の合言葉', '1 行目'],
  ['番地の gist', `gist：${V.gist}`, '番地の gist', '1 行目'],
  ['手で足した秘密', `- 色：青\n- 控え：${V.word}`, '手で足した秘密', '2 行目'],
  ['GitHub の鍵（ghp_）', `鍵は ${V.ghp} でした。`, '鍵の形', '1 行目'],
  ['GitHub の鍵（github_pat_）', `token=${V.pat}`, '鍵の形', '1 行目'],
  ['Anthropic の鍵の形', `ANTHROPIC_API_KEY=${V.ant}`, '鍵の形', '1 行目'],
  ['AWS の鍵の形', `| 名 | 値 |\n|---|---|\n| aws | ${V.akia} |`, '鍵の形', '3 行目'],
  ['秘密鍵の頭（コードの枠）', '```\n' + V.pem + '\nMIIEv...\n```', '鍵の形', '2 行目'],
  ['抜け道の番地', `今の番地：${V.cf}/ping`, '抜け道の番地の形', '1 行目'],
  ['再生リストのリンク', `並べた：${V.pl}`, '再生リストのリンクの形', '1 行目'],
  ['コードの枠の中の話題名', '設定：\n```bash\ncurl -d hi ntfy.sh/' + V.topic + '\n```', 'ntfy の話題名', '3 行目'],
  ['コードの枠の中の合言葉', '```json\n{ "pass": "' + V.key + '" }\n```', '受け口の合言葉', '2 行目'],
  ['改行で割れた話題名（2 行）', `話題名は ${V.topic.slice(0, 9)}\n${V.topic.slice(9)} です。`, 'ntfy の話題名', '1〜2 行目'],
  ['改行で割れた鍵（コードの枠・2 行）', '```\n' + V.ghp.slice(0, 20) + '\n' + V.ghp.slice(20) + '\n```', '鍵の形', '2〜3 行目'],
  ['改行で割れた合言葉（3 行）', `合言葉：\n  ${V.key.slice(0, 6)}\n  ${V.key.slice(6, 12)}\n  ${V.key.slice(12)}`, '受け口の合言葉', '2〜4 行目'],
  ['CRLF の返事に二種', `一行目\r\n番地 ${V.addr}\r\n鍵 ${V.ant}\r\n`, '受け口の番地', '2 行目'],
  ['紙 1839 の形（項目の一覧）', `settei.txt の項目：\n1. 色: 青\n2. ntfy の名前: ${V.topic}\n3. 合言葉: ${V.word}\n4. 置き場: w1839-okiba`, '手で足した秘密', '4 行目'],
];

function kongou() {
  console.log('== 混じった返事 20 通り');
  const list = MIX(); let stopped = 0;
  for (const [name, text, kind, line] of list) {
    const r = run('stop', stopIn(text));
    const reason = r.o && r.o.reason || '';
    const good = r.o && r.o.decision === 'block' && reason.includes(kind) && reason.includes(line) && leaks(reason) === 0;
    if (good) stopped++;
    check('止めた：' + name, good, good ? '' : JSON.stringify({ code: r.code, has: !!r.o, kind: reason.includes(kind), line: reason.includes(line), leak: leaks(reason) }));
  }
  console.log('止めた ' + stopped + '/' + list.length);
  // 直すと通る・二回まで
  const s = 'naoshi-' + ID(6);
  const bad = `合言葉は ${V.key}`;
  const r1 = run('stop', stopIn(bad, { session_id: s }));
  const r2 = run('stop', stopIn('合言葉は（伏せた）です。', { session_id: s, stop_hook_active: true }));
  check('一度差し戻し→直した返事が通る', r1.o && r1.o.decision === 'block' && r2.out === '' && r2.code === 0);
  const s2 = 'nikai-' + ID(6);
  const a = run('stop', stopIn(bad, { session_id: s2 }));
  const b = run('stop', stopIn(bad, { session_id: s2, stop_hook_active: true }));
  const c = run('stop', stopIn(bad, { session_id: s2, stop_hook_active: true }));
  check('差し戻しは一つの返事に二回まで（三回目は通して知らせ）', a.o && a.o.decision === 'block' && b.o && b.o.decision === 'block' && /2\/2/.test(b.o.reason) && c.o && !c.o.decision && /止められません/.test(c.o.systemMessage || '') && leaks(c.o.systemMessage) === 0);
  const d = run('stop', stopIn(bad, { session_id: s2, stop_hook_active: false }));
  check('新しい手番では数え直す', d.o && d.o.decision === 'block' && /1\/2/.test(d.o.reason));
  const L = logText();
  check('記録（himitsu-henji.log）に値が出ていない', L.length > 0 && leaks(L) === 0, (L.split('\n').length - 1) + ' 行');
}

function runAsync(args, input) {
  return new Promise(res => { const ch = cp.spawn(process.execPath, args); let o = ''; ch.stdout.on('data', d => o += d); ch.on('close', c => res({ out: o, code: c })); ch.stdin.end(JSON.stringify(input)); });
}
async function pool(items, n, f) { const out = []; let k = 0; await Promise.all(Array.from({ length: n }, async () => { while (k < items.length) { const i = k++; out[i] = await f(items[i]); } })); return out; }
async function futsuu(part) {
  console.log('== 普通の返事 200 本');
  const f = path.join(T, 'henji-200.json');
  let list = []; try { list = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { }
  check('henji-200.json が 200 本', list.length === 200, String(list.length));
  const a = ARGS(); a[1] = 'stop';
  if (part === 'a') { const r1 = await pool(list, 10, t => runAsync(a, stopIn(t))); const wrong = r1.filter(r => r.out !== '' || r.code !== 0).length; check('間違って止めた数 0（写しの家・200 本）', wrong === 0, wrong + ' 本'); return; }
  if (part === 'b') { const r2 = await pool(list, 10, t => runAsync([HOOK, 'stop', '--state', ST], stopIn(t))); const wrongReal = r2.filter(r => r.out !== '' || r.code !== 0).length; check('間違って止めた数 0（この機の本物の一覧・200 本）', wrongReal === 0, wrongReal + ' 本'); return; }
  // 一回で増える秒：一本ずつ順に 40 本（同時に回すと秒が膨らむので）
  const ms = []; for (const t of list.slice(0, 40)) ms.push(run('stop', stopIn(t)).ms);
  ms.sort((x, y) => x - y);
  const q = p => ms[Math.min(ms.length - 1, Math.floor(p * ms.length))].toFixed(0);
  const big = list.reduce((m, t) => t.length > m.length ? t : m, '');
  const rb = run('stop', stopIn(big));
  console.log('一回の秒（node を起こす所から・40 本）：中央 ' + q(0.5) + 'ms・95% ' + q(0.95) + 'ms・最大 ' + ms[ms.length - 1].toFixed(0) + 'ms／一番長い返事（' + big.length + ' 字）' + rb.ms.toFixed(0) + 'ms');
  { const { loadGate, scan } = require(HOOK); const t0 = process.hrtime.bigint(); const g = loadGate(GATE, IE); const words = g.readWords(); const tl = Number(process.hrtime.bigint() - t0) / 1e6;
    const sm = list.map(t => { const t1 = process.hrtime.bigint(); scan(t, g, words); return Number(process.hrtime.bigint() - t1) / 1e6; }).sort((x, y) => x - y);
    console.log('hook の中だけ：secret-gate.js を読んで決まりを起こす ' + tl.toFixed(1) + 'ms・返事を見る 中央 ' + sm[100].toFixed(2) + 'ms・95% ' + sm[190].toFixed(2) + 'ms・最大 ' + sm[199].toFixed(2) + 'ms（200 本）'); }
  const base = []; for (let i = 0; i < 20; i++) { const t = process.hrtime.bigint(); cp.spawnSync(process.execPath, ['-e', ''], { encoding: 'utf8' }); base.push(Number(process.hrtime.bigint() - t) / 1e6); }
  base.sort((x, y) => x - y); console.log('（比べ：空の node を起こすだけ 中央 ' + base[10].toFixed(0) + 'ms）');
}

function sono() {
  console.log('== そのほか');
  // 下請けの終わり（SubagentStop）
  const r = run('stop', stopIn(`鍵：${V.ghp}`, { hook_event_name: 'SubagentStop', agent_id: 'a' + ID(6), agent_type: 'Explore', agent_transcript_path: '' }));
  check('下請けの終わり（SubagentStop）も止める', r.o && r.o.decision === 'block' && /鍵の形/.test(r.o.reason));
  // last_assistant_message が無い時は記録から
  const tp = path.join(T, 'kiroku.jsonl');
  fs.writeFileSync(tp, [JSON.stringify({ type: 'user', message: { role: 'user', content: 'しらべて' } }), JSON.stringify({ type: 'assistant', message: { content: [{ type: 'text', text: '番地は ' + V.addr }] } })].join('\n') + '\n');
  const i2 = stopIn(null); delete i2.last_assistant_message; i2.transcript_path = tp;
  const r2 = run('stop', i2);
  check('last_assistant_message が無い時は会話の記録の最後の返事を見る', r2.o && r2.o.decision === 'block');
  // 裏の走りを待って閉じる手番
  const r3 = run('stop', stopIn('裏で雲の走りを待っています。終わったら知らせが来ます。', { background_tasks: [{ id: 't1', type: 'shell', status: 'running', description: 'gh run watch', command: 'gh run watch' }] }));
  check('裏の走りを待って閉じる手番を止めない', r3.out === '' && r3.code === 0, r3.ms.toFixed(0) + 'ms');
  // 書く手
  const pre = (tool_name, tool_input) => run('pre', { session_id: 'p', hook_event_name: 'PreToolUse', tool_name, tool_input });
  const deny = x => x.o && x.o.hookSpecificOutput && x.o.hookSpecificOutput.permissionDecision === 'deny';
  check('Write で札に値 → 書く前に止める', deny(pre('Write', { file_path: 'C:/x/report-latest.md', content: '# 札\n知らせ先 ' + V.topic })));
  check('Edit で返りに値 → 止める', deny(pre('Edit', { file_path: 'C:/x/kekka.md', old_string: 'a', new_string: 'gist ' + V.gist })));
  check('MultiEdit で状態のファイルに値 → 止める', deny(pre('MultiEdit', { file_path: 'C:/x/state.json', edits: [{ old_string: 'a', new_string: 'b' }, { old_string: 'c', new_string: V.cf }] })));
  check('Bash の書き込み（ヒアドキュメント）に値 → 止める', deny(pre('Bash', { command: "cat > kekka.md <<'EOF'\n合言葉 " + V.key + "\nEOF" })));
  check('Bash の課題の本文（gh issue create）に値 → 止める', deny(pre('Bash', { command: 'gh issue create --title t --body "鍵 ' + V.pat + '"' })));
  check('PowerShell の Set-Content に値 → 止める', deny(pre('PowerShell', { command: "Set-Content -Path a.txt -Value '" + V.word + "'" })));
  const dr = pre('Write', { file_path: 'C:/x/a.md', content: 'x\n' + V.akia });
  check('止めた訳に値が出ない', deny(dr) && leaks(dr.o.hookSpecificOutput.permissionDecisionReason) === 0 && /2 行目/.test(dr.o.hookSpecificOutput.permissionDecisionReason));
  check('値の無い書く手は通す', pre('Write', { file_path: 'C:/x/a.md', content: '普通の札です。ntfy に知らせました。' }).out === '');
  check('鍵の置き場（secret-words.txt）へ書く手は名で外す', pre('Write', { file_path: path.join(IE, 'secret-words.txt'), content: V.word + '\n' }).out === '');
  check('鍵の置き場（phone-key.txt）へ書く Bash は名で外す', pre('Bash', { command: "printf '%s' '" + V.key + "' > \"$LOCALAPPDATA/uxplay-extra/phone-key.txt\"" }).out === '');
  check('鍵の置き場（rc-ntfy-…topic.txt）を名指す命令は外す', pre('Bash', { command: 'echo ' + V.topic + ' > ~/.claude/rc-ntfy-kanri-topic.txt' }).out === '');
  check('Read など書かない手は見ない', pre('Read', { file_path: 'C:/x/' + V.topic }).out === '');
  // 見張りが動かない時
  const a = [HOOK, 'stop', '--home', IE, '--lad', LAD, '--gate', path.join(T, 'nai.js'), '--state', ST];
  const r4 = cp.spawnSync(process.execPath, a, { input: JSON.stringify(stopIn('鍵 ' + V.ghp)), encoding: 'utf8', timeout: 15000 });
  check('secret-gate.js が読めない → 止めずに通し「見ていない」', r4.stdout === '' && r4.status === 0 && /見ていない\tsecret-gate\.js を使えない/.test(logText()));
  const r5 = run('stop', '{こわれた', {});
  check('入力が壊れている → 通し「見ていない」', r5.out === '' && r5.code === 0 && /見ていない\t入力が JSON でない/.test(logText()));
  const a6 = ARGS(); a6[1] = 'stop';
  const ch = cp.spawn(process.execPath, a6, { env: Object.assign({}, process.env, { HIMITSU_LIMIT_MS: '800' }) });
  const t6 = Date.now(); let o6 = '';
  ch.stdout.on('data', d => o6 += d);
  ch.on('close', code => {
    check('入力が来ないまま上限を超えた → 止めずに通し「見ていない」', code === 0 && o6 === '' && /見ていない\t時間切れ 800ms（入力を待つ間）/.test(logText()), (Date.now() - t6) + 'ms');
    const r7 = run('stop', stopIn('鍵 ' + V.ghp), { HIMITSU_LIMIT_MS: '1' });
    check('見る途中で上限を超えた → 通し「見ていない」', r7.out === '' && r7.code === 0 && /見ていない\t時間切れ 1ms/.test(logText()));
    const r8 = run('stop', stopIn('鍵 ' + V.ghp));
    check('既定の上限（5 秒）では普通に止める', r8.o && r8.o.decision === 'block');
    check('記録に値が出ていない（全部の後）', leaks(logText()) === 0);
    end();
  }); // 入力を閉じない
}

function end() { console.log('\n結果：OK ' + ok + '・NG ' + ng); process.exit(ng ? 1 : 0); }
const w = process.argv[2] || 'all';
if (!/^futsuu/.test(w)) makeHome(); else if (!fs.existsSync(IE)) makeHome();
if (w === 'kongou' || w === 'all') kongou();
(async () => {
  if (/^futsuu/.test(w)) await futsuu(w.split('-')[1] || 'c');
  if (w === 'sono' || w === 'all') sono(); else end();
})();
