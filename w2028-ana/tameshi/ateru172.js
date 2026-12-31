#!/usr/bin/env node
'use strict';
// ateru172.js — 紙 2028 する事 5：#172 に足した「道具なしで〜します」（mada/lib/shimasu.js）を、会話の記録の「終わり」ごとに当てて止めを出す。
//   読むだけ（会話の記録は開いて読むだけ）。出すのは TSV（記録の名・刻・前の #172・後の #172・訳・終わりの文の頭 60 字）。
//   使い方：node ateru172.js <直した hooks-w1811> <記録の一覧のファイル> <出す TSV>
//   「終わり」＝人の頼みか Stop の断りの続きの直前と、記録の最後（ateru151.py と同じ）。番の道具は人の頼みから数える（ban.js と同じ・断りの続きは同じ番）。
//   #150・#151 が先に止める返しでは #172 は走らないが、ここではその篩を掛けない（止めを多めに数える側）。
const fs = require('fs'), path = require('path');
const [H, list, dasu] = process.argv.slice(2);
const { hitoNoTanomi, ji } = require(path.join(H, 'mada', 'lib', 'ban'));
const { kensa } = require(path.join(H, 'mada', 'lib', 'shouko'));
const shimasu = require(path.join(H, 'mada', 'lib', 'shimasu'));
const out = [];
let owari = 0;
const feedback = j => j && j.type === 'user' && j.message && /^\s*Stop hook feedback/i.test(typeof j.message.content === 'string' ? j.message.content : ji(j.message.content));
for (const f of fs.readFileSync(list, 'utf8').split(/\r?\n/).filter(Boolean)) {
  let rows; try { rows = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean); } catch (e) { continue; }
  let ban = null, lastTs = '';
  const miru = () => {
    if (!ban || !ban.parts.length) return;
    owari++;
    let last = -1; ban.parts.forEach((p, k) => { if (p.tool) last = k; });
    const kaeshi = ban.parts.slice(last + 1).filter(p => p.text).map(p => p.text).join('\n');
    if (!kaeshi.trim()) return;
    const b = { tools: ban.tools, dougu: ban.tools.length };
    let m = { tomeru: false }; try { m = kensa(kaeshi, ban.tools); } catch (e) { }
    const s = shimasu.miru(b, kaeshi);
    if (!b.dougu) out.push(['#dougu0', path.basename(f), lastTs, s.tomeru ? 'tome' : s.why, shimasu.owariNoBun(kaeshi).slice(-40).replace(/\s+/g, ' ')].join('\t'));   // 道具なしの番の終わりの文（見落としを目で見るため）
    if (!m.tomeru && !s.tomeru) return;
    out.push([path.basename(f), lastTs, m.tomeru ? 'mada' : 'toosu', m.tomeru ? 'mada' : (s.tomeru ? 'shimasu' : 'toosu'), m.tomeru ? 'onaji' : 'shimasu', String(s.bun || '').slice(0, 60).replace(/\s+/g, ' ')].join('\t'));
  };
  for (const j of rows) {
    if (j.isSidechain) continue;
    if (feedback(j)) { miru(); if (ban) ban.parts = []; continue; }
    if (hitoNoTanomi(j)) { miru(); ban = { tools: [], parts: [] }; continue; }
    if (!ban) continue;
    const c = j.message && j.message.content;
    if (j.timestamp) lastTs = j.timestamp;
    if (j.type === 'assistant' && Array.isArray(c)) for (const x of c) {
      if (x && x.type === 'tool_use') { ban.tools.push({ name: String(x.name || ''), input: x.input || {}, kekka: '', err: false }); ban.parts.push({ tool: true }); }
      else if (x && x.type === 'text' && x.text) ban.parts.push({ text: x.text });
    } else if (j.type === 'assistant' && typeof c === 'string') ban.parts.push({ text: c });
  }
  miru();
}
out.push('#owari\t' + owari);
fs.writeFileSync(dasu, out.join('\n') + '\n');
