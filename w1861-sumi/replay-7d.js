// replay-7d.js — この機の会話の記録 7 日分で「sumi-gate.js が在ったら」を数える（紙 1861）。会話の中身は出さない（数とファイルの名だけ）。
//   一段目  node replay-7d.js scan <置き場> <from> <to>   … 記録を from〜to 番目だけ読み、手番ごとの要約（変えたファイル・終わりの刻・最後の MARK・検査の返り）を <置き場>/scan-<from>.json へ
//   二段目  node replay-7d.js judge <置き場>               … 要約を合わせ、手番の終わりの中身で sumi-gate と同じ検査を回して数える
//   読む記録：~/.claude/projects/<各>/*.jsonl のうち 12-23 00:00 以後に書かれた物（直下だけ。subagents の下は親の手番に入るので外す）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const PROJ = path.join(os.homedir(), '.claude', 'projects');
const SINCE = Date.parse('2026-12-23T00:00:00+09:00');
const EDIT = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const CHECK_RE = /node(\.exe)?\s+--check|split-build\.js\s+check|serifu-extract\.js\s+--check/;

function list() {
  const out = [];
  for (const d of fs.readdirSync(PROJ)) {
    const dd = path.join(PROJ, d); let st; try { st = fs.statSync(dd); } catch (e) { continue; } if (!st.isDirectory()) continue;
    for (const f of fs.readdirSync(dd)) if (f.endsWith('.jsonl')) { const p = path.join(dd, f); try { if (fs.statSync(p).mtimeMs >= SINCE) out.push(p); } catch (e) { } }
  }
  return out.sort();
}

function scanFile(p) {
  const turns = []; let cur = null; const pend = new Map();
  const txt = fs.readFileSync(p, 'utf8');
  for (const line of txt.split('\n')) {
    if (!line || !(line.startsWith('{"parentUuid"') || line.includes('"type":"user"') || line.includes('"type":"assistant"'))) continue;
    let o; try { o = JSON.parse(line); } catch (e) { continue; }
    if ((o.type !== 'user' && o.type !== 'assistant') || o.isSidechain) continue;
    const ts = Date.parse(o.timestamp) || 0; const c = o.message && o.message.content;
    if (o.type === 'user') {
      const t = typeof c === 'string' ? c : Array.isArray(c) ? c.filter(x => x.type === 'text').map(x => x.text).join('\n') : '';
      if (t && !o.isMeta && !/Stop hook feedback/.test(t)) { cur = { t0: ts, t1: ts, edits: {}, checks: [], last: '', tools: 0 }; turns.push(cur); continue; }
      if (cur && Array.isArray(c)) for (const x of c) if (x.type === 'tool_result' && pend.has(x.tool_use_id)) { const k = pend.get(x.tool_use_id); k.err = !!x.is_error; pend.delete(x.tool_use_id); }
      if (cur) cur.t1 = Math.max(cur.t1, ts);
      continue;
    }
    if (!cur || !Array.isArray(c)) continue;
    cur.t1 = Math.max(cur.t1, ts);
    for (const x of c) {
      if (x.type === 'text' && x.text && x.text.trim()) cur.last = x.text.trim().split('\n').filter(s => s.trim()).pop().trim().slice(0, 40);
      if (x.type !== 'tool_use') continue; cur.tools++;
      if (EDIT.has(x.name) && x.input) { const f = x.input.file_path || x.input.notebook_path; if (f) cur.edits[path.resolve(String(f))] = ts; }
      if ((x.name === 'Bash' || x.name === 'PowerShell') && x.input && CHECK_RE.test(String(x.input.command || ''))) { const k = { ts, kind: (String(x.input.command).match(CHECK_RE) || [''])[0].replace(/\.exe/, '').replace(/\s+/g, ' '), err: null }; cur.checks.push(k); pend.set(x.id, k); }
    }
  }
  const mark = s => /^MARK: OWARI$/.test(s) ? 'OWARI' : /^MARK: TOCHUU$/.test(s) ? 'TOCHUU' : '';
  return turns.map(t => ({ t0: t.t0, t1: t.t1, edits: t.edits, checks: t.checks, mark: mark(t.last), tools: t.tools }));
}

