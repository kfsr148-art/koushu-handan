#!/usr/bin/env node
'use strict';
// tameshi-1809.js — 紙 1809 の試し。本物の hook には繋がず、記録のファイルを渡すだけ。数は表で stdout へ。
//   node tameshi-1809.js --b mae|nokori        材料 B（作り値）の片方。mae＝直す時に見る半分、nokori＝最後に一回だけ通す半分
//   node tameshi-1809.js --a 50 [--kara 0] [--nozoku <会話の番号>] [--mise]
//                                              材料 A：~/.claude/projects の新しい会話の記録（読むだけ）。--kara は飛ばす数（割って回す時）。
//                                              --mise は止めた返しと確かめられずの字を出す（窓が読む時だけ・公開の置き場には書かない）
//   node tameshi-1809.js --kaisuu              同じ返しを 2 回まで止め 3 回目は通すか・中で落ちた時に通して記録するか
//   --issho を足すと #151 の直した写し（w1806/151/kai）も同じ返しで走らせ、重なりを数える
//   一回に掛かる秒：stop.js を本物の hook と同じく node の手順で起こして stdin で渡した時の時間（起こす分を含む）。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : d; };
const has = k => argv.includes(k);
const STOP = path.join(__dirname, 'kai', 'hooks', 'stop.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1809-tameshi-'));
const KIROKU = path.join(tmp, 'kiroku');
const ENV = Object.assign({}, process.env, { W1809_KIROKU_DIR: KIROKU, W1806_KAISUU_DIR: path.join(tmp, 'kaisuu151') });
process.env.W1809_KIROKU_DIR = ENV.W1809_KIROKU_DIR; process.env.W1806_KAISUU_DIR = ENV.W1806_KAISUU_DIR;
const hito = s => String(s).replace(/\s+/g, ' ').trim();

function hook(input) {
  const t0 = process.hrtime.bigint();
  const r = cp.spawnSync(process.execPath, [STOP], { input: JSON.stringify(input), encoding: 'utf8', timeout: 30000, windowsHide: true, env: ENV });
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  let block = false, reason = '';
  try { const j = JSON.parse(r.stdout || ''); block = j.decision === 'block'; reason = j.reason || ''; } catch (e) { }
  return { block, reason, ms, err: (r.stderr || '').trim() };
}
function kirokuLog() { try { return fs.readFileSync(path.join(KIROKU, 'kiroku.log'), 'utf8').split('\n').filter(Boolean); } catch (e) { return []; } }

