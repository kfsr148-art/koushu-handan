#!/usr/bin/env node
/* tools/w707-loud.js — 公開の声の大きさを測る（枠 707・本人「判定の声がとにかく小さい」）
   ＊声は作り直さない。測るだけ。
   ＊測る物：voice-used.txt の名（advy・advx。置き場は pack-site.js の voiceRel）＋ voice/ の下の台帳で絞らない声（adva・advc・advs … gate）。
     voice-used.txt が無ければ、直下と voice/ の下の adv*.m4a・color-*.m4a を全部。
   ＊一本ずつ ffmpeg -nostats -i X -af ebur128=peak=true -f null - を回し、Integrated Loudness（LUFS）と True Peak（dBTP）を取る。
     並べるのは os.cpus().length 本。一本の上限 20 秒（SIGKILL）。全体の区切り W707_MAX_SEC（既定 1300 秒・job.yml の 1500 秒より短く）。
   ＊書く物：reports/w707-loud.tsv（名・LUFS・dBTP）と reports/w707-loud.md（組ごとの件数・中央値・10%点・90%点・-18 LUFS より小さい数・-1 dBTP を超える数）
   ＊使い方：node tools/w707-loud.js [--start N] [--limit N] [--out <接頭>]
       --out を付けると reports/<接頭>.md・.tsv に書く（手元の試しで本番の綴りを汚さない）。 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] != null ? args[i + 1] : d; };
const START = Number(arg('--start', 0)), LIMIT = Number(arg('--limit', 0)), EVERY = Number(arg('--every', 1)) || 1;   // --every N＝名簿の N 本に一本だけ測る（全体の区切りに掛けないため・枠 707）
const OUT = path.join(ROOT, 'reports', arg('--out', 'w707-loud'));
const PER_MS = 20000, MAX_SEC = Number(process.env.W707_MAX_SEC || 1300);
const JOBS = Math.max(1, Number(process.env.W707_JOBS || os.cpus().length));
const QUIET = -18, HOT = -1;

// ---- 測る名簿 ----
function listVoices() {
  const seen = new Map();   // 名 → 道
  const add = (name, p) => { if (!seen.has(name) && fs.existsSync(p)) { seen.set(name, p); } };
  let rel = null; try { rel = require(path.join(ROOT, 'pack-site.js')).voiceRel; } catch (e) { rel = null; }
  const used = path.join(ROOT, 'voice-used.txt');
  const walk = (d, f) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; } for (const x of es) { const p = path.join(d, x.name); if (x.isDirectory()) { walk(p, f); } else { f(x.name, p); } } };
  if (fs.existsSync(used)) {
    for (const l of fs.readFileSync(used, 'utf8').split(/\r?\n/)) {
      const n = l.trim(); if (!n || n[0] === '#' || !/\.m4a$/.test(n)) { continue; }
      const cands = [rel ? path.join(ROOT, rel(n) || n) : null, path.join(ROOT, n)].filter(Boolean);
      const p = cands.find(c => fs.existsSync(c)); if (p) { seen.set(n, p); }
    }
    // 台帳で絞らない声（advy・advx 以外）は voice/ の下を全部
    walk(path.join(ROOT, 'voice'), (n, p) => { if (/\.m4a$/.test(n) && !/^(advy|advx)-/.test(n)) { add(n, p); } });
  } else {
    for (const n of fs.readdirSync(ROOT)) { if (/^(adv.*|color-.*)\.m4a$/.test(n)) { add(n, path.join(ROOT, n)); } }
    walk(path.join(ROOT, 'voice'), (n, p) => { if (/^(adv.*|color-.*)\.m4a$/.test(n)) { add(n, p); } });
  }
  return [...seen.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1);
}

// ---- 組の名（名の頭から） ----
let DIAL = null; try { DIAL = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-advice-dial.json'), 'utf8')); } catch (e) { DIAL = null; }
function groups(name) {
  const s = name.replace(/\.m4a$/, ''), t = s.split('-'), g = [];
  g.push('種類 ' + t[0]);   // advy・advx・adva・advc・… ・color・gate
  if (t[0] === 'advy') {
    // 名は字の印（advy-<8桁>）で方言は名に出ない。読みの字の長さで「部品（6字まで）」と「文」に分ける
    const txt = DIAL && DIAL[s]; if (txt != null) { g.push('advy ' + (String(txt).length <= 6 ? '部品（6字まで）' : '文')); }
  } else if (t[0] === 'advx' && t.length > 2) {
    g.push('人格 ' + t[1]);
  } else if (/^adv[a-w]$/.test(t[0]) && t.length > 1) {
    g.push(t[0] + ' ' + t[1]);   // advc-blunt-… → advc blunt（人格や場の名）
  }
  return g;
}

// ---- 一本を測る ----
function measure(p) {
  return new Promise(res => {
    let out = '', done = false;
    const c = cp.spawn('ffmpeg', ['-nostats', '-hide_banner', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { stdio: ['ignore', 'ignore', 'pipe'] });
    const tm = setTimeout(() => { if (!done) { try { c.kill('SIGKILL'); } catch (e) { /* */ } } }, PER_MS);
    c.stderr.on('data', d => { out += d; if (out.length > 400000) { out = out.slice(-200000); } });
    const fin = (err) => {
      if (done) { return; } done = true; clearTimeout(tm);
      const sum = out.slice(out.lastIndexOf('Summary:'));
      const mi = /I:\s+(-?[0-9.]+|-inf|nan)\s+LUFS/.exec(sum);
      const mp = /True peak:\s*[\r\n]+\s*Peak:\s+(-?[0-9.]+|-inf|nan)\s+dBFS/.exec(sum);
      const num = m => m && isFinite(Number(m[1])) ? Number(m[1]) : null;
      res({ lufs: num(mi), tp: num(mp), err: err || (mi ? '' : '要約が無い') });
    };
    c.on('error', e => fin('起こせない: ' + e.message));
    c.on('close', (code, sig) => fin(sig === 'SIGKILL' ? '20秒で切った' : (code ? '終了コード ' + code : '')));
  });
}

