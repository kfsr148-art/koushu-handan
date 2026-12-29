// kiroku-ate.js — 紙 1828：会話の記録（~/.claude/projects/**/*.jsonl・読むだけ）から Bash／PowerShell の命令を拾い、kan-no-shiri.js の check() に当てる。
//   使い方：node w1828/kiroku-ate.js <出し先の道（公開の置き場の外）> [日数=7] [ファイル数の上限=400]
//   出し先には止めた命令の中身を書く（読んで見分ける用・公開の置き場へは入れない）。標準出力には数だけ。
//   止めた物は、見張りの写し（block-wait.js を出し先の隣へ写した物）にも当て、二重に断るかを見る（本物の見張りの記録を汚さない）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { spawnSync } = require('child_process');
const K = require(path.join(__dirname, 'kan-no-shiri.js'));
const out = process.argv[2];
if (!out) { console.error('出し先の道を一つ'); process.exit(1); }
const days = Number(process.argv[3] || 7), maxFiles = Number(process.argv[4] || 400);
const root = path.join(os.homedir(), '.claude', 'projects');
const since = Date.now() - days * 864e5;
const files = [];
for (const d of fs.readdirSync(root)) {
  const dd = path.join(root, d); let st; try { st = fs.statSync(dd); } catch (e) { continue; }
  if (!st.isDirectory()) continue;
  for (const f of fs.readdirSync(dd)) {
    if (!f.endsWith('.jsonl')) continue;
    const p = path.join(dd, f); try { const s = fs.statSync(p); if (s.mtimeMs >= since) files.push([s.mtimeMs, p]); } catch (e) { }
  }
}
files.sort((a, b) => b[0] - a[0]);
const seen = new Set(); const cmds = []; const res = new Map();
for (const [, p] of files.slice(0, maxFiles)) {
  let txt; try { txt = fs.readFileSync(p, 'utf8'); } catch (e) { continue; }
  for (const ln of txt.split('\n')) {
    if (!ln.includes('"tool_use"') && !ln.includes('"tool_result"')) continue;
    let j; try { j = JSON.parse(ln); } catch (e) { continue; }
    const content = j && j.message && j.message.content; if (!Array.isArray(content)) continue;
    for (const c of content) {
      if (c && c.type === 'tool_result' && c.tool_use_id) { const v = Array.isArray(c.content) ? c.content.map(x => x && x.text || '').join('\n') : String(c.content || ''); res.set(c.tool_use_id, v.slice(0, 900)); continue; }
      if (!c || c.type !== 'tool_use' || (c.name !== 'Bash' && c.name !== 'PowerShell')) continue;
      const cmd = c.input && c.input.command; if (typeof cmd !== 'string' || !cmd) continue;
      const key = c.name + '\0' + cmd; if (seen.has(key)) continue; seen.add(key);
      cmds.push({ tool: c.name, cmd, id: c.id, to: Number(c.input.timeout) || 0 });
    }
  }
}
// 見張りの写し
const bwDir = path.join(path.dirname(path.resolve(out)), 'bw-utsushi');
fs.mkdirSync(bwDir, { recursive: true });
const H = path.join(os.homedir(), '.claude', 'hooks-w1166');
for (const f of ['block-wait.js', 'mae-timeout.js', 'heavy-local.js']) { try { fs.copyFileSync(path.join(H, f), path.join(bwDir, f)); } catch (e) { } }
let n = { all: cmds.length, bash: 0, ps: 0, stop: 0, err: 0, both: 0 }; const hits = []; const t0 = process.hrtime.bigint();
for (const c of cmds) {
  if (c.tool === 'Bash') n.bash++; else n.ps++;
  let r = null; try { r = K.check(c.cmd, c.tool); } catch (e) { n.err++; continue; }
  if (r) hits.push({ c, r });
}
const perMs = Number(process.hrtime.bigint() - t0) / 1e6 / Math.max(1, cmds.length);
for (const h of hits) {
  n.stop++;
  const b = spawnSync(process.execPath, [path.join(bwDir, 'block-wait.js')], { input: JSON.stringify({ tool_name: h.c.tool, tool_input: { command: h.c.cmd, timeout: h.c.to } }), encoding: 'utf8' });
  h.bw = b.status === 2 ? (b.stderr.split('\n')[0].slice(0, 120)) : '';
  if (h.bw) n.both++;
}
fs.writeFileSync(out, hits.map((h, i) => `=== ${i + 1} ${h.c.tool} rule=${h.r.rule} sw=${h.r.sw} act=${h.r.act}\n見張りも断る: ${h.bw || 'いいえ'}\n${h.c.cmd}\n--- 返り（頭 900 字）\n${res.get(h.c.id) || '(無し)'}\n`).join('\n'));
console.log(JSON.stringify({ files: Math.min(files.length, maxFiles), days, ...n, checkMsPerCmd: Number(perMs.toFixed(4)) }));
