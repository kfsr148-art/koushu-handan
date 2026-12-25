#!/usr/bin/env node
// 枠 659：控えの頁の「写す」を雲の WebKit（iPhone の型）で、http の家の網の番号から試す。
//   頁は phone-gate-kit/lib/copy-btn.js から組む（控えの頁と同じ二つ：設定の字・本体へ一度だけ貼る字）。
//   字は偽の値（乱数）。形は本物と同じ「麻雀助言の受け口:」＋base64url。実の値・番地は記録に書かない。
//   結果：reports/w659-copy-<刻>.md（PASS/FAIL を一行ずつ）。FAIL があれば終了コード 1。
//   --build-only：ブラウザを立てず頁の HTML だけ組んで、釦と入力欄の数を出す（手元の確かめ用）。
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os'), crypto = require('crypto');
const copyBtn = require(path.join(__dirname, '..', 'phone-gate-kit', 'lib', 'copy-btn.js'));
const esc = copyBtn.esc;

const b64u = buf => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fakeSetting = () => 'w' + crypto.randomBytes(6).toString('hex') + ':' + b64u(crypto.randomBytes(24));
const fakeApp = () => '麻雀助言の受け口:' + b64u(JSON.stringify({ n: 'w' + crypto.randomBytes(6).toString('hex'), k: b64u(crypto.randomBytes(18)) }));

function page(setting, app) {
  return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ショートカットの控え</title><body style="font-family:sans-serif;padding:12px">'
    + '<h3>設定の字（これ一つだけ）</h3><p id="setting" style="word-break:break-all;font:16px monospace">' + esc(setting) + '</p>' + copyBtn.html(setting, 'setting')
    + '<h3>本体へ一度だけ貼る字</h3><p id="app-setting" style="word-break:break-all;font:16px monospace">' + esc(app) + '</p>' + copyBtn.html(app, 'app-setting')
    + '<h3>貼る所（試し用）</h3><textarea id="paste" style="width:100%;height:80px;font:16px monospace"></textarea>'
    + '<p>この字は人に見せないでください。</p>' + copyBtn.script();
}

const rows = [];
const put = (ok, name, note) => { rows.push((ok === null ? 'INFO' : ok ? 'PASS' : 'FAIL') + ' ' + name + (note ? '：' + note : '')); console.log(rows[rows.length - 1]); };
const stamp = () => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + '-' + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()); };

function buildOnly() {
  const h = page(fakeSetting(), fakeApp());
  const btn = (h.match(/<button [^>]*data-cp=/g) || []).length, inp = (h.match(/<input [^>]*readonly/g) || []).length, sc = (h.match(/<script>/g) || []).length;
  console.log('釦 ' + btn + '・readonly の入力欄 ' + inp + '・script ' + sc + '・長さ ' + h.length);
  process.exit(btn === 2 && inp === 2 && sc === 1 ? 0 : 1);
}

function lanAddr() {
  const all = Object.entries(os.networkInterfaces()).flatMap(([n, l]) => (l || []).map(a => ({ n, a })));
  const v4 = all.filter(x => x.a && x.a.family === 'IPv4' && !x.a.internal && !/^127\./.test(x.a.address));
  const en0 = v4.find(x => x.n === 'en0');
  return (en0 || v4[0] || {}).a ? (en0 || v4[0]).a.address : '';
}

