#!/usr/bin/env node
// atsume.js — 紙 1873：この機の会話の記録から、手番の終わりの返事を集めて数える（中身は画面に出さない）。
//   node atsume.js [<秒の上限・既定 20>]
//   新しい記録から順に読み、手番の終わりの返事（次の本人の言葉の前の最後の字の返事）を集める。
//   本物の秘密の一覧（~/.claude の secret-gate.js の決まりそのまま）で、一行ずつ見た時に何か在る物（＝値の在る物）を外し、
//   残りから等間隔に 200 本を選んで os.tmpdir()/w1873/henji-200.json に置く（置き場の外。commit しない）。
//   node atsume.js <秒> kaku … 書く手（Write・Edit・MultiEdit・NotebookEdit・Bash・PowerShell）の字を同じ見分けに当て、止める数を種類ごとに数える。
//   画面に出すのは数と種類の名だけ。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const { loadGate, scan } = require('./himitsu-henji.js');
const LIMIT = (+process.argv[2] || 20) * 1000, T0 = Date.now();
const PROJ = path.join(os.homedir(), '.claude', 'projects');
const OUT = path.join(os.tmpdir(), 'w1873');
const since = Date.now() - 7 * 864e5;

const files = [];
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name.endsWith('.jsonl')) { const m = fs.statSync(f).mtimeMs; if (m > since) files.push({ f, m }); } } };
walk(PROJ); files.sort((a, b) => b.m - a.m);

const g = loadGate('C:/Users/kokoa/.claude/secret-gate.js', 'C:/Users/kokoa/.claude');
const words = g.readWords();
const C = { 記録: 0, 返事: 0, 値在り: 0, 割れだけで当たる: 0, 種類: {} };
const clean = [];
const KAKU = process.argv[3] === 'kaku', K = { 書く手: 0, 止める: 0, 割れだけ: 0, 種類: {}, 道具: {} };
const kakuText = (n, x) => n === 'Write' ? x.content : n === 'Edit' ? x.new_string : n === 'MultiEdit' ? (x.edits || []).map(e => e.new_string).join('\n') : n === 'NotebookEdit' ? x.new_source : (n === 'Bash' || n === 'PowerShell') ? x.command : null;
for (const { f } of files) {
  if (Date.now() - T0 > LIMIT) break;
  let txt; try { txt = fs.readFileSync(f, 'utf8'); } catch (e) { continue; }
  C.記録++;
  let last = null;
  const take = () => { if (last && last.length >= 30) { C.返事++;
    const single = last.split(/\r?\n/).some(l => g.checkLine(l, words).length);
    if (single) { C.値在り++; for (const h of scan(last, g, words)) for (const k of h.kinds) C.種類[k] = (C.種類[k] || 0) + 1; }
    else { if (scan(last, g, words).length) C.割れだけで当たる++; else clean.push(last); } }
    last = null; };
  for (const l of txt.split('\n')) {
    if (!l) continue; let o; try { o = JSON.parse(l); } catch (e) { continue; }
    if (o.type === 'user' && o.message && (typeof o.message.content === 'string' || (Array.isArray(o.message.content) && o.message.content.some(x => x.type === 'text')))) take();
    const c = o.type === 'assistant' && o.message && o.message.content;
    if (KAKU && Array.isArray(c)) for (const b of c) if (b.type === 'tool_use' && b.input) { const t = kakuText(b.name, b.input); if (typeof t !== 'string') continue; K.書く手++;
      const h = scan(t, g, words); if (h.length) { K.止める++; K.道具[b.name] = (K.道具[b.name] || 0) + 1; if (h.every(x => x.split)) K.割れだけ++; for (const x of h) for (const k of x.kinds) K.種類[k] = (K.種類[k] || 0) + 1; } }
    if (Array.isArray(c)) { const t = c.filter(x => x.type === 'text').map(x => x.text).join('\n'); if (t) last = t; }
  }
  take();
}
if (KAKU) { console.log(JSON.stringify(Object.assign(K, { 記録: C.記録 + '/' + files.length, 秒: ((Date.now() - T0) / 1000).toFixed(1) }))); process.exit(0); }
const pick = []; const step = clean.length / 200;
for (let i = 0; i < 200 && clean.length >= 200; i++) pick.push(clean[Math.floor(i * step)]);
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'henji-200.json'), JSON.stringify(pick));
console.log(JSON.stringify(Object.assign(C, { 値の無い返事: clean.length, 選んだ: pick.length, 秘密の字の数: words.length, 秒: ((Date.now() - T0) / 1000).toFixed(1), 読んだ記録の数_7日の内: C.記録 + '/' + files.length })));
