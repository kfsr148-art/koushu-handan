#!/usr/bin/env node
// tome-kiroku.js — 紙 1835：足した見張り（#154 butsukari・#235 kan-no-shiri）の包み。
//   node tome-kiroku.js <見張りの名> <台本> [台本の引数…]
//   node tome-kiroku.js matome <butsukari.js> <kan-no-shiri.js>   … PreToolUse の一つにまとめた形（下の matome の所）
//   stdin（hook の JSON）をそのまま台本へ渡し、台本の stdout・stderr・終わりの番号をそのまま返す（台本の字は一字も変えない）。
//   台本が止めた時（exit 2／stdout の JSON が permissionDecision "deny" か decision "block"）だけ、止めの記録へ一行足す：
//     <刻（土地の刻・+09:00 の形）>\t<見張りの名>\t<止めた訳の種類>
//   命令の字・返しの字・会話の番号は記録に書かない（種類は下の決まった字だけ）。
//   台本が落ちた・8.5 秒で終わらない・0 と 2 のほかで終わった時は通し（exit 0・何も出さない）、記録に <刻>\t<名>\tochita-tooshita を一行（止めではない）。
//   記録の置き場：TOME_LOG（無ければ ~/.claude/mihari-tome/tome.log）。包みの中で落ちても通す。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const LOG = process.env.TOME_LOG || path.join(os.homedir(), '.claude', 'mihari-tome', 'tome.log');

function toki() {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const o = -d.getTimezoneOffset(), s = o >= 0 ? '+' : '-', a = Math.abs(o);
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}${s}${p(Math.floor(a / 60))}:${p(a % 60)}`;
}
function kaku(na, shu) {
  try { fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.appendFileSync(LOG, `${toki()}\t${na}\t${shu}\n`, 'utf8'); } catch (e) { }
}
// 止めた訳の種類（決まった字だけを返す。断りの字そのものは書かない）
function shurui(na, txt) {
  if (/butsukari/.test(na)) {
    if (/巻き込みます/.test(txt)) return 'git-makikomi';
    if (/このファイルへ書くと/.test(txt)) return 'kakikomi';
    return 'sonota';
  }
  if (/kan-no-shiri/.test(na)) {
    if (/`&&`／`\|\|`/.test(txt)) return 'and';
    if (/`\$\?`/.test(txt)) return 'status';
    if (/LASTEXITCODE/.test(txt)) return 'ps-lastexitcode';
    return 'sonota';
  }
  return 'sonota';
}
function tometa(r) {
  if (r.status === 2) return { ok: true, txt: String(r.stderr || '') };
  const s = String(r.stdout || '').trim();
  if (!s) return { ok: false };
  try {
    const j = JSON.parse(s);
    const h = j && j.hookSpecificOutput;
    if (h && h.permissionDecision === 'deny') return { ok: true, txt: String(h.permissionDecisionReason || '') };
    if (j && j.decision === 'block') return { ok: true, txt: String(j.reason || '') };
  } catch (e) { }
  return { ok: false };
}

let [, , na, f, ...rest] = process.argv;
let inp = Buffer.alloc(0);
try { inp = fs.readFileSync(0); } catch (e) { }
// 紙 1835 の 5（一つにまとめる形）：node tome-kiroku.js matome <butsukari.js> <kan-no-shiri.js>
//   Bash・PowerShell の時は、先に kan-no-shiri.js の check を同じ中で呼ぶ（node をもう一つ起こさない。字は kan-no-shiri.js を直に走らせた時と同じ）。
//   止めたらそこで exit 2（butsukari は走らせない）。通したら butsukari.js pre を下の道で走らせる。kan-no-shiri の所で落ちたら通して続ける。
if (na === 'matome') {
  const kns = rest[0];
  try {
    const j = JSON.parse(inp.toString('utf8').replace(/^\uFEFF/, '') || 'null');
    const tool = String((j && j.tool_name) || '');
    const c = j && j.tool_input && j.tool_input.command;
    if ((tool === 'Bash' || tool === 'PowerShell') && typeof c === 'string' && c) {
      const k = require(kns);
      const r2 = k.check(c, tool);
      if (r2) { const m = k.message(r2); kaku('#235-kan-no-shiri', shurui('kan-no-shiri', m)); process.stderr.write(m); process.exit(2); }
    }
  } catch (e) { kaku('#235-kan-no-shiri', 'ochita-tooshita'); }
  na = '#154-butsukari'; rest = ['pre'];
}
let r = null;
try { r = cp.spawnSync(process.execPath, [f, ...rest], { input: inp, timeout: 8500, windowsHide: true, maxBuffer: 1 << 20 }); } catch (e) { r = null; }
if (!r || r.error || (r.status !== 0 && r.status !== 2)) { kaku(String(na || '-'), 'ochita-tooshita'); process.exit(0); }
try { const t = tometa(r); if (t.ok) kaku(String(na || '-'), shurui(String(na || ''), t.txt)); } catch (e) { }
if (r.stdout && r.stdout.length) process.stdout.write(r.stdout);
if (r.stderr && r.stderr.length) process.stderr.write(r.stderr);
process.exitCode = r.status;
