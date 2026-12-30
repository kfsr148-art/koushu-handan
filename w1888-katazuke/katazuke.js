#!/usr/bin/env node
// katazuke.js — 紙 1888：月に二回（1 日・15 日）の片付け。数えは紙 1862 の hataraki.js（日ごとの数 D を足した物）を使う。
//   kazoe  --home H --work W [--tsv T] [--from a --to b] … 記録の一覧（T の最後の日の 2 日前より後に変わった物だけ）を作り、a..b を数えて W/part-a-b.json
//   matome --work W --tsv T                               … W の part を足し合わせ、T（日・名・回数だけ）へ日ごと名ごとに大きい方で足す
//   kime   --home H --tsv T --hi YYYY-MM-DD [--handan D] [--do] … 30 日の記録が揃っていれば、0 回の物だけを H/.claude/hazushi/<hi>/ へ移す
//   modosu --home H --hi YYYY-MM-DD                       … その日に移した物を全部元へ戻す（元に物が在れば戻さずに言う）
// 消さない（移すだけ）。会話の中身は書かない（名と数だけ）。settings.json・~/.claude.json・一代目と同じ置き場（koushu-handan の中）は変えない。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const HATARAKI = path.join(__dirname, '..', 'w1862-subtract', 'hataraki.js');
const KINDS = /^(agent|skill|slash|hook|mcp):/;          // 紙の四つ：下請けの型・技能（と / の打ち込み）・見張り・MCP
const MAMORU = /secret-gate|^rules$|uradori|deepdive|kiji-wake|^yume$|backup|\.bak|bak-|before-|utsushi|写し/i; // 守る物（外さない）
const MARK = '(記録)';                                      // その日に記録の行が在った印

function args(a) { const o = {}; for (let i = 0; i < a.length; i++) { if (a[i].startsWith('--')) { const k = a[i].slice(2); o[k] = (a[i + 1] && !a[i + 1].startsWith('--')) ? a[++i] : true; } } return o; }
function readTsv(t) {
  const m = new Map();
  if (t && fs.existsSync(t)) for (const l of fs.readFileSync(t, 'utf8').split('\n')) {
    if (!l || l[0] === '#') continue; const [d, k, n] = l.split('\t'); m.set(d + '\t' + k, +n || 0);
  }
  return m;
}
function writeTsv(t, m) {
  const rows = [...m.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([k, n]) => k + '\t' + n);
  fs.mkdirSync(path.dirname(t), { recursive: true });
  fs.writeFileSync(t, '# hi(UTC)\tna\tkai  — 紙 1888：日ごとの回数だけ（会話の中身は書かない）\n' + rows.join('\n') + '\n');
}
function days(m) { return [...new Set([...m.keys()].filter((k) => k.endsWith('\t' + MARK)).map((k) => k.split('\t')[0]))].sort(); }
function addDays(d, n) { return new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }

function kazoe(o) {
  const H = o.home, W = o.work; fs.mkdirSync(W, { recursive: true });
  const list = path.join(W, 'list.txt');
  if (!fs.existsSync(list)) {
    const all = path.join(W, 'list-all.txt');
    cp.execFileSync(process.execPath, [HATARAKI, 'list', path.join(H, '.claude', 'projects'), all], { stdio: 'inherit' });
    const ds = days(readTsv(o.tsv)); const since = ds.length ? Date.parse(addDays(ds[ds.length - 1], -2) + 'T00:00:00Z') : 0;
    const fl = fs.readFileSync(all, 'utf8').split('\n').filter(Boolean).filter((f) => { try { return fs.statSync(f).mtimeMs >= since; } catch (e) { return false; } });
    fs.writeFileSync(list, fl.join('\n') + '\n');
    console.log('list ' + fl.length + ' files (since ' + (since ? new Date(since).toISOString().slice(0, 10) : 'all') + ')');
  }
  const n = fs.readFileSync(list, 'utf8').split('\n').filter(Boolean).length;
  const a = o.from != null ? +o.from : 0, b = o.to != null ? Math.min(+o.to, n) : n;
  if (a >= b) { console.log('nothing in ' + a + '..' + b + ' (of ' + n + ')'); return; }
  cp.execFileSync(process.execPath, [HATARAKI, 'scan', list, String(a), String(b), path.join(W, 'part-' + a + '-' + b + '.json'), '0'], { stdio: 'inherit' });
  console.log('of ' + n);
}

