// hataraki.js — 紙 1862：会話の記録（~/.claude/projects/**/*.jsonl）から、道具・技能・MCP・下請け・フック・決め書きごとに
// 働いた回数・最後の日・一回の秒（中央値）を数える。読むだけ。書くのは引数で渡した出力のファイルだけ。字は出さない（名と数だけ）。
// 使い方：node hataraki.js list <projects> <list.txt>            … 記録の一覧を作る（並びを固定）
//         node hataraki.js scan <list.txt> <from> <to> <out.json> <t1839ms> … 一覧の from..to を数える
//         node hataraki.js merge <out.json...>                    … まとめて表（markdown）を出す
'use strict';
const fs = require('fs'), path = require('path');
const HOME = require('os').homedir().replace(/\\/g, '/');
const norm = (s) => String(s || '').replace(/\\/g, '/').split(HOME).join('~').replace(/C:\/Users\/[A-Za-z0-9_.-]+/gi, '~');

function list(dir, out) {
  const files = [];
  (function walk(d, depth) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (depth < 12) walk(p, depth + 1); }
      else if (e.name.endsWith('.jsonl')) files.push(p);
    }
  })(dir, 0);
  files.sort();
  fs.writeFileSync(out, files.join('\n') + '\n');
  console.log(files.length + ' files');
}

// 紙 1888：日ごとの回数（R.D[日][名]＝回数・日は UTC の YYYY-MM-DD）。前からの出力（M・表）は変えない。
let CUR_D = null;
function bump(M, key, ts, sec) {
  if (CUR_D && ts) { const d = ts.slice(0, 10), o = CUR_D[d] || (CUR_D[d] = {}); o[key] = (o[key] || 0) + 1; }
  const r = M[key] || (M[key] = { n: 0, last: '', secs: [] });
  r.n++;
  if (ts && ts > r.last) r.last = ts;
  if (sec != null && sec >= 0 && r.secs.length < 5000) r.secs.push(Math.round(sec * 100) / 100);
}

