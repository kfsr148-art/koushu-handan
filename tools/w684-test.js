// w684-test.js -- 枠 684：盤面の下の段を v1469 の並びに戻した（左に 声・マスコット・数の声 を v1469 の 東場・南場 と同じ小ささで横一列、右に トップ〜配牌）。
//   今の本体（koushu-handan.html）と v1469 の写し（V1469 の道・既定 /tmp/v1469.html）を、横向き 844x390 と縦向き 390x844 で開いて測る。
//   当てる事：横向きで #gateRow の三つが一列（上端 ±1px）・.actions の五つが一列・二つの列が同じ帯（縦に重なる）・三つの釦の字が切れていない
//   （scrollWidth ≦ clientWidth）・三つの釦の高さと字の大きさが v1469 の .w2-r（東場）と同じ（±2px）・盤（.picker）と配牌表示枠（#hand）の高さが
//   v1469 と同じ（±2px）・はみ出し（横溢れ）が無い。縦向きは #gateRow と .actions が画面の幅に収まり、字が切れていない事。
//   撮った絵：reports/w684/<今|v1469>-<横|縦>-<刻>.png。結果：reports/w684-<UTC刻>.md。FAIL があれば終了コード 1。上限 4 分。
//   使い方（雲の ubuntu）：npm install playwright@1.48.2 --no-save; npx playwright install --with-deps chromium; node tools/w684-test.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const V1469 = process.env.V1469 || '/tmp/v1469.html';
const LIMIT_MS = 4 * 60 * 1000;
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w684-' + stamp + '.md');
const SHOT_DIR = path.join(ROOT, 'reports', 'w684');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w684 盤面の下の段を v1469 の並びに（' + stamp + ' UTC）', '',
    '- 今の本体と v1469 を 横 844x390・縦 390x844 で開いて測る。撮った絵は reports/w684/。', '',
    '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  try { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n')); } catch (e) { console.error('控えを書けない：' + e.message); }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const wait = ms => new Promise(r => setTimeout(r, ms));
const near = (a, b, d) => a != null && b != null && Math.abs(a - b) <= d;

const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4' };
const server = http.createServer((q, res) => {
  q.resume();
  let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
  let f;
  if (p === '/v1469.html') f = V1469;
  else { if (p === '/') p = '/koushu-handan.html'; f = path.normalize(path.join(ROOT, p)); if (f.indexOf(ROOT) !== 0) f = ''; }
  if (!f || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('no'); }
  const b = fs.readFileSync(f);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
  res.end(b);
});

async function open(browser, base, file, vw, vh, errs) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
  await ctx.route('**/*', rt => /^http:\/\/127\.0\.0\.1[:/]/.test(rt.request().url()) ? rt.continue() : rt.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 160)));
  page.on('dialog', d => d.dismiss().catch(() => { }));
  await page.goto(base + '/' + file, { waitUntil: 'load', timeout: 60000 });
  try { await page.waitForSelector('#titleScreen:not(.t-loading)', { timeout: 20000 }); } catch (e) { /* 題の頁が無い版もある */ }
  await wait(1000);
  const vis = await page.evaluate(() => { const t = document.getElementById('titleScreen'); return !!t && getComputedStyle(t).display !== 'none'; });
  if (vis) {
    try { await page.locator('#titleScreen .title-btn', { hasText: '配牌攻守判定' }).first().click({ timeout: 5000 }); }
    catch (e) { await page.evaluate(() => { try { window.titleGo('tool'); } catch (x) { } }); }
    await wait(800);
  }
  return { ctx, page };
}

function measure() {
  const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, b: r.bottom, r: r.right }; };
  const vis = el => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
  const btns = sel => [...document.querySelectorAll(sel)].filter(vis).map(el => ({ id: el.id || el.textContent.trim(), t: el.textContent.trim(), ...box(el), fs: parseFloat(getComputedStyle(el).fontSize), clip: el.scrollWidth > el.clientWidth + 1 }));
  const picker = document.querySelector('.picker-inline');
  return {
    gate: btns('#gateRow .gate-btn'), w2r: btns('.w2-r'), act: btns('.actions > button'),
    picker: box(picker), hand: box(document.getElementById('hand')),
    hint: vis(document.querySelector('.rotate-hint')),
    over: document.documentElement.scrollWidth > window.innerWidth + 1, vw: window.innerWidth, vh: window.innerHeight
  };
}

