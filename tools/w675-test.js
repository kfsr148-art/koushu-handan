// w675-test.js -- 枠 675：「声：OFF」（localStorage modeLast が mascot・none）の時は判定の声を鳴らさず、絵の口（/mascot/pic）だけ送るか。
//   (S) 字面：本体に _voiceOff（localStorage 'modeLast' の mascot・none）があり、playAdvice と playVerdictOrScene の両方をその守りの中で呼び、
//       その後で window.gatePicSend を呼んでいるか。
//   (P) 頁：Playwright（chromium）で本体を 127.0.0.1 の小さな http で開き、addInitScript で
//       ① modeLast を組ごとに置く ② 偽の受け口の設定（gateSetting＝偽の gist・偽の鍵）を置く
//       ③ HTMLMediaElement.prototype.play・Audio・speechSynthesis.speak を包んで鳴らそうとした src を控える（試しの側の包み。本体は直さない）。
//       偽の gist・偽の番地 https://fake-w675.trycloudflare.com は context の route で受け、/mascot/pic の POST を数える。
//       題の頁を閉じ、#qiText に13枚を入れ、#judgeBtn を本当に押して判定する（check.js の judged と同じ手）。
//       判定の声＝押した後の play() のうち src が blob:（助言の声）・attack／defend（判定の一言）・voice/wav/<場面>.wav.wav（場面の声）の物、
//       または speechSynthesis.speak の「攻め」「守り」。数の読み（1〜13）・ヨシ等は判定の声に数えない。
//   組：OFF-mascot（声なし・絵≥1 で PASS）／OFF-none（声なし で PASS・絵は INFO）／ON-both（声≥1・絵≥1 で PASS）／ON-unset（声≥1 で PASS）
//   番地・鍵は本物を使わない。本体は直さない。
//   使い方（雲の ubuntu）：npm install playwright@1.48.2 --no-save; npx playwright install --with-deps chromium; node tools/w675-test.js
//   結果：reports/w675-<UTC刻>.md に PASS/FAIL/INFO を一行ずつ。FAIL があれば終了コード 1。上限 4 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const LIMIT_MS = 4 * 60 * 1000;
const FAKE_ADDR = 'https://fake-w675.trycloudflare.com';
const FAKE_GIST = 'https://w675-fake-gist.example/raw/addr.txt';
const FAKE_KEY = 'w675-fake-key-' + crypto.randomBytes(4).toString('hex');
const HAND = '3455m2367p1189s7z';   // 13枚（check.js の judged と同じ手）

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w675-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w675 声：OFF（modeLast が mascot・none）の時は判定の声を鳴らさず、絵の口（/mascot/pic）は送る（' + stamp + ' UTC）', '',
    '- (S) 本体の字面：_voiceOff が localStorage modeLast（mascot・none）を読み、playAdvice と playVerdictOrScene を守り、その後で gatePicSend を呼ぶ',
    '- (P) chromium で判定を一度：OFF-mascot（声なし・絵≥1）／OFF-none（声なし）／ON-both（声≥1・絵≥1）／ON-unset（声≥1）', '',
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
function partS(html) {
  const def = /(?:const|let|var)\s+_voiceOff\s*=\s*([^\n]*)/.exec(html);
  if (!def) { put('FAIL', '(S) _voiceOff の定義が無い'); return; }
  const d = def[1];
  put('INFO', '(S) 定義：' + cut(def[0], 220));
  put(/localStorage\.getItem\(\s*['"]modeLast['"]\s*\)/.test(d) ? 'PASS' : 'FAIL', '(S) _voiceOff は localStorage の modeLast を読む');
  put(/['"]mascot['"]/.test(d) && /['"]none['"]/.test(d) ? 'PASS' : 'FAIL', '(S) _voiceOff は mascot と none で OFF');
  put(!/['"]both['"]/.test(d) && !/['"]voice['"]/.test(d) ? 'PASS' : 'FAIL', '(S) _voiceOff は both・voice を OFF に数えない');
  const gAt = html.indexOf('if(!_voiceOff)', def.index) >= 0 ? html.indexOf('if(!_voiceOff)', def.index) : html.search(/if\s*\(\s*!\s*_voiceOff\s*\)/);
  if (gAt < 0) { put('FAIL', '(S) if(!_voiceOff) の守りが無い'); return; }
  const ob = html.indexOf('{', gAt);
  const ce = braceEnd(html, ob);
  if (ob < 0 || ce < 0 || ob - gAt > 40) { put('FAIL', '(S) if(!_voiceOff) の守りの { } が読めない'); return; }
  const block = html.slice(ob, ce + 1);
  put('INFO', '(S) 守りの中：' + cut(block, 300));
  put(/\bplayAdvice\s*\(/.test(block) ? 'PASS' : 'FAIL', '(S) playAdvice( は if(!_voiceOff) の中');
  put(/\bplayVerdictOrScene\s*\(/.test(block) ? 'PASS' : 'FAIL', '(S) playVerdictOrScene( は if(!_voiceOff) の中');
  const gp = html.indexOf('gatePicSend(', ce);
  const near = gp >= 0 && gp - ce < 1500;
  put(near ? 'PASS' : 'FAIL', '(S) 守りの後で gatePicSend( を呼ぶ' + (gp >= 0 ? '（守りの終わりから ' + (gp - ce) + ' 字）' : '（見つからない）'));
  if (near) {
    const between = html.slice(ce + 1, gp);
    put(!/\bplayAdvice\s*\(|\bplayVerdictOrScene\s*\(/.test(between) ? 'PASS' : 'FAIL', '(S) 守りと gatePicSend の間で声を守りの外から呼ばない');
    const gl = html.slice(html.lastIndexOf('\n', gp) + 1, html.indexOf('\n', gp));
    put(!/_voiceOff/.test(gl) ? 'PASS' : 'FAIL', '(S) gatePicSend の行は _voiceOff に縛られていない：' + cut(gl, 160));
  }
  // 判定の所の前（_voiceOff の定義より前の 3000 字）に守りの無い声の呼びが無いか
  const pre = html.slice(Math.max(0, def.index - 3000), def.index);
  const preCalls = (pre.match(/\b(playAdvice|playVerdictOrScene)\s*\(/g) || []).filter(s => !/function/.test(s));
  put('INFO', '(S) 定義の前 3000 字の声の呼び：' + (preCalls.length ? preCalls.join('・') : '無し'));
}

// ================= (P) 頁 =================
function settingText() {
  return '麻雀助言の受け口:' + Buffer.from(JSON.stringify({ g: FAKE_GIST, k: FAKE_KEY }), 'utf8').toString('base64url');
}
const SETUP_INIT = function (arg) {
  try {
    if (location.hostname === '127.0.0.1') {
      localStorage.setItem('gateSetting', arg.setting);
      if (arg.mode === null) localStorage.removeItem('modeLast'); else localStorage.setItem('modeLast', arg.mode);
    }
  } catch (e) { }
  // 試しの側の包み（本体は直さない）：鳴らそうとした音の src を控える
  try {
    var W = window.__w675 = { plays: [], audios: [], speaks: [], t0: 0 };
    var P = HTMLMediaElement.prototype, op = P.play;
    P.play = function () {
      try { W.plays.push({ src: String(this.currentSrc || this.src || ''), t: Date.now() }); } catch (e) { }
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

const NOT_VERDICT = /^(?:[0-9]+|yoshi|dame|star|hash)$/;
function classify(src) {
  const s = String(src || '');
  if (/^blob:/i.test(s)) return 'advice';
  let nm = '';
  try { nm = decodeURIComponent(s.split('?')[0].split('/').pop()); } catch (e) { nm = s.split('/').pop(); }
  const base = nm.replace(/ ?\.(?:wav\.wav|wav|m4a|mp3)$/i, '');
  if (/^(?:attack|defend)$/.test(base)) return 'verdict';
  if (NOT_VERDICT.test(base)) return 'other';
  if (/\.wav\.wav$/i.test(nm) && /\/voice\/wav\/|\/[^/]+\.wav\.wav$/i.test(s)) return 'scene';
  if (/^adv/.test(base)) return 'advice';
  return 'other';
}

async function runCase(browser, base, c) {
  const tag = '(P・' + c.name + '・modeLast=' + (c.mode === null ? '未設定' : c.mode) + ')';
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  let pic = 0, picBody = [], voiceFetch = [];
  try {
    await ctx.addInitScript(SETUP_INIT, { setting: settingText(), mode: c.mode });
    await ctx.route('**/*', async rt => {
      const r = rt.request(), u = r.url();
      if (/^http:\/\/127\.0\.0\.1[:/]/.test(u)) {
        if (/\/voice\/|\.m4a(\?|$)|\.wav(\?|$)/.test(u)) voiceFetch.push({ u: u.replace(base, ''), t: Date.now() });
        return rt.continue();
      }
      if (u.indexOf(FAKE_GIST) === 0) return rt.fulfill({ status: 200, headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }, body: FAKE_ADDR + '\n' });
      if (u.indexOf(FAKE_ADDR + '/mascot/pic') === 0) {
        if (r.method() === 'POST') { pic++; picBody.push(String(r.postData() || '').split('|')[0]); }
        return rt.fulfill({ status: 200, headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }, body: 'ok' });
      }
      return rt.abort();
    });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 160)));
    page.on('dialog', d => d.dismiss().catch(() => { }));
    await page.goto(base + '/koushu-handan.html', { waitUntil: 'load', timeout: 60000 });
    await wait(1500);
    const info = await page.evaluate(() => ({
      ver: (function () { var e = document.querySelector('[data-ver]'); return e ? e.getAttribute('data-ver') : '?'; })(),
      mode: localStorage.getItem('modeLast'), set: (localStorage.getItem('gateSetting') || '').slice(0, 12),
      wrap: !!window.__w675, pic: typeof window.gatePicSend
    }));
    put('INFO', tag + ' 本体を開いた：版 ' + info.ver + '・modeLast=' + info.mode + '・gateSetting=' + info.set + '…・包み=' + info.wrap + '・gatePicSend=' + info.pic);
    if (!info.wrap) { put('FAIL', tag + ' 試しの包みが入っていない'); return; }
    // 題の頁を閉じ、13枚を入れる（check.js の judged と同じ）
    await page.evaluate((h) => {
      try { if (window.closeTitleScreen) window.closeTitleScreen(); } catch (e) { }
      try { if (window.ssMarkTool) window.ssMarkTool(); } catch (e) { }
      var g = document.getElementById('qiText');
      if (g) { g.value = h; g.dispatchEvent(new Event('input', { bubbles: true })); }
    }, HAND);
    await wait(600);
    const before = await page.evaluate(() => { var W = window.__w675; W.t0 = Date.now(); return { plays: W.plays.length, judged: document.body.classList.contains('judged') }; });
    let how = 'click';
    try { await page.click('#judgeBtn', { timeout: 5000 }); }
    catch (e) { how = 'dispatchEvent（普通の押しが通らない：' + e.message.split('\n')[0].slice(0, 80) + '）'; await page.locator('#judgeBtn').dispatchEvent('click'); }
    // 待つ：声と絵の両方が見えるか、7 秒まで（OFF は 5 秒は待つ）
    const t0 = Date.now();
    for (;;) {
      await wait(500);
      const el = Date.now() - t0;
      if (el > 7000) break;
      if (c.expectVoice && el > 2500) {
        const got = await page.evaluate(() => window.__w675.plays.filter(p => p.t >= window.__w675.t0).length + window.__w675.speaks.filter(p => p.t >= window.__w675.t0).length).catch(() => 0);
        if (got && pic) break;
      }
      if (!c.expectVoice && el > 5000) break;
    }
    const st = await page.evaluate(() => {
      var W = window.__w675, t0 = W.t0, vt = document.getElementById('verdict');
      return {
        judged: document.body.classList.contains('judged'), verdict: vt ? (vt.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) : '',
        plays: W.plays.map(p => ({ src: p.src, after: p.t >= t0 })), audios: W.audios.map(p => ({ src: p.src, after: p.t >= t0 })),
        speaks: W.speaks.map(p => ({ text: p.text, after: p.t >= t0 }))
      };
    });
    const playsAfter = st.plays.filter(p => p.after), speaksAfter = st.speaks.filter(p => p.after);
    const vPlays = playsAfter.filter(p => classify(p.src) !== 'other');
    const vSpeaks = speaksAfter.filter(s => /攻め|守り/.test(s.text));
    const advFetch = voiceFetch.filter(v => v.t >= t0 - 50 && /\/voice\/adv|\/adv[a-z]*-/.test(v.u));
    put('INFO', tag + ' 押し方=' + how + '・判定=' + st.judged + '（' + (st.verdict || '字なし') + '）・押す前に判定済み=' + before.judged);
    put('INFO', tag + ' play() 全部（' + st.plays.length + ' 回）：' + (st.plays.map(p => (p.after ? '[後]' : '[前]') + classify(p.src) + ':' + cut(p.src.replace(base, ''), 90)).join('・') || '無し'));
    put('INFO', tag + ' new Audio 全部（' + st.audios.length + ' 回）：' + cut(st.audios.map(p => (p.after ? '[後]' : '[前]') + p.src.replace(base, '')).join('・') || '無し', 900));
    put('INFO', tag + ' speechSynthesis.speak（' + st.speaks.length + ' 回）：' + (st.speaks.map(s => (s.after ? '[後]' : '[前]') + s.text).join('・') || '無し'));
    put('INFO', tag + ' 押した後の助言の声の取りに行き ' + advFetch.length + ' 本' + (advFetch.length ? '：' + cut(advFetch.map(v => v.u).join('・'), 400) : '') + '・/mascot/pic の POST ' + pic + ' 回（' + (picBody.join('・') || '無し') + '）' + (errs.length ? '・頁の誤り ' + cut(errs.join('／'), 300) : ''));
    if (!st.judged) { put('FAIL', tag + ' 判定に入れなかった（body.judged が無い）'); return; }
    const vN = vPlays.length + vSpeaks.length;
    const vDesc = vPlays.map(p => classify(p.src) + ':' + cut(p.src.replace(base, ''), 70)).concat(vSpeaks.map(s => 'OS:' + s.text)).join('・');
    if (c.expectVoice) {
      put(vN >= 1 ? 'PASS' : 'FAIL', tag + ' 判定の声を鳴らそうとした（' + vN + ' 回' + (vN ? '：' + vDesc : '') + '）');
    } else {
      put(vN === 0 ? 'PASS' : 'FAIL', tag + ' 判定の声を鳴らさない（' + vN + ' 回' + (vN ? '：' + vDesc : '') + '）');
      put('INFO', tag + ' 押した後の play() は ' + playsAfter.length + ' 回・助言の声の取りに行きは ' + advFetch.length + ' 本');
    }
    if (c.expectPic) put(pic >= 1 ? 'PASS' : 'FAIL', tag + ' 絵の口 /mascot/pic へ POST した（' + pic + ' 回）');
    else put('INFO', tag + ' 絵の口 /mascot/pic の POST ' + pic + ' 回');
  } finally {
    try { await ctx.close(); } catch (e) { }
  }
}

const CASES = [
  { name: 'OFF-mascot', mode: 'mascot', expectVoice: false, expectPic: true },
  { name: 'OFF-none', mode: 'none', expectVoice: false, expectPic: false },
  { name: 'ON-both', mode: 'both', expectVoice: true, expectPic: true },
  { name: 'ON-unset', mode: null, expectVoice: true, expectPic: false }
];

async function main() {
  const killer = setTimeout(() => { put('FAIL', '上限 4 分で切った'); finish(1); }, LIMIT_MS);
  killer.unref();
  await new Promise(r => bodyServer.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + bodyServer.address().port;
  put('INFO', '本体の http ' + base + '・ver.txt=' + (() => { try { return fs.readFileSync(path.join(ROOT, 'ver.txt'), 'utf8').trim(); } catch (e) { return '無し'; } })()
    + '・voice/wav/attack.wav.wav ' + (fs.existsSync(path.join(ROOT, 'voice', 'wav', 'attack.wav.wav')) ? 'あり' : '無し')
    + '・voice/wav/defend.wav.wav ' + (fs.existsSync(path.join(ROOT, 'voice', 'wav', 'defend.wav.wav')) ? 'あり' : '無し'));
  let html = '';
  try { html = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8'); put('INFO', 'html ' + html.length + ' 字'); }
  catch (e) { put('FAIL', 'koushu-handan.html を読めない：' + e.message); return finish(1); }
  try { partS(html); } catch (e) { put('FAIL', '(S) 落ちた：' + String(e && e.stack || e).slice(0, 300)); }

  let pw = null;
  try { pw = require('playwright'); } catch (e) { put('FAIL', '(P) playwright が読めない：' + e.message.slice(0, 120)); return finish(1); }
  let browser = null;
  try { browser = await pw.chromium.launch({ timeout: 60000, args: ['--autoplay-policy=no-user-gesture-required'] }); }
  catch (e) { put('FAIL', '(P) chromium が立たない：' + String(e && e.message || e).split('\n')[0].slice(0, 160)); return finish(1); }
  try {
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
