// grep-gate.js - PreToolUse (Grep): refuse a Grep tool call whose path is the whole home, the whole ~/.claude,
//   or ~/.claude/projects (the conversation logs). Same rule as turn-mark.js on the first machine (frame 1045),
//   cut out alone for the second machine (frame 1166), because turn-mark.js exits early when machine-role is second.
//   Naming one file, or a lower folder (for example ~/.claude/skills), passes. A Grep with no path passes.
//   Paper 1801 (idea #135, 12-29): this gate used to let the call through when it broke itself (exit 0, no output),
//   also on empty or broken input and when the input did not close in 1.5 s. Now it stops that call (exit 2) and
//   says in one line what broke. The rule itself (which paths are refused) is unchanged.
//   Paper 1804 (idea #144, 12-29): the refusal text now also names the rule (決め) and one next form (次の手) that passed
//   in the 12-29 logs. Text only; which calls are refused or passed is unchanged.
'use strict';
const fs = require('fs');
function ochita(what) {
  try { process.stderr.write('見張りが落ちた（grep-gate.js：' + String(what).replace(/[\r\n]+/g, ' ').slice(0, 200) + '）。この一手は止めました。紙 1801：落ちた時は通さない＝見張りだけの決め。次の手：一度だけ打ち直す。\n'); } catch (e) { }
  process.exit(2);
}
process.on('uncaughtException', e => ochita('思わぬ誤り：' + (e && e.message)));
function go(j) {
  try {
    if (String(j.tool_name || '') !== 'Grep') return;
    const ti = j.tool_input || {};
    const home = String(process.env.TM_HOME || require('os').homedir()).replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
    const norm = p => String(p || '').replace(/\\/g, '/').replace(/^~(?=\/|$)/, home).replace(/^\/([a-z])\//i, (m, d) => d + ':/').replace(/\/+$/, '').toLowerCase();
    const p = norm(ti.path || '');
    const proj = home + '/.claude/projects';
    const inProj = p && (p === proj || p.startsWith(proj + '/')) && !(() => { try { return fs.statSync(p).isFile(); } catch (e) { return false; } })();
    if (p && (p === home + '/.claude' || p === home || inProj)) {
      const where = p === home ? 'the whole home folder' : inProj ? '~/.claude/projects' : 'the whole ~/.claude';
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: '[wide Grep, frame 1045] A Grep over ' + where + ' walks the conversation logs (projects/) and times out after about 20 seconds. 決め：見張りだけの決め（枠 1045・CLAUDE.md に無い）。次の手：path を一つのファイル（例 ~/.claude/nidaime-shigoto.ps1）か下の置き場（例 ~/.claude/skills）にして Grep を打ち直す。' } }));
    }
  } catch (e) { ochita('台本の中の誤り：' + (e && e.message)); }
}
let buf = '', done = false;
const fin = (late) => {
  if (done) return; done = true;
  let j;
  try { j = JSON.parse(buf.replace(/^\uFEFF/, '')); } catch (e) { ochita(late ? '時間切れ（1.5 秒で入力が閉じず、読めた所までは JSON でない）' : buf.trim() ? '入力が JSON でない：' + e.message : '入力が空'); }
  if (!j || typeof j !== 'object') ochita('入力が JSON の物でない');
  go(j); process.exit(0);
};
const tm = setTimeout(() => fin(true), 1500);
process.stdin.on('data', d => { buf += d; });
process.stdin.on('end', () => { clearTimeout(tm); fin(false); });
process.stdin.on('error', e => { clearTimeout(tm); ochita('stdin の誤り：' + (e && e.message)); });