function scan(listFile, from, to, out, t1839) {
  const all = fs.readFileSync(listFile, 'utf8').split('\n').filter(Boolean);
  const files = all.slice(+from, +to);
  const R = { files: 0, top: 0, sub: 0, lines: 0, bad: 0, tsMin: '', tsMax: '', M: {}, seen: { BashPS: 0, Grep: 0, EditHandan: 0 },
    k1839: { 記録: 0, K09_検査: 0, K09_破り: 0, K06_断り: 0 } };
  const T = +t1839 || 0;
  R.D = {}; CUR_D = R.D; R.days = {};   // 紙 1888：days＝記録の行が在った日（0 回の日でも記録が在れば数える）
  for (const f of files) {
    R.files++;
    const rel = norm(f).split('/projects/')[1] || '';
    const isSub = rel.split('/').length > 2;
    if (isSub) R.sub++; else R.top++;
    // 紙 1839 の数えと同じ組：上の段の記録・1839 の名のフォルダは除く・1839 の commit より前に生まれた物・その刻までの行
    let in1839 = false;
    if (T && !isSub && !/1839/.test(rel.split('/')[0])) { try { const st = fs.statSync(f); in1839 = st.birthtimeMs < T; } catch (e) { } }
    if (in1839) R.k1839.記録++;
    let txt; try { txt = fs.readFileSync(f, 'utf8'); } catch (e) { continue; }
    const pend = {};
    for (const l of txt.split('\n')) {
      if (!l) continue;
      R.lines++;
      let j; try { j = JSON.parse(l); } catch (e) { R.bad++; continue; }
      const ts = j.timestamp || '';
      if (ts) { if (!R.tsMin || ts < R.tsMin) R.tsMin = ts; if (ts > R.tsMax) R.tsMax = ts; R.days[ts.slice(0, 10)] = 1; }
      const old = in1839 && ts && Date.parse(ts) < T;
      const c = j.message && j.message.content;
      if (j.type === 'attachment' && j.attachment) {
        const a = j.attachment;
        if (/^hook_/.test(a.type)) {
          const cmd = norm(a.command || '');
          const m = cmd.match(/([A-Za-z0-9_.-]+\.(js|ps1|sh|py))/);
          bump(R.M, 'hook:' + (m ? m[1] : (a.hookName || '?')) + '|' + a.type, ts, a.durationMs != null ? a.durationMs / 1000 : null);
        } else if (a.type === 'instructions' || a.type === 'nested_memory') {
          const ps = Array.isArray(a.files) ? a.files.map((x) => x.path) : [a.path || a.filePath || (a.content && a.content.path) || ''];
          for (const p of ps) bump(R.M, 'kime:' + (norm(p) || '?') + '|' + a.type, ts, null);
        }
        continue;
      }
      if (!Array.isArray(c)) {
        if (j.type === 'user' && typeof c === 'string') {
          const m = c.match(/<command-name>\/?([^<]+)<\/command-name>/);
          if (m) bump(R.M, 'slash:' + m[1], ts, null);
        }
        continue;
      }
      for (const b of c) {
        if (b.type === 'tool_use') {
          const inp = b.input || {};
          pend[b.id] = { ts, keys: [] };
          const K = pend[b.id].keys;
          K.push('tool:' + b.name);
          if (b.name === 'Skill') K.push('skill:' + (inp.skill || '?'));
          if (b.name === 'Agent' || b.name === 'Task') K.push('agent:' + (inp.subagent_type || '(無指定)'));
          const mm = /^mcp__(.+?)__(.+)$/.exec(b.name);
          if (mm) K.push('mcp:' + mm[1]);
          if (b.name === 'Bash' || b.name === 'PowerShell') R.seen.BashPS++;
          if (b.name === 'Grep') R.seen.Grep++;
          if (/^(Edit|Write|MultiEdit)$/.test(b.name) && /koushu-handan/.test(norm(j.cwd))) R.seen.EditHandan++;
          if (old) {
            const s = JSON.stringify(inp);
            if ((b.name === 'Bash' || b.name === 'PowerShell') && /check-all/.test(s) && /node\s+[^"]*check-all/.test(s)) { R.k1839.K09_検査++; R.k1839.K09_破り++; }
            else if (/check-all/.test(s)) R.k1839.K09_検査++;
          }
        } else if (b.type === 'tool_result') {
          const p = pend[b.tool_use_id];
          const t = typeof b.content === 'string' ? b.content : Array.isArray(b.content) ? b.content.filter((x) => x.type === 'text').map((x) => x.text).join('\n') : '';
          const sec = p && p.ts && ts ? (Date.parse(ts) - Date.parse(p.ts)) / 1000 : null;
          if (p) { for (const k of p.keys) bump(R.M, k, p.ts, sec); delete pend[b.tool_use_id]; }
          const hm = t.match(/^[A-Za-z]+:[A-Za-z|]+ hook error: \[(?:node\s+)?([^\]]+)\]/);
          if (hm) { const n = (norm(hm[1]).match(/([A-Za-z0-9_.-]+\.(js|ps1|sh|py))/) || [, norm(hm[1]).slice(0, 40)])[1]; bump(R.M, 'hook:' + n + '|止め', ts, null); }
          if (old && b.is_error && /permission to use|was denied|denied by|auto mode|権限|断られ/i.test(t)) R.k1839.K06_断り++;
        }
      }
    }
    for (const id in pend) for (const k of pend[id].keys) bump(R.M, k, pend[id].ts, null); // 返りの無い一手（打ち切り）も回数に入れる
  }
  fs.writeFileSync(out, JSON.stringify(R));
  console.log(`${R.files} files, ${R.lines} lines, ${Object.keys(R.M).length} keys`);
}

function median(a) { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }

function merge(outs) {
  const T = { files: 0, top: 0, sub: 0, lines: 0, bad: 0, tsMin: '', tsMax: '', M: {}, seen: {}, k1839: {} };
  for (const o of outs) {
    const R = JSON.parse(fs.readFileSync(o, 'utf8'));
    for (const k of ['files', 'top', 'sub', 'lines', 'bad']) T[k] += R[k];
    if (R.tsMin && (!T.tsMin || R.tsMin < T.tsMin)) T.tsMin = R.tsMin;
    if (R.tsMax > T.tsMax) T.tsMax = R.tsMax;
    for (const [k, v] of Object.entries(R.seen)) T.seen[k] = (T.seen[k] || 0) + v;
    for (const [k, v] of Object.entries(R.k1839)) T.k1839[k] = (T.k1839[k] || 0) + v;
    for (const [k, v] of Object.entries(R.M)) {
      const r = T.M[k] || (T.M[k] = { n: 0, last: '', secs: [] });
      r.n += v.n; if (v.last > r.last) r.last = v.last; r.secs.push(...v.secs);
    }
  }
  const rows = Object.entries(T.M).map(([k, v]) => ({ k, n: v.n, last: v.last.slice(0, 10), med: median(v.secs), m: v.secs.length }));
  const summary = { files: T.files, top: T.top, sub: T.sub, lines: T.lines, bad: T.bad, tsMin: T.tsMin, tsMax: T.tsMax, seen: T.seen, k1839: T.k1839 };
  console.log(JSON.stringify(summary));
  for (const r of rows.sort((a, b) => a.k.localeCompare(b.k))) console.log([r.k, r.n, r.last, r.med == null ? '-' : r.med, r.m].join('\t'));
}

const [cmd, ...a] = process.argv.slice(2);
if (cmd === 'list') list(a[0], a[1]);
else if (cmd === 'scan') scan(a[0], a[1], a[2], a[3], a[4]);
else if (cmd === 'merge') merge(a);
else { console.error('list|scan|merge'); process.exit(2); }
