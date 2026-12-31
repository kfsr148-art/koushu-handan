'use strict';
// ban.js — 紙 1829（案 #172）：会話の記録（Claude Code の jsonl）を「番」（人の頼み一つ分）に分け、各番の返しと道具を出す。読むだけ。
//   元 stale_claim.py:184〜194（_current_question_events）と同じく、「<」で始まる字（system-reminder・task-notification など）と
//   道具の返りだけの user は人の頼みと見ない。Stop の断りの続き（"Stop hook feedback"）も番を切らない（同じ回の続き）。
//   前の番の道具は今の番の証拠に数えない（紙 1829 する事 4）。
const fs = require('fs');

function ji(c) {
  if (c == null) return '';
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map(x => (x && (x.text || (typeof x.content === 'string' ? x.content : ''))) || '').join('\n');
  return '';
}

function hitoNoTanomi(j) {
  if (!j || j.type !== 'user' || !j.message || j.isMeta || j.isCompactSummary) return false;
  const c = j.message.content;
  let t;
  if (typeof c === 'string') t = c;
  else if (Array.isArray(c) && c.length && !c.every(x => x && x.type === 'tool_result')) t = c.filter(x => x && x.type === 'text').map(x => x.text || '').join('\n');
  else return false;
  t = String(t || '').trim();
  if (!t || t.startsWith('<')) return false;
  if (/^Stop hook feedback/i.test(t)) return false;
  if (/^Another Claude session sent a message/i.test(t)) return false; // 下請け・ほかの窓からの便り（同じ回の続き）
  return true;
}

function gyou(p) {
  try { return fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean); } catch (e) { return null; }
}

// rows → 番の並び。各番 { i, tools:[{name,input,kekka,err}], kaeshi, texts }
function wakeru(rows) {
  const bans = [];
  let cur = null;
  const byId = new Map();
  for (const j of rows) {
    if (hitoNoTanomi(j)) { cur = { i: bans.length, tools: [], parts: [], tanomi: ji(j.message.content).slice(0, 400000) }; bans.push(cur); continue; } // tanomi：紙 1986（頼みの字の中を読んだかを見る）
    if (!cur) continue;
    if (j.isSidechain) continue;
    const c = j.message && j.message.content;
    if (j.type === 'assistant' && Array.isArray(c)) {
      for (const x of c) {
        if (!x) continue;
        if (x.type === 'tool_use') { const t = { name: String(x.name || ''), input: x.input || {}, kekka: '', err: false }; byId.set(x.id, t); cur.tools.push(t); cur.parts.push({ tool: true }); }
        else if (x.type === 'text' && x.text) cur.parts.push({ text: x.text });
      }
    } else if (j.type === 'assistant' && typeof c === 'string') cur.parts.push({ text: c });
    else if (j.type === 'user' && Array.isArray(c)) {
      for (const x of c) if (x && x.type === 'tool_result' && byId.has(x.tool_use_id)) { const t = byId.get(x.tool_use_id); t.kekka = ji(x.content); t.err = x.is_error === true; }
    }
  }
  for (const b of bans) {
    let last = -1; b.parts.forEach((p, k) => { if (p.tool) last = k; });
    b.kaeshi = b.parts.slice(last + 1).filter(p => p.text).map(p => p.text).join('\n');
    b.dougu = b.tools.length;
    delete b.parts;
  }
  return bans;
}

function kaeshiZenban(p) { const r = gyou(p); return r ? wakeru(r) : []; }

module.exports = { wakeru, gyou, kaeshiZenban, hitoNoTanomi, ji };
