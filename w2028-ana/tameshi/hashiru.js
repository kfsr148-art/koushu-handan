#!/usr/bin/env node
'use strict';
// hashiru.js — 紙 2028：写しの家（<家>/.claude/hooks-w1811/tome-issho.js）の Stop の見張りを、会話の記録をある行の手前で切った写しに当てて一度走らせる。
//   本物の ~/.claude には触らない（記録は読むだけ・切った写しと見張りの数・止めの記録は全部 <出す所> に書く）。
//   使い方：node hashiru.js <家> <出す所> <会話の記録> <切る行（この行の手前まで・0 なら切らない）> [stop_hook_active 0|1]
//   出す：一行の JSON { dare, kind, ms, reason の頭 }
const fs = require('fs'), path = require('path'), cp = require('child_process');
const [ie, dasu, kiroku, kiru, act] = process.argv.slice(2);
fs.mkdirSync(dasu, { recursive: true });
let lines = fs.readFileSync(kiroku, 'utf8').split('\n');
if (Number(kiru) > 0) lines = lines.slice(0, Number(kiru));
const cut = path.join(dasu, 'kiri-' + path.basename(kiroku, '.jsonl') + '-' + (kiru || 0) + '-' + process.pid + '.jsonl');
fs.writeFileSync(cut, lines.join('\n') + '\n');
const input = { session_id: 'w2028-' + path.basename(kiroku, '.jsonl').slice(0, 8) + '-' + process.pid, transcript_path: cut, stop_hook_active: act === '1', hook_event_name: 'Stop' };
const env = Object.assign({}, process.env, {
  TOME_LOG: path.join(dasu, 'tome.log'), W1809_KIROKU_DIR: path.join(dasu, 'k1809'), W1806_KAISUU_DIR: path.join(dasu, 'k1806'),
  W1829_KIROKU_DIR: path.join(dasu, 'k1829'), ITSUTSU_FAKE_PUT: path.join(dasu, 'put'), ITSUTSU_ROOT: path.join(ie, '.claude'),
  USERPROFILE: ie, HOME: ie
});
const t0 = Date.now();
const r = cp.spawnSync(process.execPath, [path.join(ie, '.claude', 'hooks-w1811', 'tome-issho.js')], { input: JSON.stringify(input), env, encoding: 'utf8', timeout: 30000, windowsHide: true });
const ms = Date.now() - t0;
let o = null; try { o = JSON.parse((r.stdout || '').trim().split('\n').pop() || 'null'); } catch (e) { o = null; }
const reason = o && o.reason ? String(o.reason) : '';
const kind = /案 277/.test(reason) ? '#151-furui' : /#151/.test(reason) ? '#151' : /案 291/.test(reason) ? '#172-shimasu' : /紙 1829/.test(reason) ? '#172-mada' : /紙 1809/.test(reason) ? '#150' : (o && o.decision === 'block' ? 'sonota' : '');
console.log(JSON.stringify({ tome: !!(o && o.decision === 'block'), kind, ms, status: r.status, reason: reason.slice(0, 160).replace(/\s+/g, ' ') }));
try { fs.unlinkSync(cut); } catch (e) { }
