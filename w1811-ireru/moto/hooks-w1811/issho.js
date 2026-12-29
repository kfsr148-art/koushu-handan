#!/usr/bin/env node
'use strict';
// issho.js — 紙 1811（w1809/issho.js の写しを直した物）：#150 の写し（kai/）と #151 の写し（151/）を同じ返しの終わりで一緒に走らせる包み。
//   ~/.claude/hooks-w1811/ に置き、settings.json の Stop から一つだけ呼ぶ（ireru15.ps1）。
//   順：① #150（kai/hooks/stop.js の kimeru：書いた・押したの証）→ 止めたらそこで終わり
//       ② ①が通した時だけ #151 の completion-hook.py。ただし ①が「書いた・押した」の証を一つでも見つけた返しは渡さない（紙 1811 の先に直す所 1）
//       ③ ②も通した時だけ #151 の test-delegation-detector.py（紙 1809 の写しのまま）
//   一つの返しにつき出す断りは一つだけ。数（2 回まで）はそれぞれの写しが持つ（#150 は W1809_KIROKU_DIR、#151 は W1806_KAISUU_DIR）。
//   時間：全部で JIKAN ミリ秒まで（既定 12000・settings の上限 15 秒の手前）。足りなくなった物は走らせずに通す。中で落ちたら通す。
//   #151 の写しは記録を {role, content} の行で読むので、平らにした写しを tmp に作って渡す（本物の記録は読むだけ）。
//   stdin に Stop の JSON。止める時だけ {"decision":"block","reason":…} を出す。
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');
const { kimeru } = require('./kai/hooks/stop');

const K151 = process.env.W1811_151_DIR || path.join(__dirname, '151');
const PY = process.platform === 'win32' ? 'python' : 'python3';
const JIKAN = Number(process.env.W1811_JIKAN_MS) || 12000;

function taira(transcriptPath, tmp) {
  const rows = [];
  for (const line of fs.readFileSync(transcriptPath, 'utf8').split('\n')) {
    try { const j = JSON.parse(line); if (j && j.message && j.message.role) rows.push(JSON.stringify({ role: j.message.role, content: j.message.content })); } catch (e) { }
  }
  const f = path.join(tmp, 'flat.jsonl'); fs.writeFileSync(f, rows.join('\n')); return f;
}

function py151(hook, input, flat, kara, ms) {
  if (ms < 800) return '';
  const r = cp.spawnSync(PY, ['-I', '-B', path.join(K151, hook)], { input: JSON.stringify(Object.assign({}, input, { transcript_path: flat, cwd: kara })), cwd: kara, encoding: 'utf8', timeout: ms, windowsHide: true });
  try { const j = JSON.parse(r.stdout || ''); if (j.decision === 'block') return j.reason || 'block'; } catch (e) { }
  return '';
}

// { dare: 'w1809'|'completion'|'delegation'|'', reason, w1809, shouko, c151, d151 }  zenbu=true なら三つとも走らせて重なりを数える（試しの台本だけ）
function issho(input, zenbu) {
  const t0 = Date.now();
  const nokori = () => JIKAN - (Date.now() - t0);
  const out = { dare: '', reason: '', w1809: false, shouko: 0, c151: false, d151: false };
  let k;
  try { k = kimeru(input); } catch (e) { k = { action: 'allow' }; }
  out.w1809 = k.action === 'block';
  out.shouko = (k.r && Array.isArray(k.r.ok)) ? k.r.ok.length : 0;
  if (out.w1809) { out.dare = 'w1809'; out.reason = k.reason; if (!zenbu) return out; }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1811-issho-'));
  try {
    const kara = path.join(tmp, 'kara'); fs.mkdirSync(kara);
    const flat = taira(String(input.transcript_path || ''), tmp);
    // 紙 1811：#150 が書いた・押したの証を見つけた返しは completion に渡さない
    const c = out.shouko > 0 ? '' : py151('completion-hook.py', input, flat, kara, Math.min(6000, nokori() - 300));
    out.c151 = !!c;
    if (c && !out.dare) { out.dare = 'completion'; out.reason = c; if (!zenbu) return out; }
    const d = py151('test-delegation-detector.py', input, flat, kara, Math.min(6000, nokori() - 300));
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
