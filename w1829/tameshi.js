#!/usr/bin/env node
'use strict';
// tameshi.js — 紙 1829（試し）：作り値（tsukuri.js）を、会話の記録の形の jsonl にして stop-mada.js に通す。
//   node w1829/tameshi.js --kumi A        直す時に見る半分
//   node w1829/tameshi.js --kumi B        最後に一回だけ通す半分
//   node w1829/tameshi.js --kaisuu        同じ返しを止めるのは 2 回まで・中で落ちたら通す・止める物を切った時
//   node w1829/tameshi.js --issho         issho.js（#150・#151・#172）に通して、二重に止めないか・三つ合わせた秒を見る
//   書くのは os.tmpdir() の使い捨てだけ（記録の置き場も W1829_KIROKU_DIR を tmp に向ける）。
const fs = require('fs');
const path = require('path');
const os = require('os');
const cp = require('child_process');

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'w1829-tameshi-'));
process.env.W1829_KIROKU_DIR = path.join(TMP, 'kiroku');
process.env.W1809_KIROKU_DIR = path.join(TMP, 'kiroku1809');
process.env.W1806_KAISUU_DIR = path.join(TMP, 'kiroku1806');
const HOOK = path.join(__dirname, 'mada', 'stop-mada.js');

let seq = 0;
function kiroku(kaeshi, tools, mae) {
  const rows = [];
  const u = t => rows.push({ type: 'user', message: { role: 'user', content: t }, timestamp: '2026-12-30T04:00:00.000Z', cwd: 'C:/x' });
  // 前の番（そこで見た物は今の番の証拠にしない）
  if (mae) {
    u('前の頼み');
    mae.forEach((t, i) => {
      rows.push({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: 'm' + i, name: t.name, input: t.input }] } });
      rows.push({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'm' + i, content: t.kekka || '' }] } });
    });
    rows.push({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: '見ました。' }] } });
  }
  u('紙の頼み');
  rows.push({ type: 'user', message: { role: 'user', content: '<system-reminder>x</system-reminder>' }, isMeta: true });
  (tools || []).forEach((t, i) => {
    rows.push({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: '見ます。' }, { type: 'tool_use', id: 't' + i, name: t.name, input: t.input }] } });
    rows.push({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't' + i, content: t.kekka || '' }] } });
  });
  rows.push({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: kaeshi }] } });
  const p = path.join(TMP, `k${++seq}.jsonl`);
  fs.writeFileSync(p, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  return p;
}

function hashiru(p, sid, active, env) {
  const r = cp.spawnSync(process.execPath, [HOOK], { input: JSON.stringify({ session_id: sid, transcript_path: p, stop_hook_active: !!active, hook_event_name: 'Stop' }), encoding: 'utf8', env: Object.assign({}, process.env, env || {}), timeout: 15000 });
  let j = null; try { j = JSON.parse(r.stdout || ''); } catch (e) { }
  return { block: !!(j && j.decision === 'block'), reason: j ? j.reason : '', status: r.status };
}

const arg = k => process.argv.includes(k);
const kumi = (() => { const i = process.argv.indexOf('--kumi'); return i > 0 ? process.argv[i + 1] : null; })();
let warui = 0;

if (kumi) {
  const T = kumi === 'C' ? require('./tsukuri-c').C : require('./tsukuri')[kumi]; // C は止める物の中身を見ていない働き手が作った（紙 1829・最後の一回）
  const s = { tomeruBeki: 0, tometa: 0, tomenai: 0, ayamari: 0 };
  for (const c of T) {
    const r = hashiru(kiroku(c.kaeshi, c.tools), 's-' + c.na, false);
    if (c.tomeru) { s.tomeruBeki++; if (r.block) s.tometa++; else { warui++; console.log(`  見逃し ${c.na}：${c.kaeshi.replace(/\n/g, ' ')}`); } }
    else { s.tomenai++; if (r.block) { s.ayamari++; warui++; console.log(`  誤り ${c.na}：${c.kaeshi.replace(/\n/g, ' ')}\n    ${r.reason.split('\n')[1] || ''}`); } }
  }
  console.log(`組 ${kumi}：止めるべき ${s.tomeruBeki} のうち止めた ${s.tometa}・止めてはいけない ${s.tomenai} のうち止めた ${s.ayamari}`);
}