function gitRoot(dir) { try { const r = cp.spawnSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', timeout: 5000 }); return r.status === 0 ? path.resolve(r.stdout.trim()) : null; } catch (e) { return null; } }
const rootCache = new Map();
function rootOf(dir) { if (!rootCache.has(dir)) rootCache.set(dir, fs.existsSync(dir) ? gitRoot(dir) : null); return rootCache.get(dir); }

// 手番の終わりの中身：今のファイルが手番の終わりより前に書かれた物ならそれ（確か）。後で書き替わっていれば、
//   git の、手番の終わりより前の最後の commit の中身（およそ）。どちらも無ければ分からない。
function contentAt(f, t1) {
  try { const st = fs.statSync(f); if (st.mtimeMs <= t1 + 1000) return { how: 'ima', buf: fs.readFileSync(f) }; } catch (e) { if (!fs.existsSync(path.dirname(f))) return { how: 'nai' }; }
  const root = rootOf(path.dirname(f)); if (!root) return { how: 'fumei' };
  const rel = path.relative(root, f).replace(/\\/g, '/');
  // 道で絞る git log は、その道が無かった頃まで 2 万 commit を辿って遅いので、木全体の「手番の終わりより前の最後の commit」を一つ引いて見る
  const r = cp.spawnSync('git', ['-C', root, 'rev-list', '-1', '--before=' + new Date(t1).toISOString(), 'HEAD'], { encoding: 'utf8', timeout: 8000 });
  const h = (r.stdout || '').trim(); if (!h) return { how: fs.existsSync(f) ? 'fumei' : 'nai' };
  const s = cp.spawnSync('git', ['-C', root, 'show', h + ':' + rel], { timeout: 8000, maxBuffer: 1 << 26 });
  return s.status === 0 ? { how: 'git', buf: s.stdout } : { how: 'fumei' };
}
function nodeCheck(buf, base) {
  const tmp = path.join(os.tmpdir(), 'replay-' + process.pid + '-' + base.replace(/[^A-Za-z0-9._-]/g, '_'));
  const go = ext => { fs.writeFileSync(tmp + ext, buf); const s = Date.now(); const r = cp.spawnSync(process.execPath, ['--check', tmp + ext], { encoding: 'utf8', timeout: 20000 }); try { fs.unlinkSync(tmp + ext); } catch (e) { } return { ok: r.status === 0, ms: Date.now() - s }; };
  const ext = /\.mjs$/.test(base) ? '.mjs' : '.js'; const a = go(ext); if (a.ok || ext === '.mjs') return a;
  const b = go('.mjs'); return { ok: b.ok, ms: a.ms + b.ms };
}

const [, , cmd, dir, from, to] = process.argv;
if (cmd === 'scan') {
  const all = list(); const a = +from, b = Math.min(+to, all.length); const res = []; const s = Date.now();
  for (let i = a; i < b; i++) { try { res.push({ f: path.relative(PROJ, all[i]), turns: scanFile(all[i]) }); } catch (e) { res.push({ f: path.relative(PROJ, all[i]), err: String(e.message).slice(0, 80) }); } }
  fs.writeFileSync(path.join(dir, 'scan-' + a + '.json'), JSON.stringify(res));
  console.log('scan ' + a + '..' + b + ' / ' + all.length + ' ' + (Date.now() - s) + 'ms');
} else if (cmd === 'judge') {
  const sessions = fs.readdirSync(dir).filter(n => /^scan-\d+\.json$/.test(n)).flatMap(n => JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')));
  const C = { sessions: sessions.length, turns: 0, turnsInWeek: 0, editTurns: 0, gatedTurns: 0, tochuuOrNoMark: 0, owari: 0, nomark: 0, block: 0, blockOwari: 0, blockNoMark: 0, unknown: 0, selfLeftFail: 0, selfLeftFailOwari: 0, partsTurns: 0, serifuTurns: 0, msJs: [], filesFail: [] };
  const seenFail = new Map();
  const s0 = Date.now(), budget = +(process.env.JUDGE_MS || 24000); let cutShort = false;
  for (const ss of sessions) for (const t of (ss.turns || [])) {
    C.turns++; if (t.t1 < SINCE) continue; C.turnsInWeek++;
    const files = Object.keys(t.edits); if (files.length) C.editTurns++;
    const js = files.filter(f => /\.(c|m)?js$/.test(f));
    const parts = files.filter(f => /[\\/]parts[\\/][^\\/]+[\\/]/.test(f));
    const ser = files.filter(f => /[\\/](koushu-handan\.html|serifu(-adv)?\.txt|serifu-extract\.js)$/.test(f));
    if (!js.length && !parts.length && !ser.length) continue;
    C.gatedTurns++; if (parts.length) C.partsTurns++; if (ser.length || parts.length) C.serifuTurns++;
    if (t.mark === 'OWARI') C.owari++; else if (t.mark === 'TOCHUU') C.tochuuOrNoMark++; else C.nomark++;
    // 手番の中で回した検査の最後が落ちたまま終わった（自分で見て、直さずに終えた）
    const lastBy = {}; for (const k of t.checks) if (k.err !== null) lastBy[k.kind] = k.err;
    if (Object.values(lastBy).some(Boolean)) { C.selfLeftFail++; if (t.mark === 'OWARI') C.selfLeftFailOwari++; }
    const gi = C.gatedTurns - 1; // 二段目は重い（git log）ので JUDGE_FROM〜JUDGE_TO 番目の手番だけ中身を見る（何回かに分けて回し、足す）
    if (gi < +(process.env.JUDGE_FROM || 0) || gi >= +(process.env.JUDGE_TO || 1e9)) continue;
    C.judged = (C.judged || 0) + 1;
    if (Date.now() - s0 > budget) { cutShort = true; continue; }
    let fail = [];
    for (const f of js) {
      const c = contentAt(f, t.t1); if (!c.buf) { if (c.how === 'fumei') C.unknown++; continue; }
      const r = nodeCheck(c.buf, path.basename(f)); C.msJs.push(r.ms); if (!r.ok) fail.push(f + ' [' + c.how + ']');
    }
    if (fail.length) {
      C.block++; if (t.mark === 'OWARI') C.blockOwari++; if (!t.mark) C.blockNoMark++;
      for (const f of fail) { const k = f.replace(/ \[.*$/, ''); seenFail.set(k, (seenFail.get(k) || 0) + 1); }
      C.filesFail.push({ ss: ss.f.split(/[\\/]/)[0].slice(0, 60), mark: t.mark || '-', fail });
    }
  }
  const ms = C.msJs.sort((a, b) => a - b); const med = ms.length ? ms[Math.floor(ms.length / 2)] : 0; const p95 = ms.length ? ms[Math.floor(ms.length * 0.95)] : 0;
  delete C.msJs;
  C.nodeCheckMs = { n: ms.length, median: med, p95, max: ms[ms.length - 1] || 0 };
  C.cutShort = cutShort;
  C.failFiles = [...seenFail.entries()].sort((a, b) => b[1] - a[1]).map(([f, n]) => n + ' ' + f);
  console.log(JSON.stringify(C, null, 1));
}
