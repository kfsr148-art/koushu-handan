#!/usr/bin/env node
// 枠 661：⚙️ 設定の「マスコットの使い方」を、二つの型（chromium 800x381 横／webkit iPhone 13 の横と縦）で確かめる。
//   本体 koushu-handan.html は読むだけ（写しも作らない・仕掛けも入れない）。小さな http でリポジトリ直下を出し、外への取得は全部断る。
//   辿り方は画面の字と釦だけ（作法15）：タイトルの「⚙️ 設定」→「マスコットの使い方」→「閉じる ✕」→ ⚙️ の列に戻る。
//   数える物：
//     ⚙️ の列：「マスコットの使い方」が見えて押せる（高さ 44px 以上）・列の釦が画面の外へはみ出していない・釦の字が釦からはみ出していない・釦どうしが重なっていない
//     #mascotUseOverlay：押すと見える・中の要素で右端が画面幅を超える物が0・左端が負の物が0・overlay の scrollWidth <= clientWidth・中の釦の字が釦からはみ出していない
//     閉じる：「閉じる ✕」で overlay が消え、⚙️ の列（「マスコットの使い方」の釦）が戻る
//   結果：reports/w661-guide-<UTC刻>.md（PASS/FAIL/INFO を一行ずつ）・写し reports/w661-guide-<型>.png。FAIL があれば終了コード 1。
//   --only <型の名>：その型だけ回す（例 --only chromium-800x381。手元で chromium だけ回す時）。上限 3分。
'use strict';
const fs = require('fs'), path = require('path'), http = require('http');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'reports');
const LIMIT_MS = 175000;

const rows = [];
const put = (ok, name, note) => { rows.push((ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL') + ' ' + name + (note ? '：' + note : '')); console.log(rows[rows.length - 1]); };
const stamp = () => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + '-' + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()); };
const STAMP = stamp();

let finished = false;
function finish() {
  if (finished) return;
  finished = true;
  fs.mkdirSync(OUT, { recursive: true });
  const fail = rows.filter(r => r.startsWith('FAIL')).length, pass = rows.filter(r => r.startsWith('PASS')).length;
  const md = '# 枠 661：⚙️「マスコットの使い方」の写し（' + STAMP + ' UTC）\n\n'
    + '結果：' + (fail ? 'FAIL' : 'PASS') + '（PASS ' + pass + '・FAIL ' + fail + '）\n\n'
    + rows.map(r => '- ' + r).join('\n') + '\n';
  const f = path.join(OUT, 'w661-guide-' + STAMP + '.md');
  fs.writeFileSync(f, md);
  console.log('書いた：' + path.relative(ROOT, f));
  process.exit(fail ? 1 : 0);
}

// リポジトリ直下だけを出す小さな http（外へは出さない）
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'video/webm', '.css': 'text/css' };
function serve() {
  const srv = http.createServer((q, res) => {
    let p;
    try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch (e) { res.writeHead(400); return res.end(); }
    if (p === '/') p = '/koushu-handan.html';
    const f = path.normalize(path.join(ROOT, p));
    if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r, j) => { srv.on('error', j); srv.listen(0, '127.0.0.1', () => r(srv)); });
}

