// 紙 1834 段1：会話の記録（新しい 100 会話・読むだけ）で、日本語でない返しの行を数える。
// 外へ出すのは数だけ（会話の番号・本人の言葉・返しの字は出さない）。
// 使い方：node w1834/kazoe.js [数=100] [除く会話id]
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(os.homedir(), ".claude", "projects");
const N = Number(process.argv[2] || 100);
const SKIP = process.argv[3] || "";

function listFiles() {
  const out = [];
  for (const d of fs.readdirSync(ROOT)) {
    const p = path.join(ROOT, d);
    let st; try { st = fs.statSync(p); } catch (e) { continue; }
    if (!st.isDirectory()) continue;
    for (const f of fs.readdirSync(p)) {
      if (!f.endsWith(".jsonl")) continue;
      if (SKIP && f.startsWith(SKIP)) continue;
      const fp = path.join(p, f);
      out.push([fp, fs.statSync(fp).mtimeMs]);
    }
  }
  return out.sort((a, b) => b[1] - a[1]).map(x => x[0]);
}

const JA = /[\u3040-\u30ff\u3400-\u9fff\uff66-\uff9f]/;
// 引いた字・命令・記録の字・名前を落とす
function strip(line) {
  return line
    .replace(/`[^`]*`/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[A-Za-z]:[\\/]\S*/g, " ")
    .replace(/(?:~|\.{1,2})?\/[\w.\-\/~]+/g, " ")
    .replace(/"[^"]*"/g, " ")
    .replace(/「[^」]*」/g, "「」")
    .replace(/『[^』]*』/g, "『』")
    .replace(/^\s*(MARK|Co-Authored-By|PS>|\$)\b.*$/i, " ")
    .replace(/\b[\w.\-]+\.(js|json|md|ps1|sh|txt|html|tsv|yml|log|png|m4a)\b/g, " ")
    .replace(/\b[\w\-]*[_\d][\w\-]*\b/g, " ");
}
// 英語の語が続く一番長い並び
function engRun(s) {
  let best = 0, cur = 0;
  for (const t of s.split(/[\s,;:()\[\]{}|*#>\-–—]+/)) {
    if (!t) continue;
    if (/^[A-Za-z][a-z']*[.!?]?$/.test(t) && t.replace(/[^A-Za-z]/g, "").length >= 1) { cur++; if (cur > best) best = cur; }
    else cur = 0;
  }
  return best;
}
// 0=数えない 1=英語だけの行 2=英語まじり
function classify(raw) {
  const s = strip(raw);
  const hasJa = JA.test(s);
  const run = engRun(s);
  if (!hasJa && run >= 3) return 1;
  if (hasJa && run >= 4) return 2;
  return 0;
}
function textLines(text) {
  const lines = []; let inCode = false;
  for (const l of text.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(l)) { inCode = !inCode; continue; }
    if (inCode) continue;
    if (/^\s*\|/.test(l) && !JA.test(l)) continue; // 表の字だけの行
    if (l.trim()) lines.push(l);
  }
  return lines;
}

module.exports = { classify, textLines };
if (require.main !== module) return;
const bucketOf = s => s <= 10 ? "01-10" : s <= 50 ? "11-50" : s <= 150 ? "51-150" : "151+";
const agg = {};
function add(key, kind) {
  const a = agg[key] || (agg[key] = { lines: 0, eng: 0, mix: 0, msgs: 0, badMsgs: 0 });
  a.lines++; if (kind === 1) a.eng++; if (kind === 2) a.mix++;
}
function addMsg(key, bad) { const a = agg[key] || (agg[key] = { lines: 0, eng: 0, mix: 0, msgs: 0, badMsgs: 0 }); a.msgs++; if (bad) a.badMsgs++; }

let toolUses = 0;
let convs = 0, convsWithBad = 0, timeoutBlocks = 0, markMiss = 0, markNeed = 0, compacts = 0;
const files = listFiles();
for (const f of files) {
  if (convs >= N) break;
  let L;
  try { L = fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean); }
  catch (e) { continue; }
  const asst = L.filter(o => o.type === "assistant" && !o.isSidechain);
  if (!asst.some(o => Array.isArray(o.message && o.message.content) && o.message.content.some(c => c.type === "text" && c.text.trim()))) continue;
  convs++;
  let step = 0, sinceCompact = -1, afterAgent = false, convBad = false;
  const agentIds = new Set();
  let needMark = false, lastText = "";
  const textMsgs = [];
  for (const o of L) {
    if (o.isSidechain) continue;
    if ((o.type === "system" && o.subtype === "compact_boundary") || o.isCompactSummary) { if (sinceCompact !== 0) compacts++; sinceCompact = 0; continue; }
    if (o.type === "user") {
      const c = o.message && o.message.content;
      if (typeof c === "string") { if (/MARK: OWARI/.test(c)) needMark = true; afterAgent = false; }
      else if (Array.isArray(c)) {
        afterAgent = c.some(x => x.type === "tool_result" && agentIds.has(x.tool_use_id));
        for (const x of c) {
          if (x.type === "text" && /MARK: OWARI/.test(x.text)) needMark = true;
          if (x.type === "tool_result") {
            const t = typeof x.content === "string" ? x.content : JSON.stringify(x.content || "");
            if (/時間切れの前置き/.test(t)) timeoutBlocks++;
          }
        }
      }
      continue;
    }
    if (o.type !== "assistant") continue;
    const c = (o.message && o.message.content) || [];
    if (!Array.isArray(c)) continue;
    step++;
    if (sinceCompact >= 0) sinceCompact++;
    for (const x of c) if (x.type === "tool_use" && /^(Agent|Task)$/.test(x.name)) agentIds.add(x.id);
    const hasTool = c.some(x => x.type === "tool_use");
    toolUses += c.filter(x => x.type === "tool_use").length;
    for (const x of c) {
      if (x.type !== "text" || !x.text.trim()) continue;
      textMsgs.push({ text: x.text, step, sinceCompact, afterAgent, hasTool });
    }
    afterAgent = false;
  }
  // 終わりの返し＝最後の字の塊
  textMsgs.forEach((m, i) => {
    const fin = i === textMsgs.length - 1;
    let bad = false;
    for (const l of textLines(m.text)) {
      const k = classify(l);
      if (k) bad = convBad = true;
      add("all", k);
      add("step:" + bucketOf(m.step), k);
      add(fin ? "kind:final" : "kind:midway", k);
      add(m.sinceCompact < 0 ? "compact:none" : m.sinceCompact <= 20 ? "compact:after<=20" : "compact:after>20", k);
      add(m.afterAgent ? "agent:justReturned" : "agent:other", k);
    }
    addMsg("all", bad); addMsg("step:" + bucketOf(m.step), bad); addMsg(fin ? "kind:final" : "kind:midway", bad);
    addMsg(m.afterAgent ? "agent:justReturned" : "agent:other", bad);
    addMsg(m.sinceCompact < 0 ? "compact:none" : m.sinceCompact <= 20 ? "compact:after<=20" : "compact:after>20", bad);
  });
  if (needMark && textMsgs.length) {
    markNeed++;
    const last = textMsgs[textMsgs.length - 1].text.trim().split(/\r?\n/).pop().trim();
    if (!/^MARK: (OWARI|TOCHUU)$/.test(last)) markMiss++;
  }
  if (convBad) convsWithBad++;
}
const rows = Object.keys(agg).sort().map(k => {
  const a = agg[k];
  return [k, a.lines, a.eng, a.mix, (1000 * (a.eng + a.mix) / Math.max(1, a.lines)).toFixed(1), a.msgs, a.badMsgs, (100 * a.badMsgs / Math.max(1, a.msgs)).toFixed(1)].join("\t");
});
console.log("conversations\t" + convs + "\twithNonJa\t" + convsWithBad + "\tcompactions\t" + compacts);
console.log("key\tlines\tengOnly\tmixed\tper1000\ttextMsgs\tbadMsgs\tbad%");
console.log(rows.join("\n"));
console.log("toolUsesPerConv\t" + (toolUses / Math.max(1, convs)).toFixed(1) + "\tstepsPerConvTextMsgs\t" + (agg.all.msgs / Math.max(1, convs)).toFixed(1));
console.log("rule:timeoutPrefixBlocked\t" + timeoutBlocks);
console.log("rule:markLastLine\tneed " + markNeed + "\tmissing " + markMiss);
