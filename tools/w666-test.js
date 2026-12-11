// w666-test.js -- 枠 666：雲（macOS）で二つを当てる。
//   (A) 本体の「マスコット」の押しの先：standalone（ホーム画面の本体）でも x-safari でない https の 番地/mascot へ、同じ頁の location で移るか。
//       Playwright（webkit。立たなければ chromium）で本体を 127.0.0.1 の小さな http で開き、addInitScript で
//       matchMedia('(display-mode: standalone)') と navigator.standalone を true にする（本体には何も足さない）。
//       gateSetting は偽（g＝偽の gist・k＝偽の鍵）。偽の gist・偽の番地 https://fake-w666.trycloudflare.com は page の route で受ける。
//       比べ：standalone でない時（新しい窓か location のどちらでも https の /mascot へ）は INFO。
//   (B) 小窓の記録：本物の Safari（safaridriver）で偽の受け口（mascot.js の Live と makeRoute）の /mascot を開き、
//       (B1) 絵が読めてから body を WebDriver の element click で押す → 受け口の記録に「頁の絵：小窓が出た」か「小窓の釦が効かなかった」が出るか。
//       (B2) 絵が読めていない時（知らせ方を voice にして src の無い頁）に押す → 「小窓の釦が効かなかった」か「絵を読み込んでいます」の表示が出るか。
//   番地・鍵は本物を使わない。本体と受け口は直さない。
//   使い方（雲の macOS）：npm install playwright@1.48.2 --no-save; npx playwright install webkit chromium; sudo safaridriver --enable; safaridriver -p 4444 & ; node tools/w666-test.js
//   結果：reports/w666-<UTC刻>.md に PASS/FAIL/INFO を一行ずつ。FAIL があれば終了コード 1。上限 4 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), cp = require('child_process');

const ROOT = path.join(__dirname, '..');
const KIT = path.join(ROOT, 'phone-gate-kit');
const mascot = require(path.join(KIT, 'lib', 'mascot.js'));
const MASCOT_DIR = path.join(KIT, 'mascot');
const WD_PORT = Number(process.env.SAFARIDRIVER_PORT) || 4444;
const WD = 'http://127.0.0.1:' + WD_PORT;
const LIMIT_MS = 4 * 60 * 1000;
const FAKE_ADDR = 'https://fake-w666.trycloudflare.com';
const FAKE_GIST = 'https://w666-fake-gist.example/raw/addr.txt';
const FAKE_KEY = 'w666-fake-key-' + crypto.randomBytes(4).toString('hex');

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w666-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w666 standalone の押しの先と小窓の記録（' + stamp + ' UTC）', '',
    '- (A) 本体を 127.0.0.1 で開き standalone に見せかけて「マスコット」を押す → 移る先が https の ' + FAKE_ADDR + '/mascot（x-safari でない・同じ頁の location）か',
    '- (B) 本物の Safari で偽の受け口の /mascot を押す → 受け口の記録に「小窓が出た」か「小窓の釦が効かなかった」が残るか／絵が無い時の押しの表示', '',
    '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  try { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n')); } catch (e) { console.error('控えを書けない：' + e.message); }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const wait = ms => new Promise(r => setTimeout(r, ms));
const shortUA = s => String(s).replace(/Mozilla\/5\.0 /, '').replace(/\(KHTML, like Gecko\) ?/, '').slice(0, 90);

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

// ---- 偽の受け口（B） ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w666-'));
const MODEF = path.join(tmp, 'mascot-mode.txt');
fs.writeFileSync(MODEF, 'mascot');
const PIC_KEY = crypto.randomBytes(16).toString('hex');
const gateLog = [];   // { t, m }
const live = new mascot.Live();
const route = mascot.makeRoute({ live, dir: MASCOT_DIR, modeFile: MODEF, picKey: PIC_KEY, log: m => gateLog.push({ t: Date.now(), m }) });
const gateServer = http.createServer((q, res) => {
  let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
  if (route(q, res, p)) return;
  q.resume(); res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('no');
});

// ================= (A) =================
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