// ⚙️ の列を測る（頁の中で走る・window に何も足さない）
function measureGear() {
  const W = window.innerWidth, H = window.innerHeight;
  const btn = [...document.querySelectorAll('button')].find(b => (b.textContent || '').trim() === 'マスコットの使い方');
  if (!btn) return { found: false, W, H };
  const vis = el => { const s = getComputedStyle(el); if (s.display === 'none' || s.visibility === 'hidden') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const row = btn.parentElement;
  const bs = [...row.querySelectorAll('button')].filter(vis);
  const R = b => { const r = b.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
  const name = b => (b.textContent || '').trim().slice(0, 16);
  const out = [], spill = [], over = [];
  let minGap = Infinity;
  bs.forEach(b => {
    const r = R(b);
    if (r.l < -0.5 || r.t < -0.5 || r.r > W + 0.5 || r.b > H + 0.5) out.push(name(b) + ' [' + [r.l, r.t, r.r, r.b].map(Math.round).join(',') + ']');
    if (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) spill.push(name(b) + ' (' + b.scrollWidth + '/' + b.clientWidth + ',' + b.scrollHeight + '/' + b.clientHeight + ')');
  });
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = R(bs[i]), c = R(bs[j]);
    const ox = Math.min(a.r, c.r) - Math.max(a.l, c.l), oy = Math.min(a.b, c.b) - Math.max(a.t, c.t);
    if (ox > 0.5 && oy > 0.5) over.push(name(bs[i]) + '×' + name(bs[j]));
    const gx = Math.max(a.l, c.l) - Math.min(a.r, c.r), gy = Math.max(a.t, c.t) - Math.min(a.b, c.b);
    const gap = Math.max(gx, gy);
    if (gap >= 0 && gap < minGap) minGap = gap;
  }
  const me = R(btn);
  return { found: true, W, H, visible: vis(btn), h: me.h, w: me.w, n: bs.length, out, spill, over, minGap: isFinite(minGap) ? Math.round(minGap * 10) / 10 : null, cols: getComputedStyle(row).gridTemplateColumns.split(' ').length };
}

// #mascotUseOverlay を測る
function measureOverlay() {
  const W = window.innerWidth, H = window.innerHeight;
  const ov = document.getElementById('mascotUseOverlay');
  if (!ov) return { found: false };
  const s = getComputedStyle(ov);
  const shown = s.display !== 'none' && s.visibility !== 'hidden' && ov.getBoundingClientRect().width > 0;
  const vis = el => { const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const tag = el => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') + '「' + (el.textContent || '').trim().slice(0, 12) + '」';
  const wide = [];
  [...ov.querySelectorAll('*')].filter(vis).forEach(el => { const r = el.getBoundingClientRect(); if (r.right > W + 0.5 || r.left < -0.5) wide.push(tag(el) + ' [' + Math.round(r.left) + '..' + Math.round(r.right) + ']'); });
  const btns = [...ov.querySelectorAll('button')].filter(vis);
  const spill = btns.filter(b => b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1).map(b => tag(b) + ' (' + b.scrollWidth + '/' + b.clientWidth + ')');
  const closeBtn = btns.find(b => (b.textContent || '').trim() === '閉じる ✕');
  const rp = ov.querySelector('.mu-repaste');
  return {
    found: true, shown, W, H, sw: ov.scrollWidth, cw: ov.clientWidth, wide, spill, nBtn: btns.length,
    closeH: closeBtn ? Math.round(closeBtn.getBoundingClientRect().height) : null,
    repaste: !!(rp && vis(rp)), repasteH: rp ? Math.round(rp.getBoundingClientRect().height) : null,
    items: ov.querySelectorAll('li').length,
  };
}

async function runOne(pw, kind, base) {
  const { browser, ctxOpt } = kind;
  const ctx = await browser.newContext(ctxOpt);
  const pg = await ctx.newPage();
  pg.setDefaultTimeout(30000);
  let blocked = 0;
  await pg.route('**/*', rt => { if (rt.request().url().startsWith(base)) return rt.continue(); blocked++; return rt.abort(); });
  const errs = [];
  pg.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 80)));
  const N = kind.name;
  try {
    await pg.goto(base + '/koushu-handan.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
    if (kind.portrait) {   // 本体は横向き専用：縦では「横にして」の覆いが出る事だけ見る（⚙️ には辿れない）
      await pg.waitForTimeout(1500);
      const rh = await pg.evaluate(() => { const e = document.querySelector('.rotate-hint'); return !!e && getComputedStyle(e).display !== 'none'; });
      put(rh, N + '：縦では「画面を横にして」の覆いが出る（本体は横向き専用）', rh ? '出た' : '出ない');
      await ctx.close().catch(() => {});
      return;
    }
    const gear = pg.locator('button.title-btn', { hasText: '⚙️ 設定' }).first();
    await gear.waitFor({ state: 'visible', timeout: 30000 });
    await gear.click({ timeout: 30000 });
    const mu = pg.locator('button', { hasText: 'マスコットの使い方' }).first();
    await mu.waitFor({ state: 'visible', timeout: 45000 });
    await pg.waitForTimeout(400);
    const g = await pg.evaluate(measureGear);
    put(g.found && g.visible, N + '：⚙️ の列に「マスコットの使い方」が見える', g.found ? '列の釦 ' + g.n + '・' + g.cols + '列・画面 ' + g.W + 'x' + g.H : '無い');
    put(g.h >= 44, N + '：「マスコットの使い方」の高さ 44px 以上', Math.round(g.h) + 'px（幅 ' + Math.round(g.w) + 'px）');
    put(g.out.length === 0, N + '：⚙️ の列の釦が画面からはみ出していない', g.out.length ? g.out.join('／') : '0');
    put(g.spill.length === 0, N + '：⚙️ の列の釦の字が釦からはみ出していない', g.spill.length ? g.spill.join('／') : '0');
    put(g.over.length === 0, N + '：⚙️ の列の釦どうしが重なっていない', g.over.length ? g.over.join('／') : '0');
    put(null, N + '：⚙️ の列の釦の間（いちばん狭い所）', g.minGap === null ? '測れない' : g.minGap + 'px');
    await mu.click({ timeout: 15000 });
    const ovl = pg.locator('#mascotUseOverlay');
    await ovl.waitFor({ state: 'visible', timeout: 15000 });
    await pg.waitForTimeout(300);
    const o = await pg.evaluate(measureOverlay);
    put(o.found && o.shown, N + '：押すと #mascotUseOverlay が見える', o.found ? '項目 ' + o.items + '・釦 ' + o.nBtn : '無い');
    put(o.wide.length === 0, N + '：overlay の中で右端が画面幅を超える・左へ出る物が0', o.wide.length ? o.wide.length + '件 ' + o.wide.slice(0, 5).join('／') : '0');
    put(o.sw <= o.cw, N + '：overlay の scrollWidth <= clientWidth', o.sw + ' <= ' + o.cw);
    put(o.spill.length === 0, N + '：overlay の釦の字が釦からはみ出していない', o.spill.length ? o.spill.join('／') : '0');
    put(o.repaste, N + '：「貼り直す」の釦が見える', o.repasteH !== null ? '高さ ' + o.repasteH + 'px' : '無い');
    put(o.closeH !== null && o.closeH >= 44, N + '：「閉じる ✕」が見えて高さ 44px 以上', o.closeH !== null ? o.closeH + 'px' : '無い');
    fs.mkdirSync(OUT, { recursive: true });
    const png = path.join(OUT, 'w661-guide-' + N + '.png');
    await pg.screenshot({ path: png, timeout: 20000 });
    put(fs.existsSync(png), N + '：写しを撮った', path.relative(ROOT, png).replace(/\\/g, '/'));
    await ovl.locator('button', { hasText: '閉じる ✕' }).first().click({ timeout: 15000 });
    await ovl.waitFor({ state: 'hidden', timeout: 15000 }).then(() => put(true, N + '：「閉じる ✕」で overlay が消える'), () => put(false, N + '：「閉じる ✕」で overlay が消える', '消えない'));
    await mu.waitFor({ state: 'visible', timeout: 15000 }).then(() => put(true, N + '：⚙️ の列が戻る（「マスコットの使い方」が見える）'), () => put(false, N + '：⚙️ の列が戻る', '戻らない'));
  } catch (e) {
    put(false, N + '：途中で止まった', String(e && e.message || e).split('\n')[0].slice(0, 160));
  }
  put(null, N + '：外への取得を断った数', String(blocked));
  if (errs.length) put(null, N + '：頁の誤り', errs.length + '件 ' + errs.slice(0, 3).join('／'));
  await ctx.close().catch(() => {});
}