async function shot(page, name) {
  fs.mkdirSync(SHOT_DIR, { recursive: true });
  await page.screenshot({ path: path.join(SHOT_DIR, name + '-' + stamp + '.png') });
}

async function main() {
  const timer = setTimeout(() => { put('FAIL', '上限 4 分で切った'); done = true; flush(); process.exit(1); }, LIMIT_MS);
  if (!fs.existsSync(V1469)) { put('FAIL', 'v1469 の写しが無い：' + V1469); done = true; flush(); process.exit(1); }
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const M = {};
  for (const [ori, vw, vh] of [['横', 844, 390], ['縦', 390, 844], ['狭', 568, 320]]) {
    for (const [who, file] of [['今', 'koushu-handan.html'], ['v1469', 'v1469.html']]) {
      const errs = [];
      const { ctx, page } = await open(browser, base, file, vw, vh, errs);
      M[who + ori] = await page.evaluate(measure);
      await shot(page, (who === '今' ? 'ima' : 'v1469') + '-' + (ori === '横' ? 'yoko' : ori === '縦' ? 'tate' : 'semai'));
      if (errs.length) put('INFO', who + ori + ' の頁の誤り：' + errs.slice(0, 3).join(' ／ '));
      await ctx.close();
    }
  }
  await browser.close();

  const a = M['今横'], o = M['v1469横'];
  put('INFO', '今・横：声の三つ ' + JSON.stringify(a.gate.map(g => [g.t, Math.round(g.y), Math.round(g.w), Math.round(g.h), g.fs])) + '／右の五つ ' + JSON.stringify(a.act.map(g => [g.t, Math.round(g.y), Math.round(g.h)])));
  put('INFO', 'v1469・横：東場・南場 ' + JSON.stringify(o.w2r.map(g => [g.t, Math.round(g.y), Math.round(g.w), Math.round(g.h), g.fs])) + '／右の五つ ' + JSON.stringify(o.act.map(g => [g.t, Math.round(g.y), Math.round(g.h)])));
  put(a.gate.length === 3 ? 'PASS' : 'FAIL', '横：盤面の下の左の釦が三つ見える（' + a.gate.map(g => g.t).join('｜') + '）');
  const oneRow = arr => arr.length > 0 && arr.every(g => near(g.y, arr[0].y, 1));
  put(oneRow(a.gate) ? 'PASS' : 'FAIL', '横：声・マスコット・数の声が一列（上端 ' + a.gate.map(g => Math.round(g.y)).join('／') + '）');
  const oAct = o.act.filter(g => g.t !== '読取');   // 枠 684：読取は戻さない
  put(oneRow(a.act) && a.act.length === oAct.length ? 'PASS' : 'FAIL', '横：右の釦 ' + a.act.length + ' 個が一列（上端 ' + a.act.map(g => Math.round(g.y)).join('／') + '・v1469 は読取を除いて ' + oAct.length + ' 個）');
  if (a.gate.length && a.act.length) {
    const gTop = Math.min(...a.gate.map(g => g.y)), gBot = Math.max(...a.gate.map(g => g.b)), aTop = Math.min(...a.act.map(g => g.y)), aBot = Math.max(...a.act.map(g => g.b));
    put(gTop < aBot && aTop < gBot ? 'PASS' : 'FAIL', '横：左の三つと右の五つが同じ段（左 ' + Math.round(gTop) + '〜' + Math.round(gBot) + '・右 ' + Math.round(aTop) + '〜' + Math.round(aBot) + '）');
    put(a.gate.every(g => g.r <= a.vw) && a.act.every(g => g.r <= a.vw) ? 'PASS' : 'FAIL', '横：下の段の釦が画面の幅に収まる');
  }
  put(a.gate.every(g => !g.clip) ? 'PASS' : 'FAIL', '横：三つの釦の字が切れていない');
  if (o.w2r.length && a.gate.length) {
    put(a.gate.every(g => near(g.h, o.w2r[0].h, 2)) ? 'PASS' : 'FAIL', '横：三つの釦の高さが v1469 の東場と同じ（今 ' + a.gate.map(g => Math.round(g.h)).join('／') + 'px・東場 ' + Math.round(o.w2r[0].h) + 'px）');
    put(a.gate.every(g => g.fs === o.w2r[0].fs) ? 'PASS' : 'FAIL', '横：三つの釦の字の大きさが v1469 の東場と同じ（今 ' + a.gate[0].fs + 'px・東場 ' + o.w2r[0].fs + 'px）');
  } else put('FAIL', '横：v1469 の東場（.w2-r）か今の三つが見つからない');
  if (o.act.length && a.act.length) put(near(a.act[0].h, o.act[0].h, 2) ? 'PASS' : 'FAIL', '横：右の釦の高さが v1469 と同じ（今 ' + Math.round(a.act[0].h) + 'px・v1469 ' + Math.round(o.act[0].h) + 'px）');
  put(a.picker && o.picker && near(a.picker.h, o.picker.h, 2) && near(a.picker.w, o.picker.w, 2) ? 'PASS' : 'FAIL', '横：牌の盤の大きさが v1469 と同じ（今 ' + (a.picker && Math.round(a.picker.w) + 'x' + Math.round(a.picker.h)) + '・v1469 ' + (o.picker && Math.round(o.picker.w) + 'x' + Math.round(o.picker.h)) + '）');
  put(a.hand && o.hand && near(a.hand.h, o.hand.h, 2) && near(a.hand.w, o.hand.w, 2) ? 'PASS' : 'FAIL', '横：配牌表示枠の大きさが v1469 と同じ（今 ' + (a.hand && Math.round(a.hand.w) + 'x' + Math.round(a.hand.h)) + '・v1469 ' + (o.hand && Math.round(o.hand.w) + 'x' + Math.round(o.hand.h)) + '）');
  put(!a.over ? 'PASS' : 'FAIL', '横：横溢れが無い');
  const t = M['今縦'];
  // 縦向きは本体（.wrap）を畳み「画面を横にしてお使いください」の案内（.rotate-hint）を出す作り。v1469 と同じ出方かを当てる
  const to = M['v1469縦'];
  put(t.hint === to.hint && t.hint ? 'PASS' : 'FAIL', '縦：横にする案内が出る（今 ' + t.hint + '・v1469 ' + to.hint + '）');
  put(t.gate.every(g => !g.clip && g.r <= t.vw) && t.act.every(g => !g.clip && g.r <= t.vw) ? 'PASS' : 'FAIL', '縦：見えている釦があれば幅に収まり字が切れていない（三つ ' + t.gate.length + '・右 ' + t.act.length + ' 個見える）');
  put(!t.over ? 'PASS' : 'FAIL', '縦：横溢れが無い');
  // 狭い横画面（568x320・check.js ⑦の速い版と同じ）：三つは折り返してよい。右の釦と重ならない
  const n = M['今狭'], hit = (p, q) => p.x < q.r && q.x < p.r && p.y < q.b && q.y < p.b;
  const ov = []; n.gate.forEach(g => n.act.forEach(c => { if (hit(g, c)) ov.push(g.t + '×' + c.t); }));
  put(n.gate.length === 3 && ov.length === 0 && !n.over && n.gate.every(g => !g.clip) ? 'PASS' : 'FAIL', '狭（568x320）：三つが見え（狭い画面では折り返してよい・一列か＝' + oneRow(n.gate) + '）右の釦と重ならない・字が切れない・横溢れ無し（重なり ' + (ov.join('・') || 'なし') + '・右の釦の上端 ' + n.act.map(g => Math.round(g.y)).join('／') + '）');
  clearTimeout(timer); done = true; flush(); server.close(); process.exit(fails ? 1 : 0);
}
main().catch(e => { put('FAIL', '落ちた：' + String(e && e.stack || e).slice(0, 300)); done = true; flush(); process.exit(1); });
