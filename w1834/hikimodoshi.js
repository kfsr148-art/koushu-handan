// 紙 1834（案 #288）：長く回すと薄れる決めを、道具の後に一言だけ引き戻す PostToolUse の hook（写しで試す物）。
// 差し込む時：一つの会話で道具の 1 回目、その後 N 回ごと、下請け（Agent/Task）が返った直後は毎回。
// 中で落ちた時・読めない入力の時は何も差し込まずに通す（いつも exit 0）。
// 本物の settings.json には入れていない。試しは --settings で写しの家だけに載せる。
"use strict";
const N = Number(process.env.HIKIMODOSHI_N || 8);
const TEXT = "途中の一言も終わりの返しも日本語で書く。遅くなりうる命令は頭に timeout。MARK は最後の一行。";

function main(raw) {
  const fs = require("fs"), path = require("path"), os = require("os");
  const ev = JSON.parse(raw);
  const sid = String(ev.session_id || "x").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64) || "x";
  const f = path.join(os.tmpdir(), "hikimodoshi-" + sid + ".txt");
  let n = 0;
  try { n = Number(fs.readFileSync(f, "utf8")) || 0; } catch (e) { /* 初めて */ }
  n++;
  try { fs.writeFileSync(f, String(n)); } catch (e) { /* 数えられなくても通す */ }
  const agent = /^(Agent|Task)$/.test(String(ev.tool_name || ""));
  if (!agent && (n - 1) % N !== 0) return "";
  return JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: TEXT } });
}

if (require.main === module) {
  let buf = "";
  const LOG = process.env.HIKIMODOSHI_LOG; // 試しの時だけ：刻と出した字の長さを控える
  const t0 = Date.now();
  let ended = false;
  const done = () => {
    if (ended) return; ended = true;
    let out = "";
    try { out = main(buf); } catch (e) { out = ""; }
    if (LOG) { try { require("fs").appendFileSync(LOG, [new Date().toISOString(), Date.now() - t0, buf.length, out.length].join("\t") + "\n"); } catch (e) { /* 控えなくても通す */ } }
    if (out) process.stdout.write(out, () => process.exit(0)); else process.exit(0);
  };
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", d => { buf += d; });
  process.stdin.on("end", done);
  process.stdin.on("error", done);
  setTimeout(done, 3000); // 入力が閉じなくても 3 秒で通す
} else {
  module.exports = { main, TEXT, N };
}
