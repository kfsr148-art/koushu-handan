// w672-test.js -- 枠 672（671 の試しの写し・案内の字を 672 に）：雲（macOS）で当てる。
//   (S) 字面：配った html から function gateOpenUrl を切り出し node で走らせる。
//       sa=true → 'x-safari-https://<偽の番地>/mascot?from=app'／sa=false → 'https://<偽の番地>/mascot'（今のまま）。
//   (A) 本体の「マスコット」の押し（standalone に見せかけた webkit）：新しい窓を開かない・shortcuts: を使わない・
//       移りが見えればそれは x-safari-https…?from=app。x-safari の移りは WebKit で見えない事があり、見えなければ (S) で決める（どちらかを INFO）。
//   (A比べ) standalone でない時：新しい窓で https の 番地/mascot（from=app なし）。
//   (T) 取説：<template id="mascotUseTpl"> と ⚙️「マスコットの使い方」の頁に「マスコットを浮かせる」も shortcuts:// も無い。
//   (B) 本物の Safari（safaridriver）で偽の受け口（mascot.js の Live と makeRoute）の頁を開く。
//       (B1) /mascot?from=app：押す前は #back が隠れている。絵が読めて（readyState>=2）から body を element click。
//            小窓に入れば #back が display:block で「ここを押すと配牌攻守判定に戻る」。入らなければ INFO にして、
//            video へ 'enterpictureinpicture' の出来事を投げて #back が出るか（「出来事で」）。
//       (B2) /mascot（from=app なし）：同じ押しと出来事でも #back は隠れたまま。
//   番地・鍵は本物を使わない。本体と受け口は直さない。
//   使い方（雲の macOS）：npm install playwright@1.48.2 --no-save; npx playwright install webkit chromium; sudo safaridriver --enable; safaridriver -p 4444 & ; node tools/w672-test.js
//   結果：reports/w672-<UTC刻>.md に PASS/FAIL/INFO を一行ずつ。FAIL があれば終了コード 1。上限 5 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), cp = require('child_process');

const ROOT = path.join(__dirname, '..');
const KIT = path.join(ROOT, 'phone-gate-kit');
const MASCOT_DIR = path.join(KIT, 'mascot');
const WD_PORT = Number(process.env.SAFARIDRIVER_PORT) || 4444;
const WD = 'http://127.0.0.1:' + WD_PORT;
const LIMIT_MS = 5 * 60 * 1000;
const FAKE_ADDR = 'https://fake-w672.trycloudflare.com';
const FAKE_HOST = FAKE_ADDR.replace(/^https:\/\//, '');
const FAKE_GIST = 'https://w672-fake-gist.example/raw/addr.txt';
const FAKE_KEY = 'w672-fake-key-' + crypto.randomBytes(4).toString('hex');
const SC_NAME = 'マスコットを浮かせる';
const EXP_SA = 'x-safari-https://' + FAKE_HOST + '/mascot?from=app';
const EXP_PC = FAKE_ADDR + '/mascot';
const BACK_TEXT = '左上の◀を押しても戻る下の線を右へなぞると配牌攻守判定に戻る';   // 枠 672：#back の字（小さな◀の添えと大きな字が続けて出る）

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w672-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w672 standalone の「マスコット」は x-safari-https…?from=app・小窓の頁の「戻る」の矢印（' + stamp + ' UTC）', '',
    '- (S) 本体の gateOpenUrl を node で走らせた字面の試し：sa=true → ' + EXP_SA + '／sa=false → ' + EXP_PC,
    '- (A) 本体を 127.0.0.1 で開き standalone に見せかけて「マスコット」を押す → 新しい窓を開かない・shortcuts: を使わない・移りは x-safari-https…?from=app',
    '- (A比べ) standalone でない時 → 新しい窓で https の ' + EXP_PC,
    '- (T) <template id="mascotUseTpl"> と ⚙️「マスコットの使い方」の頁に「' + SC_NAME + '」も shortcuts:// も無い',
    '- (B1) 本物の Safari で偽の受け口の /mascot?from=app を押す → 小窓に入れば #back（「' + BACK_TEXT + '」）が出る（入らなければ出来事で）',
    '- (B2) /mascot（from=app なし）→ #back は出ない', '',
    '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  try { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n')); } catch (e) { console.error('控えを書けない：' + e.message); }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const wait = ms => new Promise(r => setTimeout(r, ms));