// ---- 数え ----
function q(sorted, r) { if (!sorted.length) { return null; } const i = (sorted.length - 1) * r, lo = Math.floor(i), hi = Math.ceil(i); return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo); }
const f1 = v => v == null ? '—' : v.toFixed(1);
function stats(rows) {
  const L = rows.map(r => r.lufs).filter(v => v != null).sort((a, b) => a - b);
  const P = rows.map(r => r.tp).filter(v => v != null).sort((a, b) => a - b);
  return { n: rows.length, nl: L.length, med: q(L, 0.5), p10: q(L, 0.1), p90: q(L, 0.9), pmed: q(P, 0.5), pmax: P.length ? P[P.length - 1] : null, quiet: L.filter(v => v < QUIET).length, hot: P.filter(v => v > HOT).length };
}

(async () => {
  const t0 = Date.now();
  try { cp.execFileSync('ffmpeg', ['-version'], { stdio: 'ignore', timeout: 10000 }); } catch (e) { console.log('ffmpeg が無い。測れない'); process.exit(2); }
  let list = listVoices(); const all = list.length;
  list = list.slice(START, LIMIT > 0 ? START + LIMIT : undefined).filter(function(_, i){ return i % EVERY === 0; });
  console.log('名簿 ' + all + '本・測る ' + list.length + '本（' + START + ' から）・並べ ' + JOBS + '本・一本の上限 ' + PER_MS / 1000 + '秒・全体の区切り ' + MAX_SEC + '秒');
  const rows = new Array(list.length); let next = 0, fin = 0, cut = false;
  async function worker() {
    while (true) {
      if ((Date.now() - t0) / 1000 > MAX_SEC) { cut = true; return; }
      const i = next++; if (i >= list.length) { return; }
      const [name, p] = list[i];
      rows[i] = Object.assign({ name }, await measure(p)); fin++;
      if (fin % 500 === 0) { console.log(fin + '本済み（' + Math.round((Date.now() - t0) / 1000) + '秒）'); }
    }
  }
  await Promise.all(Array.from({ length: JOBS }, worker));
  const got = rows.filter(Boolean);
  const sec = Math.round((Date.now() - t0) / 1000);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT + '.tsv', ['名\tLUFS\tdBTP'].concat(got.map(r => [r.name, r.lufs == null ? '' : r.lufs.toFixed(1), r.tp == null ? '' : r.tp.toFixed(1)].join('\t'))).join('\n') + '\n');
  const G = new Map(); const put = (k, r) => { if (!G.has(k)) { G.set(k, []); } G.get(k).push(r); };
  for (const r of got) { put('全部', r); for (const k of groups(r.name)) { put(k, r); } }
  const keys = [...G.keys()].sort((a, b) => a === '全部' ? -1 : b === '全部' ? 1 : (a < b ? -1 : 1));
  const errs = got.filter(r => r.err);
  const md = [];
  md.push('# 声の大きさの測り（枠 707）', '');
  md.push('- 測り：`ffmpeg -nostats -i X -af ebur128=peak=true -f null -` の要約（Integrated Loudness・True Peak）');
  md.push('- 名簿 ' + all + '本のうち ' + got.length + '本を測った（' + START + ' から' + (LIMIT ? '・' + LIMIT + '本まで' : '') + '' + (EVERY > 1 ? '・' + EVERY + ' 本に一本' : '') + '）・' + sec + '秒・並べ ' + JOBS + '本' + (cut ? '・**全体の区切り ' + MAX_SEC + '秒で切った（残り ' + (list.length - got.length) + '本は --start ' + (START + got.length) + ' で続きから）**' : ''));
  md.push('- 測れなかった物 ' + errs.length + '本' + (errs.length ? '（例：' + errs.slice(0, 5).map(r => r.name + ' ' + r.err).join('・') + '）' : ''));
  md.push('- 目安：配信の声の並（-16 LUFS・-1 dBTP）。-18 LUFS より小さい物を「小さい」、-1 dBTP を超える物を「割れの恐れ」と数える');
  md.push('- advy は名が字の印（advy-<8桁>）で、方言は名に出ない。読みの字の長さで「部品（6字まで）」と「文」に分けた。0.4 秒に満たない短い声は Integrated が出ない（-70 や nan）ので数から外れる', '');
  md.push('| 組 | 件数 | 測れた | LUFS 中央値 | 10%点 | 90%点 | -18 より小 | dBTP 中央値 | dBTP 最大 | -1 dBTP 超 |');
  md.push('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const k of keys) { const s = stats(G.get(k)); md.push('| ' + k + ' | ' + s.n + ' | ' + s.nl + ' | ' + f1(s.med) + ' | ' + f1(s.p10) + ' | ' + f1(s.p90) + ' | ' + s.quiet + ' | ' + f1(s.pmed) + ' | ' + f1(s.pmax) + ' | ' + s.hot + ' |'); }
  md.push('');
  md.push(fs.readFileSync(path.join(__dirname, 'w707-loud-plan.md'), 'utf8'));
  fs.writeFileSync(OUT + '.md', md.join('\n') + '\n');
  const s = stats(got);
  console.log('書いた: ' + path.relative(ROOT, OUT) + '.md・.tsv／' + got.length + '本・' + sec + '秒／全部の LUFS 中央値 ' + f1(s.med) + '（10%点 ' + f1(s.p10) + '・90%点 ' + f1(s.p90) + '）・-18 より小 ' + s.quiet + '本・-1 dBTP 超 ' + s.hot + '本' + (cut ? '／区切りで切った' : ''));
})().catch(e => { console.log('失敗: ' + e.message); process.exit(1); });
