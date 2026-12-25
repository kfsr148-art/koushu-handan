// w703-test.js -- 枠 703（棚69）：⚙️ 設定の「セットアップ」の釦と、一段ずつ進む画面（v1627）の確かめ。
//   当てる事：
//     (A) ⚙️ 設定の格子に「セットアップ」の釦があり、「▶️ ずんだもんと現場猫」のすぐ後（空いていた升）にある。押す的は 44px 以上
//     (B) 押すとセットアップの画面が開き、どの段も絵が一枚以上・字は一行（折り返して二行にならない）
//     (C) ○ で次の段・× で直し方の絵と一行が出て、○（直った）まで次の段の字が出ない・◀ 前へ で戻る
//     (D) 最後まで ○ で進むと「全部できた」が出る
//     (E) 横 844x390・667x375・568x320 で（縦は本体が横向きを頼む帳を出すので当てない）、画面の外へはみ出さない（横の溢れが無い）
//     (F) 頁の誤りが無い
//   写し：reports/w703-<向き>-<段>-<刻>.png（各段の画面。× の画面も一枚）
//   使い方（雲の ubuntu）：node tools/w703-test.js
//   結果：reports/w703-<UTC刻>.md。FAIL があれば終了コード 1。上限 9 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const LIMIT_MS = 9 * 60 * 1000;
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w703-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w703 セットアップの釦と画面（' + stamp + ' UTC）', '', '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  try { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n')); } catch (e) { }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const ok = (c, m) => put(c ? 'PASS' : 'FAIL', m);
const wait = ms => new Promise(r => setTimeout(r, ms));

const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webp': 'image/webp' };
const server = http.createServer((q, res) => {
  q.resume();
  let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
  if (p === '/') p = '/koushu-handan.html';
  const f = path.normalize(path.join(ROOT, p));
  if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('no'); }
  const b = fs.readFileSync(f);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
  res.end(b);
});
const INIT = () => { HTMLMediaElement.prototype.play = function () { return Promise.resolve(); }; try { localStorage.removeItem('koushu_setup_step'); } catch (e) { } };

const READ = () => {
  const ov = document.getElementById('setupOverlay');
  if (!ov || getComputedStyle(ov).display === 'none') return null;
  const body = ov.querySelector('.su-body');
  const svgs = body ? body.querySelectorAll('svg').length : 0;
  const lineEl = body ? Array.from(body.children).find(c => c.tagName === 'DIV' && !c.querySelector('svg') && !c.querySelector('button')) : null;
  let lineRows = 0;
  if (lineEl) { const r = document.createRange(); r.selectNodeContents(lineEl); const tops = new Set(Array.from(r.getClientRects()).map(x => Math.round(x.top))); lineRows = tops.size; }
  const btns = Array.from(ov.querySelectorAll('button')).map(b => { const r = b.getBoundingClientRect(); return { t: b.textContent.trim(), h: Math.round(r.height), w: Math.round(r.width) }; });
  return { svgs, line: lineEl ? lineEl.textContent.trim() : '', lineRows, dots: (ov.querySelector('.su-dots') || {}).textContent || '', btns, overX: document.documentElement.scrollWidth > innerWidth + 1 || ov.scrollWidth > ov.clientWidth + 1 };
};

