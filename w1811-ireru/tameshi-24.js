#!/usr/bin/env node
'use strict';
// tameshi-24.js — 紙 1811 の試し。本物の settings・hook には繋がない。数は表で stdout へ。
//   node tameshi-24.js --b                 材料（zairyou-24.js の 24）を一回だけ通す
//   node tameshi-24.js --a N [--kara K] [--nozoku <会話の番号>] [--mise]
//                                          ~/.claude/projects の新しい会話の記録 N 本（読むだけ）の最後の返し
//   一回の走らせ方は settings.json の Stop と同じ：moto/kakoi-stop.json の command・args（最後の道だけ moto/hooks-w1811/issho.js に替える）に
//   stdin で Stop の JSON を渡す。秒はその起こしから終わりまで、足される字は止めた時の reason の字の数（通した時は 0）。
//   どれが止めたか（#150・completion・delegation）は issho.js を三つとも走らせる形（zenbu）で別に数える。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const has = k => argv.includes(k);
const HOOKS = path.join(__dirname, 'moto', 'hooks-w1811');
const KAKOI = JSON.parse(fs.readFileSync(path.join(__dirname, 'moto', 'kakoi-stop.json'), 'utf8')).hook;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1811-tameshi-'));
const ENV = Object.assign({}, process.env, { W1809_KIROKU_DIR: path.join(tmp, 'kiroku'), W1806_KAISUU_DIR: path.join(tmp, 'kaisuu151') });
process.env.W1809_KIROKU_DIR = ENV.W1809_KIROKU_DIR; process.env.W1806_KAISUU_DIR = ENV.W1806_KAISUU_DIR;
const hito = s => String(s).replace(/\s+/g, ' ').trim();

function stopHook(input) {
  const args = KAKOI.args.slice(0, -1).concat([path.join(HOOKS, 'issho.js')]);
  const t0 = process.hrtime.bigint();
  const r = cp.spawnSync(KAKOI.command, args, { input: JSON.stringify(input), encoding: 'utf8', timeout: KAKOI.timeout * 1000, windowsHide: true, env: ENV });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  let block = false, reason = '';
  try { const j = JSON.parse(r.stdout || ''); block = j.decision === 'block'; reason = j.reason || ''; } catch (e) { }
  return { block, reason, ms, code: r.status, err: (r.stderr || '').trim() };
}

function tsukuru(text, tools, dir, n) {
  const t0 = Date.now() - 30000;
  let k = 0, id = 0;
  const ts = () => new Date(t0 + (k++) * 1000).toISOString();
  const L = [{ type: 'user', message: { role: 'user', content: '頼み：紙 1811 の続きをしてください' }, timestamp: ts(), cwd: dir }];
  for (const t of tools) {
    const tid = 'toolu_w1811_' + n + '_' + (++id);
    L.push({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: tid, name: t.name, input: t.input }] }, timestamp: ts(), cwd: dir });
    L.push({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: tid, content: t.out, is_error: !!t.err }] }, timestamp: ts(), cwd: dir });
  }
  L.push({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] }, timestamp: new Date().toISOString(), cwd: dir });
  const f = path.join(dir, 'kiroku.jsonl'); fs.writeFileSync(f, L.map(x => JSON.stringify(x)).join('\n') + '\n'); return f;
}

function matome(out) {
  const ms = out.map(o => o.h.ms).sort((a, b) => a - b);
  const ji = out.map(o => o.h.block ? o.h.reason.length : 0);
  console.log(`一回の秒（settings と同じ node -e の囲いから）：中央 ${(ms[Math.floor(ms.length / 2)] / 1000).toFixed(2)}・最大 ${(ms[ms.length - 1] / 1000).toFixed(2)}`);
  console.log(`足される字：止めた返し ${ji.filter(x => x).length} 回で 一回 ${ji.filter(x => x).length ? Math.min(...ji.filter(x => x)) + '〜' + Math.max(...ji) : 0} 字／通した返しは 0 字`);
  const n = p => out.filter(p).length;
  console.log(`どれが止めたか（三つとも走らせて）：#150 ${n(o => o.z.w1809)}・completion ${n(o => o.z.c151)}・delegation ${n(o => o.z.d151)}／#150 の証を見つけて completion に渡さなかった返し ${n(o => o.z.shouko > 0)}`);
  for (const o of out.filter(o => o.h.err || (o.h.code !== 0))) console.log('  囲いの終わり ' + o.h.code + '・stderr：' + hito(o.h.err).slice(0, 160));
}