const shortUA = s => String(s).replace(/Mozilla\/5\.0 /, '').replace(/\(KHTML, like Gecko\) ?/, '').slice(0, 90);
const cut = (s, n) => String(s).replace(/\s+/g, ' ').slice(0, n || 160);

// ---- 本体を出す小さな http（ROOT の下のファイルだけ） ----
const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.css': 'text/css' };
const bodyServer = http.createServer((q, res) => {
  q.resume();
  let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
  if (p === '/') p = '/koushu-handan.html';
  const f = path.normalize(path.join(ROOT, p));
  if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('no'); }
  const b = fs.readFileSync(f);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
  res.end(b);
});

// ================= (S) 字面 =================
let staticSa = null;   // sa=true の答えが EXP_SA と同じだったか
function braceEnd(src, open) {   // open＝'{' の位置。字・注釈を飛ばして対になる '}' の位置
  let d = 0, i = open, q = null;
  for (; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '/' && n === '/') { const e = src.indexOf('\n', i); i = e < 0 ? src.length : e; continue; }
    if (c === '/' && n === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 1; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return i; }
  }
  return -1;
}
function loadGateOpenUrl(html) {
  const at = html.indexOf('function gateOpenUrl(');
  if (at < 0) throw new Error('function gateOpenUrl が無い');
  const ob = html.indexOf('{', at);
  const ce = braceEnd(html, ob);
  if (ce < 0) throw new Error('gateOpenUrl の終わりが見つからない');
  const src = html.slice(at, ce + 1);
  let pre = '';
  for (let k = 0; k < 6; k++) {
    let fn;
    try { fn = new Function(pre + 'return (' + src + ');')(); }
    catch (e) { throw new Error('切り出した gateOpenUrl が読めない：' + e.message); }
    try { fn(EXP_PC, true); fn(EXP_PC, false); return { fn, src, pre }; }
    catch (e) {
      const m = /([A-Za-z_$][A-Za-z0-9_$]*) is not defined/.exec(String(e && e.message));
      if (!m || k === 5) throw new Error('gateOpenUrl を走らせて落ちた：' + (e && e.message));
      const d = new RegExp('(?:var|let|const)\\s+' + m[1].replace(/\$/g, '\\$') + '\\s*=\\s*([^;\\n]+);').exec(html);
      if (!d) throw new Error('gateOpenUrl が外の名 ' + m[1] + ' を使っていて、その一行の定義が見つからない');
      pre += 'var ' + m[1] + ' = ' + d[1] + ';\n';
    }
  }
  throw new Error('gateOpenUrl を組めない');
}
function partS(html) {
  let g;
  try { g = loadGateOpenUrl(html); } catch (e) { put('FAIL', '(S) ' + e.message); staticSa = false; return; }
  put('INFO', '(S) 切り出した gateOpenUrl：' + cut(g.src, 400) + (g.pre ? '（前に足した定義：' + cut(g.pre, 160) + '）' : ''));
  const calls = (html.match(/gateOpenUrl\(([^()]*(?:\([^()]*\))?[^()]*)\)/g) || []).filter(s => !/^gateOpenUrl\(u, ?sa\)$/.test(s));
  put('INFO', '(S) 呼ぶ所：' + (calls.join('・') || '見つからない'));
  let a = null, b = null;
  try { a = String(g.fn(EXP_PC, true)); b = String(g.fn(EXP_PC, false)); } catch (e) { put('FAIL', '(S) 走らせて落ちた：' + e.message); staticSa = false; return; }
  put('INFO', '(S) 渡した番地 ' + EXP_PC + ' → sa=true：' + a + '／sa=false：' + b);
  staticSa = a === EXP_SA;
  put(staticSa ? 'PASS' : 'FAIL', '(S) sa=true の答えが ' + EXP_SA);
  put(b === EXP_PC ? 'PASS' : 'FAIL', '(S) sa=false の答えが https の ' + EXP_PC + '（今のまま）');
  put(!/shortcuts:/i.test(a) && !/shortcuts:/i.test(b) ? 'PASS' : 'FAIL', '(S) shortcuts: を使わない');
  // 既に ? のある番地にも & で付くか（INFO）
  try { put('INFO', '(S) ? のある番地 ' + EXP_PC + '?x=1 → sa=true：' + g.fn(EXP_PC + '?x=1', true)); } catch (e) { }
  // standalone で先に新しい窓を開かない作り（!sa の時だけ window.open）
  const oc = html.indexOf('mb.onclick');
  const ocs = oc < 0 ? '' : html.slice(oc, oc + 900);
  const openLine = (ocs.match(/[^\n]*window\.open[^\n]*/) || [''])[0];
  put(/if\s*\(\s*!sa\s*\)/.test(openLine) ? 'PASS' : 'INFO', '(S) 先に新しい窓を開くのは standalone でない時だけ：' + cut(openLine, 160));
}

