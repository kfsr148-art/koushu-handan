// 紙 1808：ireru14.ps1 の手伝い。settings.json の PreToolUse の二つの args だけを kakoi.json の形に替える／替わったのがそこだけかを見る。
//   node ireru14-settings.js make  <settings.json> <kakoi.json> <書き出す先>
//   node ireru14-settings.js check <前の settings.json> <後の settings.json> <kakoi.json>
//   終わりの番号：0＝よい／1＝違う（訳を一行 stderr に）
'use strict';
const fs = require('fs');
const BW = 'C:/Users/kokoa/.claude/hooks-w1166/block-wait.js';
const GG = 'C:/Users/kokoa/.claude/hooks-w1166/grep-gate.js';
function die(m) { process.stderr.write(m + '\n'); process.exit(1); }
function readKakoi(p) {
  const k = JSON.parse(fs.readFileSync(p, 'utf8'));
  const a = k.args_block_wait, b = k.args_grep_gate;
  if (!Array.isArray(a) || !Array.isArray(b) || a[a.length - 1] !== BW || b[b.length - 1] !== GG) die('kakoi.json の形が違う');
  return { [BW]: a, [GG]: b };
}
function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
// PreToolUse の中で args が [道] だけの hook を探す（ちょうど一つずつ）
function findArgs(s, path) {
  const out = [];
  for (const [i, e] of (((s.hooks || {}).PreToolUse) || []).entries())
    for (const [j, h] of ((e && e.hooks) || []).entries())
      if (h && Array.isArray(h.args) && h.args.length === 1 && h.args[0] === path) out.push([i, j]);
  return out;
}
const [, , mode, p1, p2, p3] = process.argv;
if (mode === 'make') {
  const txt = fs.readFileSync(p1, 'utf8');
  if (txt.charCodeAt(0) === 0xFEFF) die('settings.json に BOM がある（考えていない形）');
  const before = JSON.parse(txt);
  const K = readKakoi(p2);
  let out = txt;
  for (const path of [BW, GG]) {
    if (findArgs(before, path).length !== 1) die('settings.json の中に ' + path + ' だけの args がちょうど一つではない');
    const re = new RegExp('"args": \\[(\\r?\\n)([ ]*)"' + esc(path) + '"\\r?\\n([ ]*)\\]', 'g');
    const m = [...out.matchAll(re)];
    if (m.length !== 1) die('settings.json の字の中に ' + path + ' の args の塊がちょうど一つではない（' + m.length + '）');
    const [all, nl, ind, ind2] = m[0];
    const neu = '"args": [' + nl + K[path].map(x => ind + JSON.stringify(x)).join(',' + nl) + nl + ind2 + ']';
    out = out.slice(0, m[0].index) + neu + out.slice(m[0].index + all.length);
  }
  fs.writeFileSync(p3, out, 'utf8');
  process.exit(0);
}
if (mode === 'check') {
  let a, b;
  try { a = JSON.parse(fs.readFileSync(p1, 'utf8')); } catch (e) { die('前の settings.json が JSON として読めない'); }
  try { b = JSON.parse(fs.readFileSync(p2, 'utf8')); } catch (e) { die('後の settings.json が JSON として読めない'); }
  const K = readKakoi(p3);
  const c = JSON.parse(JSON.stringify(b));
  for (const path of [BW, GG]) {
    const f = findArgs(a, path);
    if (f.length !== 1) die('前の settings.json に ' + path + ' の args がちょうど一つではない');
    const [i, j] = f[0];
    const h = (((c.hooks || {}).PreToolUse || [])[i] || { hooks: [] }).hooks[j];
    if (!h || JSON.stringify(h.args) !== JSON.stringify(K[path])) die('後の settings.json の ' + path + ' の args が kakoi.json の形ではない');
    h.args = [path];
  }
  if (JSON.stringify(c) !== JSON.stringify(a)) die('settings.json の args の二つのほかにも変わった所がある');
  process.exit(0);
}
die('使い方：make か check');