async function run(browser, base, vw, vh, tag) {
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
  await ctx.addInitScript(INIT);
  await ctx.route('**/*', rt => /^http:\/\/127\.0\.0\.1[:/]/.test(rt.request().url()) ? rt.continue() : rt.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 160)));
  page.on('dialog', d => d.dismiss().catch(() => { }));
  await page.goto(base + '/koushu-handan.html', { waitUntil: 'load', timeout: 60000 });
  try { await page.waitForSelector('#titleScreen:not(.t-loading)', { timeout: 20000 }); } catch (e) { }
  await wait(600);
  // (A) 枠 709：セットアップはタイトル画面の説明欄の隣。⚙️ 設定の格子には無い
  const A = await page.evaluate(() => {
    const bs = Array.from(document.querySelectorAll('#titleScreen button')).filter(b => b.offsetParent !== null);
    const su = bs.find(b => /セットアップ/.test(b.textContent)); const inf = bs.find(b => /説明欄/.test(b.textContent));
    if (!su || !inf) return null; const r = su.getBoundingClientRect(), q = inf.getBoundingClientRect();
    return { side: Math.abs(r.top - q.top) < 2 && r.left > q.left, h: Math.round(r.height), w: Math.round(r.width), bottom: Math.round(r.bottom), vh: innerHeight, overX: document.documentElement.scrollWidth > innerWidth + 1 };
  });
  ok(!!A && A.side && A.bottom <= A.vh && !A.overX, tag + '：(A) タイトル画面の「説明欄」の隣に「セットアップ」（' + (A ? A.w + 'x' + A.h + '・下端 ' + A.bottom + '／' + A.vh : '無い') + '）');
  await page.screenshot({ path: path.join(ROOT, 'reports', 'w703-' + tag + '-title-' + stamp + '.png') });
  await page.evaluate(() => { try { window.catRoomOpen(); } catch (e) { } }); await wait(400);
  const inSet = await page.evaluate(() => Array.from(document.querySelectorAll('#catRoomOverlay button, body > div button')).filter(b => b.offsetParent !== null && /セットアップ/.test(b.textContent) && !b.closest('#titleScreen')).length);
  ok(inSet === 0, tag + '：(A) ⚙️ 設定の格子に「セットアップ」が無い（' + inSet + '）');
  try { await page.screenshot({ path: path.join(ROOT, 'reports', 'w703-' + tag + '-settings-' + stamp + '.png') }); } catch (e) { }
  await page.evaluate(() => { const o = document.getElementById('catRoomOverlay'); if (o) o.style.display = 'none'; Array.from(document.querySelectorAll('div')).forEach(d => { if (d.style && d.style.zIndex === '' ) return; }); });
  await page.evaluate(() => { const b = Array.from(document.querySelectorAll('#titleScreen button')).find(x => /セットアップ/.test(x.textContent)); if (b) b.click(); });
  await wait(400);
  let r = await page.evaluate(READ);
  ok(!!r, tag + '：(B) セットアップの画面が開く');
  if (!r) { await ctx.close(); return errs; }
  const total = 7; let lastLine = '';
  for (let i = 0; i < total; i++) {
    r = await page.evaluate(READ);
    ok(r.svgs >= 1 && r.line && r.lineRows === 1, tag + '：(B) 段 ' + (i + 1) + '：絵 ' + r.svgs + '・字「' + r.line + '」（' + r.lineRows + ' 行）・' + r.dots);
    ok(!r.overX, tag + '：(E) 段 ' + (i + 1) + '：横の溢れが無い');
    ok(r.btns.every(b => b.h >= 44), tag + '：段 ' + (i + 1) + '：釦は全部 44px 以上（' + r.btns.map(b => b.t + ' ' + b.h).join('・') + '）');
    await page.screenshot({ path: path.join(ROOT, 'reports', 'w703-' + tag + '-' + (i + 1) + '-' + stamp + '.png') });
    // (C) × → 直し方 → ○（直った）
    if (i === 0 || i === 3) {
      await page.locator('#setupOverlay button', { hasText: '× できない' }).click(); await wait(200);
      const x = await page.evaluate(READ);
      ok(x.svgs >= 1 && /^× /.test(x.line) && x.lineRows === 1 && x.btns.some(b => b.t === '○ 直った') && !x.btns.some(b => b.t === '○ できた'), tag + '：(C) 段 ' + (i + 1) + ' の ×：直し方の絵 ' + x.svgs + '・字「' + x.line + '」・「○ 直った」まで先へ進まない');
      await page.screenshot({ path: path.join(ROOT, 'reports', 'w703-' + tag + '-' + (i + 1) + 'x-' + stamp + '.png') });
      await page.locator('#setupOverlay button', { hasText: '○ 直った' }).click(); await wait(200);
      const y = await page.evaluate(READ);
      ok(y.line !== r.line && y.line !== x.line, tag + '：(C) 段 ' + (i + 1) + '：直った後は次の段（「' + y.line + '」）');
      if (i === 3) { await page.locator('#setupOverlay button', { hasText: '◀ 前へ' }).click(); await wait(200); const z = await page.evaluate(READ); ok(z.line === r.line, tag + '：(C) ◀ 前へ で段 4 に戻る'); await page.locator('#setupOverlay button', { hasText: '○ できた' }).click(); await wait(200); }
    } else {
      await page.locator('#setupOverlay button', { hasText: '○ できた' }).click(); await wait(200);
    }
    lastLine = r.line;
  }
  r = await page.evaluate(READ);
  ok(r && /全部できた/.test(r.line) && r.svgs >= 1, tag + '：(D) 最後まで ○ で「' + (r && r.line) + '」');
  await page.screenshot({ path: path.join(ROOT, 'reports', 'w703-' + tag + '-end-' + stamp + '.png') });
  // (G) 枠 706（棚67）：説明欄を一画面ずつ送る形。開いて送り、各画面の絵・字一行・横の溢れ・釦の高さを見る
  const HP = () => {
    const ov = document.getElementById('helpPgOverlay');
    if (!ov || getComputedStyle(ov).display === 'none') return null;
    const body = ov.querySelector('.hp-body'); const line = body.querySelector('.hp-line');
    const lh = line ? parseFloat(getComputedStyle(line).lineHeight) || 20 : 20;
    return { pics: body.querySelectorAll('svg, .dora-face, img, .hp-card').length + (/[🐅🐑🐭🫛🎩📖]/u.test(body.textContent) ? 1 : 0), line: line ? line.textContent : '', cut: line ? line.scrollWidth > line.clientWidth + 1 : true, rows: line ? Math.round(line.getBoundingClientRect().height / lh) : 0, overX: document.documentElement.scrollWidth > window.innerWidth + 1, btns: Array.from(ov.querySelectorAll('button')).filter(b => b.offsetParent !== null).map(b => ({ t: b.textContent.trim(), h: Math.round(b.getBoundingClientRect().height) })), dots: (ov.querySelector('.hp-dots') || {}).textContent || '' };
  };
  for (const key of ['engine', 'koushu', 'watch', 'adv', 'tori']) {
  await page.evaluate((k) => { const o = document.getElementById('setupOverlay'); if (o) o.style.display = 'none'; const p = document.getElementById('helpPgOverlay'); if (p) p.style.display = 'none'; try { window.openInfoList && window.openInfoList(); } catch (e) { } try { window.openInfoDetail(k); } catch (e) { } }, key);
  await wait(300);
  let h = await page.evaluate(HP);
  ok(!!h, tag + '：(G) 説明欄「' + key + '」が一画面ずつの形で開く');
  for (let i = 0; h && i < 12; i++) {
    ok(h.pics >= 1 && h.line && h.rows === 1 && !h.cut, tag + '：(G) ' + key + ' 画面 ' + (i + 1) + '：絵 ' + h.pics + '・字「' + h.line + '」（' + h.rows + ' 行' + (h.cut ? '・切れ' : '') + '）・' + h.dots);
    ok(!h.overX, tag + '：(G) ' + key + ' 画面 ' + (i + 1) + '：横の溢れが無い');
    ok(h.btns.every(b => b.h >= 44), tag + '：(G) ' + key + ' 画面 ' + (i + 1) + '：釦は全部 44px 以上（' + h.btns.map(b => b.t + ' ' + b.h).join('・') + '）');
    await page.screenshot({ path: path.join(ROOT, 'reports', 'w703-' + tag + '-help-' + key + (i + 1) + '-' + stamp + '.png') });
    if (!h.btns.some(b => b.t === '次へ ▶')) break;
    await page.locator('#helpPgOverlay button', { hasText: '次へ ▶' }).click(); await wait(200);
    h = await page.evaluate(HP);
  }
  }
  // (H) 枠 706（棚68）：設定の四つの組。開くと中の釦が出て、全部で 9 つ・どれも 44px 以上・横の溢れ無し・閉じると消える
  await page.evaluate(() => { ['helpPgOverlay', 'setupOverlay'].forEach(id => { const o = document.getElementById(id); if (o) o.style.display = 'none'; }); try { window.catRoomOpen(); } catch (e) { } });
  await wait(300);
  const GB = () => Array.from(document.querySelectorAll('.cat-group-btn')).filter(b => b.offsetParent !== null).map(b => b.textContent.trim());
  const groups = await page.evaluate(GB);
  ok(groups.length === 4, tag + '：(H) 組の釦が 4 つ（' + groups.join('・') + '）');
  const seen = [];
  for (let i = 0; i < groups.length; i++) {
    await page.evaluate((i) => { document.querySelectorAll('.cat-group-btn')[i].click(); }, i); await wait(150);
    const g = await page.evaluate(() => { const box = document.querySelector('.cat-group-box'); const bs = box ? Array.from(box.querySelectorAll('button')) : []; const all = Array.from(document.querySelectorAll('.cat-group-btn, .cat-group-box button')).filter(b => b.offsetParent !== null); return { names: bs.map(b => b.textContent.trim()), minH: Math.min.apply(null, all.map(b => Math.round(b.getBoundingClientRect().height))), overX: document.documentElement.scrollWidth > window.innerWidth + 1, bottom: Math.max.apply(null, all.map(b => Math.round(b.getBoundingClientRect().bottom))), vh: window.innerHeight }; });
    g.names.forEach(n => seen.push(n));
    ok(g.names.length >= 1 && !g.overX, tag + '：(H) 組「' + groups[i] + '」を開くと ' + g.names.join('・') + '（横の溢れ ' + (g.overX ? '有り' : '無し') + '・下端 ' + g.bottom + '／' + g.vh + '）');
    await page.screenshot({ path: path.join(ROOT, 'reports', 'w703-' + tag + '-group' + (i + 1) + '-' + stamp + '.png') });
  }
  ok(seen.length === 9, tag + '：(H) 組の中の釦が全部で ' + seen.length + '（9 のはず）');
  await page.evaluate(() => { const b = document.querySelectorAll('.cat-group-btn'); b[b.length - 1].click(); }); await wait(150);
  const shut = await page.evaluate(() => { const box = document.querySelector('.cat-group-box'); return box ? getComputedStyle(box).display : ''; });
  ok(shut === 'none', tag + '：(H) 開いた組をもう一度押すと閉じる');
  // (I) 枠 708（棚62）：判定の後、配牌の上に切る順 1・2・3。攻め・守り・浮き牌が少ない守りの三つの手で写す
  await page.evaluate(() => { const o = document.getElementById('catRoomOverlay'); if (o) o.style.display = 'none'; try { window.ssGoTitle && window.ssGoTitle(); } catch (e) { } });
  for (const [hn, hs] of [['attack', '234m567p3458s11z9p'], ['defend', '19m159p28s12345z5z'], ['defend-few', '119m1199p1199s55z'], ['defend-few2', '19m19s1122334z58p'], ['defend-few3', '19m19p19s11223z58p']]) {
    try {
      await page.evaluate(() => { const b = document.getElementById('qiClear'); if (b) b.click(); });
      await page.evaluate((hs) => { ['helpPgOverlay', 'setupOverlay', 'catRoomOverlay'].forEach(id => { const o = document.getElementById(id); if (o) o.style.display = 'none'; }); try { window.closeTitleScreen(); window.ssMarkTool(); } catch (e) { } const f = document.getElementById('qiText'); f.value = hs; f.dispatchEvent(new Event('input', { bubbles: true })); }, hs); await wait(400);
      await page.evaluate(() => { const b = document.getElementById('judgeBtn'); if (b) { b.scrollIntoView(); b.click(); } }); await wait(1500);
      const c = await page.evaluate(() => { const card = document.querySelector('.verdict-card'); const g = sel => { const e = document.querySelector('.judged-hand ' + sel); return e ? getComputedStyle(e, '::before').content : ''; }; return { v: card ? (card.classList.contains('attack') ? '攻め' : '守り') : 'なし', c1: g('.cut-first'), c2: g('.cut-second'), c3: g('.cut-third'), simple: window._simpleLine || '' }; });
      ok(c.c1 === '"1"' || (/few/.test(hn) && c.v === '守り' && !c.c2), tag + '：(I) ' + hn + '（' + hs + '）：' + c.v + '・牌の上 ' + [c.c1, c.c2, c.c3].map(x => x || '－').join(' ') + '・シンプル「' + c.simple + '」');
      await page.locator('.verdict-card').first().screenshot({ path: path.join(ROOT, 'reports', 'w703-' + tag + '-cut-' + hn + '-' + stamp + '.png') });
    } catch (e) { ok(false, tag + '：(I) ' + hn + ' で落ちた：' + String(e).slice(0, 120)); }
  }
  await ctx.close();
  return errs;
}

async function main() {
  const timer = setTimeout(() => { put('FAIL', '上限 9 分で切った'); done = true; flush(); process.exit(1); }, LIMIT_MS);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  for (const [w, h, tag] of [[844, 390, 'yoko'], [667, 375, 'yoko-m'], [568, 320, 'yoko-s']]) {
    const errs = await run(browser, base, w, h, tag);
    ok(errs.length === 0, tag + '：(F) 頁の誤りが無い' + (errs.length ? '（' + errs.slice(0, 2).join(' ／ ') + '）' : ''));
  }
  await browser.close();
  clearTimeout(timer); done = true; flush(); server.close(); process.exit(fails ? 1 : 0);
}
main().catch(e => { put('FAIL', '落ちた：' + String(e && e.stack || e).slice(0, 300)); done = true; flush(); process.exit(1); });
