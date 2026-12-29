'use strict';
// kaisuu.js — 紙 1809（する事 4・5）：同じ返しを止めるのは 2 回まで。3 回目は通して記録に残す。確かめられず・中で落ちた訳も記録に一行。
//   元の horkos（audit.js:221〜240 stopDecision）は max_retries（3）回目で HANDOFF.md を書いて通す。数は ~/.horkos/sessions/<id>/state.json。
//   ここは置き場を環境の W1809_KIROKU_DIR（無ければ os.tmpdir()/w1809-kiroku）に替え、HANDOFF.md と stats.json は作らない。
//   「同じ返し」＝ stop_hook_active が真（前の終わりを止められて続けている）の間（w1806/151/kai/kaisuu.py と同じ決め）。偽なら数は 0 から。
//   読めない・書けない時は数を 0 と見る。
const fs = require('fs');
const path = require('path');
const os = require('os');

const MADE = 2;
const oki = () => process.env.W1809_KIROKU_DIR || path.join(os.tmpdir(), 'w1809-kiroku');
const sid = inp => String((inp && inp.session_id) || 'nashi').replace(/[^A-Za-z0-9_\-]/g, '_').slice(0, 80);
const michi = inp => path.join(oki(), sid(inp) + '.kaisuu.txt');

function mae(inp) {
  if (!inp || !inp.stop_hook_active) return 0;
  try { return parseInt(fs.readFileSync(michi(inp), 'utf8').trim() || '0', 10) || 0; } catch (e) { return 0; }
}
function kaku(inp, n) {
  try { fs.mkdirSync(oki(), { recursive: true }); fs.writeFileSync(michi(inp), String(n), 'utf8'); } catch (e) { }
}
const toki = () => { const d = new Date(); const z = n => String(n).padStart(2, '0'); return `${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
function ichigyou(inp, shu, naka) {
  try {
    fs.mkdirSync(oki(), { recursive: true });
    fs.appendFileSync(path.join(oki(), 'kiroku.log'), [toki(), shu, sid(inp), String(naka).replace(/\s+/g, ' ').slice(0, 300)].join('\t') + '\n', 'utf8');
  } catch (e) { }
}

module.exports = { MADE, mae, kaku, ichigyou, oki };
