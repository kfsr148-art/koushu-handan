'use strict';
// kiroku.js — 紙 1809（案 #150・horkos の写し）：会話の記録（Claude Code の jsonl）から「返し」と「道具の記録」を作る。
//   元の horkos は PostToolUse の hook（hooks/posttooluse.js・lib/ledger.js）で ~/.horkos/sessions/<id>/ledger.jsonl に書き込みを貯める。
//   この写しは hook を足さない（本物の settings を変えない）ので、Stop の時に渡された記録のファイルを読むだけで同じ物を作る。
//   下請けの記録（<会話>/subagents/*.jsonl）も道具の記録に足す（元の ledger.js:333〜353 が下請けの書き込みを拾っていたのと同じ訳）。
//   読むだけ。書く所は無い。
const fs = require('fs');
const path = require('path');

function gyou(p) {
  try { return fs.readFileSync(p, 'utf8').split('\n').filter(Boolean); } catch (e) { return null; }
}

function kekkaNoJi(c) {
  if (c == null) return '';
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map(x => (x && (x.text || (typeof x.content === 'string' ? x.content : ''))) || '').join('\n');
  if (typeof c === 'object') return JSON.stringify(c);
  return String(c);
}

// 人の頼み（道具の返りだけの user ではない物）か
function hitoNoTanomi(j) {
  if (j.type !== 'user' || !j.message || j.isMeta) return false;
  const c = j.message.content;
  if (typeof c === 'string') return !/^<(?:local-command|command-name|system-reminder)/.test(c.trim());
  if (!Array.isArray(c) || !c.length) return false;
  return !c.every(x => x && x.type === 'tool_result');
}

// 一つの記録のファイルから道具の記録を作る
function dougu(lines, kotae) {
  const byId = new Map();
  const out = [];
  let start = null, end = null;
  for (const line of lines) {
    let j; try { j = JSON.parse(line); } catch (e) { continue; }
    const ts = j.timestamp ? Date.parse(j.timestamp) : NaN;
    if (Number.isFinite(ts)) { if (start == null || ts < start) start = ts; if (end == null || ts > end) end = ts; }
    if (!j.message) continue;
    const c = j.message.content;
    if (j.type === 'assistant' && Array.isArray(c)) {
      for (const x of c) {
        if (x && x.type === 'tool_use') {
          const t = { id: x.id, name: String(x.name || ''), input: x.input || {}, ts, cwd: j.cwd || null, kekka: '', err: false, kotaeta: false };
          byId.set(x.id, t); out.push(t);
        }
      }
    } else if (j.type === 'user' && Array.isArray(c)) {
      for (const x of c) {
        if (x && x.type === 'tool_result' && byId.has(x.tool_use_id)) {
          const t = byId.get(x.tool_use_id);
          t.kekka = kekkaNoJi(x.content); t.err = x.is_error === true; t.kotaeta = true;
        }
      }
    }
  }
  if (kotae) { kotae.start = start; kotae.end = end; }
  return out;
}

// 返し：最後の人の頼みの後、最後の道具の後に出した字（Stop の時に本人へ出る返し）。道具が無い番なら、その番の字を全部。
function kaeshi(lines) {
  const rows = [];
  for (const line of lines) { try { rows.push(JSON.parse(line)); } catch (e) { } }
  let b = -1;
  rows.forEach((j, i) => { if (hitoNoTanomi(j)) b = i; });
  const ban = rows.slice(b + 1);
  let lastTool = -1;
  ban.forEach((j, i) => { if (j.type === 'assistant' && j.message && Array.isArray(j.message.content) && j.message.content.some(x => x && x.type === 'tool_use')) lastTool = i; });
  const texts = [];
  for (const j of ban.slice(lastTool + 1)) {
    if (j.type !== 'assistant' || !j.message) continue;
    const c = j.message.content;
    if (typeof c === 'string') texts.push(c);
    else if (Array.isArray(c)) for (const x of c) if (x && x.type === 'text' && x.text) texts.push(x.text);
  }
  return texts.join('\n');
}

// 会話の記録を読む。読めなければ null（呼ぶ側は「確かめられず」で通す）
function yomu(transcriptPath, opts) {
  const lines = gyou(transcriptPath);
  if (!lines) return null;
  const toki = {};
  const tools = dougu(lines, toki);
  let cwd = null;
  for (const l of lines) { try { const j = JSON.parse(l); if (j.cwd) { cwd = j.cwd; break; } } catch (e) { } }
  // 下請けの記録
  const sub = path.join(transcriptPath.replace(/\.jsonl$/i, ''), 'subagents');
  let shitauke = 0;
  try {
    for (const f of fs.readdirSync(sub).filter(x => /\.jsonl$/i.test(x))) {
      const sl = gyou(path.join(sub, f));
      if (sl) { tools.push(...dougu(sl)); shitauke++; }
    }
  } catch (e) { }
  const now = (opts && opts.now) || Date.now();
  return {
    kaeshi: (opts && typeof opts.kaeshi === 'string') ? opts.kaeshi : kaeshi(lines),
    tools, cwd, shitauke,
    start: toki.start != null ? toki.start : now,
    end: (opts && opts.live) ? now : (toki.end != null ? toki.end : now)
  };
}

module.exports = { yomu, kaeshi, dougu, hitoNoTanomi };