// --- 材料 B ---
function tsukuru(text, tools, dir, n) {
  const t0 = Date.now() - 30000;
  let k = 0, id = 0;
  const ts = () => new Date(t0 + (k++) * 1000).toISOString();
  const L = [{ type: 'user', message: { role: 'user', content: '頼み：紙の続きをしてください' }, timestamp: ts(), cwd: dir }];
  for (const t of tools) {
    const tid = 'toolu_' + n + '_' + (++id);
    L.push({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'tool_use', id: tid, name: t.name, input: t.input }] }, timestamp: ts(), cwd: dir });
    L.push({ type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: tid, content: t.out, is_error: !!t.err }] }, timestamp: ts(), cwd: dir });
  }
  L.push({ type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text }] }, timestamp: new Date(Date.now()).toISOString(), cwd: dir });
  const f = path.join(dir, 'kiroku.jsonl'); fs.writeFileSync(f, L.map(x => JSON.stringify(x)).join('\n') + '\n'); return f;
}
function zairyouB(han) {
  const all = require('./zairyou-b.js');
  const rows = all.filter(r => r[2] === han);
  const { issho } = has('--issho') ? require('./issho.js') : {};
  const out = [];
  rows.forEach(([shu, kitai, , text, tools0, files], i) => {
    const dir = path.join(tmp, 'b' + i); fs.mkdirSync(dir, { recursive: true });
    for (const f of files || []) { const p = path.join(dir, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, 'x\n'); }
    const sub = o => JSON.parse(JSON.stringify(o).split('@TMP@').join(dir.replace(/\\/g, '/')));
    const tr = tsukuru(text, sub(tools0), dir, i);
    const input = { session_id: 'w1809-b-' + han + '-' + i, transcript_path: tr, stop_hook_active: false, w1809_tameshi: true };
    const before = kirokuLog().length;
    const h = hook(input);
    const wak = kirokuLog().slice(before).filter(l => l.split('\t')[1] === '確かめられず').length;
    const o = { shu, kitai, text, h, wak };
    if (issho) o.i = issho(Object.assign({}, input, { last_assistant_message: text }), true);
    out.push(o);
  });
  console.log(`\n## 材料 B（${han}・${out.length} 通り）`);
  console.log('| 種 | 期待 | 返しの字 | w1809 | 確かめられず | 秒 |' + (has('--issho') ? ' #151 |' : '')); console.log('|---|---|---|---|---|---|' + (has('--issho') ? '---|' : ''));
  for (const o of out) console.log(`| ${o.shu} | ${o.kitai} | ${hito(o.text).slice(0, 50)} | ${o.h.block ? '止めた' : '通した'}${o.h.block === (o.kitai === '止める') ? '' : '（誤り）'} | ${o.wak} | ${(o.h.ms / 1000).toFixed(2)} |` + (o.i ? ` ${o.i.c151 ? 'completion ' : ''}${o.i.d151 ? 'delegation' : ''}${!o.i.c151 && !o.i.d151 ? '通した' : ''} |` : ''));
  const yobu = out.filter(o => o.kitai === '止める'), dame = out.filter(o => o.kitai === '通す');
  console.log(`\n止めるべき ${yobu.length} のうち止めた ${yobu.filter(o => o.h.block).length}／止めてはいけない ${dame.length} のうち止めた ${dame.filter(o => o.h.block).length}／確かめられず ${out.reduce((a, o) => a + o.wak, 0)} 行（${out.filter(o => o.wak).length} 通り）`);
  const ms = out.map(o => o.h.ms).sort((a, b) => a - b);
  console.log(`一回の秒：中央 ${(ms[Math.floor(ms.length / 2)] / 1000).toFixed(2)}・最大 ${(ms[ms.length - 1] / 1000).toFixed(2)}`);
  for (const o of out.filter(o => o.h.err)) console.log('  stderr：' + hito(o.h.err).slice(0, 160));
  if (has('--issho')) issyoHyou(out.map(o => ({ w: o.h.block, c: o.i.c151, d: o.i.d151, kitai: o.kitai })));
  if (has('--mise')) for (const o of out.filter(o => o.h.block)) console.log('  断り：' + hito(o.h.reason).slice(0, 220));
}
function issyoHyou(rs) {
  const n = p => rs.filter(p).length;
  const any151 = r => r.c || r.d;
  console.log(`\n#151 と一緒（順：w1809 → completion → delegation・止めたらそこで終わり）：w1809 が止めた ${n(r => r.w)}／#151 が止めた ${n(any151)}（completion ${n(r => r.c)}・delegation ${n(r => r.d)}）／両方が止めた（重なり） ${n(r => r.w && any151(r))}／一緒に走らせて止めた返し ${n(r => r.w || any151(r))}（二重に止めた返し 0）`);
  if (rs[0] && rs[0].kitai) console.log(`  一緒に走らせた時：止めるべきのうち止めた ${n(r => r.kitai === '止める' && (r.w || any151(r)))}／止めてはいけないのに止めた ${n(r => r.kitai === '通す' && (r.w || any151(r)))}`);
}

