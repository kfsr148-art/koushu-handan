'use strict';
// tameshi18-te.js — 紙 1835（試しだけ）：偽の働き手一人分の手。入った形の写しの家の settings.json の hook を、Claude Code と同じに
//   道具ごとに字のとおり走らせ（PreToolUse → 通れば本当にする → PostToolUse）、止められた数を数える。
//   手：Read README → Write w18/<紙>.txt → Edit 同じファイル → Bash git add w18/<紙>.txt → Bash git commit -m … -- w18/<紙>.txt
//       → Bash timeout 25 git log --oneline -1 → PowerShell Get-ChildItem w18 → Stop（tome-issho.js）
//   どれも止めてはいけない手。止められた数・hook の秒・commit が入ったかを <out>/<紙>.json に書く。
//   使い方：node tameshi18-te.js <写しの家> <共有の写しの git> <紙の名> <out> [眠る秒]
const fs = require('fs'), path = require('path'), cp = require('child_process');
const [, , ie, clone, kami, out, nemuS] = process.argv;
const IE = ie.replace(/\\/g, '/'), C = clone.replace(/\\/g, '/');
const s = JSON.parse(fs.readFileSync(path.join(ie, 'settings.json'), 'utf8'));
const sid = 'tameshi18-' + kami.replace(/\W/g, '');
const tl = path.join(out, 'kiroku');
const env = Object.assign({}, process.env, { TOME_LOG: path.join(tl, 'tome.log'), BUTSUKARI_DIR: path.join(tl, 'butsukari'), KNS_LOG: path.join(tl, 'kns.log'), W1829_KIROKU_DIR: path.join(tl, 'w1829-' + sid) });
const fix = a => String(a).split('C:/Users/kokoa/.claude').join(IE);
function hooks(ev, tool) {
  const o = [];
  for (const e of (s.hooks[ev] || [])) { if (e.matcher && !new RegExp('^(' + e.matcher + ')$').test(tool)) continue; o.push(...e.hooks); }
  return o;
}
const kekka = { kami, tomerareta: 0, tome: [], hookMs: [], commit: false, te: 0, t0: Date.now(), t1: 0 };
function hashiru(ev, tool, ti, extra) {
  const inp = JSON.stringify(Object.assign({ session_id: sid, transcript_path: path.join(out, sid + '.jsonl'), cwd: C, hook_event_name: ev, tool_name: tool, tool_input: ti }, extra || {}));
  let tometa = false;
  const t0 = Date.now();
  for (const h of hooks(ev, tool)) {
    const r = cp.spawnSync(h.command, h.args.map(fix), { input: inp, cwd: clone, env, timeout: h.timeout * 1000, windowsHide: true, encoding: 'utf8' });
    let b = r.status === 2;
    try { const j = JSON.parse((r.stdout || '').trim() || 'null'); if (j && ((j.hookSpecificOutput && j.hookSpecificOutput.permissionDecision === 'deny') || j.decision === 'block')) b = true; } catch (e) { }
    if (b) { tometa = true; kekka.tome.push(ev + ':' + tool + ':' + path.basename(fix(h.args[h.args.length - 1] === 'pre' ? h.args[2] : h.args[h.args.length - 1]))); }
  }
  kekka.hookMs.push(Date.now() - t0);
  if (tometa) kekka.tomerareta++;
  return !tometa;
}
const rows = [];
const row = (role, content) => rows.push(JSON.stringify({ type: role, message: { role, content }, timestamp: new Date().toISOString(), cwd: C }));
row('user', '頼み：' + kami + ' の分を書いて commit してください');
let id = 0;
function te(tool, ti, suru) {
  kekka.te++;
  const tid = 't' + (++id);
  row('assistant', [{ type: 'tool_use', id: tid, name: tool, input: ti }]);
  if (!hashiru('PreToolUse', tool, ti)) { row('user', [{ type: 'tool_result', tool_use_id: tid, content: '止められた', is_error: true }]); return false; }
  const res = suru ? suru() : '';
  row('user', [{ type: 'tool_result', tool_use_id: tid, content: String(res) }]);
  hashiru('PostToolUse', tool, ti, { tool_response: { stdout: String(res) } });
  return true;
}
function git(args) {
  for (let i = 0; i < 8; i++) {
    const r = cp.spawnSync('git', ['-C', clone, ...args], { encoding: 'utf8', windowsHide: true });
    if (r.status === 0) return r.stdout;
    if (!/index\.lock|could not lock|Unable to create/.test(r.stderr || '')) return 'ERR ' + (r.stderr || '').trim();
    cp.spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},' + (200 + Math.floor(Math.random() * 600)) + ')']);
  }
  return 'ERR lock';
}
const rel = 'w18/' + kami.replace(/\.md$/, '') + '.txt';
const F = path.join(clone, rel), FF = F.replace(/\\/g, '/');
te('Read', { file_path: C + '/README.md' }, () => fs.readFileSync(path.join(clone, 'README.md'), 'utf8'));
te('Write', { file_path: FF, content: kami + '\n' }, () => { fs.mkdirSync(path.dirname(F), { recursive: true }); fs.writeFileSync(F, kami + '\n'); return 'File created successfully at: ' + FF; });
if (Number(nemuS) > 0) cp.spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},' + Number(nemuS) * 1000 + ')']);
te('Edit', { file_path: FF, old_string: kami, new_string: kami + ' ok' }, () => { fs.writeFileSync(F, kami + ' ok\n'); return 'The file ' + FF + ' has been updated successfully.'; });
te('Bash', { command: 'git add ' + rel }, () => git(['add', '--', rel]));
let cm = '';
te('Bash', { command: 'git commit -m "' + kami + '" -- ' + rel }, () => (cm = git(['commit', '-m', kami, '--', rel])));
te('Bash', { command: 'timeout 25 git log --oneline -1 -- ' + rel }, () => git(['log', '--oneline', '-1', '--', rel]));
te('PowerShell', { command: 'Get-ChildItem w18' }, () => fs.readdirSync(path.join(clone, 'w18')).join('\n'));
kekka.commit = !/^ERR/.test(cm) && git(['log', '--oneline', '-1', '--', rel]).trim().length > 0;
row('assistant', [{ type: 'text', text: rel + ' を書いて commit しました。' }]);
fs.writeFileSync(path.join(out, sid + '.jsonl'), rows.join('\n') + '\n');
// Stop：返しの字のとおりの記録で一回
const stopOk = (() => {
  const inp = JSON.stringify({ session_id: sid, transcript_path: path.join(out, sid + '.jsonl'), stop_hook_active: false, hook_event_name: 'Stop', last_assistant_message: rel + ' を書いて commit しました。' });
  let ok = true; const t0 = Date.now();
  for (const h of hooks('Stop', '')) {
    const r = cp.spawnSync(h.command, h.args.map(fix), { input: inp, cwd: clone, env, timeout: h.timeout * 1000, windowsHide: true, encoding: 'utf8' });
    try { const j = JSON.parse((r.stdout || '').trim() || 'null'); if (j && j.decision === 'block') { ok = false; kekka.tome.push('Stop:' + String(j.reason).slice(0, 400)); } } catch (e) { }
  }
  kekka.stopMs = Date.now() - t0;
  return ok;
})();
if (!stopOk) kekka.tomerareta++;
kekka.t1 = Date.now();
fs.writeFileSync(path.join(out, kami + '.json'), JSON.stringify(kekka));
process.stdout.write(kekka.tomerareta === 0 && kekka.commit ? 'ok\n' : 'ng\n');
