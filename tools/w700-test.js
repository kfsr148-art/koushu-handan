// w700-test.js -- 枠 700（棚61）：判定場面の人格の一番右に「シンプル」（字だけ）を足した版（v1625）の確かめ。
//   同じ種（Math.random を種で固定）で、新しい版（koushu-handan.html）と前の版（old.html＝v1624）に同じ手を配って判定し、比べる。
//   当てる事：
//     (A) シンプルが消えている時は、判定の札の字・配牌・下の数字の欄が前の版と同じ（違うのは「シンプル」の釦の字だけ）
//     (B) シンプルの釦は人格の先生のすぐ右にあり、他の人格の釦と同じ形（高さ・字の大きさ・角の丸み）
//     (C) シンプルを点けた時の字：攻めは「攻め。〈N〉巡目まで押す。」（N は撤退予約線の巡目・線に巡目が無ければこの文は出ない）、
//         守りは「守り。6巡目までに字牌と端と対子を合わせて7枚。」（線が無ければこの文は出ない）、
//         切り順「1」の牌があれば「〈牌の名〉から切る。」が続く（無ければ出ない）。他の字は無い
//     (D) 方言の釦を押しても字は変わらない（標準語のまま）
//     (E) シンプルを点けても攻守と判定の札の他の字は前の版と同じ
//     (F) 人格の釦（先生）を押すとシンプルは外れ、助言の場所は人格の字に戻る
//     (G) 頁の誤りが無い
//   写し：reports/w700-attack-<刻>.png・reports/w700-defend-<刻>.png（シンプルを点けた判定の札）
//   使い方（雲の ubuntu）：old.html を置いてから node tools/w700-test.js
//   結果：reports/w700-<UTC刻>.md。FAIL があれば終了コード 1。上限 9 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const LIMIT_MS = 9 * 60 * 1000;
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w700-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w700 判定場面の人格「シンプル」（' + stamp + ' UTC）', '', '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  try { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n')); } catch (e) { }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const ok = (c, m) => put(c ? 'PASS' : 'FAIL', m);
const wait = ms => new Promise(r => setTimeout(r, ms));

const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.m4a': 'audio/mp4' };
const server = http.createServer((q, res) => {
  q.resume();
  let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
  if (p === '/') p = '/koushu-handan.html';
  const f = path.normalize(path.join(ROOT, p));
  if (f.indexOf(ROOT) !== 0 || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('no'); }
  const b = fs.readFileSync(f);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': b.length, 'Cache-Control': 'no-store' });
  res.end(b);
});

// 種で固定した Math.random（新旧で同じ手を配るため）。音は鳴らさない。simple＝シンプルを点けた端末で始める
const INIT = (o) => {
  let a = o.seed >>> 0;
  Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
  try { if (o.simple) localStorage.setItem('koushu_simple', '1'); } catch (e) { }
};

const READ = () => {
  const card = document.querySelector('.verdict-card');
  const hand = document.querySelector('.judged-hand');
  if (!card || !hand) return null;
  const clone = card.cloneNode(true);
  clone.querySelectorAll('[data-tone="simple"]').forEach(b => b.remove());
  clone.querySelectorAll('.scene-line').forEach(b => b.remove());
  const sl = document.querySelector('.scene-line');
  const rl = document.querySelector('.retreat-line');
  const cut = hand.querySelector('.tile.cut-first');
  const btn = document.querySelector('.tone-row [data-tone="simple"]');
  const sensei = document.querySelector('.tone-row [data-tone="sensei"]');
  const st = el => { if (!el) return null; const c = getComputedStyle(el), b = el.getBoundingClientRect(); return { h: Math.round(b.height), fs: c.fontSize, br: c.borderRadius, pad: c.padding, cls: el.className.replace(/\s*active/, '') }; };
  return {
    kind: card.classList.contains('attack') ? 'attack' : (card.classList.contains('defend') ? 'defend' : '?'),
    cardText: clone.innerText.replace(/\s+/g, ' ').trim(),
    handHTML: hand.innerHTML,
    sceneText: sl && getComputedStyle(sl).display !== 'none' ? sl.innerText.trim() : '',
    retreatText: rl ? rl.innerText.trim() : '',
    cutTileText: cut ? (cut.textContent.trim() || '(絵の牌)') : '',   // 索子・筒子は絵（SVG）で字が無いので、有無だけ見る
    cutAlt: cut ? (cut.getAttribute('aria-label') || cut.getAttribute('title') || '') : '',
    hasBtn: !!btn, btnActive: !!(btn && btn.classList.contains('active')), btnText: btn ? btn.textContent.trim() : '',
    otherActive: Array.from(document.querySelectorAll('.tone-row .tone-btn[data-tone]')).filter(b => b.dataset.tone !== 'simple' && b.classList.contains('active')).map(b => b.dataset.tone).join(','),
    angleText: (function(){ const e = document.querySelector('.tone-angle:not(.scene-line)'); return e && getComputedStyle(e).display !== 'none' ? e.innerText.trim() : ''; })(),
    rightOfSensei: !!(btn && sensei && sensei.nextElementSibling === btn),
    btnStyle: st(btn), senseiStyle: st(sensei),
    senseiVis: sensei ? (function(){ const b = sensei.getBoundingClientRect(), c = getComputedStyle(sensei), row = sensei.parentElement, rc = row ? getComputedStyle(row) : null; return 'x' + Math.round(b.left) + ' y' + Math.round(b.top) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height) + ' disp ' + c.display + ' vis ' + c.visibility + ' row ' + (rc ? rc.display + '/' + rc.visibility : '-') + ' innerH ' + innerHeight; })() : '無し',
  };
};

