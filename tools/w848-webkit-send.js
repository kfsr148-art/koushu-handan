// 枠 848（2026-12-17）：本人が iPhone で押す「訳す」「要点」を、雲の WebKit（Safari と同じ中身）で押して、知らせ（ntfy）に届くまで通す試し。
//   ＊panel.html をこの機械の 127.0.0.1 で配り（写しの読み取りは安全な所でしか動かないため）、iPhone の画面の大きさで開く。
//   ＊宛先（kh-yoshi-topic）は走りごとの使い捨ての話題（乱数）。本物の話題・本物の VAIO には送らない。字・番地は記録に残さない。
//   ＊写しは「リンクを写した形」：iPhone の「ペースト」の吹き出しは雲では出せないので、navigator.clipboard.readText がそのリンクを返す形にする。
//   ＊試す事：
//     一、訳す に X の投稿のリンク → 使い捨ての話題に『yaku https://x.com/<名>/status/<番号>』が届く・釦の字が「送った」
//     二、要点 に YouTube のリンク → 『yoyaku https://www.youtube.com/watch?v=<id>』が届く・釦の字が「送った」
//     三、送りが届かない時（作り値：publish を 403 で返す）→ 3 秒あけて一度送り直し、それでも届かなければ釦が「送れない 受け口の先の知らせが断った」・異変の釦に 1 件
//     四、その後に送れた時 → 『sendfail 訳す 0 HH:MM』が届き、異変の控えが消える
//   ＊枠 855・856（v341）：ntfy.sh は Origin・Referer の付いた送りを 403 で断る。パネルは GET の publish を no-cors・no-referrer で投げ、poll で届いたかを確かめる
//   ＊枠 879（2026-12-17・v346 から）：パネルは ntfy へ直に送らず、VAIO の受け口（/panel）へ送る（ntfy は github.io からの送りを断るため・枠 870）。
//     雲には本物の受け口も鍵も無いので、作り物の gist（番地を返す）と作り物の受け口（X-Key を確かめ、使い捨ての話題へ node から送り直す＝本物の受け口と同じ働き）を
//     この試しの中に置く。前の試しは ntfy へ直に送る古い道を押していて、毎回落ちていた（落ちが当たり前になっていた）。
//     ntfy へ直に publish したら、それ自体を落ちにする（古い道へ戻った印）。
//   ＊枠 1207・1211（v403）：五つの釦は表の「要点」（#btnYoten）を押すと開く箱（#ytBox）の中。釦を押すと欄（#paAsk）が開くだけで、写しを読まず送らない。
//     ここでは本人と同じく 要点の箱を開く → 釦を押す → 「貼る」（readText が写しを返す）→「送る」の順で押す。押しただけ・貼っただけでは読み・送りが増えない事も見る。
//     前の「押すとすぐ写しを読んで送る」形の試しは、その形が無くなったので外した（三・四の送れない・その後に送れた時の試しは新しい押し方で同じ物を見る）。
//   ＊どれか一つでも違えば終了コード 1（雲の走りが落ちる）。
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { webkit, devices } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const TOPIC = 'kh848-' + crypto.randomBytes(9).toString('hex');
const X_URL = 'https://x.com/NASA/status/' + (1800000000000000000n + BigInt(crypto.randomInt(1, 1e9))).toString();
const YT_ID = crypto.randomBytes(8).toString('base64').replace(/[^A-Za-z0-9]/g, 'a').slice(0, 11);
const YT_URL = 'https://youtu.be/' + YT_ID;
const G_ID = crypto.randomBytes(20).toString('hex'), G_KEY = crypto.randomBytes(12).toString('base64').replace(/[^A-Za-z0-9]/g, 'a');
const G_ADDR = 'https://kh848-' + crypto.randomBytes(5).toString('hex') + '.trycloudflare.com';
let gateFail = false, gatePosts = 0, gateBad = 0, direct = 0;
const out = [];
let bad = 0;
const ok = (m) => { out.push('✓ ' + m); };
const ng = (m) => { out.push('✗ ' + m); bad++; };