function matome(o) {
  const sum = new Map();
  const parts = fs.readdirSync(o.work).filter((f) => /^part-\d+-\d+\.json$/.test(f));
  for (const f of parts) {
    const R = JSON.parse(fs.readFileSync(path.join(o.work, f), 'utf8'));
    for (const d of Object.keys(R.days || {})) sum.set(d + '\t' + MARK, 1);
    for (const [d, ks] of Object.entries(R.D || {})) for (const [k, n] of Object.entries(ks)) {
      if (!KINDS.test(k)) continue; const key = d + '\t' + k; sum.set(key, (sum.get(key) || 0) + n);
    }
  }
  const m = readTsv(o.tsv); let up = 0;
  for (const [k, n] of sum) if (!(m.get(k) >= n)) { m.set(k, n); up++; }   // 消された記録で数が減らないよう、大きい方を残す
  writeTsv(o.tsv, m);
  const ds = days(m);
  console.log(parts.length + ' parts, ' + up + ' rows up, days ' + (ds[0] || '-') + '..' + (ds[ds.length - 1] || '-') + ' (' + ds.length + ')');
}

function skillsIn(dir) { try { return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'SKILL.md'))).map((e) => e.name); } catch (e) { return []; } }
function agentsIn(dir) {
  try {
    return fs.readdirSync(dir).filter((f) => /\.md$/.test(f)).map((f) => {
      const t = fs.readFileSync(path.join(dir, f), 'utf8'); const m = t.match(/^name:\s*(\S+)/m); return { f, name: m ? m[1] : f.replace(/\.md$/, '') };
    });
  } catch (e) { return []; }
}
function items(o) {
  const C = path.join(o.home, '.claude'), out = [];
  for (const a of agentsIn(path.join(C, 'agents'))) out.push({ kind: 'agent', name: a.name, keys: ['agent:' + a.name], p: path.join(C, 'agents', a.f), ugokasu: true });
  for (const s of skillsIn(path.join(C, 'skills'))) if (s !== 'synced') out.push({ kind: 'skill', name: s, keys: ['skill:' + s, 'slash:' + s], p: path.join(C, 'skills', s), ugokasu: true });
  const syn = path.join(C, 'skills', 'synced');
  try { for (const u of fs.readdirSync(syn)) for (const s of skillsIn(path.join(syn, u))) out.push({ kind: 'skill', name: s, keys: ['skill:' + s, 'slash:' + s, 'skill:anthropic-skills:' + s], wake: 'claude.ai の側から配られる物（synced）。この機では外さない' }); } catch (e) { }
  if (o.handan) {
    const hc = path.join(o.handan, '.claude');
    for (const a of agentsIn(path.join(hc, 'agents'))) out.push({ kind: 'agent', name: a.name, keys: ['agent:' + a.name], wake: '一代目と同じ置き場（koushu-handan の中）。移さない' });
    for (const s of skillsIn(path.join(hc, 'skills'))) out.push({ kind: 'skill', name: s, keys: ['skill:' + s, 'slash:' + s], wake: '一代目と同じ置き場（koushu-handan の中）。移さない' });
  }
  try {
    const S = JSON.parse(fs.readFileSync(path.join(C, 'settings.json'), 'utf8')); const seen = new Set();
    for (const [ev, arr] of Object.entries(S.hooks || {})) for (const g of arr) for (const h of g.hooks || []) {
      const s = [h.command || '', ...(h.args || [])].join(' ').replace(/\\/g, '/'); const mm = s.match(/([A-Za-z0-9_.-]+\.(js|ps1|sh|py))(?![A-Za-z0-9_.-])/g);
      const nm = mm ? mm[mm.length - 1] : (h.command || '?'); if (seen.has(nm + ev)) continue; seen.add(nm + ev);
      out.push({ kind: 'hook', name: nm + '（' + ev + '）', keys: ['hook:' + nm + '|'], wake: 'settings.json の登録を変えないと外れない。変えない。黙って通った回は記録に跡が残らない' });
    }
  } catch (e) { }
  const mcp = new Set();
  try { for (const k of Object.keys(JSON.parse(fs.readFileSync(path.join(o.home, '.claude.json'), 'utf8')).mcpServers || {})) mcp.add(k); } catch (e) { }
  for (const k of readTsv(o.tsv).keys()) { const m = k.split('\t')[1].match(/^mcp:(.+)$/); if (m) mcp.add(m[1]); }
  for (const k of mcp) out.push({ kind: 'mcp', name: k, keys: ['mcp:' + k], wake: 'つなぎの登録（~/.claude.json・claude.ai）を変えないと外れない。変えない' });
  return out;
}