async function open(browser, base, file, seed, simple) {
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addInitScript(INIT, { seed, simple });
  await ctx.route('**/*', rt => /^http:\/\/127\.0\.0\.1[:/]/.test(rt.request().url()) ? rt.continue() : rt.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 160)));
  page.on('dialog', d => d.dismiss().catch(() => { }));
  await page.goto(base + '/' + file, { waitUntil: 'load', timeout: 60000 });
  try { await page.waitForSelector('#titleScreen:not(.t-loading)', { timeout: 20000 }); } catch (e) { }
  await wait(600);
  const vis = await page.evaluate(() => { const t = document.getElementById('titleScreen'); return !!t && getComputedStyle(t).display !== 'none'; });
  if (vis) {
    try { await page.locator('#titleScreen .title-btn', { hasText: '配牌攻守判定' }).first().click({ timeout: 5000 }); }
    catch (e) { await page.evaluate(() => { try { window.titleGo('tool'); } catch (x) { } }); }
    await wait(600);
  }
  await page.click('#shuffleBtn', { timeout: 5000 }); await wait(400);
  await page.click('#judgeBtn', { timeout: 5000 }); await wait(1500);
  return { ctx, page, errs };
}

function expectSimple(r) {
  const s = [r.kind === 'attack' ? '攻め。' : '守り。'];
  const why = [];
  if (r.kind === 'attack') {
    const m = /^撤退予約線：([0-9]+)巡目までに一向聴/.exec(r.retreatText);
    if (m) { s.push(m[1] + '巡目まで押す。'); why.push('線の巡目 ' + m[1]); } else why.push('線に巡目なし');
  } else {
    if (/^撤退予約線：6巡目までに字牌と端と対子を合わせて7枚/.test(r.retreatText)) { s.push('6巡目までに字牌と端と対子を合わせて7枚。'); why.push('守りの線あり'); } else why.push('守りの線なし');
  }
  why.push(r.cutTileText ? '切り順「1」あり' : '切り順「1」なし');
  return { text: s.join(''), why: why.join('・') };
}

