// w693-test.js -- 枠 693：「マスコット」と「判定する」を押すたびに、今の声の設定（modeLast）の印「麻雀助言の知らせ方:<値>」を貼り付けへ写し直すか。
//   navigator.clipboard.writeText を控える偽物に替え（書いた字と、その時に押した手の中だったか＝userActivation.isActive を控える）、
//   window.open と番地の置き場・/mascot/pic を偽にして（外へは出さない）、本物の押し（Playwright の click）で当てる。
//   当てる事：
//     (A) 声：ON（both）でマスコット→ both の印・押した手の中・window.open より前／小窓の頁へ移る
//     (B) 声：OFF（mascot）でマスコット→ mascot の印
//     (C) 写しが断られた時（reject・throw）もマスコットは開き、下の欄に「声の設定を写せませんでした。声の釦を押し直してください。」
//     (D) 字がまだ無い時：貼る字の欄（prompt）の後に印を写す（貼った字を消さない順）／長押しの貼り直しの後のマスコットでも写す
//     (E) standalone（ホーム画面）でも写す（window.open は呼ばない）
//     (F) 判定する→ 今の印・押した手の中・判定まで進む／断られても判定は止まらない
//     (G) 「声」の釦の今の動き（押すと入れ替わって書く）は変わらない
//   使い方（雲の ubuntu）：npm install playwright@1.48.2 --no-save; npx playwright install --with-deps chromium; node tools/w693-test.js
//   結果：reports/w693-<UTC刻>.md。FAIL があれば終了コード 1。上限 5 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const LIMIT_MS = 5 * 60 * 1000;
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w693-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w693 マスコットと判定で知らせ方の印を写し直す（' + stamp + ' UTC）', '', '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  try { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n')); } catch (e) { }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const ok = (c, m) => put(c ? 'PASS' : 'FAIL', m);
const wait = ms => new Promise(r => setTimeout(r, ms));

const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4' };
const server = http.createServer((q, res) => {
  q.resume();
  let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
  if (p === '/fake-gist') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('https://abc-def-ghi.trycloudflare.com'); }
  if (p === '/') p = '/koushu-handan.html';
  const f = path.normalize(path.join(ROOT, p));
  if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('no'); }
  const b = fs.readFileSync(f);
  let type = TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream';
  if (/\.wav\.wav$/i.test(f)) type = 'audio/wav';
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': b.length, 'Cache-Control': 'no-store' });
  res.end(b);
});