async function runA(pw, browserName, base, sa) {
  const tag = '(A' + (sa ? '' : '比べ') + '・' + browserName + (sa ? '・standalone' : '・standalone でない') + ')';
  const dev = pw.devices['iPhone 13 landscape'];
  const opt = Object.assign({}, dev);
  delete opt.defaultBrowserType;
  const browser = await pw[browserName].launch({ timeout: 60000 });
  const ctx = await browser.newContext(opt);
  const hits = [];      // { url, same, nav }
  const seen = [];      // 頁が出した頼み（x-safari の見張り）
  const dialogs = [];
  try {
    if (sa) await ctx.addInitScript(STANDALONE_INIT);
    await ctx.addInitScript(SETTING_INIT, settingText());
    ctx.on('request', r => { const u = r.url(); if (!/^http:\/\/127\.0\.0\.1/.test(u)) seen.push(u.slice(0, 120)); });
    await ctx.route('**/*', async rt => {
      const r = rt.request(), u = r.url();
      if (/^http:\/\/127\.0\.0\.1[:/]/.test(u)) return rt.continue();
      if (u.indexOf(FAKE_GIST) === 0) return rt.fulfill({ status: 200, headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }, body: FAKE_ADDR + '\n' });
      if (u.indexOf(FAKE_ADDR + '/mascot/pic') === 0) return rt.fulfill({ status: 400, headers: { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' }, body: 'bad' });
      if (u.split('?')[0] === FAKE_ADDR + '/mascot') {
        let same = null; try { same = r.frame().page() === pageRef.p; } catch (e) { }
        hits.push({ url: u, same, nav: r.isNavigationRequest() });
        return rt.fulfill({ status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' }, body: '<!doctype html><meta charset="utf-8"><title>w666 fake mascot</title><p>fake mascot</p>' });
      }
      return rt.abort();
    });
    const pageRef = { p: null };
    const page = await ctx.newPage(); pageRef.p = page;
    const popups = [];
    ctx.on('page', pg => { if (pg !== page) popups.push(pg); });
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
    for (let i = 0; i < 16 && !hits.length; i++) await wait(500);
    await wait(800);
    const msg = await page.evaluate(() => { const m = document.getElementById('gateMsg'); return m ? m.textContent : ''; }).catch(() => '（頁が移った）');
    const xs = seen.filter(u => /^x-safari/i.test(u));
    put('INFO', tag + ' 押し方=' + how + '・押す前 ' + urlBefore.replace(base, '') + '・押した後の頁 ' + page.url() + '・新しい窓 ' + popups.length + ' 枚' + (popups.length ? '（' + popups.map(p => p.url()).join('・') + '）' : '') + '・案内=' + (msg || '無し') + (dialogs.length ? '・dialog ' + dialogs.join('／') : ''));
    put('INFO', tag + ' /mascot への移り：' + (hits.map(h => h.url + (h.same === true ? '（同じ頁）' : h.same === false ? '（別の窓）' : '（窓は不明）') + (h.nav ? '・nav' : '')).join('・') || '無し') + '・外への頼み ' + (seen.join('・') || '無し'));
    if (sa) {
      const h = hits.find(x => x.nav);
      put(h ? 'PASS' : 'FAIL', tag + ' https の ' + FAKE_ADDR + '/mascot へ移った');
      put(xs.length === 0 && !/^x-safari/i.test(page.url()) ? 'PASS' : 'FAIL', tag + ' x-safari の番地へ移らない' + (xs.length ? '：' + xs.join('・') : ''));
      put(h && h.same === true && popups.length === 0 && page.url().split('?')[0] === FAKE_ADDR + '/mascot' ? 'PASS' : 'FAIL', tag + ' 新しい窓でなく同じ頁の location で移った（頁の今 ' + page.url() + '・新しい窓 ' + popups.length + '）');
    } else {
      const h = hits.find(x => x.nav);
      put('INFO', tag + ' 比べ：' + (h ? 'https の /mascot へ ' + (h.same ? '同じ頁の location' : '新しい窓') + 'で移った' : '移りが見えない') + (xs.length ? '・x-safari あり' : ''));
    }
  } finally {
    try { await ctx.close(); } catch (e) { }
    try { await browser.close(); } catch (e) { }
  }
}

async function partA() {
  let pw = null;
  try { pw = require('playwright'); } catch (e) { put('FAIL', '(A) playwright が読めない：' + e.message.slice(0, 120)); return; }
  await new Promise(r => bodyServer.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + bodyServer.address().port;
  put('INFO', '(A) 本体の http ' + base + '・ver.txt=' + (() => { try { return fs.readFileSync(path.join(ROOT, 'ver.txt'), 'utf8').trim(); } catch (e) { return '無し'; } })());
  let used = null;
  for (const bn of ['webkit', 'chromium']) {
    try { await runA(pw, bn, base, true); used = bn; break; }
    catch (e) { put('INFO', '(A) ' + bn + ' で回せない：' + String(e && e.message || e).split('\n')[0].slice(0, 160)); }
  }
  if (!used) { put('FAIL', '(A) webkit でも chromium でも回せなかった'); return; }
  try { await runA(pw, used, base, false); } catch (e) { put('INFO', '(A比べ) 回せない：' + String(e && e.message || e).split('\n')[0].slice(0, 160)); }
  try { bodyServer.close(); } catch (e) { }
}

// ================= (B) =================
let sid = null;
async function wdc(method, p, body) {
  const r = await fetch(WD + p, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('WebDriver ' + method + ' ' + p + ' → ' + r.status + ' ' + JSON.stringify(j.value || j).slice(0, 300));
  return j.value;
}
const exec = (script, args) => wdc('POST', '/session/' + sid + '/execute/sync', { script, args: args || [] });
const SAMPLE = 'var v=document.querySelector("video");var s=document.getElementById("s");return {rs:v?v.readyState:-1,w:v?v.videoWidth:0,src:v?!!v.getAttribute("src"):false,pip:!!document.pictureInPictureElement||(v&&v.webkitPresentationMode==="picture-in-picture"),s:s?s.textContent:""}';
async function clickBody() {
  const el = await wdc('POST', '/session/' + sid + '/element', { using: 'css selector', value: 'body' });
  const id = el && (el['element-6066-11e4-a07c-4abb7d0e3a1a'] || el.ELEMENT || Object.values(el)[0]);
  await wdc('POST', '/session/' + sid + '/element/' + id + '/click', {});
}
const logSince = t => gateLog.filter(x => x.t >= t).map(x => x.m);
const isOk = m => /^頁の絵：小窓が出た/.test(m), isBad = m => /^小窓の釦が効かなかった/.test(m);
async function setMode(m) {
  const port = gateServer.address().port;
  const r = await fetch('http://127.0.0.1:' + port + '/mascot/mode', { method: 'POST', headers: { 'X-Mascot': '1' }, body: m });
  return r.status;
}

async function partB() {
  await new Promise(r => gateServer.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + gateServer.address().port;
  put('INFO', '(B) 偽の受け口 ' + base + '・知らせ方 ' + route.mode());
  try { put('INFO', '(B) Safari の版：' + cp.execSync('defaults read /Applications/Safari.app/Contents/Info CFBundleShortVersionString', { encoding: 'utf8', timeout: 10000 }).trim() + '・macOS ' + cp.execSync('sw_vers -productVersion', { encoding: 'utf8', timeout: 10000 }).trim()); } catch (e) { }
  let up = false;
  for (let i = 0; i < 30 && !up; i++) { try { const r = await fetch(WD + '/status'); up = r.ok; } catch (e) { } if (!up) await wait(1000); }
  if (!up) { put('FAIL', '(B) safaridriver が ' + WD + ' で立っていない'); return; }
  const ses = await wdc('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } });
  sid = ses.sessionId;

  // ---- (B1) 絵が読めてから押す ----
  let since = Date.now();
  await wdc('POST', '/session/' + sid + '/url', { url: base + '/mascot' });
  put('INFO', '(B1) UA：' + shortUA(await exec('return navigator.userAgent')));
  let s = null;
  for (let i = 0; i < 20; i++) { await wait(1000); try { s = await exec(SAMPLE); } catch (e) { s = null; } if (s && s.rs >= 2) break; }
  put('INFO', '(B1) 押す前：rs=' + (s && s.rs) + ' ' + (s && s.w) + 'px・src=' + (s && s.src) + '・案内=' + (s && s.s || '無し'));
  put(s && s.rs >= 2 ? 'PASS' : 'INFO', '(B1) 絵が読めてから押す（readyState>=2）' + (s && s.rs >= 2 ? '' : '：読めないまま押す'));
  const t1 = Date.now();
  try { await clickBody(); put('INFO', '(B1) body を element click で押した'); } catch (e) { put('INFO', '(B1) element click が通らない：' + e.message.slice(0, 160)); }
  for (let i = 0; i < 8; i++) { await wait(500); if (logSince(t1).some(m => isOk(m) || isBad(m))) break; }
  await wait(1000);
  let s1 = null; try { s1 = await exec(SAMPLE); } catch (e) { }
  const L1 = logSince(t1);
  put('INFO', '(B1) 押した後：小窓=' + (s1 && s1.pip) + '・案内=' + (s1 && s1.s || '無し'));
  L1.forEach(m => put('INFO', '(B1) 記録：' + shortUA(m)));
  const ok1 = L1.some(isOk), bad1 = L1.some(isBad);
  put(ok1 || bad1 ? 'PASS' : 'FAIL', '(B1) 受け口の記録に「小窓が出た」か「小窓の釦が効かなかった」が残った：' + (ok1 ? '出た' : '') + (ok1 && bad1 ? '・' : '') + (bad1 ? '断られた' : '') + (ok1 || bad1 ? '' : '無し'));
  if (!ok1) put('INFO', '(B1) 「頁の絵：小窓が出た」の行は無かった（雲の Safari では小窓が出ない事がある）。断られた側の行が残れば「両方の道が記録に残る作り」と見る');
  try { await wdc('POST', '/session/' + sid + '/url', { url: 'about:blank' }); } catch (e) { }

  // ---- (B2) 絵が読めていない時に押す（知らせ方 voice＝src の無い頁） ----
  put('INFO', '(B2) 知らせ方を voice に：' + await setMode('voice'));
  await wait(300);
  await wdc('POST', '/session/' + sid + '/url', { url: base + '/mascot' });
  await wait(2500);
  let s2 = null; try { s2 = await exec(SAMPLE); } catch (e) { }
  put('INFO', '(B2) 押す前：rs=' + (s2 && s2.rs) + '・src=' + (s2 && s2.src) + '・案内=' + (s2 && s2.s || '無し'));
  const t2 = Date.now();
  try { await clickBody(); put('INFO', '(B2) body を element click で押した'); } catch (e) { put('INFO', '(B2) element click が通らない：' + e.message.slice(0, 160)); }
  await wait(3500);
  let s3 = null; try { s3 = await exec(SAMPLE); } catch (e) { }
  const L2 = logSince(t2);
  L2.forEach(m => put('INFO', '(B2) 記録：' + shortUA(m)));
  const loading = !!(s3 && /絵を読み込んでいます/.test(s3.s)), bad2 = L2.some(isBad);
  put(loading || bad2 ? 'PASS' : 'FAIL', '(B2) 絵が無い時の押し：' + (loading ? '「絵を読み込んでいます」が出た' : '') + (loading && bad2 ? '・' : '') + (bad2 ? '「小窓の釦が効かなかった」が記録に残った' : '') + (loading || bad2 ? '' : 'どちらも無い（案内=' + (s3 && s3.s || '無し') + '）'));
  await setMode('mascot').catch(() => { });

  // ---- 並べ ----
  const all = gateLog.map(x => x.m);
  put('INFO', '(B) 二つの道：小窓が出た行 ' + all.filter(isOk).length + '・断られた行 ' + all.filter(isBad).length + (all.filter(isOk).length ? '' : '（出た行は雲では無し）'));
  put('INFO', '(B) 受け口の記録 全部：' + (all.map(shortUA).join('／') || '無し'));
}

async function main() {
  const killer = setTimeout(() => { put('FAIL', '上限 4 分で切った'); finish(1); }, LIMIT_MS);
  killer.unref();
  try { await partA(); } catch (e) { put('FAIL', '(A) 落ちた：' + String(e && e.stack || e).slice(0, 300)); }
  try { await partB(); } catch (e) { put('FAIL', '(B) 落ちた：' + String(e && e.stack || e).slice(0, 300)); }
  return finish(fails ? 1 : 0);
}

let finished = false;
async function finish(code) {
  if (finished) return; finished = true; done = true;
  if (sid) { try { await Promise.race([wdc('DELETE', '/session/' + sid), wait(5000)]); } catch (e) { } }
  try { bodyServer.close(); } catch (e) { }
  try { gateServer.close(); } catch (e) { }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  flush();
  console.log('控え：' + REPORT);
  process.exit(code);
}
main().catch(e => { put('FAIL', '試しが落ちた：' + (e && e.stack || e).toString().slice(0, 400)); finish(1); });