async function main() {
  const timer = setTimeout(() => { put('FAIL', '上限 9 分で切った'); done = true; flush(); process.exit(1); }, LIMIT_MS);
  if (!fs.existsSync(path.join(ROOT, 'old.html'))) { put('FAIL', 'old.html（前の版）が無い'); done = true; flush(); process.exit(1); }
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const found = { attack: 0, defend: 0 };
  const shotDone = { attack: false, defend: false };
  let checkedF = 0, checkedD = 0;
  for (let seed = 1; seed <= 16; seed++) {
    if (found.attack >= 3 && found.defend >= 3 && seed > 10) break;
    // 前の版・新しい版（シンプル消え）
    const O = await open(browser, base, 'old.html', seed, false); const OR = await O.page.evaluate(READ); await O.ctx.close();
    const N = await open(browser, base, 'koushu-handan.html', seed, false); const NR = await N.page.evaluate(READ); await N.ctx.close();
    if (!OR || !NR) { put('FAIL', '種 ' + seed + '：判定の札が出ない'); continue; }
    const tag = '種 ' + seed + '（' + (NR.kind === 'attack' ? '攻め' : NR.kind === 'defend' ? '守り' : NR.kind) + '）';
    ok(O.errs.length === 0 && N.errs.length === 0, tag + '：(G) 頁の誤りが無い（消え）' + (N.errs.length ? '（' + N.errs.slice(0, 2).join(' ／ ') + '）' : ''));
    const sameOff = OR.kind === NR.kind && OR.cardText === NR.cardText && OR.handHTML === NR.handHTML && OR.sceneText === NR.sceneText;
    ok(sameOff, tag + '：(A) シンプル消えの時は前の版と同じ（攻守・札の字・配牌・助言の字）' + (sameOff ? '' : '（札の字 ' + (OR.cardText === NR.cardText) + '・配牌 ' + (OR.handHTML === NR.handHTML) + '・助言 ' + (OR.sceneText === NR.sceneText) + '）'));
    ok(NR.hasBtn && NR.btnText === 'シンプル' && !NR.btnActive && NR.rightOfSensei, tag + '：(B) 釦「シンプル」が先生のすぐ右にあり、消えている');
    if (seed === 1) {
      const a = NR.btnStyle, b = NR.senseiStyle;
      ok(a && b && a.h === b.h && a.fs === b.fs && a.br === b.br && a.pad === b.pad && a.cls === b.cls, '(B) 釦の形が先生と同じ（高さ ' + (a && a.h) + '/' + (b && b.h) + '・字 ' + (a && a.fs) + '/' + (b && b.fs) + '・角 ' + (a && a.br) + '・詰め ' + (a && a.pad) + '・class ' + (a && a.cls) + '）');
    }
    // シンプル点け
    const S = await open(browser, base, 'koushu-handan.html', seed, true);
    const SR = await S.page.evaluate(READ);
    if (!SR) { put('FAIL', tag + '：シンプル点けで札が出ない'); await S.ctx.close(); continue; }
    ok(S.errs.length === 0, tag + '：(G) 頁の誤りが無い（点け）' + (S.errs.length ? '（' + S.errs.slice(0, 2).join(' ／ ') + '）' : ''));
    ok(SR.kind === NR.kind && SR.handHTML === NR.handHTML && SR.retreatText === NR.retreatText, tag + '：(E) 点けても攻守・配牌・撤退予約線は同じ');
    ok(SR.btnActive, tag + '：(B) 点けた時は釦が点いている');
    ok(SR.otherActive === '' && SR.angleText === '', tag + '：(B) 点けた時は他の人格の釦は消え、人格の見立て行も出ない（点いた人格「' + SR.otherActive + '」・見立て行「' + SR.angleText.slice(0, 30) + '」）');
    const ex = expectSimple(SR);
    let cutOk = true, body = SR.sceneText;
    if (SR.cutTileText) { const m = /^(.*?)(.+)から切る。$/.exec(body.slice(ex.text.length)); cutOk = body.indexOf(ex.text) === 0 && !!m && body.endsWith('から切る。'); }
    else cutOk = body === ex.text;
    ok(body.indexOf(ex.text) === 0 && cutOk, tag + '：(C) 字「' + body + '」（元：' + ex.why + '・線「' + SR.retreatText + '」）');
    if (body) found[SR.kind] = (found[SR.kind] || 0) + 1;
    if ((SR.kind === 'attack' || SR.kind === 'defend') && !shotDone[SR.kind] && SR.cutTileText && /巡目/.test(body)) {
      try { await S.page.locator('.verdict-card').first().screenshot({ path: path.join(ROOT, 'reports', 'w700-' + SR.kind + '-' + stamp + '.png') }); shotDone[SR.kind] = true; } catch (e) { put('INFO', '写し：' + String(e.message).slice(0, 80)); }
    }
    // (D) 方言を押しても字は同じ
    if (checkedD < 4) {
      const db = S.page.locator('.dialect-row .dialect-btn').first();
      if (await db.count()) {
        await db.click({ timeout: 3000 }); await wait(400);
        const DR = await S.page.evaluate(READ);
        ok(DR && DR.sceneText === body, tag + '：(D) 方言の釦を押しても字は同じ（「' + (DR && DR.sceneText) + '」）'); checkedD++;
      }
    }
    // (F) 人格を押すと外れる
    if (checkedF < 4) {
      const vis0 = await S.page.evaluate(READ);
      try { await S.page.click('.tone-row [data-tone="sensei"]', { timeout: 3000 }); }
      catch (e) { put('INFO', tag + '：先生の釦が押せず、onclick と同じ window.setTone で押した（' + (vis0 && vis0.senseiVis) + '）'); await S.page.evaluate(() => window.setTone('sensei')); }
      await wait(400);
      const FR = await S.page.evaluate(READ);
      ok(FR && !FR.btnActive && FR.sceneText !== body, tag + '：(F) 先生を押すとシンプルが外れ、字が人格の字になる（「' + (FR && FR.sceneText.slice(0, 40)) + '」）'); checkedF++;
    }
    await S.ctx.close();
  }
  ok(found.attack >= 1 && found.defend >= 1, '攻め・守りとも字が出た手がある（攻め ' + found.attack + '・守り ' + found.defend + '）');
  ok(shotDone.attack && shotDone.defend, '写し：攻め ' + shotDone.attack + '・守り ' + shotDone.defend);
  await browser.close();
  clearTimeout(timer); done = true; flush(); server.close(); process.exit(fails ? 1 : 0);
}
main().catch(e => { put('FAIL', '落ちた：' + String(e && e.stack || e).slice(0, 300)); done = true; flush(); process.exit(1); });
