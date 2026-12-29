// 紙 1834 試し：claude -p の stream-json（有り・無し）から、日本語でない行の数・道具の数・終わったかを数える。
// 使い方：node w1834/hikaku.js <stream-json の道>...   出すのは数だけ。
"use strict";
const fs = require("fs");
const { classify, textLines } = require("./kazoe.js");
for (const f of process.argv.slice(2)) {
  let lines = 0, bad = 0, tools = 0, injected = 0, done = "no", dur = "";
  for (const l of fs.readFileSync(f, "utf8").split("\n")) {
    let o; try { o = JSON.parse(l); } catch (e) { continue; }
    if (o.type === "result") { done = o.subtype || "yes"; dur = o.duration_ms; }
    if (o.type === "system" && /hook/i.test(o.subtype || "") && /PostToolUse/.test(JSON.stringify(o))) injected++;
    const c = o.message && o.message.content;
    if (o.type !== "assistant" || !Array.isArray(c)) continue;
    for (const x of c) {
      if (x.type === "tool_use") tools++;
      if (x.type !== "text") continue;
      for (const t of textLines(x.text)) { lines++; if (classify(t)) bad++; }
    }
  }
  console.log([f.split(/[\\/]/).pop(), "lines=" + lines, "nonJa=" + bad, "tools=" + tools, "hookEv=" + injected, "result=" + done, "ms=" + dur].join("\t"));
}
