#!/usr/bin/env node
'use strict';
// issho.js — 紙 1809（する事 6）：この写し（w1809/kai）と #151 の直した写し（w1806/151/kai）を同じ返しの終わりで一緒に走らせる包み。
//   順：① w1809（書いた・押したの証。node の中で速い）→ 止めたらそこで終わり（#151 は走らせない）
//       ② ①が通した時だけ #151 の completion-hook.py → 止めたら終わり
//       ③ ②も通した時だけ #151 の test-delegation-detector.py
//   一つの返しにつき出す断りは一つだけ（同じ返しを二重に止めない）。数（2 回まで）はそれぞれの写しが持つ（w1809 は W1809_KIROKU_DIR、#151 は W1806_KAISUU_DIR）。
//   #151 の写しは記録を {role, content} の行で読むので、平らにした写しを tmp に作って渡す（w1806/README.md の「形が違う」所）。本物の記録は読むだけ。
//   本物の settings には繋いでいない。stdin に Stop の JSON。止める時だけ {"decision":"block","reason":…} を出す。中で落ちたら通す。
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');
const { kimeru } = require('./kai/hooks/stop');

const K151 = process.env.W1809_151_DIR || path.join(__dirname, '..', 'w1806', '151', 'kai');
const PY = process.platform === 'win32' ? 'python' : 'python3';

function taira(transcriptPath, tmp) {
  const rows = [];
  for (const line of fs.readFileSync(transcriptPath, 'utf8').split('\n')) {
    try { const j = JSON.parse(line); if (j && j.message && j.message.role) rows.push(JSON.stringify({ role: j.message.role, content: j.message.content })); } catch (e) { }
  }
  const f = path.join(tmp, 'flat.jsonl'); fs.writeFileSync(f, rows.join('\n')); return f;
}

function py151(hook, input, flat, kara) {
  const r = cp.spawnSync(PY, ['-I', '-B', path.join(K151, hook)], { input: JSON.stringify(Object.assign({}, input, { transcript_path: flat, cwd: kara })), cwd: kara, encoding: 'utf8', timeout: 10000, windowsHide: true });
  try { const j = JSON.parse(r.stdout || ''); if (j.decision === 'block') return j.reason || 'block'; } catch (e) { }
  return '';
}

// { dare: 'w1809'|'completion'|'delegation'|'', reason, w1809, c151, d151 }  zenbu=true なら三つとも走らせて重なりを数える（試しの台本だけ）
function issho(input, zenbu) {
  const out = { dare: '', reason: '', w1809: false, c151: false, d151: false };
  let k;
  try { k = kimeru(input); } catch (e) { k = { action: 'allow' }; }
  out.w1809 = k.action === 'block';
  if (out.w1809) { out.dare = 'w1809'; out.reason = k.reason; if (!zenbu) return out; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1809-issho-'));
  try {
    const kara = path.join(tmp, 'kara'); fs.mkdirSync(kara);
    const flat = taira(String(input.transcript_path || ''), tmp);
    const c = py151('completion-hook.py', input, flat, kara);
    out.c151 = !!c;
    if (c && !out.dare) { out.dare = 'completion'; out.reason = c; if (!zenbu) return out; }
    const d = py151('test-delegation-detector.py', input, flat, kara);
    out.d151 = !!d;
    if (d && !out.dare) { out.dare = 'delegation'; out.reason = d; }
  } catch (e) { } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } }
  return out;
}

module.exports = { issho };

if (require.main === module) {
  let raw = '';
  process.stdin.on('data', d => raw += d);
  process.stdin.on('end', () => {
    try {
      const o = issho(JSON.parse(raw), false);
      if (o.dare) console.log(JSON.stringify({ decision: 'block', reason: o.reason }));
    } catch (e) { }
    process.exit(0);
  });
}