const MARK = m => '麻雀助言の知らせ方:' + m;
const MISS = '声の設定を写せませんでした。声の釦を押し直してください。';
function settingFor(base) {
  const j = JSON.stringify({ k: 'testkey', g: base + '/fake-gist' });
  return '麻雀助言の受け口:' + Buffer.from(j, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// 偽の貼り付け・window.open・prompt・standalone。clip＝'ok'／'reject'／'throw'
const INIT = ({ clip, standalone, modeLast, setting, promptAnswer }) => {
  window.__clips = []; window.__opens = []; window.__order = []; window.__prompts = 0;
  try { localStorage.setItem('modeLast', modeLast); if (setting) localStorage.setItem('gateSetting', setting); else localStorage.removeItem('gateSetting'); } catch (e) { }
  const w = { writeText(t) {
    window.__order.push('clip'); window.__clips.push({ t: String(t), act: !!(navigator.userActivation && navigator.userActivation.isActive) });
    if (clip === 'throw') throw Object.assign(new Error('x'), { name: 'NotAllowedError' });
    if (clip === 'reject') return Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' }));
    return Promise.resolve();
  }, readText() { return Promise.resolve(''); } };
  Object.defineProperty(Navigator.prototype, 'clipboard', { get() { return w; }, configurable: true });
  window.open = function (u) { window.__order.push('open'); const fake = { closed: false, close() { this.closed = true; }, location: { set href(x) { window.__opens.push(String(x)); }, get href() { return ''; } } }; return fake; };
  window.prompt = function () { window.__order.push('prompt'); window.__prompts++; return promptAnswer; };
  if (standalone) { const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode: standalone/.test(q) ? { matches: true, addListener() { }, removeListener() { } } : mm(q); }
  HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
};

async function open(browser, base, opt, errs) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addInitScript(INIT, opt);
  await ctx.route('**/*', rt => {
    const u = rt.request().url();
    if (/^http:\/\/127\.0\.0\.1[:/]/.test(u)) return rt.continue();
    if (/trycloudflare\.com\/mascot\/pic$/.test(u)) return rt.fulfill({ status: 400, contentType: 'text/plain', body: 'bad' });
    return rt.abort();
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 160)));
  page.on('dialog', d => d.dismiss().catch(() => { }));
  await page.goto(base + '/koushu-handan.html', { waitUntil: 'load', timeout: 60000 });
  try { await page.waitForSelector('#titleScreen:not(.t-loading)', { timeout: 20000 }); } catch (e) { }
  await wait(800);
  const vis = await page.evaluate(() => { const t = document.getElementById('titleScreen'); return !!t && getComputedStyle(t).display !== 'none'; });
  if (vis) {
    try { await page.locator('#titleScreen .title-btn', { hasText: '配牌攻守判定' }).first().click({ timeout: 5000 }); }
    catch (e) { await page.evaluate(() => { try { window.titleGo('tool'); } catch (x) { } }); }
    await wait(800);
  }
  return { ctx, page };
}
const st = page => page.evaluate(() => ({ clips: window.__clips.slice(), opens: window.__opens.slice(), order: window.__order.slice(), prompts: window.__prompts, msg: (document.getElementById('gateMsg') || {}).textContent || '', judged: document.body.classList.contains('judged'), vb: (document.getElementById('gateVoiceBtn') || {}).textContent || '' }));

async function mascotCase(browser, base, name, opt, check) {
  const errs = [];
  const { ctx, page } = await open(browser, base, opt, errs);
  await page.evaluate(() => { window.__clips.length = 0; window.__order.length = 0; });
  if (opt.longPress) { await page.evaluate(() => window.gateRepaste()); await page.evaluate(() => { window.__clips.length = 0; window.__order.length = 0; window.__prompts = 0; }); }
  await page.click('#gateMascotBtn', { timeout: 5000 });
  await wait(2500);
  const s = await st(page);
  check(s);
  ok(errs.length === 0, name + '：頁の誤りが無い' + (errs.length ? '（' + errs.slice(0, 2).join(' ／ ') + '）' : ''));
  await ctx.close();
}

