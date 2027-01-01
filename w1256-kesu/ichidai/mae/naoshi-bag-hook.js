// naoshi-bag-hook.js — 直し袋（枠 567 二）。PreToolUse（Edit・Write・MultiEdit）の直前に、その書き物の前の直しを短く差し込む。
//   入力：hook の stdin（JSON：tool_name・tool_input.file_path）。出力：hookSpecificOutput.additionalContext（30行まで）。
//   同じ書き物の袋は30分に一度だけ出す（毎回の読み込みを膨らませない）。控え：~/.claude/naoshi-bag-seen.json と naoshi-bag-log.tsv（刻・書き物・行数・字数）。
//   何があっても道具は止めない（誤りは黙って通す・終了コード 0）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const HOME = path.join(os.homedir(), '.claude');
const SEEN = path.join(HOME, 'naoshi-bag-seen.json'), LOG = path.join(HOME, 'naoshi-bag-log.tsv');
const GAP = 30 * 60 * 1000;
function out(ctx) {
  if (ctx) { process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', additionalContext: ctx } })); }
  process.exit(0);
}
let raw = '';
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
  try {
    const j = JSON.parse(raw || '{}');
    if (!/^(Edit|Write|MultiEdit)$/.test(String(j.tool_name || ''))) { out(''); }
    let f = String((j.tool_input && (j.tool_input.file_path || j.tool_input.path)) || '').split(String.fromCharCode(92)).join('/');
    if (!f) { out(''); }
    const now = Date.now();
    try { fs.appendFileSync(path.join(HOME, 'edit-times.tsv'), Math.floor(now / 1000) + String.fromCharCode(9) + f + String.fromCharCode(10)); } catch (e) {}   // 枠 569 一：書き込みの刻（札の頭の刻の行が使う）
    let seen = {}; try { seen = JSON.parse(fs.readFileSync(SEEN, 'utf8')); } catch (e) {}
    const key = f.toLowerCase();
    if (seen[key] && now - seen[key] < GAP) { out(''); }
    const bag = require(path.join(HOME, 'naoshi-add.js')).bag(f);
    const lines = String(bag || '').split(String.fromCharCode(10)).filter(Boolean);
    let one = []; try { one = require(path.join(HOME, 'buhin-ichimai.js')).forEdit(f); } catch (e) { }   // 枠 934：直しが重なった部品の一枚を、直す前に先に読ませる
    if (one.length) { lines.unshift('先に読む一枚（枠 934）：' + one.map(x => x.part + '＝' + x.md).join('／') + '。直した後は「これまで崩れた所」に一行足す'); }
    if (!lines.length || (!one.length && /前の直し 0/.test(lines.join(' ')))) { out(''); }
    const ctx = lines.slice(0, 30).join(String.fromCharCode(10));
    seen[key] = now;
    Object.keys(seen).forEach(k => { if (now - seen[k] > 6 * GAP) { delete seen[k]; } });
    try { fs.writeFileSync(SEEN, JSON.stringify(seen)); } catch (e) {}
    try { const d = new Date(now), p = n => String(n).padStart(2, '0'); fs.appendFileSync(LOG, [d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()), f, lines.length, ctx.length].join(String.fromCharCode(9)) + String.fromCharCode(10)); } catch (e) {}
    out(ctx);
  } catch (e) { out(''); }
});