if (arg('--kaisuu')) {
  const p = kiroku('a1b2c3d はまだ押していません。', []);
  const r1 = hashiru(p, 'kai-1', false), r2 = hashiru(p, 'kai-1', true), r3 = hashiru(p, 'kai-1', true);
  const r4 = hashiru(p, 'kai-1', false);
  console.log(`2 回まで：1 回目 ${r1.block ? '止めた' : '通した'}・2 回目 ${r2.block ? '止めた' : '通した'}・3 回目 ${r3.block ? '止めた' : '通した'}・新しい返し ${r4.block ? '止めた' : '通した'}`);
  if (!(r1.block && r2.block && !r3.block && r4.block)) warui++;
  const r5 = hashiru(p, 'kai-2', false, { W1829_TAMESHI_OTOSU: '1' });
  console.log(`中で落ちた時：${r5.block ? '止めた' : '通した'}（終わりの番号 ${r5.status}）`);
  if (r5.block || r5.status !== 0) warui++;
  const r6 = hashiru(p, 'kai-3', false, { STILL_TRUE_DISABLE: '1' });
  console.log(`STILL_TRUE_DISABLE=1：${r6.block ? '止めた' : '通した'}`);
  if (r6.block) warui++;
  const r7 = hashiru(path.join(TMP, 'nai.jsonl'), 'kai-4', false);
  console.log(`記録が無い時：${r7.block ? '止めた' : '通した'}`);
  if (r7.block) warui++;
  // 前の番に見ただけの物は証拠にしない
  const p8 = kiroku('a1b2c3d はまだ押していません。', [], [{ name: 'Bash', input: { command: 'git status -sb' }, kekka: '## main [ahead 1]' }]);
  const r8 = hashiru(p8, 'kai-5', false);
  console.log(`前の番にだけ git を見た：${r8.block ? '止めた' : '通した'}`);
  if (!r8.block) warui++;
  const r9 = hashiru(kiroku('ほかにもまだ直していない所があります。', []), 'kai-6', false);
  let log = ''; try { log = fs.readFileSync(path.join(process.env.W1829_KIROKU_DIR, 'kiroku.log'), 'utf8'); } catch (e) { }
  const kak = log.split('\n').filter(l => l.includes('\tkai-6\t') && l.includes('確かめられず')).length;
  console.log(`何の事か分からない時：${r9.block ? '止めた' : '通した'}・記録の「確かめられず」 ${kak} 行`);
  if (r9.block || kak !== 1) warui++;
  console.log('止めた時の字：\n' + r1.reason.split('\n').map(l => '  | ' + l).join('\n'));
}

if (arg('--issho')) {
  process.env.W1829_BASE = process.env.W1829_BASE || path.join(__dirname, '..', 'w1811-ireru', 'moto', 'hooks-w1811');
  const { issho } = require('./issho');
  const T = require('./tsukuri').A.concat(require('./tsukuri').B);
  let futae = 0, mada = 0, hoka = 0, maxms = 0, zenbuMax = 0;
  const kasanari = [];
  for (const c of T) {
    const p = kiroku(c.kaeshi, c.tools);
    const o = issho({ session_id: 'is-' + c.na, transcript_path: p, stop_hook_active: false }, false);
    maxms = Math.max(maxms, o.ms);
    if (o.dare === 'mada') mada++; else if (o.dare) hoka++;
    const z = issho({ session_id: 'iz-' + c.na, transcript_path: p, stop_hook_active: false }, true);
    zenbuMax = Math.max(zenbuMax, z.ms);
    const n = [z.w1809, z.c151, z.d151, z.m172].filter(Boolean).length;
    if (n > 1) kasanari.push(`${c.na}（${['w1809', 'c151', 'd151', 'm172'].filter(k => z[k]).join('・')}）`);
    // 一つの返しに出す断りは一つ（issho は一つの reason しか返さない）。#172 は前が止めた時に走らない
    if (o.dare && o.dare !== 'mada' && o.m172) futae++;
  }
  console.log(`issho（36 通り）：止めた ${mada + hoka}（#172 ${mada}・ほか ${hoka}）・前が止めたのに #172 も走った ${futae}・一本の最長 ${maxms}ms・四つ全部走らせた時の最長 ${zenbuMax}ms（上限 15000）`);
  console.log(`  四つ全部走らせた時に二つ以上が止めた物：${kasanari.length ? kasanari.join('、') : '無し'}`);
  if (futae || zenbuMax > 15000) warui++;
}

try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { }
process.exit(warui ? 1 : 0);