async function main() {
  const timer = setTimeout(() => { put('FAIL', '上限 5 分で切った'); done = true; flush(); process.exit(1); }, LIMIT_MS);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const SET = settingFor(base);
  const { chromium } = require('playwright');
  const browser = await chromium.launch();

  await mascotCase(browser, base, '(A) 声：ON', { clip: 'ok', modeLast: 'both', setting: SET }, s => {
    ok(s.clips.length === 1 && s.clips[0].t === MARK('both'), '(A) 声：ON でマスコット→ both の印を写す（' + JSON.stringify(s.clips.map(c => c.t)) + '）');
    ok(s.clips.length === 1 && s.clips[0].act, '(A) 押したその手の中で写す（userActivation ' + (s.clips[0] && s.clips[0].act) + '）');
    ok(s.order.indexOf('clip') >= 0 && s.order.indexOf('clip') < s.order.indexOf('open'), '(A) window.open より前に写す（順 ' + s.order.join('→') + '）');
    ok(s.opens.length === 1 && /trycloudflare\.com\/mascot$/.test(s.opens[0]) && s.msg === '', '(A) 小窓の頁へ移り、下の欄は空（移り先 ' + (s.opens[0] || '無し').replace(/https:\/\/[^/]+/, '【番地】') + '・欄「' + s.msg + '」）');
  });
  await mascotCase(browser, base, '(B) 声：OFF', { clip: 'ok', modeLast: 'mascot', setting: SET }, s => {
    ok(s.clips.length === 1 && s.clips[0].t === MARK('mascot') && s.clips[0].act, '(B) 声：OFF でマスコット→ mascot の印を押した手の中で写す（' + JSON.stringify(s.clips.map(c => c.t)) + '）');
  });
  for (const how of ['reject', 'throw']) {
    await mascotCase(browser, base, '(C) 写しが ' + how, { clip: how, modeLast: 'both', setting: SET }, s => {
      ok(s.opens.length === 1, '(C) 写しが断られても（' + how + '）マスコットは開く（移り ' + s.opens.length + '）');
      ok(s.msg === MISS, '(C) 断られた時は下の欄に一行（「' + s.msg + '」）');
    });
  }
  await mascotCase(browser, base, '(D) 字がまだ無い', { clip: 'ok', modeLast: 'both', setting: null, promptAnswer: SET }, s => {
    ok(s.prompts === 1 && s.order.indexOf('prompt') < s.order.indexOf('clip') && s.order.indexOf('clip') < s.order.indexOf('open'), '(D) 字が無い時は貼る字の欄の後・window.open の前に写す（順 ' + s.order.join('→') + '）');
    ok(s.clips.length === 1 && s.clips[0].t === MARK('both') && s.opens.length === 1, '(D) 印を写して小窓の頁へ移る');
  });
  await mascotCase(browser, base, '(D) 長押しの貼り直しの後', { clip: 'ok', modeLast: 'mascot', setting: SET, promptAnswer: SET, longPress: true }, s => {
    ok(s.prompts === 0 && s.clips.length === 1 && s.clips[0].t === MARK('mascot') && s.clips[0].act && s.opens.length === 1, '(D) 貼り直しの後のマスコットでも、押した手の中で今の印を写して開く（' + JSON.stringify(s.clips.map(c => c.t)) + '・順 ' + s.order.join('→') + '）');
  });
  await mascotCase(browser, base, '(E) standalone', { clip: 'ok', modeLast: 'both', setting: SET, standalone: true }, s => {
    ok(s.clips.length === 1 && s.clips[0].t === MARK('both') && s.clips[0].act && s.order.indexOf('open') < 0, '(E) ホーム画面（standalone）でも写し、window.open は呼ばない（順 ' + s.order.join('→') + '）');
  });

  // (F) 判定する
  for (const how of ['ok', 'reject', 'throw']) {
    const errs = [];
    const { ctx, page } = await open(browser, base, { clip: how, modeLast: 'mascot', setting: SET }, errs);
    await page.click('#shuffleBtn', { timeout: 5000 }); await wait(600);
    await page.evaluate(() => { window.__clips.length = 0; window.__order.length = 0; });
    await page.click('#judgeBtn', { timeout: 5000 }); await wait(2000);
    const s = await st(page);
    if (how === 'ok') ok(s.clips.length >= 1 && s.clips[0].t === MARK('mascot') && s.clips[0].act && s.judged, '(F) 判定する→ 押した手の中で今の印（mascot）を写し、判定まで進む（' + JSON.stringify(s.clips.map(c => c.t)) + '・判定 ' + s.judged + '）');
    else ok(s.judged && errs.length === 0, '(F) 写しが断られても（' + how + '）判定は止まらない（判定 ' + s.judged + (errs.length ? '・誤り ' + errs[0] : '') + '）');
    await ctx.close();
  }
  // (G) 声の釦は今のまま
  {
    const errs = [];
    const { ctx, page } = await open(browser, base, { clip: 'ok', modeLast: 'both', setting: SET }, errs);
    await page.evaluate(() => { window.__clips.length = 0; });
    await page.click('#gateVoiceBtn', { timeout: 5000 }); await wait(300);
    const s = await st(page);
    ok(s.clips.length === 1 && s.clips[0].t === MARK('mascot') && s.vb === '声：OFF', '(G) 声の釦は今のまま（押すと入れ替わって mascot を写す・字 ' + s.vb + '）');
    await ctx.close();
  }
  await browser.close();
  clearTimeout(timer); done = true; flush(); server.close(); process.exit(fails ? 1 : 0);
}
main().catch(e => { put('FAIL', '落ちた：' + String(e && e.stack || e).slice(0, 300)); done = true; flush(); process.exit(1); });
