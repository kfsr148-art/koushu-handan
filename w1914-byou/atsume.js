#!/usr/bin/env node
// atsume.js — 紙 1914：二代目の会話の記録（~/.claude/projects/**/*.jsonl・読むだけ）から Bash の一手を集める。
//   止まった一手（PreToolUse の hook の返しが誤り）は全部、通った一手は 300 本（刻の順に並べて等しい間で取る）。同じ字は一つに。
//   命令の字は倉に置かない：出は %TEMP%/w1914-kiroku.json（--out で替える）。画面に出すのは数だけ。
//   node atsume.js [--days 7] [--toosu 300] [--out <file>]（20 秒で読み切れなければ、そこまでで切る）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const A = process.argv.slice(2), opt = k => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };
const DAYS = Number(opt('--days') || 7), NTOOSU = Number(opt('--toosu') || 300);
const OUT = opt('--out') || path.join(os.tmpdir(), 'w1914-kiroku.json');
const ROOT = path.join(os.homedir(), '.claude', 'projects'), T0 = Date.now(), FROM = T0 - DAYS * 86400000;
const files = [];
(function walk(d) { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; } for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.jsonl$/.test(e.name)) { try { if (fs.statSync(p).mtimeMs >= FROM) files.push(p); } catch (x) { } } } })(ROOT);
const uses = new Map(), res = new Map(); let kire = false, nf = 0;
const textOf = c => typeof c === 'string' ? c : Array.isArray(c) ? c.map(x => (x && typeof x.text === 'string') ? x.text : '').join('') : '';
for (const f of files) {
  if (Date.now() - T0 > 20000) { kire = true; break; }
  let s; try { s = fs.readFileSync(f, 'utf8'); } catch (e) { continue; } nf++;
  for (const line of s.split('\n')) {
    if (line.indexOf('"tool_use') < 0) continue;
    let j; try { j = JSON.parse(line); } catch (e) { continue; }
    const cs = j && j.message && Array.isArray(j.message.content) ? j.message.content : [];
    for (const c of cs) {
      if (c && c.type === 'tool_use' && c.name === 'Bash' && c.input && typeof c.input.command === 'string') uses.set(c.id, { command: c.input.command, timeout: c.input.timeout || 0, t: Date.parse(j.timestamp) || 0 });
      else if (c && c.type === 'tool_result' && c.tool_use_id) { const x = textOf(c.content); res.set(c.tool_use_id, { err: c.is_error === true, hook: /^PreToolUse:Bash hook error/.test(x), bw: /^PreToolUse:Bash hook error[\s\S]{0,900}block-wait\.js\]/.test(x), mae: /弾きました（時間切れの前置き/.test(x) }); }
    }
  }
}
const tomatta = new Map(), toosta = new Map();
for (const [id, u] of uses) {
  const r = res.get(id); if (!r) continue;
  const key = u.command + '\u0000' + u.timeout;
  if (r.hook) { if (!tomatta.has(key)) tomatta.set(key, { command: u.command, timeout: u.timeout, t: u.t, bw: r.bw, mae: r.mae }); }
  else if (!toosta.has(key)) toosta.set(key, { command: u.command, timeout: u.timeout, t: u.t });
}
for (const k of tomatta.keys()) toosta.delete(k);
const tl = [...toosta.values()].sort((a, b) => a.t - b.t), pick = [];
const step = tl.length / Math.max(1, NTOOSU); for (let i = 0; i < NTOOSU && Math.floor(i * step) < tl.length; i++) pick.push(tl[Math.floor(i * step)]);
const tm = [...tomatta.values()].sort((a, b) => a.t - b.t);
fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), days: DAYS, kire, files: nf, tomatta: tm, toosta: pick }));
console.log('記録 ' + nf + ' 本' + (kire ? '（20 秒で切った）' : '') + '・Bash の一手 ' + uses.size + '・止まった（同じ字は一つ）' + tm.length + '（うち block-wait ' + tm.filter(x => x.bw).length + '・うち時間切れの前置き ' + tm.filter(x => x.mae).length + '）・通った ' + toosta.size + ' から ' + pick.length + ' 本 → ' + path.basename(OUT));