async function main() {
  if (process.argv.includes('--build-only')) return buildOnly();
  const setting = fakeSetting(), app = fakeApp();
  const html = page(setting, app);
  const addr = lanAddr();
  put(!!addr, '家の網に見える番号（127.0.0.1 でない IPv4）が有る', addr ? '有る（番号は書かない）' : '無い');
  const srv = http.createServer((q, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(html); });
  await new Promise((r, j) => { srv.on('error', j); srv.listen(0, '0.0.0.0', r); });
  const url = 'http://' + (addr || '127.0.0.1') + ':' + srv.address().port + '/';
  let browser;
  const hardStop = setTimeout(() => { put(false, '上限', '3分で切った'); finish(); }, 180000);
  try {
    const { webkit, devices } = require('playwright');
    const dev = devices['iPhone 13'] || devices['iPhone 12'];
    put(!!dev, 'iPhone の型が有る', dev ? 'iPhone 13' : '無い');
    browser = await webkit.launch();
    const ctx = await browser.newContext(Object.assign({}, dev || {}));
    const pg = await ctx.newPage();
    await pg.goto(url, { waitUntil: 'load', timeout: 30000 });
    put(/^http:/.test(pg.url()), 'http で開いた');
    const env = await pg.evaluate(() => ({ secure: window.isSecureContext, clip: !!(navigator.clipboard && navigator.clipboard.writeText), ua: navigator.userAgent }));
    put(env.secure === false, 'isSecureContext が false', String(env.secure));
    put(null, 'navigator.clipboard.writeText', env.clip ? '有る' : '無い');
    put(/iPhone/.test(env.ua), 'UA が iPhone');
    const counts = await pg.evaluate(() => ({ b: document.querySelectorAll('button[data-cp]').length, i: document.querySelectorAll('input.cp-text[readonly]').length }));
    put(counts.b === 2 && counts.i === 2, '写す釦と入力欄が二つずつ', '釦 ' + counts.b + '・入力欄 ' + counts.i);
    const shown = await pg.$eval('#cp-app-setting', e => e.value);
    put(shown === app, '本体へ一度だけ貼る字が入力欄に見えている');
    // 押す（タップ）
    const btn = pg.locator('#cp-app-setting-btn');
    try { await btn.tap({ timeout: 10000 }); } catch (e) { await btn.click({ timeout: 10000 }); }
    await pg.waitForTimeout(500);
    const st = await pg.evaluate(() => { const b = document.getElementById('cp-app-setting-btn'), t = document.getElementById('cp-app-setting'), m = document.getElementById('cp-app-setting-msg'); return { label: b.textContent, way: b.getAttribute('data-cp-way'), exec: b.getAttribute('data-cp-exec'), msg: m ? m.textContent : '', selS: t.selectionStart, selE: t.selectionEnd, len: t.value.length, active: document.activeElement === t }; });
    put(null, '写し方', 'way=' + st.way + '・execCommand の戻り=' + st.exec + '・表示「' + st.label + '」');
    const honest = (st.label === '写した') === (st.way === 'clipboard' || st.exec === 'true');
    put(honest, '「写した」は写せた時だけ出る', '表示「' + st.label + '」・exec=' + st.exec);
    if (st.label !== '写した') put(st.label === '長押しでコピー' && st.selS === 0 && st.selE === st.len, '写せない時は字を選んだまま「長押しでコピー」', '選び ' + st.selS + '〜' + st.selE + '/' + st.len);
    // 貼って確かめる
    let pasted = '', pasteErr = '';
    try {
      await pg.locator('#paste').focus();
      await pg.keyboard.press('Meta+V');
      await pg.waitForTimeout(400);
      pasted = await pg.$eval('#paste', e => e.value);
    } catch (e) { pasteErr = String(e.message).split('\n')[0].slice(0, 120); }
    if (pasted) {
      put(pasted === app, '貼った字が app-setting と同じ', pasted === app ? '同じ（長さ ' + pasted.length + '）' : '違う（長さ ' + pasted.length + '／' + app.length + '）');
    } else {
      put(null, '貼りが取れない', pasteErr || 'Meta+V で何も入らなかった（webkit の貼りが届かない）');
      put(st.label === '写した' && (st.exec === 'true' || st.way === 'clipboard') && env.secure === false, '写した（貼りは取れず、execCommand の戻りと表示で見た）', 'exec=' + st.exec + '・表示「' + st.label + '」・isSecureContext=' + env.secure);
    }
  } catch (e) {
    put(false, '試しが落ちた', String(e.message).split('\n')[0].slice(0, 200).split(app).join('（字）').split(setting).join('（字）'));
  }
  clearTimeout(hardStop);
  try { if (browser) await browser.close(); } catch (e) { }
  srv.close();
  finish();
}

let done = false;
function finish() {
  if (done) return; done = true;
  const fail = rows.filter(r => /^FAIL/.test(r)).length;
  const body = '# 枠 659：控えの頁の「写す」（WebKit・iPhone の型・http）\n\n'
    + '- 刻（UTC）：' + new Date().toISOString() + '\n- 走り：' + (process.env.GITHUB_RUN_ID || '手元') + '・' + os.platform() + '\n- 字は偽の値（乱数・本物と同じ形）。番地・字は書かない。\n\n'
    + rows.map(r => '- ' + r).join('\n') + '\n\n結果：' + (fail ? 'FAIL ' + fail + '件' : 'PASS') + '\n';
  fs.mkdirSync(path.join(__dirname, '..', 'reports'), { recursive: true });
  const f = path.join(__dirname, '..', 'reports', 'w659-copy-' + stamp() + '.md');
  fs.writeFileSync(f, body);
  console.log('書いた：' + path.relative(path.join(__dirname, '..'), f));
  process.exit(fail ? 1 : 0);
}

main();
