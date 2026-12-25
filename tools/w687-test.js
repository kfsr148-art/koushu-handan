// w687-test.js -- 枠 687：本体の声を iOS の ambient の音として鳴らす（navigator.audioSession.type = 'ambient'）。
//   chromium には navigator.audioSession が無いので、addInitScript で偽の audioSession（type を書くたびに控える）を置いて開く。
//   当てる事：(A) 起動後に type が ambient／(B) 一度 auto に戻してから 配牌→判定する を押すと、声の前に ambient を当て直す（控えが増え、最後が ambient）／
//   (C) audioSession が無い時と、type に書くと throw する時でも、頁の誤りが出ず判定まで進む。(S) 字面：起動時・playVoice・playAdvice・playVerdictOrScene に当てがある。
//   使い方（雲の ubuntu）：npm install playwright@1.48.2 --no-save; npx playwright install --with-deps chromium; node tools/w687-test.js
//   結果：reports/w687-<UTC刻>.md。FAIL があれば終了コード 1。上限 4 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const LIMIT_MS = 4 * 60 * 1000;
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w687-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w687 本体の声を ambient の音として鳴らす（' + stamp + ' UTC）', '', '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  try { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n')); } catch (e) { }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const wait = ms => new Promise(r => setTimeout(r, ms));

const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4' };
const server = http.createServer((q, res) => {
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

// 偽の audioSession：mode＝'rec'（書くたびに控える）／'none'（無い）／'throw'（書くと throw）
const INIT = ({ mode }) => {
  window.__as = [];
  if (mode === 'none') { try { delete Navigator.prototype.audioSession; } catch (e) { } return; }
  const s = { _t: 'auto', get type() { return this._t; }, set type(v) { if (mode === 'throw') throw new Error('not allowed'); this._t = v; window.__as.push(v); } };
  Object.defineProperty(Navigator.prototype, 'audioSession', { get() { return s; }, configurable: true });
  // 声を本当に鳴らさない（雲には音の出口が無い。play は解決だけする）
  HTMLMediaElement.prototype.play = function () { window.__plays = (window.__plays || 0) + 1; return Promise.resolve(); };
};

async function open(browser, base, mode, errs) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addInitScript(INIT, { mode });
  await ctx.route('**/*', rt => /^http:\/\/127\.0\.0\.1[:/]/.test(rt.request().url()) ? rt.continue() : rt.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 160)));
  page.on('dialog', d => d.dismiss().catch(() => { }));
  await page.goto(base + '/koushu-handan.html', { waitUntil: 'load', timeout: 60000 });
  try { await page.waitForSelector('#titleScreen:not(.t-loading)', { timeout: 20000 }); } catch (e) { }
  await wait(1000);
  const vis = await page.evaluate(() => { const t = document.getElementById('titleScreen'); return !!t && getComputedStyle(t).display !== 'none'; });
  if (vis) {
    try { await page.locator('#titleScreen .title-btn', { hasText: '配牌攻守判定' }).first().click({ timeout: 5000 }); }
    catch (e) { await page.evaluate(() => { try { window.titleGo('tool'); } catch (x) { } }); }
    await wait(800);
  }
  return { ctx, page };
}

async function judge(page) {
  await page.click('#shuffleBtn', { timeout: 5000 });
  await wait(600);
  const en = await page.evaluate(() => !document.getElementById('judgeBtn').disabled);
  if (en) await page.click('#judgeBtn', { timeout: 5000 });
  await wait(2500);
  return { en, judged: await page.evaluate(() => document.body.classList.contains('judged')) };
}

function partS() {
  const h = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8');
  put(/window\._koushuAmbient = function\(\)\{ try \{ if \(navigator\.audioSession\) navigator\.audioSession\.type = 'ambient'; \} catch\(e\)\{\} \};\r?\nwindow\._koushuAmbient\(\);/.test(h) ? 'PASS' : 'FAIL', '(S) 起動時に在る時だけ ambient を当て、throw は黙って無視する');
  for (const fn of ['function playVoice(name, osText, osRate){', 'function playAdvice(adv, attack){', 'function playVerdictOrScene(attack, name){']) {
    const i = h.indexOf(fn); const next = i >= 0 ? h.slice(i, i + 300).split(/\r?\n/)[1] || '' : '';
    put(/_koushuAmbient/.test(next) ? 'PASS' : 'FAIL', '(S) ' + fn.split('(')[0].replace('function ', '') + ' の頭で ambient を当て直す');
  }
}

async function main() {
  const timer = setTimeout(() => { put('FAIL', '上限 4 分で切った'); done = true; flush(); process.exit(1); }, LIMIT_MS);
  partS();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  // (A)(B)
  {
    const errs = [];
    const { ctx, page } = await open(browser, base, 'rec', errs);
    const a = await page.evaluate(() => ({ t: navigator.audioSession.type, log: window.__as.slice() }));
    put(a.t === 'ambient' && a.log.includes('ambient') ? 'PASS' : 'FAIL', '(A) 起動後に type が ambient（今 ' + a.t + '・書いた控え ' + JSON.stringify(a.log) + '）');
    const n0 = await page.evaluate(() => { navigator.audioSession._t = 'auto'; return window.__as.length; });
    const j = await judge(page);
    const b = await page.evaluate(() => ({ t: navigator.audioSession.type, log: window.__as.slice(), plays: window.__plays || 0 }));
    const after = b.log.slice(n0);
    put(j.judged && after.length > 0 && after[after.length - 1] === 'ambient' && b.t === 'ambient' ? 'PASS' : 'FAIL', '(B) auto に戻してから判定すると、声の前に ambient を当て直す（判定 ' + j.judged + '・判定の後に書いた控え ' + JSON.stringify(after) + '・今 ' + b.t + '・play ' + b.plays + ' 回）');
    put(errs.length === 0 ? 'PASS' : 'FAIL', '(A)(B) 頁の誤りが無い' + (errs.length ? '：' + errs.slice(0, 3).join(' ／ ') : ''));
    await ctx.close();
  }
  // (C)
  for (const mode of ['none', 'throw']) {
    const errs = [];
    const { ctx, page } = await open(browser, base, mode, errs);
    const j = await judge(page);
    const has = await page.evaluate(() => 'audioSession' in navigator);
    put(j.judged && errs.length === 0 ? 'PASS' : 'FAIL', '(C) audioSession が' + (mode === 'none' ? '無い（在る＝' + has + '）' : '書くと throw する') + '時も判定まで進み、頁の誤りが無い（判定 ' + j.judged + (errs.length ? '・誤り ' + errs.slice(0, 2).join(' ／ ') : '') + '）');
    await ctx.close();
  }
  await browser.close();
  clearTimeout(timer); done = true; flush(); server.close(); process.exit(fails ? 1 : 0);
}
main().catch(e => { put('FAIL', '落ちた：' + String(e && e.stack || e).slice(0, 300)); done = true; flush(); process.exit(1); });