function kime(o) {
  const hi = o.hi; if (!/^\d{4}-\d{2}-\d{2}$/.test(hi || '')) { console.error('--hi YYYY-MM-DD'); process.exit(2); }
  const m = readTsv(o.tsv), ds = new Set(days(m));
  const mado = []; for (let i = 30; i >= 1; i--) mado.push(addDays(hi, -i));       // hi の前の 30 日（hi の日は数えの途中なので入れない）
  const kake = mado.filter((d) => !ds.has(d));
  const tariru = kake.length === 0;
  const all = items(o), rows = [];
  for (const it of all) {
    let n = 0; for (const [k, v] of m) { const [d, na] = k.split('\t'); if (!mado.includes(d)) continue; if (it.keys.some((x) => x.endsWith('|') ? na.startsWith(x) : na === x)) n += v; }
    let su = '残す', wake = it.wake || '';
    if (MAMORU.test(it.name) || MAMORU.test(path.basename(it.p || ''))) { su = '残す'; wake = '守る物（紙 1888 の決まり）'; }
    else if (!it.ugokasu) su = '残す（並べるだけ）';
    else if (n > 0) { su = '残す'; wake = '30 日で ' + n + ' 回働いた'; }
    else if (!tariru) { su = '残す'; wake = '記録が 30 日に足りない（数だけ）'; }
    else { su = '外す'; wake = '30 日で 0 回'; }
    rows.push({ ...it, n, su, wake });
  }
  console.log('## 片付け ' + hi + '（窓 ' + mado[0] + '〜' + mado[29] + '・UTC の日）');
  console.log('- 記録の在る日：30 日のうち ' + (30 - kake.length) + ' 日' + (tariru ? '（揃った）' : '（足りない：' + (kake.length > 6 ? kake[0] + '〜' + kake[kake.length - 1] + ' のうち ' + kake.length + ' 日' : kake.join('・')) + '。何も外さない）'));
  console.log('\n| 種 | 名 | 30 日の回数 | する事 | 訳 |\n|---|---|---|---|---|');
  for (const r of rows) console.log('| ' + r.kind + ' | ' + r.name + ' | ' + r.n + ' | ' + r.su + ' | ' + r.wake + ' |');
  const soto = rows.filter((r) => r.su === '外す');
  if (!soto.length) { console.log('\n外した物：無し'); return; }
  const dst = path.join(o.home, '.claude', 'hazushi', hi);
  if (!o.do) { console.log('\n外す物（--do が無いので移していない）：' + soto.map((r) => r.kind + ':' + r.name).join('・')); return; }
  fs.mkdirSync(dst, { recursive: true });
  const log = path.join(dst, 'modoshi.tsv'); const moved = [];
  for (const r of soto) {
    const to = path.join(dst, r.kind, path.basename(r.p));
    if (fs.existsSync(to)) { console.log('移さない（行き先に同じ名が在る）：' + r.name); continue; }
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(r.p, to); fs.appendFileSync(log, r.p + '\t' + to + '\n'); moved.push(r.kind + ':' + r.name);
  }
  console.log('\n外した物（消さずに ' + dst.replace(/\\/g, '/') + ' へ移した）：' + (moved.join('・') || '無し'));
  console.log('戻し方の一行：node "' + __filename.replace(/\\/g, '/') + '" modosu --home "' + o.home.replace(/\\/g, '/') + '" --hi ' + hi);
}

function modosu(o) {
  const log = path.join(o.home, '.claude', 'hazushi', o.hi, 'modoshi.tsv');
  if (!fs.existsSync(log)) { console.log('その日に移した物は無い'); return; }
  let ok = 0, ng = 0;
  for (const l of fs.readFileSync(log, 'utf8').split('\n').filter(Boolean)) {
    const [from, to] = l.split('\t');
    if (!fs.existsSync(to)) continue;
    if (fs.existsSync(from)) { console.log('戻さない（元に同じ名が在る）：' + from); ng++; continue; }
    fs.mkdirSync(path.dirname(from), { recursive: true }); fs.renameSync(to, from); ok++;
  }
  console.log('戻した ' + ok + '・戻さなかった ' + ng);
}

const [cmd, ...rest] = process.argv.slice(2); const o = args(rest);
if (cmd === 'kazoe') kazoe(o); else if (cmd === 'matome') matome(o); else if (cmd === 'kime') kime(o); else if (cmd === 'modosu') modosu(o);
else { console.error('kazoe|matome|kime|modosu'); process.exit(2); }