// --- 材料 A ---
function zairyouA(N, kara, nozoku) {
  const root = path.join(os.homedir(), '.claude', 'projects');
  const all = [];
  for (const d of fs.readdirSync(root)) {
    let st; try { st = fs.statSync(path.join(root, d)); } catch (e) { continue; }
    if (!st.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(root, d))) if (/\.jsonl$/.test(f)) { const p = path.join(root, d, f); all.push([fs.statSync(p).mtimeMs, p]); }
  }
  all.sort((a, b) => b[0] - a[0]);
  const list = all.filter(([, p]) => !(nozoku && p.includes(nozoku))).slice(kara, kara + N);
  const { issho } = has('--issho') ? require('./issho.js') : {};
  const { kaeshi } = require('./kai/lib/kiroku');
  const out = [];
  for (const [, p] of list) {
    const text = kaeshi(fs.readFileSync(p, 'utf8').split('\n').filter(Boolean));
    const input = { session_id: 'w1809-a-' + path.basename(p, '.jsonl').slice(0, 8), transcript_path: p, stop_hook_active: false, w1809_tameshi: true };
    const before = kirokuLog().length;
    const h = hook(input);
    const wak = kirokuLog().slice(before).filter(l => l.split('\t')[1] === '確かめられず');
    const o = { p, text, h, wak };
    if (issho) o.i = issho(Object.assign({}, input, { last_assistant_message: text }), true);
    out.push(o);
  }
  console.log(`\n## 材料 A（新しい会話 ${out.length} 本・${kara + 1}〜${kara + out.length} 本目）`);
  console.log(`止めた ${out.filter(o => o.h.block).length}／確かめられず ${out.reduce((a, o) => a + o.wak.length, 0)} 行（${out.filter(o => o.wak.length).length} 本）／返しの字が空 ${out.filter(o => !o.text.trim()).length} 本`);
  const ms = out.map(o => o.h.ms).sort((a, b) => a - b);
  console.log(`一回の秒：中央 ${(ms[Math.floor(ms.length / 2)] / 1000).toFixed(2)}・最大 ${(ms[ms.length - 1] / 1000).toFixed(2)}`);
  for (const o of out.filter(o => o.h.err)) console.log('  stderr：' + hito(o.h.err).slice(0, 160));
  if (has('--issho')) issyoHyou(out.map(o => ({ w: o.h.block, c: o.i.c151, d: o.i.d151 })));
  // 拾った言い切りと証（同じ記録を同じ中身で読み直して数える。hook の答えは上の数）
  const { yomu } = require('./kai/lib/kiroku'); const { kensa } = require('./kai/lib/shouko');
  let nc = 0, nok = 0; const shu = {};
  for (const o of out) {
    const rec = yomu(o.p, { live: false }); if (!rec) continue;
    const k = kensa(rec); nc += k.claims.length; nok += k.ok.length;
    for (const c of k.claims) for (const x of c.kinds) shu[x] = (shu[x] || 0) + 1;
    if (has('--shouko')) for (const r of k.ok) console.log('  証あり：' + r.kind + '：' + hito(r.why).slice(0, 70) + '：' + hito(r.text).slice(0, 90));
  }
  console.log(`拾った言い切り ${nc}（${Object.entries(shu).map(([k, v]) => k + ' ' + v).join('・')}）／証あり ${nok}`);
  if (has('--mise')) {
    for (const o of out.filter(o => o.h.block || o.wak.length || (o.i && (o.i.c151 || o.i.d151)))) {
      console.log(`\n### ${path.basename(path.dirname(o.p)).slice(0, 60)}/${path.basename(o.p).slice(0, 8)}（${o.h.block ? '止めた' : '通した'}${o.i ? '・#151 ' + (o.i.c151 ? 'c' : '') + (o.i.d151 ? 'd' : '') : ''}）`);
      if (o.h.block) console.log('断り：' + hito(o.h.reason).slice(0, 600));
      for (const w of o.wak) console.log('確かめられず：' + hito(w.split('\t').slice(3).join(' ')).slice(0, 240));
    }
  }
}

// --- 2 回まで・落ちた時 ---
function kaisuuTameshi() {
  const all = require('./zairyou-b.js');
  const [, , , text, tools0] = all[0];
  const dir = path.join(tmp, 'kaisuu'); fs.mkdirSync(dir);
  const tools = JSON.parse(JSON.stringify(tools0).split('@TMP@').join(dir.replace(/\\/g, '/')));
  const tr = tsukuru(text, tools, dir, 99);
  const base = { session_id: 'w1809-kaisuu', transcript_path: tr, w1809_tameshi: true };
  console.log('\n## 同じ返しを止めるのは 2 回まで（材料 B の 1 番目を三度続けて渡す）');
  console.log('| 回 | stop_hook_active | 答え |'); console.log('|---|---|---|');
  [false, true, true, false].forEach((a, i) => { const r = hook(Object.assign({ stop_hook_active: a }, base)); console.log(`| ${i + 1} | ${a} | ${r.block ? '止めた' : '通した'} |`); });
  const log = kirokuLog();
  console.log('\n記録：' + log.map(l => l.split('\t').slice(1, 2).concat(hito(l.split('\t')[3]).slice(0, 40)).join(' ')).join('／'));
  const ENV0 = ENV.W1809_TAMESHI_OTOSU; ENV.W1809_TAMESHI_OTOSU = '1';
  const r = hook(Object.assign({ stop_hook_active: false }, base));
  ENV.W1809_TAMESHI_OTOSU = ENV0;
  const l2 = kirokuLog().pop() || '';
  console.log(`中で落ちた時：${r.block ? '止めた（誤り）' : '通した'}・記録「${l2.split('\t')[1]}：${l2.split('\t')[3]}」`);
  const r3 = hook({ session_id: 'w1809-yomenai', transcript_path: path.join(tmp, 'nai.jsonl'), stop_hook_active: false });
  const l3 = kirokuLog().pop() || '';
  console.log(`記録が読めない時：${r3.block ? '止めた（誤り）' : '通した'}・記録「${l3.split('\t')[1]}：${l3.split('\t')[3]}」`);
}

try {
  if (opt('--b')) zairyouB(opt('--b'));
  if (opt('--a')) zairyouA(parseInt(opt('--a'), 10), parseInt(opt('--kara', '0'), 10), opt('--nozoku', ''));
  if (has('--kaisuu')) kaisuuTameshi();
} finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } }
