// w682-test.js -- 枠 682：「数の声：ON／OFF」の釦を⚙️から盤面の下（#gateRow の 声・マスコット の隣 #gateCountBtn）へ移した。
//   (S) 字面：⚙️ の設定（catRoomBuild〜catRoomOpen）に countBtn・数の声 が無いか／#gateCountBtn が #gateRow の中で #gateMascotBtn のすぐ後、
//       class の並びが #gateVoiceBtn・#gateMascotBtn と同じか／枠 682 の IIFE が countSwitch を '0'/'1' で入切し声を鳴らさないか／
//       addTile の縛りとヨシの枝は 681 のままか／初期値の並びに countSwitch があるか。
//   (P) 頁：Playwright（chromium）で本体を 127.0.0.1 の小さな http で開く（addInitScript で countSwitch を組ごとに置き、play・Audio・speak を包んで控える。本体は直さない）。
//       釦の組：題の「🀄️配牌攻守判定」を本当に押し、#gateCountBtn が見え、#gateRow の中にあり、#gateMascotBtn と高さ・上端が揃い（±1px）右隣か
//       （折り返しは INFO）、字の大きさ・字体・min-height・padding・角丸が同じか。押して ON→OFF→ON と字と countSwitch が替わり、声を鳴らさないか。
//       #gateRow の辺りと画面全体を reports/w682/ へ撮る。
//       ⚙️ の組：題の「⚙️ 設定」を本当に押し、数の声 の字を持つ釦が一つも無いか。
//       牌の組（681 と同じ）：OFF（数の声 0・ヨシ≥1）／ON（数の声≥1・ヨシ≥1）／未設定（初期値 '1'・数の声≥1）。
//   使い方（雲の ubuntu）：npm install playwright@1.48.2 --no-save; npx playwright install --with-deps chromium; node tools/w682-test.js
//   結果：reports/w682-<UTC刻>.md に PASS/FAIL/INFO を一行ずつ。撮った絵は reports/w682/。FAIL があれば終了コード 1。上限 4 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const LIMIT_MS = 4 * 60 * 1000;
const TILES = ['m1', 'p2', 's3', 'E', 'm9'];   // 猫牌でない牌（赤でない物）
const COUNT_YOMI = ['いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう', 'じゅう', 'じゅういち', 'じゅうに', 'じゅうさん'];

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w682-' + stamp + '.md');
const SHOT_DIR = path.join(ROOT, 'reports', 'w682');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w682 数の声の釦は盤面の下（声・マスコットの隣）（' + stamp + ' UTC）', '',
    '- (S) 本体の字面：⚙️ に数の声が無い・#gateCountBtn が #gateMascotBtn のすぐ後で class が同じ・押しは countSwitch を入切し声を鳴らさない・addTile の縛りは 681 のまま',
    '- (P) chromium：釦の位置と見た目が マスコット と揃う・ON→OFF→ON と無音・⚙️ に数の声が無い・牌の組 OFF（数の声 0・ヨシ≥1）／ON（数の声≥1）／未設定（初期値 1・数の声≥1）',
    '- 撮った絵：reports/w682/gate-row-' + stamp + '.png（#gateRow の辺り）・reports/w682/view-' + stamp + '.png（画面全体）', '',
    '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  try { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n')); } catch (e) { console.error('控えを書けない：' + e.message); }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const wait = ms => new Promise(r => setTimeout(r, ms));
const cut = (s, n) => String(s).replace(/\s+/g, ' ').slice(0, n || 160);

// ---- 本体を出す小さな http（ROOT の下のファイルだけ） ----
const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.css': 'text/css' };
const bodyServer = http.createServer((q, res) => {
  q.resume();
  let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
  if (p === '/') p = '/koushu-handan.html';
  const f = path.normalize(path.join(ROOT, p));
  if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('no'); }
  const b = fs.readFileSync(f);
  let type = TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream';
  if (/\.wav\.wav$/i.test(f)) type = 'audio/wav';
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': b.length, 'Cache-Control': 'no-store' });
  res.end(b);
});

// ================= (S) 字面 =================
function partS(html) {
  // 初期値の並び
  const def = /\[([^\]\n]*'seSwitch'[^\]\n]*)\]\.forEach\(function\(k\)\{\s*if\s*\(\s*localStorage\.getItem\(k\)\s*===\s*null\s*\)\s*localStorage\.setItem\(k,\s*'1'\)/.exec(html);
  if (!def) put('FAIL', '(S) 初期値の並び（[...].forEach(function(k){ if(localStorage.getItem(k) === null) localStorage.setItem(k, \'1\')）が見つからない');
  else put(/'countSwitch'/.test(def[1]) ? 'PASS' : 'FAIL', '(S) 初期値の並びに countSwitch がある：[' + cut(def[1], 200) + ']');

  // ⚙️ の設定（catRoomBuild から catRoomOpen まで）に数の声が無い
  const rb = html.indexOf('function catRoomBuild('), ro = html.indexOf('function catRoomOpen(', rb);
  if (rb < 0 || ro < 0) put('FAIL', '(S) catRoomBuild〜catRoomOpen が見つからない');
  else {
    const room = html.slice(rb, ro);
    put(!/countBtn/.test(room) ? 'PASS' : 'FAIL', '(S) ⚙️ の設定に countBtn が無い');
    put(!/数の声/.test(room) ? 'PASS' : 'FAIL', '(S) ⚙️ の設定に「数の声」の字が無い');
  }
  put(!/\bcountBtn\b/.test(html) ? 'PASS' : 'FAIL', '(S) 本体のどこにも countBtn が無い（' + (html.match(/\bcountBtn\b/g) || []).length + ' 個）');

  // #gateRow の並び
  const gr = /<div[^>]*\bid="gateRow"[^>]*>([\s\S]*?)<\/div>/.exec(html);
  if (!gr) { put('FAIL', '(S) <div id="gateRow"> が無い'); }
  else {
    const btns = []; const re = /<button\b([^>]*)>([\s\S]*?)<\/button>/g; let m;
    while ((m = re.exec(gr[1]))) {
      const attrs = m[1];
      const id = (/\bid="([^"]*)"/.exec(attrs) || [])[1] || '';
      const cls = (/\bclass="([^"]*)"/.exec(attrs) || [])[1] || '';
      btns.push({ id, cls: cls.trim().split(/\s+/).join(' '), text: m[2].trim() });
    }
    put('INFO', '(S) #gateRow の釦：' + btns.map(b => '#' + b.id + '[' + b.cls + ']「' + b.text + '」').join('・'));
    const iM = btns.findIndex(b => b.id === 'gateMascotBtn'), iC = btns.findIndex(b => b.id === 'gateCountBtn'), iV = btns.findIndex(b => b.id === 'gateVoiceBtn');
    put(iC >= 0 ? 'PASS' : 'FAIL', '(S) #gateCountBtn が #gateRow の中にある');
    put(iM >= 0 && iC === iM + 1 ? 'PASS' : 'FAIL', '(S) #gateCountBtn は #gateMascotBtn のすぐ後（' + iM + '→' + iC + '）');
    if (iC >= 0 && iM >= 0 && iV >= 0) {
      put(btns[iC].cls === btns[iM].cls && btns[iC].cls === btns[iV].cls ? 'PASS' : 'FAIL', '(S) class の並びが 声・マスコット と同じ（' + btns[iC].cls + '／' + btns[iM].cls + '／' + btns[iV].cls + '）');
    } else put('FAIL', '(S) 声・マスコット・数の声の三つが揃っていない');
    if (iC >= 0) put(/^数の声：(ON|OFF)$/.test(btns[iC].text) ? 'PASS' : 'FAIL', '(S) #gateCountBtn の初めの字は 数の声：ON／OFF（' + btns[iC].text + '）');
    put((html.match(/id="gateCountBtn"/g) || []).length === 1 ? 'PASS' : 'FAIL', '(S) id="gateCountBtn" は一つきり');
  }

  // 枠 682 の IIFE
  const gi = html.indexOf("getElementById('gateCountBtn')");
  if (gi < 0) put('FAIL', "(S) getElementById('gateCountBtn') が無い（釦の配線が無い）");
  else {
    const s0 = html.lastIndexOf('(function(){', gi), e0 = html.indexOf('})();', gi);
    const iife = s0 >= 0 && e0 >= 0 && gi - s0 < 300 ? html.slice(s0, e0 + 5) : '';
    if (!iife) put('FAIL', '(S) gateCountBtn の配線の (function(){ … })(); が読めない');
    else {
      put('INFO', '(S) 配線：' + cut(iife, 400));
      put(/localStorage\.getItem\(\s*'countSwitch'\s*\)/.test(iife) && /!==\s*'0'/.test(iife) ? 'PASS' : 'FAIL', "(S) 配線は countSwitch を読み、!== '0' を ON とする");
      put(/'数の声：ON'/.test(iife) && /'数の声：OFF'/.test(iife) ? 'PASS' : 'FAIL', '(S) 配線は 数の声：ON／数の声：OFF の字を出す');
      put(/\.onclick\s*=/.test(iife) && /localStorage\.setItem\(\s*'countSwitch'/.test(iife) && /'0'/.test(iife) && /'1'/.test(iife) ? 'PASS' : 'FAIL', "(S) 押すと countSwitch を '0'／'1' で書く");
      put(!/playVoice|speakCount|speakOS|speechSynthesis|\.play\(/.test(iife) ? 'PASS' : 'FAIL', '(S) 配線の中で声を鳴らさない（playVoice・speak・play を呼ばない）');
      const g655 = html.indexOf("getElementById('gateVoiceBtn')", e0);
      put(g655 > e0 && g655 - e0 < 400 ? 'PASS' : 'INFO', '(S) 配線は 枠 655 の声・マスコットの配線のすぐ前' + (g655 > 0 ? '（' + (g655 - e0) + ' 字後）' : '（見つからない）'));
    }
  }

  // addTile の行（681 のまま）
  const at = html.indexOf('function addTile(');
  if (at < 0) { put('FAIL', '(S) function addTile( が無い'); return; }
  const body = html.slice(at, at + 1500);
  const ln = /if\s*\(\s*speakYoshi\s*\)\s*\{([^}]*)\}\s*else\s*\{([^\n]*?)\}\s*(?:\/\*|\/\/|$)/m.exec(body);
  if (!ln) { put('FAIL', '(S) addTile の if (speakYoshi) { … } else { … } の行が読めない'); return; }
  put('INFO', '(S) addTile の行：' + cut(ln[0], 260));
  put(/playVoice\(\s*'yoshi'/.test(ln[1]) && !/countSwitch/.test(ln[1]) ? 'PASS' : 'FAIL', '(S) ヨシの枝は playVoice(\'yoshi\'…) で countSwitch に縛られない');
  const e = ln[2];
  const gm = /if\s*\(\s*(_[A-Za-z0-9_]+)\s*\)\s*speakCount\(/.exec(e);
  const varOk = !!gm && new RegExp(gm[1] + '\\s*=\\s*localStorage\\.getItem\\(\\s*\'countSwitch\'\\s*\\)\\s*!==\\s*\'0\'').test(e);
  put(varOk ? 'PASS' : 'FAIL', '(S) else の枝で speakCount は countSwitch !== \'0\' の時だけ呼ぶ');
  put((e.match(/speakCount\(/g) || []).length === 1 ? 'PASS' : 'FAIL', '(S) else の枝の speakCount( は一つきり');
  const li = body.indexOf(ln[0]);
  const rest = body.slice(0, li) + body.slice(li + ln[0].length, body.indexOf('\n  }', li) + 1);
  put(!/speakCount\(/.test(rest) ? 'PASS' : 'FAIL', '(S) addTile の他の所で speakCount を呼ばない');
}

// ================= (P) 頁 =================
const SETUP_INIT = function (arg) {
  try {
    if (location.hostname === '127.0.0.1' && arg.mode !== 'keep') {
      if (arg.mode === null) localStorage.removeItem('countSwitch'); else localStorage.setItem('countSwitch', arg.mode);
    }
  } catch (e) { }
  // 試しの側の包み（本体は直さない）：鳴らそうとした音の src を控える
  try {
    var W = window.__w682 = { plays: [], audios: [], speaks: [] };
    var P = HTMLMediaElement.prototype, op = P.play;
    P.play = function () {
      try { W.plays.push({ src: String(this.currentSrc || this.src || ''), tag: String(this.tagName || ''), t: Date.now() }); } catch (e) { }
      return op.apply(this, arguments);
    };
    var OA = window.Audio;
    if (OA) {
      var NA = function (src) {
        var a = arguments.length ? new OA(src) : new OA();
        try { W.audios.push({ src: String(src || ''), t: Date.now() }); } catch (e) { }
        return a;
      };
      NA.prototype = OA.prototype;
      window.Audio = NA;
    }
    if (window.speechSynthesis && window.speechSynthesis.speak) {
      var sp = window.speechSynthesis.speak.bind(window.speechSynthesis);
      window.speechSynthesis.speak = function (u) {
        try { W.speaks.push({ text: String(u && u.text || ''), t: Date.now() }); } catch (e) { }
        try { return sp(u); } catch (e) { }
      };
    }
  } catch (e) { }
};

function baseName(src) {
  const s = String(src || '');
  let nm = '';
  try { nm = decodeURIComponent(s.split('?')[0].split('/').pop()); } catch (e) { nm = s.split('/').pop(); }
  return nm.replace(/ ?\.(?:wav\.wav|wav|m4a|mp3)$/i, '');
}
const isCountSrc = src => /^(?:[1-9]|1[0-3])$/.test(baseName(src));
const isYoshiSrc = src => baseName(src) === 'yoshi';
const isCountSpeak = t => COUNT_YOMI.indexOf(String(t).trim()) >= 0;
const isYoshiSpeak = t => String(t).trim() === 'ヨシ';

async function openPage(browser, base, mode, errs) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addInitScript(SETUP_INIT, { mode: mode });
  await ctx.route('**/*', rt => /^http:\/\/127\.0\.0\.1[:/]/.test(rt.request().url()) ? rt.continue() : rt.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 160)));
  page.on('dialog', d => d.dismiss().catch(() => { }));
  await page.goto(base + '/koushu-handan.html', { waitUntil: 'load', timeout: 60000 });
  try { await page.waitForSelector('#titleScreen:not(.t-loading)', { timeout: 30000 }); } catch (e) { errs.push('題の頁の t-loading が 30 秒で外れない'); }
  await wait(1500);   // 声の先読み（_preloadVoices）を待つ
  return { ctx, page };
}

// 題の頁の釦を本当に押す（押せなければ titleGo を呼び、その旨を返す）
async function pressTitle(page, label, key) {
  const vis = await page.evaluate(() => { const t = document.getElementById('titleScreen'); return !!t && getComputedStyle(t).display !== 'none'; });
  if (!vis) return '題の頁は出ていない';
  try { await page.locator('#titleScreen .title-btn', { hasText: label }).first().click({ timeout: 5000 }); return 'click'; }
  catch (e) {
    await page.evaluate(k => window.titleGo(k), key);
    return 'titleGo（普通の押しが通らない：' + e.message.split('\n')[0].slice(0, 80) + '）';
  }
}

async function clickReal(page, sel) {
  try { await page.click(sel, { timeout: 5000 }); return 'click'; }
  catch (e) { await page.locator(sel).first().dispatchEvent('click'); return 'dispatchEvent（' + e.message.split('\n')[0].slice(0, 60) + '）'; }
}

// ---- 釦の組：位置・見た目・入切・無音・撮影 ----
async function runGate(browser, base) {
  const tag = '(P・釦)';
  const errs = [];
  const { ctx, page } = await openPage(browser, base, null, errs);
  try {
    const how = await pressTitle(page, '配牌攻守判定', 'tool');
    await wait(800);
    put('INFO', tag + ' 題の「🀄️配牌攻守判定」：' + how);
    const g = await page.evaluate(() => {
      const c = document.getElementById('gateCountBtn'), m = document.getElementById('gateMascotBtn'), v = document.getElementById('gateVoiceBtn'), row = document.getElementById('gateRow');
      const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; };
      const sty = el => { if (!el) return null; const s = getComputedStyle(el); return { fontSize: s.fontSize, fontFamily: s.fontFamily, minHeight: s.minHeight, padding: s.padding, borderRadius: s.borderRadius, display: s.display, visibility: s.visibility }; };
      return {
        has: !!c, inRow: !!(c && row && c.parentElement === row), prevId: c && c.previousElementSibling ? c.previousElementSibling.id : '',
        text: c ? c.textContent.trim() : '', cs: localStorage.getItem('countSwitch'),
        c: box(c), m: box(m), v: box(v), row: box(row), cS: sty(c), mS: sty(m),
        rowShown: !!(row && row.offsetParent !== null)
      };
    });
    put('INFO', tag + ' 箱：数の声 ' + JSON.stringify(g.c) + '・マスコット ' + JSON.stringify(g.m) + '・声 ' + JSON.stringify(g.v) + '・#gateRow ' + JSON.stringify(g.row));
    if (!g.has) { put('FAIL', tag + ' #gateCountBtn が無い'); return; }
    put(g.inRow ? 'PASS' : 'FAIL', tag + ' #gateCountBtn の親は #gateRow');
    put(g.prevId === 'gateMascotBtn' ? 'PASS' : 'FAIL', tag + ' #gateCountBtn の一つ前は #gateMascotBtn（' + g.prevId + '）');
    const visible = await page.locator('#gateCountBtn').isVisible();
    put(visible && g.c && g.c.w > 0 && g.c.h > 0 ? 'PASS' : 'FAIL', tag + ' #gateCountBtn が見える（visible=' + visible + '・#gateRow の表示=' + g.rowShown + '）');
    put(g.text === '数の声：ON' && g.cs === '1' ? 'PASS' : 'FAIL', tag + ' 未設定で開くと 数の声：ON・countSwitch=\'1\'（' + g.text + '・' + g.cs + '）');
    if (g.c && g.m) {
      const sameRow = Math.abs(g.c.y - g.m.y) <= 1 && Math.abs(g.c.h - g.m.h) <= 1;
      if (sameRow) {
        put('PASS', tag + ' 上端と高さが マスコット と揃う（上 ' + g.c.y.toFixed(1) + '／' + g.m.y.toFixed(1) + '・高さ ' + g.c.h.toFixed(1) + '／' + g.m.h.toFixed(1) + '）');
        put(g.c.x >= g.m.x + g.m.w - 1 ? 'PASS' : 'FAIL', tag + ' マスコット の右隣（数の声の左 ' + g.c.x.toFixed(1) + '・マスコットの右 ' + (g.m.x + g.m.w).toFixed(1) + '）');
      } else {
        const wrapped = g.c.y > g.m.y + 1;
        put('INFO', tag + ' マスコット と同じ段に無い（' + (wrapped ? '下の段へ折り返した' : '段がずれた') + '）：数の声 上 ' + g.c.y.toFixed(1) + '・高さ ' + g.c.h.toFixed(1) + '／マスコット 上 ' + g.m.y.toFixed(1) + '・高さ ' + g.m.h.toFixed(1));
        put(Math.abs(g.c.h - g.m.h) <= 1 ? 'PASS' : 'FAIL', tag + ' 高さは マスコット と同じ（' + g.c.h.toFixed(1) + '／' + g.m.h.toFixed(1) + '）');
      }
    }
    if (g.cS && g.mS) {
      for (const k of ['fontSize', 'fontFamily', 'minHeight', 'padding', 'borderRadius']) {
        put(g.cS[k] === g.mS[k] ? 'PASS' : 'FAIL', tag + ' ' + k + ' が マスコット と同じ（' + cut(g.cS[k], 60) + '／' + cut(g.mS[k], 60) + '）');
      }
    }
    // 撮る：#gateRow の辺りと画面全体
    try {
      fs.mkdirSync(SHOT_DIR, { recursive: true });
      await page.locator('#gateRow').scrollIntoViewIfNeeded().catch(() => { });
      const rb = await page.evaluate(() => { const r = document.getElementById('gateRow').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
      const vp = page.viewportSize();
      const pad = 40;
      const x = Math.max(0, Math.floor(rb.x - pad)), y = Math.max(0, Math.floor(rb.y - pad));
      const w = Math.max(1, Math.min(vp.width - x, Math.ceil(rb.w + pad * 2))), h = Math.max(1, Math.min(vp.height - y, Math.ceil(rb.h + pad * 2)));
      const f1 = path.join(SHOT_DIR, 'gate-row-' + stamp + '.png'), f2 = path.join(SHOT_DIR, 'view-' + stamp + '.png');
      await page.screenshot({ path: f1, clip: { x, y, width: w, height: h } });
      await page.screenshot({ path: f2 });
      put('INFO', tag + ' 撮った：reports/w682/' + path.basename(f1) + '（clip ' + [x, y, w, h].join(',') + '）・reports/w682/' + path.basename(f2));
    } catch (e) { put('INFO', tag + ' 撮れなかった：' + cut(e.message, 160)); }
    // 押して ON→OFF→ON・無音
    const read = async () => page.evaluate(() => ({ text: document.getElementById('gateCountBtn').textContent.trim(), cs: localStorage.getItem('countSwitch') }));
    const t0 = await page.evaluate(() => Date.now());
    const h1 = await clickReal(page, '#gateCountBtn');
    await wait(500);
    const s1 = await read();
    put(s1.text === '数の声：OFF' && s1.cs === '0' ? 'PASS' : 'FAIL', tag + ' 一度押すと 数の声：OFF・countSwitch=\'0\'（' + s1.text + '・' + s1.cs + '・' + h1 + '）');
    const h2 = await clickReal(page, '#gateCountBtn');
    await wait(500);
    const s2 = await read();
    put(s2.text === '数の声：ON' && s2.cs === '1' ? 'PASS' : 'FAIL', tag + ' もう一度押すと 数の声：ON・countSwitch=\'1\'（' + s2.text + '・' + s2.cs + '・' + h2 + '）');
    await wait(800);
    const st = await page.evaluate(t => ({ plays: window.__w682.plays.filter(p => p.t >= t), speaks: window.__w682.speaks.filter(s => s.t >= t) }), t0);
    const audioPlays = st.plays.filter(p => p.tag !== 'VIDEO');
    const voiceish = audioPlays.filter(p => isCountSrc(p.src) || isYoshiSrc(p.src) || /\/voice\//.test(p.src));
    put('INFO', tag + ' 押した後の play()（' + st.plays.length + ' 回）：' + cut(st.plays.map(p => p.tag + ':' + p.src.replace(base, '')).join('・') || '無し', 400) + '・speak（' + st.speaks.length + ' 回）：' + (st.speaks.map(s => s.text).join('・') || '無し') + (errs.length ? '・頁の誤り ' + cut(errs.join('／'), 300) : ''));
    put(voiceish.length + st.speaks.length === 0 ? 'PASS' : 'FAIL', tag + ' 釦を押しても声を鳴らさない（声 ' + voiceish.length + ' 回・読み上げ ' + st.speaks.length + ' 回）');
    if (audioPlays.length > voiceish.length) put('INFO', tag + ' 声でない音の play() が ' + (audioPlays.length - voiceish.length) + ' 回（BGM 等。声に数えない）');
  } finally {
    try { await ctx.close(); } catch (e) { }
  }
}

// ---- ⚙️ の組：数の声の釦が無い ----
async function runSettings(browser, base) {
  const tag = '(P・⚙️)';
  const errs = [];
  const { ctx, page } = await openPage(browser, base, 'keep', errs);
  try {
    const how = await pressTitle(page, '設定', 'cat');
    await wait(1000);
    put('INFO', tag + ' 題の「⚙️ 設定」：' + how);
    const r = await page.evaluate(() => {
      const all = Array.from(document.querySelectorAll('button'));
      const vis = all.filter(b => b.offsetParent !== null);
      return { n: vis.length, texts: vis.map(b => b.textContent.trim()).slice(0, 40), hit: all.filter(b => /数の声/.test(b.textContent) && b.id !== 'gateCountBtn').map(b => (b.id || '(id無し)') + '「' + b.textContent.trim() + '」') };
    });
    put('INFO', tag + ' 見えている釦（' + r.n + '）：' + cut(r.texts.join('・'), 600));
    put(r.n >= 3 ? 'PASS' : 'FAIL', tag + ' 設定の画面が開いた（見えている釦 ' + r.n + '）');
    put(r.hit.length === 0 ? 'PASS' : 'FAIL', tag + ' #gateCountBtn の他に「数の声」の字を持つ釦が無い' + (r.hit.length ? '：' + r.hit.join('・') : ''));
    if (errs.length) put('INFO', tag + ' 頁の誤り ' + cut(errs.join('／'), 300));
  } finally {
    try { await ctx.close(); } catch (e) { }
  }
}

// ---- 牌の組（681 と同じ） ----
async function runCase(browser, base, c) {
  const tag = '(P・' + c.name + '・countSwitch=' + (c.mode === null ? '未設定' : c.mode) + ')';
  const errs = [];
  const { ctx, page } = await openPage(browser, base, c.mode, errs);
  try {
    const info = await page.evaluate(() => ({
      ver: (function () { var e = document.querySelector('[data-ver]'); return e ? e.getAttribute('data-ver') : '?'; })(),
      cs: localStorage.getItem('countSwitch'), wrap: !!window.__w682,
      btn: (function () { var b = document.getElementById('gateCountBtn'); return b ? b.textContent.trim() : '(無し)'; })()
    }));
    put('INFO', tag + ' 本体を開いた：版 ' + info.ver + '・読み終わりの countSwitch=' + info.cs + '・釦の字=' + info.btn + '・包み=' + info.wrap);
    if (!info.wrap) { put('FAIL', tag + ' 試しの包みが入っていない'); return; }
    if (c.mode === null) put(info.cs === '1' ? 'PASS' : 'FAIL', tag + ' 未設定なら読み終わりで countSwitch が \'1\'（初めは ON）になる（' + info.cs + '）');
    if (c.mode !== null) put(info.btn === (c.mode === '0' ? '数の声：OFF' : '数の声：ON') ? 'PASS' : 'FAIL', tag + ' 開いた時の釦の字が countSwitch に合う（' + info.btn + '）');
    const how = await pressTitle(page, '配牌攻守判定', 'tool');
    await wait(600);
    put('INFO', tag + ' 題の「🀄️配牌攻守判定」：' + how);
    const t0 = await page.evaluate(() => Date.now());
    const hows = [];
    for (const code of TILES) {
      hows.push(code + ':' + await clickReal(page, '#pickerBody .tile.pick[data-code="' + code + '"][data-red="0"]'));
      await wait(700);
    }
    await wait(1200);
    const t1 = await page.evaluate(() => Date.now());
    const catHow = await clickReal(page, '#catBtn');
    await wait(2000);
    const st = await page.evaluate(() => {
      var W = window.__w682, f = document.getElementById('qiText');
      return { plays: W.plays, audios: W.audios, speaks: W.speaks, qi: f ? f.value : '(無し)', cs: localStorage.getItem('countSwitch') };
    });
    const inT = (x, a, b) => x.t >= a && x.t < b;
    const tilePlays = st.plays.filter(p => inT(p, t0, t1)), catPlays = st.plays.filter(p => p.t >= t1);
    const tileSpeaks = st.speaks.filter(s => inT(s, t0, t1)), catSpeaks = st.speaks.filter(s => s.t >= t1);
    const countN = tilePlays.filter(p => isCountSrc(p.src)).length + tileSpeaks.filter(s => isCountSpeak(s.text)).length;
    const countAll = st.plays.filter(p => p.t >= t0 && isCountSrc(p.src)).length + st.speaks.filter(s => s.t >= t0 && isCountSpeak(s.text)).length;
    const yoshiN = catPlays.filter(p => isYoshiSrc(p.src)).length + catSpeaks.filter(s => isYoshiSpeak(s.text)).length;
    put('INFO', tag + ' 牌の押し：' + hows.join('・') + '・猫牌：' + catHow + '・入力欄＝' + cut(st.qi, 60) + '・押した後の countSwitch=' + st.cs);
    put('INFO', tag + ' 牌を押した間の play()（' + tilePlays.length + ' 回）：' + cut(tilePlays.map(p => p.tag + ':' + p.src.replace(base, '')).join('・') || '無し', 600));
    put('INFO', tag + ' 猫牌の後の play()（' + catPlays.length + ' 回）：' + cut(catPlays.map(p => p.tag + ':' + p.src.replace(base, '')).join('・') || '無し', 400));
    put('INFO', tag + ' speechSynthesis.speak（' + st.speaks.length + ' 回）：' + (st.speaks.map(s => (s.t < t0 ? '[前]' : s.t < t1 ? '[牌]' : '[猫]') + s.text).join('・') || '無し') + (errs.length ? '・頁の誤り ' + cut(errs.join('／'), 300) : ''));
    const added = (String(st.qi).match(/[0-9]/g) || []).length + (String(st.qi).match(/[ESWNPFC]/g) || []).length;
    if (!st.qi || st.qi === '(無し)' || added < 1) put('FAIL', tag + ' 牌が入力欄に入っていない（' + cut(st.qi, 60) + '）');
    if (c.expectCount) put(countN >= 1 ? 'PASS' : 'FAIL', tag + ' 牌を押すと数の声を鳴らそうとした（' + countN + ' 回）');
    else put(countAll === 0 ? 'PASS' : 'FAIL', tag + ' 牌を押しても数の声を鳴らさない（猫牌の後まで含めて ' + countAll + ' 回）');
    if (c.checkYoshi) {
      if (yoshiN >= 1) put('PASS', tag + ' 猫牌を押すとヨシを鳴らそうとした（' + yoshiN + ' 回）');
      else if (!/^click/.test(catHow)) put('INFO', tag + ' 猫牌の釦を普通に押せず（' + catHow + '）ヨシは ' + yoshiN + ' 回。押し方の問題として FAIL にしない');
      else put('FAIL', tag + ' 猫牌を押してもヨシを鳴らそうとしない（' + yoshiN + ' 回）');
    } else put('INFO', tag + ' 猫牌の後のヨシ ' + yoshiN + ' 回');
  } finally {
    try { await ctx.close(); } catch (e) { }
  }
}

const CASES = [
  { name: 'OFF', mode: '0', expectCount: false, checkYoshi: true },
  { name: 'ON', mode: '1', expectCount: true, checkYoshi: true },
  { name: '未設定', mode: null, expectCount: true, checkYoshi: false }
];

async function main() {
  const killer = setTimeout(() => { put('FAIL', '上限 4 分で切った'); finish(1); }, LIMIT_MS);
  killer.unref();
  await new Promise(r => bodyServer.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + bodyServer.address().port;
  const have = n => fs.existsSync(path.join(ROOT, 'voice', 'wav', n + '.wav.wav'));
  const nums = Array.from({ length: 13 }, (_, i) => String(i + 1)).filter(have).length;
  put('INFO', '本体の http ' + base + '・ver.txt=' + (() => { try { return fs.readFileSync(path.join(ROOT, 'ver.txt'), 'utf8').trim(); } catch (e) { return '無し'; } })()
    + '・voice/wav の数の声 ' + nums + '/13・yoshi ' + (have('yoshi') ? 'あり' : '無し'));
  let html = '';
  try { html = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8'); put('INFO', 'html ' + html.length + ' 字'); }
  catch (e) { put('FAIL', 'koushu-handan.html を読めない：' + e.message); return finish(1); }
  try { partS(html); } catch (e) { put('FAIL', '(S) 落ちた：' + String(e && e.stack || e).slice(0, 300)); }

  let pw = null;
  try { pw = require('playwright'); } catch (e) { put('FAIL', '(P) playwright が読めない：' + e.message.split('\n')[0].slice(0, 120)); return finish(1); }
  let browser = null;
  try { browser = await pw.chromium.launch({ timeout: 60000, args: ['--autoplay-policy=no-user-gesture-required'] }); }
  catch (e) { put('FAIL', '(P) chromium が立たない：' + String(e && e.message || e).split('\n')[0].slice(0, 160)); return finish(1); }
  try {
    try { await runGate(browser, base); }
    catch (e) { put('FAIL', '(P・釦) 回せない：' + String(e && e.message || e).split('\n')[0].slice(0, 200)); }
    try { await runSettings(browser, base); }
    catch (e) { put('FAIL', '(P・⚙️) 回せない：' + String(e && e.message || e).split('\n')[0].slice(0, 200)); }
    for (const c of CASES) {
      try { await runCase(browser, base, c); }
      catch (e) { put('FAIL', '(P・' + c.name + ') 回せない：' + String(e && e.message || e).split('\n')[0].slice(0, 200)); }
    }
  } finally {
    try { await browser.close(); } catch (e) { }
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
