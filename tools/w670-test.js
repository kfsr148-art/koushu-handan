// w670-test.js -- 枠 670：雲（macOS）で三つを当てる。
//   (A) 本体の「マスコット」の押しの先：standalone（ホーム画面の本体）では
//       shortcuts://run-shortcut?name=<マスコットを浮かせる>&input=text&text=<番地/mascot> へ同じ頁の location で移るか（x-safari でない・新しい窓でない）。
//       Playwright（webkit。立たなければ chromium）で本体を 127.0.0.1 の小さな http で開き、addInitScript で
//       matchMedia('(display-mode: standalone)') と navigator.standalone を true にする（本体には何も足さない）。
//       gateSetting は偽（g＝偽の gist・k＝偽の鍵）。偽の gist・偽の番地 https://fake-w670.trycloudflare.com は context の route で受ける。
//       shortcuts: の移りは WebKit では頼みとして見えない事がある。request・requestfailed・framenavigated・新しい窓・page.url()・console を見張り、
//       どれにも出なければ (S) の字面の試し（本体の gateOpenUrl を node で走らせる）で決める。どちらで決めたかは INFO に書く。
//   (A比べ) standalone でない時（Safari・パソコン）：新しい窓で https の 番地/mascot へ移るか。
//   (S) 字面：配った html から function gateOpenUrl を切り出し node で sa=true／false を走らせる（いつも回す）。
//   (T) 取説：<template id="mascotUseTpl"> に「マスコットを浮かせる」と三つの番号つきの段（Safari で開く／6秒／配牌攻守判定）があるか。
//       webkit で ⚙️ 設定 →「マスコットの使い方」を押し、#mascotUseOverlay にその字が出るか。
//   番地・鍵は本物を使わない。本体は直さない。
//   使い方（雲の macOS）：npm install playwright@1.48.2 --no-save; npx playwright install webkit chromium; node tools/w670-test.js
//   結果：reports/w670-<UTC刻>.md に PASS/FAIL/INFO を一行ずつ。FAIL があれば終了コード 1。上限 4 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const LIMIT_MS = 4 * 60 * 1000;
const FAKE_ADDR = 'https://fake-w670.trycloudflare.com';
const FAKE_GIST = 'https://w670-fake-gist.example/raw/addr.txt';
const FAKE_KEY = 'w670-fake-key-' + crypto.randomBytes(4).toString('hex');
const SC_NAME = 'マスコットを浮かせる';
const EXP_SA = 'shortcuts://run-shortcut?name=' + encodeURIComponent(SC_NAME) + '&input=text&text=' + encodeURIComponent(FAKE_ADDR + '/mascot');
const EXP_PC = FAKE_ADDR + '/mascot';

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w670-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w670 standalone の「マスコット」はショートカット「' + SC_NAME + '」へ・取説の三つの段（' + stamp + ' UTC）', '',
    '- (A) 本体を 127.0.0.1 で開き standalone に見せかけて「マスコット」を押す → 移る先が ' + EXP_SA + ' で始まるか（x-safari でない・新しい窓でない）',
    '- (A比べ) standalone でない時 → 新しい窓で https の ' + EXP_PC + ' へ',
    '- (S) 本体の gateOpenUrl を node で走らせた字面の試し（sa=true／false）',
    '- (T) <template id="mascotUseTpl"> と ⚙️「マスコットの使い方」の頁に、ショートカット「' + SC_NAME + '」の作り方の三つの段', '',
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
let staticSa = null;   // sa=true の時の gateOpenUrl の答えが EXP_SA で始まったか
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
  // 外の名を使っていたら、本体の中の一行の定義（var/let/const X = …;）を前に足す（5 回まで）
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
  // 呼ぶ所の形：gateOpenUrl(x.a + '/mascot', sa) か gateOpenUrl(x.a, sa) か
  const calls = (html.match(/gateOpenUrl\(([^()]*(?:\([^()]*\))?[^()]*)\)/g) || []).filter(s => !/^gateOpenUrl\(u, ?sa\)$/.test(s));
  put('INFO', '(S) 呼ぶ所：' + (calls.join('・') || '見つからない'));
  const withMascot = calls.some(s => /\/mascot['"]/.test(s));
  const arg = withMascot || !calls.length ? EXP_PC : FAKE_ADDR;
  let a = null, b = null;
  try { a = String(g.fn(arg, true)); b = String(g.fn(arg, false)); } catch (e) { put('FAIL', '(S) 走らせて落ちた：' + e.message); staticSa = false; return; }
  put('INFO', '(S) 渡した番地 ' + arg + ' → sa=true：' + a + '／sa=false：' + b);
  staticSa = a.indexOf(EXP_SA) === 0;
  put(staticSa ? 'PASS' : 'FAIL', '(S) sa=true の答えが ' + EXP_SA + ' で始まる');
  put(!/x-safari/i.test(a) && !/x-safari/i.test(b) ? 'PASS' : 'FAIL', '(S) x-safari を使わない');
  put(b === EXP_PC ? 'PASS' : 'FAIL', '(S) sa=false の答えが https の ' + EXP_PC + '（今のまま）');
  // standalone で先に新しい窓を開かない作り（!sa の時だけ window.open）
  const oc = html.indexOf("mb.onclick");
  const ocs = oc < 0 ? '' : html.slice(oc, oc + 900);
  const openLine = (ocs.match(/[^\n]*window\.open[^\n]*/) || [''])[0];
  put(/if\s*\(\s*!sa\s*\)/.test(openLine) ? 'PASS' : 'INFO', '(S) 先に新しい窓を開くのは standalone でない時だけ：' + cut(openLine, 160));
}

// ================= (T) 取説の字面 =================
const RX_SAFARI = /Safari\s*で開く/, RX_6 = /[6６]\s*秒/, RX_APP = /配牌攻守判定/;
function tplText(html) {
  const m = /<template id="mascotUseTpl">([\s\S]*?)<\/template>/.exec(html);
  return m ? m[1] : null;
}
const strip = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
function threeSteps(raw) {
  // 形1：①②③ の順に Safari で開く／6秒／配牌攻守判定
  const t = strip(raw);
  const i0 = Math.max(0, t.indexOf(SC_NAME)), i1 = t.indexOf('①', i0), i2 = t.indexOf('②', i1 + 1), i3 = t.indexOf('③', i2 + 1);
  if (i1 >= 0 && i2 > i1 && i3 > i2) {
    const s1 = t.slice(i1, i2), s2 = t.slice(i2, i3), s3 = t.slice(i3, i3 + 200);
    if (RX_SAFARI.test(s1) && RX_6.test(s2) && RX_APP.test(s3)) return '①②③：' + cut(t.slice(i1, i3 + 120), 260);
  }
  // 形2：<ol> の続いた三つの <li>
  const ols = raw.match(/<ol[\s\S]*?<\/ol>/g) || [];
  for (const ol of ols) {
    const li = (ol.match(/<li[\s\S]*?<\/li>/g) || []).map(strip);
    for (let k = 0; k + 2 < li.length; k++) {
      if (RX_SAFARI.test(li[k]) && RX_6.test(li[k + 1]) && RX_APP.test(li[k + 2])) return '<ol> の三つ：' + cut(li.slice(k, k + 3).join('／'), 260);
    }
  }
  // 形3：1. 2. 3.（1）2）3）も）
  const m = /(?:^|\s)[1１][.．)）]([\s\S]*?)(?:^|\s)[2２][.．)）]([\s\S]*?)(?:^|\s)[3３][.．)）]([\s\S]{0,200})/.exec(t);
  if (m && RX_SAFARI.test(m[1]) && RX_6.test(m[2]) && RX_APP.test(m[3])) return '1. 2. 3.：' + cut(m[0], 260);
  return null;
}
function partTStatic(html) {
  const raw = tplText(html);
  if (!raw) { put('FAIL', '(T) <template id="mascotUseTpl"> が無い'); return; }
  const t = strip(raw);
  const at = t.indexOf(SC_NAME);
  put('INFO', '(T) 取説の「' + SC_NAME + '」の辺り：' + (at < 0 ? '無し' : cut(t.slice(Math.max(0, at - 60), at + 300), 360)));
  put(at >= 0 ? 'PASS' : 'FAIL', '(T) 取説に「' + SC_NAME + '」がある');
  put(RX_SAFARI.test(t) ? 'PASS' : 'FAIL', '(T) 取説に「Safari で開く」がある');
  put(RX_6.test(t) ? 'PASS' : 'FAIL', '(T) 取説に「6秒」がある');
  put(RX_APP.test(t.slice(Math.max(0, at))) ? 'PASS' : 'FAIL', '(T) 取説の「' + SC_NAME + '」の後に「配牌攻守判定」がある');
  const st = threeSteps(raw);
  put(st ? 'PASS' : 'FAIL', '(T) 番号つきの三つの段（Safari で開く→6秒→配牌攻守判定）' + (st ? '：' + st : 'が見つからない'));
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
  const seen = [];      // 頁が出した外への頼み（x-safari・shortcuts の見張り）
  const sc = [];        // shortcuts: が見えた所 { how, url }
  const dialogs = [], cons = [];
  let picSeen = 0;
  const noteSc = (how, u) => { u = String(u || ''); if (/^shortcuts:/i.test(u)) sc.push({ how, url: u }); };
  try {
    ctx.on('request', r => { const u = r.url(); if (!/^http:\/\/127\.0\.0\.1/.test(u)) seen.push(u.slice(0, 200)); noteSc('request', u); });
    ctx.on('requestfailed', r => noteSc('requestfailed', r.url()));
    await ctx.route('**/*', async rt => {
      const r = rt.request(), u = r.url();
      if (/^http:\/\/127\.0\.0\.1[:/]/.test(u)) return rt.continue();
      if (/^shortcuts:/i.test(u)) { noteSc('route', u); return rt.abort(); }
      if (u.indexOf(FAKE_GIST) === 0) return rt.fulfill({ status: 200, headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }, body: FAKE_ADDR + '\n' });
      if (u.indexOf(FAKE_ADDR + '/mascot/pic') === 0) { picSeen++; return rt.fulfill({ status: 400, headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' }, body: 'bad' }); }
      if (u.split('?')[0] === FAKE_ADDR + '/mascot') {
        let same = null; try { same = r.frame().page() === pageRef.p; } catch (e) { }
        hits.push({ url: u, same, nav: r.isNavigationRequest() });
        return rt.fulfill({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: '<!doctype html><meta charset="utf-8"><title>w670 fake mascot</title><p>fake mascot</p>' });
      }
      return rt.abort();
    });
    const pageRef = { p: null };
    const page = await ctx.newPage(); pageRef.p = page;
    const popups = [];
    ctx.on('page', pg => { if (pg !== page) { popups.push(pg); pg.on('framenavigated', f => noteSc('popup framenavigated', f.url())); } });
    page.on('framenavigated', f => noteSc('framenavigated', f.url()));
    page.on('requestfailed', r => noteSc('page requestfailed', r.url() + (r.failure() ? '' : '')));
    page.on('console', m => { const t = m.text(); if (/shortcuts|unsupported|scheme/i.test(t)) { cons.push(t.slice(0, 200)); const mm = /shortcuts:[^\s'"]+/i.exec(t); if (mm) noteSc('console', mm[0]); } });
    page.on('pageerror', e => { const t = String(e && e.message || e); if (/shortcuts/i.test(t)) cons.push('pageerror:' + t.slice(0, 200)); });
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
    for (let i = 0; i < 16 && !hits.length && !sc.length && !popups.length; i++) await wait(500);
    await wait(1500);
    let urlAfter = ''; try { urlAfter = page.url(); } catch (e) { urlAfter = '（読めない）'; }
    noteSc('page.url()', urlAfter);
    popups.forEach(p => { try { noteSc('popup url', p.url()); } catch (e) { } });
    const msg = await page.evaluate(() => { const m = document.getElementById('gateMsg'); return m ? m.textContent : ''; }).catch(() => '（頁が移った）');
    const xs = seen.filter(u => /^x-safari/i.test(u)).concat(/^x-safari/i.test(urlAfter) ? [urlAfter] : []);
    put('INFO', tag + ' 押し方=' + how + '・押す前 ' + urlBefore.replace(base, '') + '・押した後の頁 ' + urlAfter + '・新しい窓 ' + popups.length + ' 枚' + (popups.length ? '（' + popups.map(p => { try { return p.url(); } catch (e) { return '?'; } }).join('・') + '）' : '') + '・案内=' + (msg || '無し') + '・鍵見せの頼み ' + picSeen + ' 回' + (dialogs.length ? '・dialog ' + dialogs.join('／') : ''));
    put('INFO', tag + ' https の /mascot への移り：' + (hits.map(h => h.url + (h.same === true ? '（同じ頁）' : h.same === false ? '（別の窓）' : '（窓は不明）') + (h.nav ? '・nav' : '')).join('・') || '無し') + '・外への頼み ' + (seen.join('・') || '無し'));
    put('INFO', tag + ' shortcuts: が見えた所：' + (sc.map(x => x.how + ' ' + x.url).join('・') || '無し') + (cons.length ? '・console ' + cons.join('／') : ''));
    if (sa) {
      put(picSeen > 0 ? 'PASS' : 'FAIL', tag + ' 押しが受け口の鍵見せ（/mascot/pic）まで届いた（' + picSeen + ' 回）');
      put(xs.length === 0 ? 'PASS' : 'FAIL', tag + ' x-safari の番地へ移らない' + (xs.length ? '：' + xs.join('・') : ''));
      put(popups.length === 0 ? 'PASS' : 'FAIL', tag + ' 新しい窓を開かない（' + popups.length + ' 枚）');
      const navHttps = hits.filter(h => h.nav);
      put(navHttps.length === 0 ? 'PASS' : 'FAIL', tag + ' https の /mascot へは直に移らない（ショートカットに渡す）' + (navHttps.length ? '：' + navHttps.map(h => h.url).join('・') : ''));
      if (sc.length) {
        const good = sc.find(x => x.url.indexOf(EXP_SA) === 0);
        put('INFO', tag + ' 決め方＝動き（' + (good || sc[0]).how + ' で shortcuts: が見えた）');
        put(good ? 'PASS' : 'FAIL', tag + ' 移る先が ' + EXP_SA + ' で始まる：' + (good || sc[0]).url);
      } else {
        put('INFO', tag + ' 決め方＝字面（shortcuts: の移りは request・requestfailed・framenavigated・新しい窓・page.url()・console のどれにも出なかった。(S) の答えで決める）');
        put(staticSa ? 'PASS' : 'FAIL', tag + ' 移る先が ' + EXP_SA + ' で始まる（(S) の字面で）');
      }
    } else {
      const h = hits.find(x => x.nav);
      put(popups.length >= 1 ? 'PASS' : 'FAIL', tag + ' 新しい窓が開いた（' + popups.length + ' 枚）');
      put(h && h.same === false && h.url.split('?')[0] === EXP_PC ? 'PASS' : 'FAIL', tag + ' 新しい窓で https の ' + EXP_PC + ' へ移った' + (h ? '（' + h.url + (h.same ? '・同じ頁' : '・別の窓') + '）' : '（移りが見えない）'));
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
    // ⚙️ 設定を開く（題の頁の釦。無ければ titleGo('cat')）
    let how = '';
    const gear = page.locator('button.title-btn', { hasText: '設定' }).first();
    try { await gear.click({ timeout: 5000 }); how = '⚙️ 設定を押した'; }
    catch (e) { await page.evaluate(() => { if (window.titleGo) window.titleGo('cat'); }); how = '⚙️ 設定は titleGo(\'cat\') で開いた（押しが通らない：' + e.message.split('\n')[0].slice(0, 60) + '）'; }
    await wait(2500);
    // 「マスコットの使い方」を押す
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
    const o = await page.evaluate(() => { const e = document.getElementById('mascotUseOverlay'); if (!e) return null; return { disp: getComputedStyle(e).display, text: e.innerText || e.textContent || '' }; });
    put('INFO', tag + ' ' + how);
    if (!o) { put('FAIL', tag + ' #mascotUseOverlay が出ない'); return; }
    const t = o.text, at = t.indexOf(SC_NAME);
    put('INFO', tag + ' 頁の「' + SC_NAME + '」の辺り：' + (at < 0 ? '無し' : cut(t.slice(Math.max(0, at - 40), at + 260), 320)));
    put(o.disp !== 'none' ? 'PASS' : 'FAIL', tag + ' #mascotUseOverlay が出ている（display ' + o.disp + '）');
    const tail = at < 0 ? '' : t.slice(at);
    put(at >= 0 && RX_SAFARI.test(tail) && RX_6.test(tail) && RX_APP.test(tail) ? 'PASS' : 'FAIL', tag + ' 頁にショートカット「' + SC_NAME + '」の段（Safari で開く・6秒・配牌攻守判定）が出ている');
  } finally {
    try { await ctx.close(); } catch (e) { }
    try { await browser.close(); } catch (e) { }
  }
}

async function main() {
  const killer = setTimeout(() => { put('FAIL', '上限 4 分で切った'); finish(1); }, LIMIT_MS);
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
  try { pw = require('playwright'); } catch (e) { put('FAIL', '(A) playwright が読めない：' + e.message.slice(0, 120)); return finish(1); }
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
  return finish(fails ? 1 : 0);
}

let finished = false;
async function finish(code) {
  if (finished) return; finished = true; done = true;
  try { bodyServer.close(); } catch (e) { }
  flush();
  console.log('控え：' + REPORT);
  process.exit(code);
}
main().catch(e => { put('FAIL', '試しが落ちた：' + (e && e.stack || e).toString().slice(0, 400)); finish(1); });