function serve() {
  return new Promise((res) => {
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.css': 'text/css' };
    const srv = http.createServer((q, r) => {
      const u = decodeURIComponent(String(q.url || '/').split('?')[0]);
      const f = path.join(ROOT, u === '/' ? 'panel.html' : u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
      r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(r);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

async function polled() {
  const r = await fetch('https://ntfy.sh/' + TOPIC + '/json?poll=1&since=10m', { cache: 'no-store' });
  const t = await r.text();
  return t.split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter((j) => j && j.event === 'message').map((j) => String(j.message || ''));
}

async function waitFor(fn, ms) {
  const end = Date.now() + ms;
  for (;;) { const v = await fn(); if (v) { return v; } if (Date.now() > end) { return null; } await new Promise((r) => setTimeout(r, 1000)); }
}

async function press(page, id, clip, want) {
  await page.evaluate((c) => { window.__clip = c; }, clip);
  const p0 = gatePosts, r0 = await page.evaluate(() => window.__reads | 0);
  if (await page.evaluate(() => document.getElementById('ytBox').hidden)) { await page.click('#btnYoten'); }   /* 枠 1211：表の「要点」で五つの箱を開く */
  if (await page.evaluate((i) => document.getElementById('paAsk').hidden || document.getElementById(i).getAttribute('aria-expanded') !== 'true', id)) { await page.click('#' + id); }   /* 枠 1207：釦を押すと欄が開く（読まない・送らない） */
  const vis = await page.isVisible('#paSend');
  const r1 = await page.evaluate(() => window.__reads | 0), p1 = gatePosts;
  await page.evaluate(() => { const t = document.getElementById('paText'); t.value = ''; t.dispatchEvent(new Event('input')); });
  await page.click('#paPaste');   /* 「貼る」＝写しを読んで欄に入れるだけ */
  const pasted = await waitFor(async () => { const v = await page.evaluate(() => document.getElementById('paText').value); return v ? v : null; }, 5000);
  await page.waitForTimeout(300);
  const p2 = gatePosts, r2 = await page.evaluate(() => window.__reads | 0);
  const quiet = r1 === r0 && p1 === p0 && p2 === p0 && r2 === r0 + 1 && pasted === clip;
  await page.click('#paSend');   /* 「送る」の時だけ送る */
  const got = await waitFor(async () => { const t = await page.textContent('#' + id); return /送った|送れない|写し|宛先|でない|届かない/.test(t) ? t : null; }, 20000);
  return { vis, got: got || '(字が変わらない)', want, quiet, why: '押した時の読み ' + (r1 - r0) + '・送り ' + (p1 - p0) + '／貼った時の読み ' + (r2 - r1) + '・送り ' + (p2 - p1) + '・欄「' + String(pasted || '').slice(0, 40) + '」' };
}

(async () => {
  const srv = await serve();
  const base = 'http://127.0.0.1:' + srv.address().port + '/panel.html';
  const browser = await webkit.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'] });
  // リンクを写した形：readText は window.__clip を返す（iPhone で「ペースト」を押した後と同じ）
  await ctx.addInitScript(([topic, gate]) => {
    try { localStorage.setItem('kh-yoshi-topic', topic); localStorage.setItem('kh_gate', gate); localStorage.removeItem('kh_gate_addr'); } catch (e) { }
    window.__clip = ''; window.__reads = 0;
    const cb = navigator.clipboard || {};
    try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: Object.assign(Object.create(Object.getPrototypeOf(cb) || {}), { readText: () => { window.__reads = (window.__reads | 0) + 1; return Promise.resolve(window.__clip); }, writeText: () => Promise.resolve() }) }); } catch (e) { }
  }, [TOPIC, G_ID + '.' + G_KEY]);
  // 作り物の gist と受け口（本物と同じ働き：X-Key が合えば、届いた字を使い捨ての話題へ送り直して 200 'ok'）
  const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'x-key, content-type, x-kind', 'access-control-allow-methods': 'POST, OPTIONS' };
  await ctx.route('https://api.github.com/gists/**', (route) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: JSON.stringify({ files: { 'addr.txt': { content: G_ADDR } } }) }));
  await ctx.route(G_ADDR + '/**', async (route) => {
    const q = route.request();
    if (q.method() === 'OPTIONS') { return route.fulfill({ status: 204, headers: CORS }); }
    gatePosts++;
    if (String(q.headers()['x-key'] || '') !== G_KEY) { gateBad++; return route.fulfill({ status: 403, headers: CORS, body: 'no' }); }
    if (gateFail) { return route.fulfill({ status: 502, headers: CORS, body: 'down' }); }
    try { await fetch('https://ntfy.sh/' + TOPIC, { method: 'POST', body: q.postData() || '' }); } catch (e) { }
    return route.fulfill({ status: 200, headers: CORS, body: 'ok' });
  });
  await ctx.route(/https:\/\/ntfy\.sh\/[^?]*\/publish.*/, (route) => { direct++; route.abort(); });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e && e.message || e).slice(0, 120)));
  // 落ちた訳を見る：WebKit が送りを落とした時の字（requestfailed）と、ntfy の応えの状態・CORS の見出し
  const net = [];
  page.on('requestfailed', (q) => { if (/ntfy\.sh\/[^?]*\/publish/.test(q.url())) { net.push('落ちた：' + String((q.failure() || {}).errorText || '').slice(0, 120)); } });
  page.on('request', (q) => { if (/ntfy\.sh\/[^?]*\/publish/.test(q.url())) { q.allHeaders().then((h) => { net.push('送り：' + q.method() + '・Origin=' + (h.origin || '無し') + '・Referer=' + (h.referer || '無し') + '・見出し=' + Object.keys(h).sort().map((k) => k === 'user-agent' ? k + ':' + String(h[k]).slice(0, 60) : (/^sec-|^accept|^origin|^referer/.test(k) ? k + ':' + h[k] : k)).join(',')); }).catch(() => net.push('送り：見出しが読めない')); } });
  page.on('response', (r) => { if (/ntfy\.sh\/[^?]*\/publish/.test(r.url())) { const st = r.status(); r.text().then((b) => net.push('応え：' + st + '・' + String(b).replace(/\s+/g, ' ').slice(0, 120))).catch(() => net.push('応え：' + st)); } });
  // 同じ機械から node で直に送った時の応え（ブラウザを通さない）
  try { const r0 = await fetch('https://ntfy.sh/' + TOPIC, { method: 'POST', body: 'probe' }); const t0 = await r0.text(); out.push('node から直に送った応え：' + r0.status + '・ACAO=' + (r0.headers.get('access-control-allow-origin') || '無し') + (r0.ok ? '' : '・' + t0.slice(0, 120).replace(/\s+/g, ' '))); } catch (e) { out.push('node から直に送れない：' + String(e.message).slice(0, 80)); }
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForTimeout(3000);
  const ver = await page.evaluate(() => (document.getElementById('verTag') || {}).textContent || '');
  out.push('panel：' + String(ver).trim() + '・WebKit ' + browser.version());

  // 一、訳す（X）
  const a = await press(page, 'btnYaku', 'ほら ' + X_URL + '?s=20 見て', '送った');
  if (a.got === '送った' && a.quiet && a.vis) { ok('一、訳す：要点の箱 → 訳す で欄が開き、押しただけ・貼っただけでは読み・送りが増えず、「送る」で釦の字「送った」（' + a.why + '）'); } else { ng('一、訳す：釦の字「' + a.got + '」・' + a.why + '・送るが見える ' + a.vis); }
  const closed = await page.evaluate(() => document.getElementById('paAsk').hidden && document.getElementById('paText').value === '');
  if (closed) { ok('一、訳す：送れた後は欄が空になって閉じた'); } else { ng('一、訳す：送れた後に欄が閉じない／字が残る'); }
  // 二、要点（YouTube）
  const b = await press(page, 'btnYt', YT_URL, '送った');
  if (b.got === '送った' && b.quiet) { ok('二、要点：押しただけ・貼っただけでは送らず、「送る」で釦の字「送った」（' + b.why + '）'); } else { ng('二、要点：釦の字「' + b.got + '」・' + b.why); }
  const want1 = 'yaku ' + X_URL, want2 = 'yoyaku https://www.youtube.com/watch?v=' + YT_ID;
  const got12 = await waitFor(async () => { const m = await polled(); return (m.indexOf(want1) >= 0 && m.indexOf(want2) >= 0) ? m : null; }, 30000);
  if (got12) { ok('一・二：使い捨ての話題に yaku（X）と yoyaku（YouTube）が一通ずつ届いた'); } else { const m = await polled(); ng('一・二：知らせに届いていない（届いた本文の頭：' + m.map((x) => x.split(' ')[0]).join(',') + '）'); }

  // 三、送りが届かない時（作り値。この間は本物の ntfy へ送らない：publish は 403 を返し、届いた事にならない）
  gateFail = true; const p0 = gatePosts;
  await page.waitForTimeout(4500);   // 一・二の「送った」が元の字へ戻るのを待つ
  const X_URL2 = X_URL.replace(/[0-9]$/, (d) => String((Number(d) + 1) % 10));   // 一の送りと違う字（届いた事にならないように）
  const c = await press(page, 'btnYaku', X_URL2, '送れない 受け口の先の知らせが断った');
  const c2 = await waitFor(async () => { const t = await page.textContent('#btnYaku'); return /送れない/.test(t) ? t : null; }, 15000);
  const posts = gatePosts - p0;
  const keep = await page.evaluate((u) => !document.getElementById('paAsk').hidden && document.getElementById('paText').value === u, X_URL2);
  if (!keep) { ng('三、送れない時に欄の字が残らない'); } else { ok('三、送れない時は欄の字を消さずに残す'); }
  if (c2 === '送れない 受け口の先の知らせが断った' && posts >= 2) { ok('三、受け口が落ちている時：送り直して（受け口への送り ' + posts + ' 回）、釦の字「送れない 受け口の先の知らせが断った」'); } else { ng('三、届かない：字「' + (c2 || c.got) + '」・受け口への送り ' + posts + ' 回'); }
  const ih = await waitFor(async () => { const t = await page.textContent('#btnIhen'); return /異変 [1-9]/.test(t) ? t : null; }, 7000);
  await page.evaluate(() => { const b = document.getElementById('btnIhen'); if (b && b.getAttribute('aria-expanded') !== 'true') { b.click(); } });
  const lst = await page.evaluate(() => (document.getElementById('ihenList') || {}).textContent || '');
  if (ih && /「訳す」が [0-9]{2}:[0-9]{2} に送れなかった（受け口の先の知らせが断った）/.test(lst)) { ok('三、異変：釦に件数・一覧に「「訳す」が HH:MM に送れなかった（送った字が知らせに届いていない）」'); } else { ng('三、異変：釦「' + (ih || '') + '」・一覧に送れなかった行が無い'); }

  // 四、その後に送れた時：控えを VAIO へ知らせて消す
  gateFail = false;
  await page.waitForTimeout(4500);
  const d = await press(page, 'btnYt', 'https://www.youtube.com/watch?v=' + YT_ID, '送った');
  const sf = await waitFor(async () => { const m = await polled(); return m.find((x) => /^sendfail 訳す 0 [0-9]{2}:[0-9]{2}$/.test(x)) || null; }, 30000);
  const left = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('kh_send_fail') || '[]').length; } catch (e) { return -1; } });
  if (d.got === '送った' && sf && left === 0) { ok('四、次に送れた時：『sendfail 訳す 0 HH:MM』が届き、端末の控えは 0 件'); } else { ng('四、次に送れた時：字「' + d.got + '」・sendfail ' + (sf ? '届いた' : '届かない') + '・控え ' + left + ' 件'); }

  if (direct === 0 && gateBad === 0) { ok('道：送りは全部受け口へ（ntfy へ直の送り 0 回・合言葉の違い 0 回・受け口への送り ' + gatePosts + ' 回）'); } else { ng('道：ntfy へ直の送り ' + direct + ' 回・合言葉の違い ' + gateBad + ' 回（古い道へ戻った）'); }
  out.push('WebKit の送りの記録（' + net.length + ' 件）：' + net.slice(0, 8).join(' ／ '));
  if (errs.length) { out.push('（頁の例外 ' + errs.length + ' 件：' + errs.slice(0, 3).join(' ／ ') + '）'); }
  await browser.close();
  srv.close();
  const head = bad ? 'FAIL ' + bad + '件' : 'PASS 全部';
  const txt = '# 枠 848 訳す・要点を WebKit で押して知らせまで（' + new Date().toISOString() + '）\n\n' + head + '\n\n' + out.join('\n') + '\n';
  process.stdout.write(txt);
  try { fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true }); fs.writeFileSync(path.join(ROOT, 'reports', 'w848-webkit-send.md'), txt); } catch (e) { }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('✗ 試しが止まった：' + String(e && e.stack || e).slice(0, 400)); process.exit(1); });