// ================= (T) 取説の字面 =================
function tplText(html) {
  const m = /<template id="mascotUseTpl">([\s\S]*?)<\/template>/.exec(html);
  return m ? m[1] : null;
}
function partTStatic(html) {
  const raw = tplText(html);
  if (!raw) { put('FAIL', '(T) <template id="mascotUseTpl"> が無い'); return; }
  put(raw.indexOf(SC_NAME) < 0 ? 'PASS' : 'FAIL', '(T) 取説の template に「' + SC_NAME + '」が無い');
  put(!/shortcuts:\/\//i.test(raw) ? 'PASS' : 'FAIL', '(T) 取説の template に shortcuts:// が無い');
  put('INFO', '(T) 取説の template ' + raw.length + ' 字・頭：' + cut(raw.replace(/<[^>]+>/g, ' '), 160));
}

// ================= (A)・(T) の頁 =================
function settingText() {
  return '麻雀助言の受け口:' + Buffer.from(JSON.stringify({ g: FAKE_GIST, k: FAKE_KEY }), 'utf8').toString('base64url');
}
const STANDALONE_INIT = function () {
  try {
    var mm = window.matchMedia ? window.matchMedia.bind(window) : null;
    window.matchMedia = function (q) {
      if (/display-mode\s*:\s*standalone/.test(String(q))) return { matches: true, media: String(q), onchange: null, addListener: function () { }, removeListener: function () { }, addEventListener: function () { }, removeEventListener: function () { }, dispatchEvent: function () { return false; } };
      return mm ? mm(q) : { matches: false, media: String(q), addListener: function () { }, removeListener: function () { } };
    };
  } catch (e) { }
  try { Object.defineProperty(Navigator.prototype, 'standalone', { get: function () { return true; }, configurable: true }); } catch (e) { }
};
const SETTING_INIT = function (t) { try { if (location.hostname === '127.0.0.1') localStorage.setItem('gateSetting', t); } catch (e) { } };

async function openCtx(pw, browserName, sa) {
  const dev = pw.devices['iPhone 13 landscape'];
  const opt = Object.assign({}, dev);
  delete opt.defaultBrowserType;
  const browser = await pw[browserName].launch({ timeout: 60000 });
  const ctx = await browser.newContext(opt);
  if (sa) await ctx.addInitScript(STANDALONE_INIT);
  await ctx.addInitScript(SETTING_INIT, settingText());
  return { browser, ctx };
}

async function runA(pw, browserName, base, sa) {
  const tag = '(A' + (sa ? '' : '比べ') + '・' + browserName + (sa ? '・standalone' : '・standalone でない') + ')';
  const { browser, ctx } = await openCtx(pw, browserName, sa);
  const hits = [];      // { url, same, nav }  https の /mascot への頼み
  const seen = [];      // 頁が出した外への頼み
  const xs = [];        // x-safari: が見えた所 { how, url }
  const sc = [];        // shortcuts: が見えた所 { how, url }
  const dialogs = [], cons = [];
  let picSeen = 0;
  const note = (how, u) => { u = String(u || ''); if (/^shortcuts:/i.test(u)) sc.push({ how, url: u }); if (/^x-safari/i.test(u)) xs.push({ how, url: u }); };
  try {
    ctx.on('request', r => { const u = r.url(); if (!/^http:\/\/127\.0\.0\.1/.test(u)) seen.push(u.slice(0, 200)); note('request', u); });
    ctx.on('requestfailed', r => note('requestfailed', r.url()));
    const pageRef = { p: null };
    await ctx.route('**/*', async rt => {
      const r = rt.request(), u = r.url();
      if (/^http:\/\/127\.0\.0\.1[:/]/.test(u)) return rt.continue();
      if (/^(shortcuts|x-safari)/i.test(u)) { note('route', u); return rt.abort(); }
      if (u.indexOf(FAKE_GIST) === 0) return rt.fulfill({ status: 200, headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }, body: FAKE_ADDR + '\n' });
      if (u.indexOf(FAKE_ADDR + '/mascot/pic') === 0) { picSeen++; return rt.fulfill({ status: 400, headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' }, body: 'bad' }); }
      if (u.split('?')[0] === FAKE_ADDR + '/mascot') {
        let same = null; try { same = r.frame().page() === pageRef.p; } catch (e) { }
        hits.push({ url: u, same, nav: r.isNavigationRequest() });
        return rt.fulfill({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: '<!doctype html><meta charset="utf-8"><title>w672 fake mascot</title><p>fake mascot</p>' });
      }
      return rt.abort();
    });
    const page = await ctx.newPage(); pageRef.p = page;
    const popups = [];
    ctx.on('page', pg => { if (pg !== page) { popups.push(pg); pg.on('framenavigated', f => note('popup framenavigated', f.url())); } });
    page.on('framenavigated', f => note('framenavigated', f.url()));
    page.on('console', m => { const t = m.text(); if (/shortcuts|x-safari|unsupported|scheme/i.test(t)) { cons.push(t.slice(0, 200)); const mm = /(?:shortcuts|x-safari-https?):[^\s'"]+/i.exec(t); if (mm) note('console', mm[0]); } });
    page.on('pageerror', e => { const t = String(e && e.message || e); if (/shortcuts|x-safari/i.test(t)) cons.push('pageerror:' + t.slice(0, 200)); });
    page.on('dialog', d => { dialogs.push(d.type() + ':' + d.message().slice(0, 60)); d.dismiss().catch(() => { }); });
    await page.goto(base + '/koushu-handan.html', { waitUntil: 'load', timeout: 60000 });
    await wait(1500);
    const info = await page.evaluate(() => ({ ver: (function () { var e = document.querySelector('[data-ver]'); return e ? e.getAttribute('data-ver') : '?'; })(), sa: !!(window.matchMedia('(display-mode: standalone)').matches || navigator.standalone), set: (localStorage.getItem('gateSetting') || '').slice(0, 12), btn: !!document.getElementById('gateMascotBtn') }));
    put('INFO', tag + ' 本体を開いた：版 ' + info.ver + '・standalone に見える=' + info.sa + '・gateSetting=' + info.set + '…・釦あり=' + info.btn + '・UA ' + shortUA(await page.evaluate(() => navigator.userAgent)));
    if (sa && !info.sa) put('FAIL', tag + ' standalone の見せかけが効いていない');
    if (!info.btn) { put('FAIL', tag + ' #gateMascotBtn が無い'); return; }
    const urlBefore = page.url();
    let how = 'click';
    try { await page.click('#gateMascotBtn', { timeout: 5000 }); }
    catch (e) { how = 'dispatchEvent（普通の押しが通らない：' + e.message.split('\n')[0].slice(0, 80) + '）'; await page.locator('#gateMascotBtn').dispatchEvent('click'); }
    for (let i = 0; i < 16 && !hits.length && !sc.length && !xs.length && !popups.length; i++) await wait(500);
    await wait(1500);
    let urlAfter = ''; try { urlAfter = page.url(); } catch (e) { urlAfter = '（読めない）'; }
    note('page.url()', urlAfter);
    popups.forEach(p => { try { note('popup url', p.url()); } catch (e) { } });
    const msg = await page.evaluate(() => { const m = document.getElementById('gateMsg'); return m ? m.textContent : ''; }).catch(() => '（頁が移った）');
    put('INFO', tag + ' 押し方=' + how + '・押す前 ' + urlBefore.replace(base, '') + '・押した後の頁 ' + urlAfter + '・新しい窓 ' + popups.length + ' 枚' + (popups.length ? '（' + popups.map(p => { try { return p.url(); } catch (e) { return '?'; } }).join('・') + '）' : '') + '・案内=' + (msg || '無し') + '・鍵見せの頼み ' + picSeen + ' 回' + (dialogs.length ? '・dialog ' + dialogs.join('／') : ''));
    put('INFO', tag + ' https の /mascot への移り：' + (hits.map(h => h.url + (h.same === true ? '（同じ頁）' : h.same === false ? '（別の窓）' : '（窓は不明）') + (h.nav ? '・nav' : '')).join('・') || '無し') + '・外への頼み ' + (seen.join('・') || '無し'));
    put('INFO', tag + ' x-safari が見えた所：' + (xs.map(x => x.how + ' ' + x.url).join('・') || '無し') + '・shortcuts: が見えた所：' + (sc.map(x => x.how + ' ' + x.url).join('・') || '無し') + (cons.length ? '・console ' + cons.join('／') : ''));
    if (sa) {
      put(picSeen > 0 ? 'PASS' : 'FAIL', tag + ' 押しが受け口の鍵見せ（/mascot/pic）まで届いた（' + picSeen + ' 回）');
      put(popups.length === 0 ? 'PASS' : 'FAIL', tag + ' 新しい窓を開かない（' + popups.length + ' 枚）');
      put(sc.length === 0 ? 'PASS' : 'FAIL', tag + ' shortcuts: を使わない' + (sc.length ? '：' + sc.map(x => x.url).join('・') : ''));
      const navHttps = hits.filter(h => h.nav);
      put(navHttps.length === 0 ? 'PASS' : 'FAIL', tag + ' https の /mascot へは直に移らない（x-safari で Safari に渡す）' + (navHttps.length ? '：' + navHttps.map(h => h.url).join('・') : ''));
      if (xs.length) {
        const bad = xs.filter(x => x.url !== EXP_SA);
        put('INFO', tag + ' 決め方＝動き（' + xs[0].how + ' で x-safari が見えた）');
        put(bad.length === 0 ? 'PASS' : 'FAIL', tag + ' 見えた移りがみな ' + EXP_SA + (bad.length ? '：違う ' + bad.map(x => x.how + ' ' + x.url).join('・') : ''));
      } else {
        put('INFO', tag + ' 決め方＝字面（x-safari の移りは request・requestfailed・framenavigated・新しい窓・page.url()・console のどれにも出なかった。(S) の答えで決める）');
        put(staticSa ? 'PASS' : 'FAIL', tag + ' 移る先が ' + EXP_SA + '（(S) の字面で）');
      }
    } else {
      const h = hits.find(x => x.nav);
      put(popups.length >= 1 ? 'PASS' : 'FAIL', tag + ' 新しい窓が開いた（' + popups.length + ' 枚）');
      put(h && h.same === false && h.url === EXP_PC ? 'PASS' : 'FAIL', tag + ' 新しい窓で https の ' + EXP_PC + '（from=app なし）へ移った' + (h ? '（' + h.url + (h.same ? '・同じ頁' : '・別の窓') + '）' : '（移りが見えない）'));
      put(sc.length === 0 && xs.length === 0 ? 'PASS' : 'FAIL', tag + ' shortcuts: も x-safari も使わない');
    }
  } finally {
    try { await ctx.close(); } catch (e) { }
    try { await browser.close(); } catch (e) { }
  }
}

async function runT(pw, browserName, base) {
  const tag = '(T・' + browserName + ')';
  const { browser, ctx } = await openCtx(pw, browserName, true);
  try {
    await ctx.route('**/*', rt => /^http:\/\/127\.0\.0\.1[:/]/.test(rt.request().url()) ? rt.continue() : rt.abort());
    const page = await ctx.newPage();
    page.on('dialog', d => d.dismiss().catch(() => { }));
    await page.goto(base + '/koushu-handan.html', { waitUntil: 'load', timeout: 60000 });
    await wait(1500);
    let how = '';
    const gear = page.locator('button.title-btn', { hasText: '設定' }).first();
    try { await gear.click({ timeout: 5000 }); how = '⚙️ 設定を押した'; }
    catch (e) { await page.evaluate(() => { if (window.titleGo) window.titleGo('cat'); }); how = '⚙️ 設定は titleGo(\'cat\') で開いた（押しが通らない：' + e.message.split('\n')[0].slice(0, 60) + '）'; }
    await wait(2500);
    let btn = page.locator('#mascotUseBtn');
    if (!(await btn.count())) btn = page.locator('button', { hasText: 'マスコットの使い方' }).first();
    if (await btn.count()) {
      try { await btn.click({ timeout: 5000 }); how += '・「マスコットの使い方」を押した'; }
      catch (e) { await btn.dispatchEvent('click'); how += '・「マスコットの使い方」は dispatchEvent で押した（' + e.message.split('\n')[0].slice(0, 60) + '）'; }
    } else {
      await page.evaluate(() => { if (window.mascotUseOpen) window.mascotUseOpen(); });
      how += '・「マスコットの使い方」の釦が見つからず mascotUseOpen() で開いた';
      put('FAIL', tag + ' ⚙️ 設定に「マスコットの使い方」の釦が無い');
    }
    await wait(1000);
    const o = await page.evaluate(() => { const e = document.getElementById('mascotUseOverlay'); if (!e) return null; return { disp: getComputedStyle(e).display, text: e.innerText || e.textContent || '', html: e.innerHTML || '' }; });
    put('INFO', tag + ' ' + how);
    if (!o) { put('FAIL', tag + ' #mascotUseOverlay が出ない'); return; }
    put(o.disp !== 'none' ? 'PASS' : 'FAIL', tag + ' #mascotUseOverlay が出ている（display ' + o.disp + '）');
    put(o.text.indexOf(SC_NAME) < 0 && !/shortcuts:\/\//i.test(o.html) ? 'PASS' : 'FAIL', tag + ' 頁に「' + SC_NAME + '」も shortcuts:// も出ていない');
  } finally {
    try { await ctx.close(); } catch (e) { }
    try { await browser.close(); } catch (e) { }
  }
}

// ================= (B) 本物の Safari =================
let tmp = null, gateServer = null, gateLog = [];
let sid = null;
async function wdc(method, p, body) {
  const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 30000);
  try {
    const r = await fetch(WD + p, { method, signal: ac.signal, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error('WebDriver ' + method + ' ' + p + ' → ' + r.status + ' ' + JSON.stringify(j.value || j).slice(0, 300));
    return j.value;
  } finally { clearTimeout(tm); }
}
const exec = (script, args) => wdc('POST', '/session/' + sid + '/execute/sync', { script, args: args || [] });
const SAMPLE = 'var v=document.querySelector("video");var b=document.getElementById("back");var s=document.getElementById("s");'
  + 'return {rs:v?v.readyState:-1,w:v?v.videoWidth:0,src:v?!!v.getAttribute("src"):false,'
  + 'pip:!!document.pictureInPictureElement||!!(v&&v.webkitPresentationMode==="picture-in-picture"),pm:v&&v.webkitPresentationMode||"",'
  + 'back:!!b,bd:b?getComputedStyle(b).display:"",bt:b?(b.textContent||""):"",s:s?s.textContent:"",q:location.search}';
const DISPATCH = 'var v=document.querySelector("video");if(!v)return "video が無い";v.dispatchEvent(new Event("enterpictureinpicture"));return "投げた"';
async function clickBody() {
  const el = await wdc('POST', '/session/' + sid + '/element', { using: 'css selector', value: 'body' });
  const id = el && (el['element-6066-11e4-a07c-4abb7d0e3a1a'] || el.ELEMENT || Object.values(el)[0]);
  await wdc('POST', '/session/' + sid + '/element/' + id + '/click', {});
}
async function leavePip() {
  try { await exec('try{if(document.exitPictureInPicture&&document.pictureInPictureElement)document.exitPictureInPicture();var v=document.querySelector("video");if(v&&v.webkitSetPresentationMode&&v.webkitPresentationMode==="picture-in-picture")v.webkitSetPresentationMode("inline")}catch(e){}return 1'); } catch (e) { }
}

async function oneB(tag, base, q, wantBack) {
  await wdc('POST', '/session/' + sid + '/url', { url: base + '/mascot' + q });
  let s = null;
  for (let i = 0; i < 16; i++) { await wait(1000); try { s = await exec(SAMPLE); } catch (e) { s = null; } if (s && s.rs >= 2) break; }
  put('INFO', tag + ' 押す前：search=' + (s && s.q) + '・rs=' + (s && s.rs) + ' ' + (s && s.w) + 'px・src=' + (s && s.src) + '・#back あり=' + (s && s.back) + '・display=' + (s && s.bd) + '・案内=' + cut(s && s.s || '無し', 80));
  if (!s || !s.back) { put('FAIL', tag + ' 頁に #back が無い'); return; }
  put(s.bd === 'none' ? 'PASS' : 'FAIL', tag + ' 押す前は #back が隠れている（display ' + s.bd + '）');
  if (!(s.rs >= 2)) put('INFO', tag + ' 絵が読めないまま押す（readyState ' + s.rs + '）');
  try { await clickBody(); put('INFO', tag + ' body を element click で押した'); } catch (e) { put('INFO', tag + ' element click が通らない：' + e.message.slice(0, 160)); }
  let s1 = null;
  for (let i = 0; i < 8; i++) { await wait(500); try { s1 = await exec(SAMPLE); } catch (e) { s1 = null; } if (s1 && s1.pip) break; }
  await wait(800);
  try { s1 = await exec(SAMPLE); } catch (e) { }
  put('INFO', tag + ' 押した後：小窓=' + (s1 && s1.pip) + '（presentationMode ' + (s1 && s1.pm || '無し') + '）・#back display=' + (s1 && s1.bd) + '・案内=' + cut(s1 && s1.s || '無し', 80));
  const shown = x => !!(x && x.bd === 'block'), hasText = x => !!(x && x.bt.indexOf(BACK_TEXT) >= 0);
  if (s1 && s1.pip) {
    if (wantBack) put(shown(s1) && hasText(s1) ? 'PASS' : 'FAIL', tag + ' 本物の小窓に入った後 #back が出て「' + BACK_TEXT + '」（display ' + s1.bd + '・字 ' + cut(s1.bt, 60) + '）');
    else put(!shown(s1) ? 'PASS' : 'FAIL', tag + ' 本物の小窓に入っても from=app が無いので #back は出ない（display ' + s1.bd + '）');
  } else {
    put('INFO', tag + ' 雲の Safari では小窓に入らなかった。video へ enterpictureinpicture の出来事を投げて確かめる');
  }
  // 出来事でも確かめる（小窓に入らなかった時の代わり。入った時も from=app なしの守りを見る）
  if (!(s1 && s1.pip) || !wantBack) {
    let r = ''; try { r = await exec(DISPATCH); } catch (e) { r = '投げられない：' + e.message.slice(0, 120); }
    await wait(600);
    let s2 = null; try { s2 = await exec(SAMPLE); } catch (e) { }
    put('INFO', tag + ' 出来事：' + r + '・#back display=' + (s2 && s2.bd));
    if (wantBack) put(shown(s2) && hasText(s2) ? 'PASS' : 'FAIL', tag + ' 出来事で #back が出て「' + BACK_TEXT + '」（display ' + (s2 && s2.bd) + '・字 ' + cut(s2 && s2.bt || '', 60) + '）');
    else put(s2 && !shown(s2) ? 'PASS' : 'FAIL', tag + ' 出来事でも from=app が無いので #back は出ない（display ' + (s2 && s2.bd) + '）');
  }
  await leavePip();
  try { await wdc('POST', '/session/' + sid + '/url', { url: 'about:blank' }); } catch (e) { }
  await wait(500);
}

async function partB() {
  const mascot = require(path.join(KIT, 'lib', 'mascot.js'));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w672-'));
  const MODEF = path.join(tmp, 'mascot-mode.txt');
  fs.writeFileSync(MODEF, 'mascot');
  const live = new mascot.Live();
  const route = mascot.makeRoute({ live, dir: MASCOT_DIR, modeFile: MODEF, picKey: crypto.randomBytes(16).toString('hex'), log: m => gateLog.push({ t: Date.now(), m }) });
  gateServer = http.createServer((q, res) => {
    let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
    if (route(q, res, p)) return;
    q.resume(); res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('no');
  });
  await new Promise(r => gateServer.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + gateServer.address().port;
  put('INFO', '(B) 偽の受け口 ' + base + '・知らせ方 ' + (route.mode ? route.mode() : '?'));
  try { put('INFO', '(B) Safari の版：' + cp.execSync('defaults read /Applications/Safari.app/Contents/Info CFBundleShortVersionString', { encoding: 'utf8', timeout: 10000 }).trim() + '・macOS ' + cp.execSync('sw_vers -productVersion', { encoding: 'utf8', timeout: 10000 }).trim()); } catch (e) { }
  let up = false;
  for (let i = 0; i < 20 && !up; i++) { try { const r = await fetch(WD + '/status'); up = r.ok; } catch (e) { } if (!up) await wait(1000); }
  if (!up) { put('FAIL', '(B) safaridriver が ' + WD + ' で立っていない'); return; }
  const ses = await wdc('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } });
  sid = ses.sessionId;
  put('INFO', '(B) UA：' + shortUA(await exec('return navigator.userAgent')));
  try { await oneB('(B1・from=app)', base, '?from=app', true); } catch (e) { put('FAIL', '(B1) 落ちた：' + String(e && e.message || e).slice(0, 300)); }
  // 枠 672：本物の小窓に入った後は同じ組で次の頁へ移ると WebDriver が返らない（w671・w672 の一回目）。組を閉じて Safari の窓ごと畳み、新しい組で B2 を回す。
  try { await Promise.race([wdc('DELETE', '/session/' + sid), wait(15000)]); } catch (e) { put('INFO', '(B) 組を閉じる：' + String(e && e.message || e).slice(0, 120)); }
  try { cp.execSync('pkill -x Safari || true', { timeout: 10000 }); } catch (e) { }
  await wait(3000);
  { const ses2 = await wdc('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } }); sid = ses2.sessionId; }
  try { await oneB('(B2・from=app なし)', base, '', false); } catch (e) { put('FAIL', '(B2) 落ちた：' + String(e && e.message || e).slice(0, 300)); }
  put('INFO', '(B) 受け口の記録 全部：' + (gateLog.map(x => shortUA(x.m)).join('／') || '無し'));
}

async function main() {
  const killer = setTimeout(() => { put('FAIL', '上限 5 分で切った'); finish(1); }, LIMIT_MS);
  killer.unref();
  await new Promise(r => bodyServer.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + bodyServer.address().port;
  put('INFO', '本体の http ' + base + '・ver.txt=' + (() => { try { return fs.readFileSync(path.join(ROOT, 'ver.txt'), 'utf8').trim(); } catch (e) { return '無し'; } })());
  let html = '';
  try { const r = await fetch(base + '/koushu-handan.html', { cache: 'no-store' }); html = await r.text(); put('INFO', '配った html ' + html.length + ' 字'); }
  catch (e) { put('INFO', '配った html を取れない（' + e.message + '）。ファイルから読む'); try { html = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8'); } catch (e2) { } }
  try { partS(html); } catch (e) { put('FAIL', '(S) 落ちた：' + String(e && e.stack || e).slice(0, 300)); }
  try { partTStatic(html); } catch (e) { put('FAIL', '(T) 字面が落ちた：' + String(e && e.stack || e).slice(0, 300)); }

  let pw = null;
  try { pw = require('playwright'); } catch (e) { put('FAIL', '(A) playwright が読めない：' + e.message.slice(0, 120)); }
  if (pw) {
    let used = null;
    for (const bn of ['webkit', 'chromium']) {
      try { await runA(pw, bn, base, true); used = bn; break; }
      catch (e) { put('INFO', '(A) ' + bn + ' で回せない：' + String(e && e.message || e).split('\n')[0].slice(0, 160)); }
    }
    if (!used) put('FAIL', '(A) webkit でも chromium でも回せなかった');
    else {
      if (used !== 'webkit') put('INFO', '(A) webkit でなく ' + used + ' で回した');
      try { await runA(pw, used, base, false); } catch (e) { put('FAIL', '(A比べ) 回せない：' + String(e && e.message || e).split('\n')[0].slice(0, 160)); }
      try { await runT(pw, used, base); } catch (e) { put('FAIL', '(T) 頁を回せない：' + String(e && e.message || e).split('\n')[0].slice(0, 160)); }
    }
  }
  try { bodyServer.close(); } catch (e) { }
  try { await partB(); } catch (e) { put('FAIL', '(B) 落ちた：' + String(e && e.stack || e).slice(0, 300)); }
  return finish(fails ? 1 : 0);
}

let finished = false;
async function finish(code) {
  if (finished) return; finished = true; done = true;
  if (sid) { try { await Promise.race([wdc('DELETE', '/session/' + sid), wait(5000)]); } catch (e) { } }
  try { bodyServer.close(); } catch (e) { }
  try { if (gateServer) gateServer.close(); } catch (e) { }
  try { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  flush();
  console.log('控え：' + REPORT);
  process.exit(code);
}
main().catch(e => { put('FAIL', '試しが落ちた：' + (e && e.stack || e).toString().slice(0, 400)); finish(1); });