async function main() {
  const hard = setTimeout(() => { put(false, '上限', '3分で切った'); finish(); }, LIMIT_MS);
  const oi = process.argv.indexOf('--only');
  const only = oi > 0 ? process.argv[oi + 1] : '';
  let pw;
  try { pw = require('playwright'); } catch (e) { put(false, 'playwright が有る', '無い'); clearTimeout(hard); return finish(); }
  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port;
  const dev = pw.devices['iPhone 13'], devL = pw.devices['iPhone 13 landscape'];
  put(!!(dev && devL), 'iPhone 13 の型（縦・横）が有る', dev && devL ? '有る' : '無い');
  const plan = [
    { name: 'chromium-800x381', engine: 'chromium', ctxOpt: { viewport: { width: 800, height: 381 } } },
    { name: 'iphone13-landscape', engine: 'webkit', ctxOpt: Object.assign({}, devL || {}) },
    { name: 'iphone13-portrait', engine: 'webkit', portrait: true, ctxOpt: Object.assign({}, dev || {}) },
  ].filter(k => !only || k.name === only);
  if (!plan.length) put(false, '回す型', '--only ' + only + ' に当たる型が無い');
  const browsers = {};
  for (const k of plan) {
    try {
      if (!browsers[k.engine]) browsers[k.engine] = await pw[k.engine].launch({ timeout: 60000 });
      k.browser = browsers[k.engine];
    } catch (e) { put(false, k.name + '：ブラウザを立てる', String(e && e.message || e).split('\n')[0].slice(0, 160)); continue; }
    await runOne(pw, k, base);
  }
  for (const b of Object.values(browsers)) await b.close().catch(() => {});
  srv.close();
  clearTimeout(hard);
  finish();
}

main().catch(e => { put(false, '走り', String(e && e.message || e).slice(0, 160)); finish(); });
