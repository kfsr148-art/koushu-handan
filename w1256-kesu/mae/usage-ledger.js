// usage-ledger.js — モデルごとの使用量の台帳と、週・セッションの見込み（枠 572・hataraki-3）
//   会話の写し（~/.claude/projects/**/*.jsonl・手伝いは <session>/subagents/agent-*.jsonl）から、返事ごとに
//   message.model と message.usage の数だけを取り、usage-ledger.tsv に返事1つにつき1行で足す（頼み・返事の文は写さない）。
//   使い方：
//     node usage-ledger.js ingest [--init] [--budget ms] [--since YYYY-MM-DD]   … 前回の続きのバイト位置から読む（--init は初回の取り込み・budget で区切る・何回かに分けて回す）
//     node usage-ledger.js roll [--force]     … 7日より古い生の行を usage-daily.tsv へ畳む（1日1回）
//     node usage-ledger.js fit [--force]      … usage-ticks.tsv（セッション%・週%の変わり目）と突き合わせて重みを最小二乗で合わせ直す（1日1回）
//     node usage-ledger.js frames [--top N] [--days D]   … 枠ごとの勘定（モデルごと・全部 Opus だった時の見込み・浮いた分）
//     node usage-ledger.js band [--json]      … パネルの上の帯に出す1行
//     node usage-ledger.js pick-table         … 司令塔へ：型ごと・モデルごとの「1枠あたりの%」と「やり直し率」
//     node usage-ledger.js compare            … 枠 560 の前（働き手は Opus だけ）と後の比べ
//     node usage-ledger.js tick               … ingest → (1日1回 roll・fit) → usage-band.json を書く（詰まり番の10分おき・card-out から呼ぶ用）
//     node usage-ledger.js selftest           … 作り値の写しで数え方を確かめる（一時ディレクトリ・本物の台帳に触らない）
//   置き場：~/.claude/usage-ledger.tsv（生・7日）／usage-daily.tsv（日ごと）／usage-min.tsv（分ごと・21日・合わせ直しの元）／
//          usage-pos.json（ファイルごとの読んだ位置）／usage-weights.json（重み）／usage-band.json（帯の字）
//   UL_HOME（置き場）・UL_PROJECTS（写しの根）で差し替えられる（selftest 用）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const HOME = process.env.UL_HOME || path.join(process.env.USERPROFILE || process.env.HOME, '.claude');
const PROJ = process.env.UL_PROJECTS || path.join(HOME, 'projects');
const STATE_REPO = process.env.UL_STATE_REPO || 'C:/Users/kokoa/Desktop/mahjong/koushu-state';
const P = f => path.join(HOME, f);
const rj = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return d; } };
const rt = f => { try { return fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
const wjAtomic = (f, o) => { const t = f + '.' + process.pid + '.tmp'; fs.writeFileSync(t, JSON.stringify(o)); fs.renameSync(t, f); };
const wtAtomic = (f, s) => { const t = f + '.' + process.pid + '.tmp'; fs.writeFileSync(t, s); fs.renameSync(t, f); };
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && i + 1 < args.length ? args[i + 1] : d; };
const has = k => args.includes(k);
const pad = n => String(n).padStart(2, '0');
const localStr = ms => { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
const localDay = ms => localStr(ms).slice(0, 10);
const parseLocal = s => new Date(String(s).replace(' ', 'T')).getTime();
const hhmm = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;

// ── 重み（最初は API の値段の比）。一つのトークンの重さ＝ モデルの比 ×（入力1・出力5・キャッシュ読み0.1・キャッシュ書き1.25）
const PRIOR = { Opus: 5, Sonnet: 3, Haiku: 1, Fable: 10 };   // Fable は頼みに無いので値段の比（Opus 5.5 の倍）で置いた
const TOK = { in: 1, out: 5, cr: 0.1, cw: 1.25 };
const FAMS = ['Opus', 'Sonnet', 'Haiku', 'Fable'];
const fam = m => { const s = String(m || '').toLowerCase(); if (s.includes('opus')) return 'Opus'; if (s.includes('sonnet')) return 'Sonnet'; if (s.includes('haiku')) return 'Haiku'; if (s.includes('fable') || s.includes('mythos')) return 'Fable'; return 'Opus'; };
const baseUnits = (i, o, cr, cw) => i * TOK.in + o * TOK.out + cr * TOK.cr + cw * TOK.cw;

// ── 漢数字（橋の枠 二百四十七）
function kan2num(s) { const D = { '〇': 0, '零': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 }; const U = { '十': 10, '百': 100, '千': 1000 };
  let total = 0, cur = 0; for (const ch of s) { if (ch in D) { cur = cur * 10 + D[ch]; } else if (ch in U) { total += (cur || 1) * U[ch]; cur = 0; } else return null; } return total + cur; }
function frameOf(name) {
  const s = String(name || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  let m = s.match(/枠\s*([0-9]+(?:\s*[・,、／\/]\s*[0-9]+)*)/); if (m) return m[1].replace(/\s+/g, '').replace(/[,、／\/]/g, '・');
  m = s.match(/枠\s*([〇一二三四五六七八九十百千]+)/); if (m) { const n = kan2num(m[1]); if (n !== null) return String(n); }
  return '';
}
function frameFromDesc(desc) {   // 手伝いの名札「hataraki-2：570・571 算用数字の替え」
  const s = String(desc || ''); const f = frameOf(s); if (f) return f;
  const m = s.match(/(?:^|[：:\s])([0-9]{3}(?:[・,、][0-9]{3})*)(?=[\s：:残一二三四五六七八九十]|$)/); return m ? m[1].replace(/[,、]/g, '・') : '';
}

// ── その時の枠：window-history.tsv（刻・start/end・仕事の名・…・セッションID）
function loadTimeline() {
  const rows = rt(P('window-history.tsv')).split(/\r?\n/).map(l => l.split('\t')).filter(c => c.length >= 3 && /^[0-9]+$/.test(c[0]));
  rows.sort((a, b) => a[0] - b[0]);
  const build = list => { const segs = []; let open = []; let lastT = 0;
    const push = (t) => { if (t > lastT && open.length) segs.push([lastT, t, open[open.length - 1]]); lastT = t; };
    for (const c of list) { const t = Number(c[0]) * 1000, f = frameOf(c[2]) || ''; push(t);
      if (c[1] === 'start') { open = open.filter(x => x !== f); open.push(f); } else if (c[1] === 'end') { open = open.filter(x => x !== f); } }
    if (open.length) segs.push([lastT, Infinity, open[open.length - 1]]); return segs; };
  const bySid = {}; for (const c of rows) { const sid = c[9] || ''; (bySid[sid] = bySid[sid] || []).push(c); }
  const tl = { all: build(rows), sid: {} }; for (const s in bySid) tl.sid[s] = build(bySid[s]);
  return tl;
}
function frameAt(tl, ms, sid) { const look = segs => { let lo = 0, hi = segs.length - 1; while (lo <= hi) { const mid = (lo + hi) >> 1; const s = segs[mid]; if (ms < s[0]) hi = mid - 1; else if (ms >= s[1]) lo = mid + 1; else return s[2]; } return null; };
  if (sid && tl.sid[sid]) { const f = look(tl.sid[sid]); if (f !== null) return f; } const g = look(tl.all); return g === null ? '' : g; }

// ── 誰
function whoOfMeta(meta) {
  if (!meta) return 'その他:内部';
  const t = String(meta.agentType || ''), d = String(meta.description || '');
  if (/^hataraki-[0-9]+$/.test(t)) return t;
  if (t === 'shireitou' || /司令塔|shireitou/.test(d) && !/hataraki/.test(d)) return '司令塔';
  const m = d.match(/hataraki-[0-9]+/); if (m) return m[0];
  return 'その他:' + (t || '?');
}

// ── 写しの一覧（HDD なので、古くて読み終えた物は stat しない。6時間に一度だけ総なめ）
function listFiles(state, full) {
  const out = []; let dirs; try { dirs = fs.readdirSync(PROJ, { withFileTypes: true }); } catch (e) { return out; }
  for (const d of dirs) { if (!d.isDirectory()) continue; const pd = path.join(PROJ, d.name); let es; try { es = fs.readdirSync(pd, { withFileTypes: true }); } catch (e) { continue; }
    const mainSet = new Set(es.filter(e => e.isFile() && e.name.endsWith('.jsonl')).map(e => e.name.slice(0, -6)));
    for (const e of es) { if (e.isFile() && e.name.endsWith('.jsonl')) out.push({ p: path.join(pd, e.name), rel: d.name + '/' + e.name, kind: 'main', proj: d.name, sid: e.name.slice(0, -6) }); }
    for (const e of es) { if (!e.isDirectory()) continue; const rel = d.name + '/' + e.name + '.jsonl'; const st = state.files[rel];
      const known = state.dirs[d.name + '/' + e.name];
      const active = full || !known || !st || (Date.now() - (st.mt || 0) < 2 * 864e5);
      if (!active) { for (const k of (known.subs || [])) out.push({ p: path.join(pd, e.name, 'subagents', k), rel: d.name + '/' + e.name + '/subagents/' + k, kind: 'sub', proj: d.name, sid: e.name, dormant: true }); continue; }
      let subs = []; try { subs = fs.readdirSync(path.join(pd, e.name, 'subagents')).filter(n => n.endsWith('.jsonl')); } catch (er) { }
      state.dirs[d.name + '/' + e.name] = { subs };
      for (const k of subs) out.push({ p: path.join(pd, e.name, 'subagents', k), rel: d.name + '/' + e.name + '/subagents/' + k, kind: 'sub', proj: d.name, sid: e.name });
    } }
  return out;
}

function loadState() { const s = rj(P('usage-pos.json'), null) || {}; s.v = 1; s.files = s.files || {}; s.dirs = s.dirs || {}; return s; }

// ── 読む（前回の位置から）。戻り：足した行
function readFile(f, st, tl, rowsOut, minAgg, budgetEnd, cap) {
  let size, mt; try { const s = fs.statSync(f.p); size = s.size; mt = s.mtimeMs; } catch (e) { return 0; }
  st.mt = mt; st.seen = Date.now();
  if (size < (st.pos || 0)) { st.pos = 0; st.recent = []; }   // 縮んだ＝作り直された
  if (size === (st.pos || 0)) { st.sz = size; return 0; }
  if (f.kind === 'sub' && st.who === undefined) { const meta = rj(f.p.replace(/\.jsonl$/, '.meta.json'), null); st.who = whoOfMeta(meta); st.fr = frameFromDesc(meta && meta.description); st.mdl = meta && meta.model || ''; st.desc = meta ? String(meta.description || '').slice(0, 60) : ''; }
  const fd = fs.openSync(f.p, 'r'); let added = 0;
  try {
    let pos = st.pos || 0; const recent = new Map((st.recent || []).map(r => [r[0], r.slice(1)]));
    while (pos < size) {
      if (Date.now() > budgetEnd) break;
      const len = Math.min(size - pos, cap); const buf = Buffer.alloc(len); const n = fs.readSync(fd, buf, 0, len, pos);
      let lastNl = buf.lastIndexOf(10, n - 1); if (lastNl < 0) { if (n === size - pos && Date.now() - mt > 600e3) lastNl = n - 1; else break; }
      const s = buf.toString('utf8', 0, lastNl + 1);
      // 返事の行だけ拾う（"usage":{ を含む行）
      const hits = []; let k = 0;
      while ((k = s.indexOf('"usage":{', k)) >= 0) { const a = s.lastIndexOf('\n', k) + 1; let b = s.indexOf('\n', k); if (b < 0) b = s.length; hits.push([a, b]); k = b + 1; }
      const recs = [];
      for (const [a, b] of hits) { let j; try { j = JSON.parse(s.slice(a, b)); } catch (e) { continue; }
        if (!j || j.type !== 'assistant' || !j.message || !j.message.usage || !j.message.id) continue;
        const m = j.message.model || ''; if (m === '<synthetic>') continue;
        const u = j.message.usage; recs.push({ a, id: j.message.id, model: m, t: Date.parse(j.timestamp) || mt, side: !!j.isSidechain, sid: j.sessionId || f.sid,
          v: [u.input_tokens || 0, u.output_tokens || 0, u.cache_read_input_tokens || 0, u.cache_creation_input_tokens || 0] }); }
      // 末尾の一つの id は、まだ書き足されているかもしれない（手伝いは行ごとに出力が増える）→ ファイルが10分以内に動いていて読み切った所なら持ち越す
      let consumeTo = lastNl + 1;
      const atEof = pos + lastNl + 1 >= size;
      if (atEof && recs.length && Date.now() - mt < 600e3) { const lastId = recs[recs.length - 1].id; let i = recs.length - 1; while (i > 0 && recs[i - 1].id === lastId) i--;
        if (!recent.has(lastId)) { consumeTo = recs[i].a; recs.length = i; } }
      // 同じ id は一つにまとめ、項目ごとに一番大きい値（本体は同じ値が何本も・手伝いは出力が増えていく）
      const groups = new Map(); for (const r of recs) { const g = groups.get(r.id); if (!g) groups.set(r.id, r); else { for (let q = 0; q < 4; q++) g.v[q] = Math.max(g.v[q], r.v[q]); } }
      for (const r of groups.values()) {
        let v = r.v; const prev = recent.get(r.id);
        if (prev) { const d = v.map((x, q) => Math.max(0, x - prev[q])); if (d.every(x => x === 0)) continue; v = d; recent.set(r.id, r.v.map((x, q) => Math.max(x, prev[q]))); }
        else recent.set(r.id, r.v.slice());
        let who, fr;
        if (f.kind === 'sub') { who = st.who; fr = st.fr || (st.frT ? st.frT : (st.frT = frameAt(tl, r.t, r.sid) || '')); }
        else { who = r.side ? 'その他' : (/koushu-handan$/.test(f.proj) ? '窓' : 'その他'); fr = frameAt(tl, r.t, r.sid); }
        rowsOut.push([localStr(r.t), fr, who, r.model, v[0], v[1], v[2], v[3], r.id.slice(-12), String(r.sid).slice(0, 8)].join('\t'));
        const mk = Math.floor(r.t / 60000) + '\t' + fam(r.model); const ag = minAgg.get(mk) || [0, 0, 0, 0]; for (let q = 0; q < 4; q++) ag[q] += v[q]; minAgg.set(mk, ag);
        added++;
      }
      while (recent.size > 40) recent.delete(recent.keys().next().value);
      if (consumeTo === 0) { break; }
      pos += Buffer.byteLength(s.slice(0, consumeTo), 'utf8');
      if (consumeTo < lastNl + 1) break;
    }
    st.pos = pos; st.sz = size; st.recent = [...recent.entries()].slice(-40).map(([id, v]) => [id, ...v]);
  } finally { fs.closeSync(fd); }
  return added;
}

const LEDGER_HEAD = '刻\t枠\t誰\tモデル\t入力\t出力\tキャッシュ読み\tキャッシュ書き\tid\tセッション\n';
function ingest() {
  const t0 = Date.now(); const init = has('--init');
  const budget = Number(opt('--budget', init ? 150000 : 5000)); const budgetEnd = t0 + budget;
  const since = opt('--since', '2026-11-23'); const sinceMs = parseLocal(since + ' 00:00:00');
  const state = loadState(); const full = init || !state.lastFull || Date.now() - state.lastFull > 6 * 3600e3;
  const files = listFiles(state, full); const tl = loadTimeline();
  const rows = [], minAgg = new Map(); let nRead = 0, nSkip = 0, left = 0;
  for (const f of files) {
    let st = state.files[f.rel];
    if (!st) { st = state.files[f.rel] = { pos: 0 };
      if (!init && !state.inited) { /* 初回の取り込みが済む前は --init に任せる */ }
      try { const s = fs.statSync(f.p); if (s.mtimeMs < sinceMs) { st.pos = s.size; st.sz = s.size; st.mt = s.mtimeMs; st.old = 1; nSkip++; continue; } } catch (e) { continue; } }
    if (!full && f.dormant && st.pos >= (st.sz || 0) && Date.now() - (st.mt || 0) > 2 * 864e5) continue;
    if (!full && f.kind === 'main' && st.pos >= (st.sz || 0) && Date.now() - (st.mt || 0) > 2 * 864e5 && Date.now() - (st.seen || 0) < 6 * 3600e3) continue;
    if (Date.now() > budgetEnd) { left++; continue; }
    readFile(f, st, tl, rows, minAgg, budgetEnd, init ? 16 * 1048576 : 4 * 1048576); nRead++;
    if ((st.sz || 0) > (st.pos || 0) && Date.now() > budgetEnd) left++;
  }
  if (!fs.existsSync(P('usage-ledger.tsv'))) fs.writeFileSync(P('usage-ledger.tsv'), LEDGER_HEAD);
  if (rows.length) fs.appendFileSync(P('usage-ledger.tsv'), rows.join('\n') + '\n');
  if (minAgg.size) fs.appendFileSync(P('usage-min.tsv'), [...minAgg.entries()].map(([k, v]) => k + '\t' + v.join('\t')).join('\n') + '\n');
  if (full && !left) state.lastFull = Date.now();
  if (init && !left) state.inited = Date.now();
  wjAtomic(P('usage-pos.json'), state);
  return { rows: rows.length, files: files.length, read: nRead, skippedOld: nSkip, left, ms: Date.now() - t0, full };
}

// ── 畳み：7日より古い生の行は日ごとへ。分ごとは21日。
function readLedger() { return rt(P('usage-ledger.tsv')).split(/\r?\n/).slice(1).filter(Boolean).map(l => l.split('\t')); }
function roll(force) {
  const state = loadState(); const today = localDay(Date.now());
  if (!force && state.lastRoll === today) return { skipped: 'today' };
  const cut = localDay(Date.now() - 7 * 864e5);   // この日より前を畳む
  const rows = readLedger(); const keep = [], old = [];
  for (const c of rows) (c[0].slice(0, 10) < cut ? old : keep).push(c);
  const daily = new Map();
  for (const l of rt(P('usage-daily.tsv')).split(/\r?\n/).slice(1).filter(Boolean)) { const c = l.split('\t'); daily.set(c.slice(0, 4).join('\t'), c.slice(4).map(Number)); }
  for (const c of old) { const k = [c[0].slice(0, 10), c[1], c[2], c[3]].join('\t'); const v = daily.get(k) || [0, 0, 0, 0, 0]; v[0]++; for (let q = 0; q < 4; q++) v[q + 1] += Number(c[4 + q]) || 0; daily.set(k, v); }
  if (old.length) {
    wtAtomic(P('usage-daily.tsv'), '日\t枠\t誰\tモデル\t返事数\t入力\t出力\tキャッシュ読み\tキャッシュ書き\n' + [...daily.entries()].sort().map(([k, v]) => k + '\t' + v.join('\t')).join('\n') + '\n');
    wtAtomic(P('usage-ledger.tsv'), LEDGER_HEAD + keep.map(c => c.join('\t')).join('\n') + (keep.length ? '\n' : ''));
  }
  // 分ごと：まとめ直して21日より古い物を落とす
  const mins = loadMinutes(); const lim = Math.floor((Date.now() - 21 * 864e5) / 60000); let nm = 0; const out = [];
  for (const [k, v] of mins) { if (Number(k.split('\t')[0]) < lim) continue; out.push(k + '\t' + v.join('\t')); nm++; }
  wtAtomic(P('usage-min.tsv'), out.join('\n') + (out.length ? '\n' : ''));
  state.lastRoll = today; wjAtomic(P('usage-pos.json'), state);
  return { folded: old.length, kept: keep.length, daily: daily.size, minutes: nm };
}
function loadMinutes() { const m = new Map(); for (const l of rt(P('usage-min.tsv')).split(/\r?\n/)) { if (!l) continue; const c = l.split('\t'); const k = c[0] + '\t' + c[1]; const v = m.get(k) || [0, 0, 0, 0]; for (let q = 0; q < 4; q++) v[q] += Number(c[2 + q]) || 0; m.set(k, v); } return m; }

// ── 重みの合わせ直し
function solve(A, y) {   // 正規方程式をガウスの消去で
  const n = y.length; const M = A.map((r, i) => r.concat([y[i]]));
  for (let i = 0; i < n; i++) { let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]];
    if (Math.abs(M[i][i]) < 1e-12) return null; for (let k = 0; k < n; k++) { if (k === i) continue; const f = M[k][i] / M[i][i]; for (let q = i; q <= n; q++) M[k][q] -= f * M[i][q]; } }
  return M.map((r, i) => r[n] / r[i]);
}
function loadTicks() { return rt(P('usage-ticks.tsv')).split(/\r?\n/).map(l => l.split('\t')).filter(c => c.length >= 3 && /^[0-9]+$/.test(c[0])).map(c => ({ t: Number(c[0]) * 1000, k: c[1], pct: Number(c[2]) })); }
function intervals(kind, maxGapH, maxD) {   // 隣り合う変わり目の組（同じ窓の中だけ）
  const tk = loadTicks().filter(x => x.k === kind).sort((a, b) => a.t - b.t); const out = [];
  const weekStart = t => { const ref = 1797246000000; const W = 7 * 864e5; return ref - Math.ceil((ref - t) / W) * W; };   // 週の切れ目（月 20:00 起点の7日ごと）
  for (let i = 1; i < tk.length; i++) { const a = tk[i - 1], b = tk[i]; const d = b.pct - a.pct; const h = (b.t - a.t) / 3600e3;
    if (d <= 0 || d > maxD || h > maxGapH || h <= 0) continue;
    if (kind === 'w' && weekStart(a.t) !== weekStart(b.t)) continue;
    out.push({ t0: a.t, t1: b.t, d, h }); }
  return out;
}
function famUnits(mins, t0, t1) { const m0 = Math.floor(t0 / 60000), m1 = Math.floor(t1 / 60000); const u = { Opus: 0, Sonnet: 0, Haiku: 0, Fable: 0 };
  for (let m = m0; m < m1; m++) for (const f of FAMS) { const v = mins.get(m + '\t' + f); if (v) u[f] += baseUnits(v[0], v[1], v[2], v[3]) / 1e6; } return u; }
function fit(force) {
  const old = rj(P('usage-weights.json'), null); const today = localDay(Date.now());
  if (!force && old && old.date === today) return old;
  const mins = loadMinutes(); if (!mins.size) return old || null;
  const firstMin = Math.min(...[...mins.keys()].map(k => Number(k.split('\t')[0]))) * 60000;
  const iv = intervals('w', 24, 5).filter(x => x.t0 >= firstMin + 60e3).map(x => ({ ...x, u: famUnits(mins, x.t0, x.t1) })).filter(x => FAMS.some(f => x.u[f] > 0));
  if (iv.length < 5) return old || null;
  // 一、週%はトークンの重み付き合計だけで合わせる（時間帯で変わらない前提・枠 573）： d ≈ k Σ prior_m u_m
  const Xp = iv.map(x => FAMS.reduce((s, f) => s + PRIOR[f] * x.u[f], 0));
  const k = dot(Xp, iv.map(x => x.d)) / dot(Xp, Xp), b = 0;
  // 二、モデルごとの直し δ（元の比からの外れ。使った量が少ないモデルは元の比のまま＝ridge λ=2）
  const used = FAMS.filter(f => iv.some(x => x.u[f] > 0)); const lam = 2;
  const Z = iv.map(x => used.map(f => k * PRIOR[f] * x.u[f])); const R = iv.map((x, i) => x.d - Z[i].reduce((s, z) => s + z, 0) - b * x.h);
  const nP = used.length; const A = [], y = [];
  for (let p = 0; p < nP; p++) { A.push(used.map((_, q) => Z.reduce((s, z) => s + z[p] * z[q], 0) + (p === q ? lam : 0))); y.push(Z.reduce((s, z, i) => s + z[p] * R[i], 0)); }
  const dl = solve(A, y) || used.map(() => 0);
  const scale = {}; FAMS.forEach(f => { const i = used.indexOf(f); const d = i >= 0 ? Math.max(-0.8, Math.min(4, dl[i])) : 0; scale[f] = k * PRIOR[f] * (1 + d); });
  // 合計が合うように全体を一度だけ寄せる（原点を通す最小二乗は大きな組に引かれ、週の合計を低く見る）
  { const tot = iv.reduce((s, x) => s + FAMS.reduce((a, f) => a + scale[f] * x.u[f], 0), 0); const g = iv.reduce((s, x) => s + x.d, 0) / tot; FAMS.forEach(f => { scale[f] *= g; }); }
  const kSum = iv.reduce((s, x) => s + x.d, 0) / Xp.reduce((s, x) => s + x, 0);
  const pred = x => FAMS.reduce((s, f) => s + scale[f] * x.u[f], 0) + b * x.h, predP = (x, i) => kSum * Xp[i];
  const rmse = Math.sqrt(iv.reduce((s, x) => s + (x.d - pred(x)) ** 2, 0) / iv.length);
  const rmseP = Math.sqrt(iv.reduce((s, x, i) => s + (x.d - predP(x, i)) ** 2, 0) / iv.length);
  const sumD = iv.reduce((s, x) => s + x.d, 0), sumP = iv.reduce((s, x) => s + pred(x), 0);
  // 三、セッション%：時間帯の箱ごとの倍率（セッション%の動き÷週%の動き・枠 573）。差が外れ幅より小さければ一つにまとめる
  const ivS = intervals('s', 1.5, 5).filter(x => x.t0 >= firstMin + 60e3).map(x => { const u = famUnits(mins, x.t0, x.t1); return { ...x, box: boxOf((x.t0 + x.t1) / 2), w: FAMS.reduce((s, f) => s + scale[f] * u[f], 0) }; }).filter(x => x.w > 0);
  const session = sessionBoxes(ivS);
  const hist = ((old && old.hist) || []).filter(h => h.date !== today).concat([{ date: today, rmse, rmseS: session.rmse }]).slice(-30);
  const out = { at: new Date().toISOString(), date: today, unit: '週% ／ 100万重みトークン（重みトークン＝入力＋出力×5＋キャッシュ読み×0.1＋キャッシュ書き×1.25）', prior: PRIOR, k: k, scale,
    ratio: Object.fromEntries(FAMS.map(f => [f, r2(scale[f] / scale.Haiku)])), outsidePerHour: 0, session,
    n: iv.length, rmse, rmsePrior: rmseP, sumActual: sumD, sumPred: sumP, hist, src: 'usage-ticks.tsv（週の変わり目の隣り合う組・同じ週の中・24時間以内／セッションは1.5時間以内）×usage-min.tsv' };
  wjAtomic(P('usage-weights.json'), out); return out;
}
// 時間帯の箱：平日の日本 22:00〜翌4:00（始まりが月〜金の夜）／それ以外の平日／土日
const BOXES = ['平日夜', '平日', '土日'];
function boxOf(ms) { const d = new Date(ms); const h = d.getHours(), wd = d.getDay();
  const startWd = h < 4 ? (wd + 6) % 7 : wd;   // 0〜4時は前の日の夜の続き
  if ((h >= 22 || h < 4) && startWd >= 1 && startWd <= 5) return '平日夜';
  return (wd === 0 || wd === 6) ? '土日' : '平日'; }
function sessionBoxes(ivS) {
  const res = { boxes: {}, merged: true, mult: {}, n: ivS.length, rmse: null, spread: null };
  if (ivS.length < 5) return res;
  // 比＝セッション%の動きの合計 ÷ 週%の動き（重みトークンからの見込み）の合計。決め方が動くので直近7日だけで見る
  const recent = ivS.filter(x => x.t1 >= Date.now() - 7 * 864e5); if (recent.length >= 20) ivS = recent; res.n = ivS.length; res.days = recent.length >= 20 ? 7 : 21;
  const ratio = list => list.reduce((s, x) => s + x.d, 0) / list.reduce((s, x) => s + x.w, 0);
  const se = (list, r) => Math.sqrt(list.reduce((s, x) => s + (x.d - r * x.w) ** 2, 0)) / list.reduce((s, x) => s + x.w, 0);   // 比の揺れ（標準誤差）
  const cAll = ratio(ivS);
  for (const b of BOXES) { const L = ivS.filter(x => x.box === b); if (L.length < 3) { res.boxes[b] = { n: L.length, ratio: null }; continue; }
    const r = ratio(L); res.boxes[b] = { n: L.length, ratio: r, se: se(L, r), sumS: L.reduce((s, x) => s + x.d, 0), sumW: L.reduce((s, x) => s + x.w, 0) }; }
  // 外れ幅：二つの箱の比の差の 2σ（＝sqrt(se1²+se2²)×2）。どの組も差が外れ幅より小さければ「時間帯の差なし」
  const live = BOXES.filter(b => res.boxes[b].ratio != null); let merged = true, diff = 0, spread = 0;
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const A = res.boxes[live[i]], B = res.boxes[live[j]]; const d = Math.abs(A.ratio - B.ratio), sp = 2 * Math.sqrt(A.se ** 2 + B.se ** 2);
    if (d > diff) { diff = d; spread = sp; } if (d >= sp) merged = false; }
  res.spread = spread; res.diff = diff; res.merged = merged;
  BOXES.forEach(b => { res.mult[b] = (res.merged || res.boxes[b].ratio == null) ? cAll : res.boxes[b].ratio; });
  res.perWeekPct = cAll;
  res.rmse = Math.sqrt(ivS.reduce((s, x) => s + (x.d - res.mult[x.box] * x.w) ** 2, 0) / ivS.length);
  return res;
}
function sessMult(w, ms) { const s = w && w.session; if (!s || !s.mult) return s && s.perWeekPct || null; return s.mult[boxOf(ms)] || s.perWeekPct; }
// 3日続けて外れ幅が倍になったら trouble.md に一件（窓が呼ぶ・試しでは書かない）
function troubleNote(dry) {
  const w = weights(); if (!w || !w.hist || w.hist.length < 6) return '元が足りない（合わせ直しが6日分に満たない）';
  const h = w.hist; const base = h.slice(0, -3).map(x => x.rmse).sort((a, b) => a - b); const med = base[Math.floor(base.length / 2)];
  const last3 = h.slice(-3); if (!last3.every(x => x.rmse >= 2 * med)) return '外れ幅は倍に届いていない（基準 ' + r2(med) + '・直近 ' + last3.map(x => r2(x.rmse)).join('/') + '）';
  const f = process.env.UL_TROUBLE || P('trouble.md'); const s = rt(f);
  if (/枠の決め方が変わったかも/.test(s) && s.indexOf('枠の決め方が変わったかも') < s.indexOf('## 閉じた件')) return '開いている件にもうある';
  const nums = [...s.matchAll(/^### T([0-9]+)/gm)].map(m => Number(m[1])); const n = (nums.length ? Math.max(...nums) : 0) + 1;
  const item = '### T' + n + ' 枠の決め方が変わったかも（使用量の重み）\n- いつ：' + last3.map(x => x.date).join('・') + '\n- 何が：usage-ledger.js の合わせ直しの外れ幅（週%）が3日続けて基準の倍以上（基準 ' + r2(med) + '・直近 ' + last3.map(x => r2(x.rmse)).join('/') + '）。\n- 元：使用量の上限の数え方（モデルの重み・時間帯）が変わったかもしれない。\n- 直し：node ~/.claude/usage-ledger.js fit --force の重みと箱ごとの倍率を見比べ、外れ続けるなら重みの元の比を見直す。\n- 確かめ：usage-weights.json の hist の外れ幅が基準の倍を切る。\n- 再発：0\n\n';
  if (dry) return '（試し・書かない）\n' + item;
  const at = s.indexOf('## 閉じた件'); const ns = at >= 0 ? s.slice(0, at) + item + s.slice(at) : s + '\n' + item; fs.writeFileSync(f, ns); return 'trouble.md に T' + n + ' を足した';
}
// 決まった刻の間を、合わせた式で説明できるか（予測と実際の差）
function explain(from, to, actS, actW) {
  const w = weights(); const mins = loadMinutes(); const t0 = parseLocal(from), t1 = parseLocal(to);
  const u = famUnits(mins, t0, t1); const wk = FAMS.reduce((s, f) => s + (w ? w.scale[f] : 0) * u[f], 0);
  let ss = 0; for (let t = t0; t < t1; t += 60e3) { const uu = famUnits(mins, t, t + 60e3); ss += sessMult(w, t) * FAMS.reduce((s, f) => s + w.scale[f] * uu[f], 0); }
  const byF = FAMS.filter(f => u[f] > 0).map(f => f + ' ' + r2(w.scale[f] * u[f])).join('・');
  return from.slice(11, 16) + '〜' + to.slice(11, 16) + '：週 予測 +' + r2(wk) + '%（' + byF + '）実際 +' + actW + '%（差 ' + r2(wk - actW) + '）／セッション 予測 +' + r1(ss) + '%（箱 ' + boxOf(t0) + ' 倍率 ' + r2(sessMult(w, t0)) + '）実際 +' + actS + '%（差 ' + r1(ss - actS) + '）';
}
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
function weights() { const w = rj(P('usage-weights.json'), null); if (w && w.scale) return w; return null; }
function pctOf(w, model, i, o, cr, cw) { const f = fam(model); const s = w ? w.scale[f] : PRIOR[f] * 0.02; return s * baseUnits(i, o, cr, cw) / 1e6; }

// ── 枠ごとの勘定
function shireiRuns() {   // shirei-ledger.tsv：刻・仕事・名・モデル・何を・見込み分・実測分・状・数
  return rt(P('shirei-ledger.tsv')).split(/\r?\n/).slice(1).map(l => l.split('\t')).filter(c => c.length >= 8).map(c => ({ t: parseLocal(c[0]), job: c[1], fr: frameOf(c[1]), name: c[2], model: c[3], what: c[4], st: c[7] }));
}
function runsFromLedger(rows, w) {   // 手伝い1本（ファイル）ごとにまとめる：セッション＋誰＋枠で束ね、最初の刻で
  const runs = new Map();
  for (const c of rows) { if (!/^hataraki-|^司令塔$/.test(c[2])) continue; const key = c[9] + '|' + c[2] + '|' + c[1];
    let r = runs.get(key); if (!r) runs.set(key, r = { who: c[2], fr: c[1], t0: parseLocal(c[0]), pct: {}, tok: {}, base: {} });
    const f = fam(c[3]); const v = c.slice(4, 8).map(Number); r.pct[f] = (r.pct[f] || 0) + pctOf(w, c[3], ...v); r.base[f] = (r.base[f] || 0) + baseUnits(...v) / 1e6; }
  return [...runs.values()];
}
function frameTable(daysBack) {
  const w = weights(); const raw = readLedger().filter(c => !daysBack || parseLocal(c[0]) >= Date.now() - daysBack * 864e5);
  // 畳んだ日（usage-daily.tsv）も枠ごとの勘定には入れる（日・枠・誰・モデル・返事数・入力…）。やり直しの付け替えは本ごとに分かる生の7日だけ
  const folded = daysBack ? [] : rt(P('usage-daily.tsv')).split(/\r?\n/).slice(1).filter(Boolean).map(l => l.split('\t')).map(c => [c[0] + ' 12:00:00', c[1], c[2], c[3], c[5], c[6], c[7], c[8]]);
  const rows = folded.concat(raw);
  const fr = new Map(); const opusS = w ? w.scale.Opus : PRIOR.Opus * 0.02;
  const ledgerRuns = shireiRuns();
  for (const c of rows) { const key = c[1] || '（枠なし）'; let e = fr.get(key); if (!e) fr.set(key, e = { fr: key, tot: 0, byFam: {}, win: 0, work: 0, shirei: 0, other: 0, allOpus: 0, redo: {}, t0: parseLocal(c[0]) });
    const v = c.slice(4, 8).map(Number); const p = pctOf(w, c[3], ...v); const f = fam(c[3]);
    e.tot += p; e.byFam[f] = (e.byFam[f] || 0) + p;
    if (c[2] === '窓') e.win += p; else if (/^hataraki-/.test(c[2])) e.work += p; else if (c[2] === '司令塔') e.shirei += p; else e.other += p;
    e.allOpus += /^hataraki-/.test(c[2]) ? opusS * baseUnits(...v) / 1e6 : p; }
  // やり直し：shirei-ledger の fail と、同じ枠・同じ名の「何を」の出し直し → その後の本の分を、やり直させた側（落ちた本）のモデルに付け替える
  const runs = runsFromLedger(rows, w);
  for (const e of fr.values()) {
    const L = ledgerRuns.filter(x => x.fr && e.fr.split('・').some(n => x.fr.split('・').includes(n))).sort((a, b) => a.t - b.t);
    for (let i = 0; i < L.length; i++) { const prev = L.slice(0, i).reverse().find(x => x.st === 'fail' || (x.what && x.what === L[i].what)); if (!prev) continue;
      const run = runs.filter(r => r.who === L[i].name && Math.abs(r.t0 - L[i].t) < 15 * 60e3).sort((a, b) => Math.abs(a.t0 - L[i].t) - Math.abs(b.t0 - L[i].t))[0]; if (!run) continue;
      const toF = fam(prev.model); for (const f in run.pct) { e.byFam[f] -= run.pct[f]; e.byFam[toF] = (e.byFam[toF] || 0) + run.pct[f]; e.redo[toF] = (e.redo[toF] || 0) + run.pct[f]; } }
  }
  return [...fr.values()];
}
function fmtFrame(e) { const fams = FAMS.filter(f => (e.byFam[f] || 0) >= 0.05).map(f => f + ' ' + r2(e.byFam[f]) + '%').join('・');
  const save = e.allOpus - e.tot; const redo = Object.keys(e.redo).filter(f => e.redo[f] >= 0.05).map(f => f + r2(e.redo[f])).join('・');
  return '枠 ' + e.fr + '：計 ' + r2(e.tot) + '%（' + (fams || '0') + '）窓 ' + r2(e.win) + '・働き手 ' + r2(e.work) + '・司令塔 ' + r2(e.shirei) + (e.other >= 0.05 ? '・他 ' + r2(e.other) : '') + '／全部 Opus なら ' + r2(e.allOpus) + '%（浮いた ' + r2(save) + '）' + (redo ? '／やり直し ' + redo : ''); }

// ── 見込みと帯
function nowWeek() {
  const sl = rj(P('usage.json'), null), fr = rj(P('usage-frac.json'), null), good = rj(process.env.UL_GOOD || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/usage-good.json', null);
  const rl = sl && sl.rate_limits || {}; let w = rl.seven_day ? rl.seven_day.used_percentage : null, s = rl.five_hour ? rl.five_hour.used_percentage : null;
  let wReset = rl.seven_day ? rl.seven_day.resets_at * 1000 : null, sReset = rl.five_hour ? rl.five_hour.resets_at * 1000 : null;
  if (fr && fr.w && fr.w.frac != null && w != null && fr.w.pct === w) w += fr.w.frac; if (fr && fr.s && fr.s.frac != null && s != null && fr.s.pct === s) s += fr.s.frac;
  const slAt = sl ? Date.parse(sl.at) : 0;
  if (good && good.body && Date.parse(good.at) > slAt - 5 * 60e3) { const b = good.body;
    if (b.seven_day && b.seven_day.utilization_precise != null) { w = b.seven_day.utilization_precise; wReset = Date.parse(b.seven_day.resets_at) || wReset; }
    if (b.five_hour && b.five_hour.utilization_precise != null && Date.parse(b.five_hour.resets_at) > Date.now()) { s = b.five_hour.utilization_precise; sReset = Date.parse(b.five_hour.resets_at) || sReset; } }
  if (sReset && sReset < Date.now()) { s = 0; }
  return { w, s, wReset, sReset };
}
function band() {
  const w = weights(); const rows = readLedger(); const now = Date.now(); const nw = nowWeek();
  const sumSince = (ms) => { const o = { Opus: 0, Sonnet: 0, Haiku: 0, Fable: 0 }; for (const c of rows) { const t = parseLocal(c[0]); if (t < ms) continue; o[fam(c[3])] += pctOf(w, c[3], ...c.slice(4, 8).map(Number)); } return o; };
  const midnight = parseLocal(localDay(now) + ' 00:00:00');
  const today = sumSince(midnight), d24 = sumSince(now - 864e5), h1 = sumSince(now - 3600e3);
  const tot = o => FAMS.reduce((s, f) => s + o[f], 0);
  const outside = w ? w.outsidePerHour || 0 : 0;
  const ratePerH = (tot(d24) + outside * 24) / 24;   // 週%/時（直近24時間の減り方）
  let atReset = null, hitW = null;
  if (nw.w != null && nw.wReset) { const hrs = Math.max(0, (nw.wReset - now) / 3600e3); atReset = nw.w + ratePerH * hrs; if (atReset >= 100 && ratePerH > 0) hitW = now + (100 - nw.w) / ratePerH * 3600e3; }
  let hitS = null, sRate = null;
  if (w && w.session && w.session.perWeekPct && nw.s != null) {   // 週%の減り（直近1時間）に、これから通る時間帯の箱の倍率を掛けて10分ずつ進める（週の見込みには掛けない・枠 573）
    const wRate = tot(h1); sRate = sessMult(w, now) * wRate; let s = nw.s, t = now; const end = nw.sReset || now + 5 * 3600e3;
    while (wRate > 0 && t < end && s < 100) { const step = Math.min(600e3, end - t); s += sessMult(w, t) * wRate * step / 3600e3; t += step; if (s >= 100) hitS = t; } }
  const md = ms => { const d = new Date(ms); return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hhmm(ms); };
  let text = '週：今' + (nw.w == null ? '?' : r1(nw.w)) + '%・リセット時の見込み' + (atReset == null ? '?' : Math.round(Math.min(atReset, 100))) + '%' + (hitW ? '（' + md(hitW) + '頃に100%）' : '') +
    '／今日の内訳 Opus' + r1(today.Opus) + ' Sonnet' + r1(today.Sonnet) + ' Haiku' + r1(today.Haiku) + (today.Fable >= 0.05 ? ' Fable' + r1(today.Fable) : '');
  text += '／セッション：今' + (nw.s == null ? '?' : Math.round(nw.s)) + '%・' + (hitS ? hhmm(hitS) + '頃に上限' : (nw.sReset ? '上限に当たらない（' + hhmm(nw.sReset) + 'に戻る）' : '見込みなし'));
  return { text, at: new Date().toISOString(), week: { now: nw.w, atReset, left: atReset == null ? null : Math.max(0, 100 - atReset), resetsAt: nw.wReset, hit100At: hitW, ratePerHour: ratePerH },
    session: { now: nw.s, hitAt: hitS, resetsAt: nw.sReset, ratePerHour: sRate }, today, fitted: !!w };
}

// ── 司令塔への戻し
function frameTypes() {   // 橋の控え（koushu-state/senko/bridge-archive/*.md）の「枠 N」の節の【型：…】
  const map = {}; let files = []; try { files = fs.readdirSync(path.join(STATE_REPO, 'senko', 'bridge-archive')).filter(n => n.endsWith('.md')); } catch (e) { }
  for (const n of files) { const s = rt(path.join(STATE_REPO, 'senko', 'bridge-archive', n)); const parts = s.split(/\n(?=#{2,4} )/);
    for (const p of parts) { const h = p.split('\n')[0]; if (/札/.test(h)) continue; const m = h.match(/枠\s*([0-9]+)/); if (!m) continue; const t = p.match(/【型：([^】]+)】/) || p.match(/型：(書き替え|調べ|急ぎ|線|採用)/); if (t && !map[m[1]]) map[m[1]] = t[1].trim(); } }
  return map;
}
function pickTable() {
  const w = weights(); const rows = readLedger(); const types = frameTypes(); const runs = runsFromLedger(rows, w).filter(r => /^hataraki-/.test(r.who)); const L = shireiRuns();
  for (const l of rt(P('usage-daily.tsv')).split(/\r?\n/).slice(1).filter(Boolean)) { /* 畳んだ日は本ごとに分けられないので、型ごとの勘定は生の7日だけ */ }
  const T = new Map();
  for (const r of runs) { const f = Object.keys(r.pct).sort((a, b) => r.pct[b] - r.pct[a])[0]; const ty = (r.fr.split('・').map(n => types[n]).find(Boolean)) || '型なし';
    const key = ty + '\t' + f; let e = T.get(key); if (!e) T.set(key, e = { ty, f, frames: new Set(), runs: 0, pct: 0, redo: 0 });
    e.frames.add(r.fr); e.runs++; e.pct += FAMS.reduce((s, q) => s + (r.pct[q] || 0), 0);
    const m = L.filter(x => x.name === r.who && Math.abs(x.t - r.t0) < 15 * 60e3).sort((a, b) => Math.abs(a.t - r.t0) - Math.abs(b.t - r.t0))[0];
    if (m) { const later = L.find(x => x.t > m.t && x.fr === m.fr && x.what === m.what); if (m.st === 'fail' || later) e.redo++; } }
  // 生の7日に本が無い型も、shirei-ledger の数だけはやり直し率として出す
  const lines = ['型\tモデル\t枠数\t本数\t1枠あたり%\t1本あたり%\tやり直し率'];
  for (const e of [...T.values()].sort((a, b) => a.ty.localeCompare(b.ty) || a.f.localeCompare(b.f))) lines.push([e.ty, e.f, e.frames.size, e.runs, r2(e.pct / Math.max(1, e.frames.size)), r2(e.pct / Math.max(1, e.runs)), Math.round(e.redo / Math.max(1, e.runs) * 100) + '%'].join('\t'));
  const byM = {}; for (const x of L) { const f = fam(x.model); const o = byM[f] = byM[f] || { n: 0, fail: 0 }; o.n++; if (x.st === 'fail') o.fail++; }
  lines.push('（shirei-ledger 全体）' + Object.keys(byM).map(f => f + ' ' + byM[f].n + '本・落ち ' + byM[f].fail).join('／'));
  return lines.join('\n');
}

// ── 枠 560 の前後（前＝働き手は Opus だけ）
function compare() {
  const T560 = 1796759147000; const fr = frameTable(0).filter(e => e.fr !== '（枠なし）');
  const side = (list) => { const n = list.length || 1; const s = k => list.reduce((a, e) => a + e[k], 0);
    return { n: list.length, tot: s('tot') / n, work: s('work') / n, win: s('win') / n, allOpus: s('allOpus') / n }; };
  const withWork = fr.filter(e => e.work > 0.01);
  const before = side(withWork.filter(e => e.t0 < T560)), after = side(withWork.filter(e => e.t0 >= T560));
  return { before, after,
    text: '働き手を使った枠の1枠あたり：560 前（Opus だけ）' + before.n + '枠 計' + r2(before.tot) + '%（働き手 ' + r2(before.work) + '）／560 後 ' + after.n + '枠 計' + r2(after.tot) + '%（働き手 ' + r2(after.work) + '・全部 Opus なら ' + r2(after.allOpus) + '%・浮いた ' + r2(after.allOpus - after.tot) + '）' };
}

// ── selftest
function selftest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-ul-')); const proj = path.join(tmp, 'projects', 'C--x-koushu-handan'); fs.mkdirSync(path.join(proj, 'S1', 'subagents'), { recursive: true });
  const ts = new Date(Date.now() - 20 * 60e3).toISOString();
  const line = (id, model, u, side, extra) => JSON.stringify(Object.assign({ type: 'assistant', isSidechain: !!side, sessionId: 'S1', timestamp: ts, message: { model, id, type: 'message', role: 'assistant', content: [{ type: 'text', text: '秘密の文 "usage":{ を含む' }], usage: u } }, extra || {}));
  const U = (i, o, cr, cw) => ({ input_tokens: i, output_tokens: o, cache_read_input_tokens: cr, cache_creation_input_tokens: cw });
  const main = path.join(proj, 'S1.jsonl');
  fs.writeFileSync(main, [line('msg_A', 'claude-opus-5-5', U(2, 100, 1000, 200)), line('msg_A', 'claude-opus-5-5', U(2, 100, 1000, 200)), line('msg_A', 'claude-opus-5-5', U(2, 100, 1000, 200)),
    JSON.stringify({ type: 'user', toolUseResult: { usage: U(9, 9, 9, 9) }, timestamp: ts }), line('msg_B', 'claude-opus-5-5', U(1, 30, 5000, 0))].join('\n') + '\n');
  const sub = path.join(proj, 'S1', 'subagents', 'agent-x.jsonl');
  fs.writeFileSync(sub, [line('msg_C', 'claude-sonnet-5-5', U(1, 10, 300, 400), true), line('msg_C', 'claude-sonnet-5-5', U(1, 50, 300, 400), true), line('msg_C', 'claude-sonnet-5-5', U(1, 120, 300, 400), true), line('msg_D', 'claude-haiku-5-5', U(1, 7, 0, 50), true)].join('\n') + '\n');
  fs.writeFileSync(path.join(proj, 'S1', 'subagents', 'agent-x.meta.json'), JSON.stringify({ agentType: 'hataraki-3', description: 'hataraki-3：572 使用量の台帳' }));
  const old = fs.statSync(sub).mtime; const past = new Date(Date.now() - 15 * 60e3); fs.utimesSync(sub, past, past); fs.utimesSync(main, past, past);
  const env = Object.assign({}, process.env, { UL_HOME: tmp, UL_PROJECTS: path.join(tmp, 'projects') });
  const run = a => require('child_process').execFileSync(process.execPath, [__filename, ...a], { env, encoding: 'utf8', timeout: 60000 });
  const res = []; const ok = (name, c) => res.push((c ? 'PASS ' : 'FAIL ') + name);
  let t = Date.now(); run(['ingest', '--since', '2000-01-01']); const ms1 = Date.now() - t;
  const L = () => rt(path.join(tmp, 'usage-ledger.tsv')).split('\n').slice(1).filter(Boolean).map(l => l.split('\t'));
  let rows = L(); const sum = (rs, q) => rs.reduce((s, c) => s + Number(c[q]), 0);
  ok('本体の同じ id 3行→1回（出力 100+30=130）', sum(rows.filter(c => c[2] === '窓'), 5) === 130 && rows.filter(c => c[2] === '窓').length === 2);
  ok('手伝いの同じ id 10/50/120→120（+7=127）', sum(rows.filter(c => c[2] === 'hataraki-3'), 5) === 127 && rows.filter(c => c[2] === 'hataraki-3').length === 2);
  ok('入力1の行も数える（入力 2+1、読み 1000+5000）', sum(rows.filter(c => c[2] === '窓'), 4) === 3 && sum(rows.filter(c => c[2] === '窓'), 6) === 6000);
  ok('道具の結果（user 行の usage）は数えない', rows.length === 4);
  ok('枠番号を名札から（572）', rows.filter(c => c[2] === 'hataraki-3').every(c => c[1] === '572'));
  ok('文は写さない', !rt(path.join(tmp, 'usage-ledger.tsv')).includes('秘密'));
  fs.appendFileSync(main, line('msg_E', 'claude-opus-5-5', U(1, 44, 10, 10)) + '\n'); fs.utimesSync(main, past, past);
  t = Date.now(); const o2 = JSON.parse(run(['ingest', '--since', '2000-01-01'])); const ms2 = Date.now() - t;
  rows = L(); ok('二度目は足した分だけ（+1行・出力44）', rows.length === 5 && o2.rows === 1 && rows[4][5] === '44');
  const o3 = JSON.parse(run(['ingest', '--since', '2000-01-01'])); ok('三度目は0行', o3.rows === 0);
  // 書きかけ：動いているファイルの末尾の id は持ち越し、出力が増えても1行
  fs.appendFileSync(sub, line('msg_F', 'claude-sonnet-5-5', U(1, 5, 0, 0), true) + '\n');
  run(['ingest', '--since', '2000-01-01']); fs.appendFileSync(sub, line('msg_F', 'claude-sonnet-5-5', U(1, 60, 0, 0), true) + '\n' + line('msg_G', 'claude-sonnet-5-5', U(1, 1, 0, 0), true) + '\n');
  fs.utimesSync(sub, past, past); run(['ingest', '--since', '2000-01-01']); rows = L();
  const F = rows.filter(c => c[8] === 'msg_F'.slice(-12)); ok('書きかけの id は一番大きい値で（60）', sum(F, 5) === 60);
  fs.rmSync(tmp, { recursive: true, force: true });
  return res.join('\n') + '\n所要：一度目 ' + ms1 + 'ms・二度目 ' + ms2 + 'ms（node の立ち上がり込み）';
}

// ── 入口
const cmd = args[0] || 'band';
if (cmd === 'ingest') { console.log(JSON.stringify(ingest())); }
else if (cmd === 'roll') { console.log(JSON.stringify(roll(has('--force')))); }
else if (cmd === 'fit') { const w = fit(has('--force')); console.log(w ? JSON.stringify(w, null, 1) : '合わせ直す元が足りない'); }
else if (cmd === 'frames') { const top = Number(opt('--top', 5)); const list = frameTable(Number(opt('--days', 0))).sort((a, b) => b.tot - a.tot).slice(0, top); console.log(list.map(fmtFrame).join('\n')); }
else if (cmd === 'band') { const b = band(); console.log(has('--json') ? JSON.stringify(b) : b.text); }
else if (cmd === 'pick-table') { console.log(pickTable()); }
else if (cmd === 'compare') { console.log(compare().text); }
else if (cmd === 'tick') { const t0 = Date.now(); const i = ingest(); const r = roll(false); const f = fit(false); try { troubleNote(false); } catch (e) { } const b = band(); b.ingest = i; wjAtomic(P('usage-band.json'), b); console.log(JSON.stringify({ ms: Date.now() - t0, rows: i.rows, roll: r.skipped || r.folded, fitDate: f && f.date, band: b.text })); }
else if (cmd === 'selftest') { console.log(selftest()); }
else if (cmd === 'trouble-note') { console.log(troubleNote(has('--dry'))); }
else if (cmd === 'explain') { console.log(explain(args[1] + ' ' + args[2], args[3] + ' ' + args[4], Number(args[5]), Number(args[6]))); }
else { console.log('使い方：ingest|roll|fit|frames|band|pick-table|compare|tick|selftest'); process.exitCode = 2; }