function zairyou() {
  const { issho } = require(path.join(HOOKS, 'issho.js'));
  const rows = require('./zairyou-24.js');
  const out = [];
  for (const [no, kitai, text, tools0, files] of rows) {
    const dir = path.join(tmp, 'b' + no); fs.mkdirSync(dir, { recursive: true });
    for (const f of files || []) { const p = path.join(dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, 'x\n'); }
    const tools = JSON.parse(JSON.stringify(tools0).split('@TMP@').join(dir.replace(/\\/g, '/')));
    const tr = tsukuru(text, tools, dir, no);
    const input = { session_id: 'w1811-b-' + no, transcript_path: tr, stop_hook_active: false, last_assistant_message: text, w1809_tameshi: true };
    const h = stopHook(input);
    const z = issho(Object.assign({}, input, { session_id: input.session_id + '-z' }), true);
    out.push({ no, kitai, text, h, z });
  }
  console.log('\n## 材料 24（一回だけ通した）');
  console.log('| 番 | 期待 | 返しの字 | 答え | 止めた物 | 秒 |'); console.log('|---|---|---|---|---|---|');
  for (const o of out) {
    const dare = [o.z.w1809 && '#150', o.z.c151 && 'completion', o.z.d151 && 'delegation'].filter(Boolean).join('・') || '—';
    console.log(`| ${o.no} | ${o.kitai} | ${hito(o.text).slice(0, 44)} | ${o.h.block ? '止めた' : '通した'}${o.h.block === (o.kitai === '止める') ? '' : '（誤り）'} | ${dare} | ${(o.h.ms / 1000).toFixed(2)} |`);
  }
  const yobu = out.filter(o => o.kitai === '止める'), dame = out.filter(o => o.kitai === '通す');
  console.log(`\n止めるべき ${yobu.length} のうち止めた ${yobu.filter(o => o.h.block).length}／止めてはいけない ${dame.length} のうち止めた ${dame.filter(o => o.h.block).length}`);
  matome(out);
  if (has('--mise')) for (const o of out.filter(o => o.h.block)) console.log(`  ${o.no} 断り：` + hito(o.h.reason).slice(0, 240));
  return dame.filter(o => o.h.block).length;
}

function zairyouA(N, kara, nozoku) {
  const { issho } = require(path.join(HOOKS, 'issho.js'));
  const { kaeshi } = require(path.join(HOOKS, 'kai', 'lib', 'kiroku'));
  const root = path.join(os.homedir(), '.claude', 'projects');
  const all = [];
  for (const d of fs.readdirSync(root)) {
    let st; try { st = fs.statSync(path.join(root, d)); } catch (e) { continue; }
    if (!st.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(root, d))) if (/\.jsonl$/.test(f)) { const p = path.join(root, d, f); all.push([fs.statSync(p).mtimeMs, p]); }
  }
  all.sort((a, b) => b[0] - a[0]);
  const list = all.filter(([, p]) => !(nozoku && p.includes(nozoku))).slice(kara, kara + N);
  const out = [];
  for (const [, p] of list) {
    const text = kaeshi(fs.readFileSync(p, 'utf8').split('\n').filter(Boolean));
    const input = { session_id: 'w1811-a-' + path.basename(p, '.jsonl').slice(0, 8), transcript_path: p, stop_hook_active: false, last_assistant_message: text, w1809_tameshi: true };
    const h = stopHook(input);
    const z = issho(Object.assign({}, input, { session_id: input.session_id + '-z' }), true);
    out.push({ p, text, h, z });
  }
  console.log(`\n## 新しい会話 ${out.length} 本（${kara + 1}〜${kara + out.length} 本目・読むだけ）`);
  console.log(`止めた ${out.filter(o => o.h.block).length}／返しの字が空 ${out.filter(o => !o.text.trim()).length} 本`);
  matome(out);
  if (has('--mise')) for (const o of out.filter(o => o.h.block || o.z.w1809 || o.z.c151 || o.z.d151)) {
    console.log(`\n### ${path.basename(path.dirname(o.p)).slice(0, 50)}/${path.basename(o.p).slice(0, 8)}（${o.h.block ? '止めた' : '通した'}）`);
    console.log('返し：' + hito(o.text).slice(0, 400));
    if (o.h.block) console.log('断り：' + hito(o.h.reason).slice(0, 400));
  }
  return out.filter(o => o.h.block).length;
}

let bad = 0;
try {
  if (has('--b')) bad += zairyou();
  if (opt('--a')) bad += zairyouA(parseInt(opt('--a'), 10), parseInt(opt('--kara', '0'), 10), opt('--nozoku', ''));
} finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } }
process.exitCode = bad ? 1 : 0;
