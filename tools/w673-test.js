// w673-test.js -- 枠 673：受け口の /mascot の頁の上の案内は一行目だけ（二行目「小窓が出ない時は…」と三行目「それでも出ない時は…」を消した）。
//   雲（macOS）の WebKit（iPhone 13 の型・縦と横）で、mascot.js の Live と makeRoute で立てた偽の受け口の /mascot と /mascot?from=app を開き、
//   二行が無い・一行目がある・釦「押して画面の上に浮かせる」が出ている・video が出て絵が読める（readyState>=2）・#back は小窓の前は隠れている、を当てる。
//   結果：reports/w673-<UTC刻>.md に PASS/FAIL/INFO を一行ずつ。FAIL があれば終了コード 1。上限 4 分。
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const KIT = path.join(ROOT, 'phone-gate-kit');
const MASCOT_DIR = path.join(KIT, 'mascot');
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w673-' + stamp + '.md');
const LINE1 = '頁のどこを触っても小窓になります。';
const GONE = ['小窓が出ない時は、動画の操作の小窓の印を押す。', 'それでも出ない時は、動画を全画面にしてから小窓の印を押す。'];
const BTN = '押して画面の上に浮かせる';
const lines = []; let fails = 0, done = false;
function flush() {
  const head = ['# w673 /mascot の頁の上の案内は一行目だけ（' + stamp + ' UTC）', '',
    '- WebKit（iPhone 13・縦と横）で偽の受け口の /mascot と /mascot?from=app を開き、消した二行が無い・一行目・釦・video の絵・#back が隠れている、を見る', '',
    '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  fs.mkdirSync(path.dirname(REPORT), { recursive: true });
  fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n'));
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const wait = ms => new Promise(r => setTimeout(r, ms));

let server = null, browser = null, tmp = null;
async function main() {
  const mascot = require(path.join(KIT, 'lib', 'mascot.js'));
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w673-'));
  const MODEF = path.join(tmp, 'mascot-mode.txt');
  fs.writeFileSync(MODEF, 'mascot');
  const live = new mascot.Live();
  const route = mascot.makeRoute({ live, dir: MASCOT_DIR, modeFile: MODEF, picKey: crypto.randomBytes(16).toString('hex'), log: () => { } });
  server = http.createServer((q, res) => {
    let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
    if (route(q, res, p)) return;
    q.resume(); res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('no');
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  put('INFO', '偽の受け口 ' + base);
  // 頁の字そのもの（ブラウザの前に）
  const html = mascot.PAGE;
  for (const g of GONE) put(html.indexOf(g) < 0 ? 'PASS' : 'FAIL', '頁の字に「' + g + '」が無い');
  put(html.indexOf(LINE1) >= 0 ? 'PASS' : 'FAIL', '頁の字に一行目「' + LINE1 + '」がある');

  const pw = require('playwright');
  browser = await pw.webkit.launch();
  const dev = pw.devices['iPhone 13'];
  const shapes = [['縦', { width: 390, height: 664 }], ['横', { width: 750, height: 342 }]];
  for (const [sh, vp] of shapes) {
    for (const q of ['', '?from=app']) {
      const tag = '(' + sh + (q ? '・from=app' : '') + ')';
      const ctx = await browser.newContext(Object.assign({}, dev, { viewport: vp }));
      const page = await ctx.newPage();
      await page.goto(base + '/mascot' + q, { waitUntil: 'load', timeout: 20000 });
      const t0 = Date.now(); let rs = 0;
      while (Date.now() - t0 < 15000) { rs = await page.evaluate(() => document.getElementById('v').readyState); if (rs >= 2) break; await wait(500); }
      const st = await page.evaluate(() => {
        const how = document.getElementById('how'), pip = document.getElementById('pip'), v = document.getElementById('v'), b = document.getElementById('back');
        const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
        return { how: how ? how.innerText.trim() : null, howVis: vis(how), pip: pip ? pip.textContent : null, pipVis: vis(pip), pipH: pip ? Math.round(pip.getBoundingClientRect().height) : 0,
          vVis: vis(v), vw: v.videoWidth, back: b ? getComputedStyle(b).display : null, body: document.body.innerText };
      });
      put(st.how === LINE1 && st.howVis ? 'PASS' : 'FAIL', tag + ' 上の案内は一行目だけ（「' + st.how + '」）');
      for (const g of GONE) put(st.body.indexOf(g) < 0 ? 'PASS' : 'FAIL', tag + ' 頁に「' + g.slice(0, 12) + '…」が無い');
      put(st.pip === BTN && st.pipVis && st.pipH >= 44 ? 'PASS' : 'FAIL', tag + ' 釦「' + st.pip + '」が出ている（高さ ' + st.pipH + 'px）');
      put(st.vVis && rs >= 2 ? 'PASS' : 'FAIL', tag + ' video が出て絵が読めた（readyState ' + rs + '・幅 ' + st.vw + '）');
      put(st.back === 'none' ? 'PASS' : 'FAIL', tag + ' 小窓の前は #back が隠れている（display ' + st.back + '）');
      try { await page.screenshot({ path: path.join(ROOT, 'reports', 'w673-' + (sh === '縦' ? 'tate' : 'yoko') + (q ? '-app' : '') + '.png') }); } catch (e) { }
      await ctx.close();
    }
  }
}
async function finish(code) {
  done = true; flush();
  try { if (browser) await browser.close(); } catch (e) { }
  try { if (server) server.close(); } catch (e) { }
  try { if (tmp) fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  process.exit(code);
}
const cap = setTimeout(() => { put('FAIL', '上限 4 分で切った'); finish(1); }, 240000);
main().then(() => { clearTimeout(cap); finish(fails ? 1 : 0); }, e => { clearTimeout(cap); put('FAIL', '落ちた：' + String(e && e.stack || e).slice(0, 400)); finish(1); });
