// w698-test.js -- 枠 698（棚62）：判定場面の配牌の上に切り順「1」を乗せた版（v1622）の確かめ。
//   同じ種（Math.random を種で固定）で、新しい版（koushu-handan.html）と前の版（old.html＝v1621）に同じ手を配って判定し、比べる。
//   当てる事：
//     (A) 攻めの手・守りの手の両方で、切り候補（cut-mark の牌）があれば、その牌の上にだけ「1」が一つ出る。無ければ出ない
//     (B) 「1」は牌の外の上にあり、牌の絵を隠さない（数字の下の端 ≦ 牌の上の端）。上の欄（理由の欄）とも重ならない
//     (C) 他の表示と判定は前の版と同じ（攻め／守り・判定の札の字・配牌の牌の並びと印・下の数字の欄）。違うのは「1」の字と、上のあきだけ
//     (D) 頁の誤りが無い
//   写し：reports/w698-attack-<刻>.png・reports/w698-defend-<刻>.png（判定の札の写し）
//   使い方（雲の ubuntu）：old.html を置いてから node tools/w698-test.js
//   結果：reports/w698-<UTC刻>.md。FAIL があれば終了コード 1。上限 9 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const LIMIT_MS = 9 * 60 * 1000;
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w698-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w698 判定場面の配牌の上の切り順（' + stamp + ' UTC）', '', '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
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

// 種で固定した Math.random（新旧で同じ手を配るため）。音は鳴らさない
const INIT = (seed) => {
  let a = seed >>> 0;
  Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
};

async function judgeOnce(browser, base, file, seed, shot) {
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addInitScript(INIT, seed);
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
  const r = await page.evaluate(() => {
    const card = document.querySelector('.verdict-card');
    const hand = document.querySelector('.judged-hand');
    if (!card || !hand) return null;
    // v1624：「1」は牌の ::before で出す（牌の字に混ぜない）。位置は ::before の計算された top・字の大きさと牌の zoom から出す
    const ords = Array.from(hand.querySelectorAll('.tile')).filter(t => { const c = getComputedStyle(t, '::before').content; return c && c !== 'none' && c !== 'normal' && /\d/.test(c); });
    const cutTiles = Array.from(hand.querySelectorAll('.tile.cut-mark'));
    const geo = ords.map(t => {
      const cs = getComputedStyle(t, '::before'), tb = t.getBoundingClientRect(), z = parseFloat(t.style.zoom) || 1;
      const top = tb.top + parseFloat(cs.top) * z, h = parseFloat(cs.fontSize) * z;
      const prev = hand.previousElementSibling, pb = prev ? prev.getBoundingClientRect() : null;
      return { text: cs.content.replace(/["']/g, ''), inCut: t.classList.contains('cut-mark'), ordBottom: top + h, tileTop: tb.top, ordTop: top, prevBottom: pb ? pb.bottom : null, tileLeft: tb.left, tileRight: tb.right, w: tb.width, h, color: cs.color, tileText: t.textContent };
    });
    const strip = el => { el.querySelectorAll('.cut-first').forEach(o => o.classList.remove('cut-first')); return el; };
    const clone = strip(hand.cloneNode(true));
    const note = document.querySelector('.judged-note');
    const cardClone = strip(card.cloneNode(true));
    return {
      kind: card.classList.contains('attack') ? 'attack' : (card.classList.contains('defend') ? 'defend' : '?'),
      cardText: cardClone.innerText.replace(/\s+/g, ' ').trim(),
      handHTML: clone.innerHTML,
      noteText: note ? note.innerText : '',
      nOrd: ords.length, nCut: cutTiles.length, geo,
      marginTop: hand.style.marginTop,
    };
  });
  if (shot && r) { try { await page.locator('.verdict-card').first().screenshot({ path: shot }); } catch (e) { errs.push('写し：' + String(e.message).slice(0, 80)); } }
  await ctx.close();
  return { r, errs };
}

async function main() {
  const timer = setTimeout(() => { put('FAIL', '上限 9 分で切った'); done = true; flush(); process.exit(1); }, LIMIT_MS);
  if (!fs.existsSync(path.join(ROOT, 'old.html'))) { put('FAIL', 'old.html（前の版）が無い'); done = true; flush(); process.exit(1); }
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const found = { attack: 0, defend: 0, attackNoCut: 0, defendNoCut: 0 };
  const shotDone = { attack: false, defend: false };
  let compared = 0, diffs = 0;
  for (let seed = 1; seed <= 24; seed++) {
    if (found.attack >= 2 && found.defend >= 2 && seed > 12) break;
    const kindPeek = null;
    const NEW = await judgeOnce(browser, base, 'koushu-handan.html', seed, null);
    if (!NEW.r) { put('FAIL', '種 ' + seed + '：判定の札が出ない（誤り ' + NEW.errs.join(' ／ ') + '）'); continue; }
    const k = NEW.r.kind;
    let shot = null;
    if ((k === 'attack' || k === 'defend') && !shotDone[k] && NEW.r.nOrd === 1) {
      shot = path.join(ROOT, 'reports', 'w698-' + k + '-' + stamp + '.png');
      const again = await judgeOnce(browser, base, 'koushu-handan.html', seed, shot);
      shotDone[k] = !!again.r;
    }
    const OLD = await judgeOnce(browser, base, 'old.html', seed, null);
    const tag = '種 ' + seed + '（' + (k === 'attack' ? '攻め' : k === 'defend' ? '守り' : k) + '）';
    ok(NEW.errs.length === 0 && OLD.errs.length === 0, tag + '：頁の誤りが無い' + (NEW.errs.length ? '（' + NEW.errs.slice(0, 2).join(' ／ ') + '）' : ''));
    // (A)
    ok(NEW.r.nOrd === NEW.r.nCut && NEW.r.nOrd <= 1 && NEW.r.geo.every(g => g.inCut && g.text === '1' && !/1$/.test(g.tileText)), tag + '：(A) 切り候補の牌の上にだけ「1」（数字 ' + NEW.r.nOrd + '・切り候補 ' + NEW.r.nCut + '）');
    if (NEW.r.nOrd === 1) found[k]++; else if (k === 'attack') found.attackNoCut++; else found.defendNoCut++;
    // (B)
    NEW.r.geo.forEach(g => {
      ok(g.ordBottom <= g.tileTop + 0.5, tag + '：(B) 数字は牌の外の上（数字の下 ' + g.ordBottom.toFixed(1) + ' ≦ 牌の上 ' + g.tileTop.toFixed(1) + '）');
      ok(g.prevBottom === null || g.ordTop >= g.prevBottom - 0.5, tag + '：(B) 上の欄と重ならない（数字の上 ' + g.ordTop.toFixed(1) + '・上の欄の下 ' + (g.prevBottom === null ? '無し' : g.prevBottom.toFixed(1)) + '）');
      put('INFO', tag + '：数字の大きさ ' + g.w.toFixed(1) + 'x' + g.h.toFixed(1) + '・色 ' + g.color + '・牌の幅 ' + (g.tileRight - g.tileLeft).toFixed(1) + '・上のあき ' + NEW.r.marginTop);
    });
    if (true) ok(NEW.r.marginTop === '8px', tag + '：数字の無い時は上のあきが前と同じ 8px（' + NEW.r.marginTop + '）');
    // (C)
    if (!OLD.r) { put('FAIL', tag + '：前の版で判定の札が出ない'); continue; }
    compared++;
    const same = OLD.r.kind === k && OLD.r.cardText === NEW.r.cardText && OLD.r.handHTML === NEW.r.handHTML && OLD.r.noteText === NEW.r.noteText;
    if (!same) {
      diffs++;
      const at = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
      const where = OLD.r.kind !== k ? '攻守' : OLD.r.cardText !== NEW.r.cardText ? '札の字 @' + at(OLD.r.cardText, NEW.r.cardText) + '「' + OLD.r.cardText.slice(Math.max(0, at(OLD.r.cardText, NEW.r.cardText) - 20), at(OLD.r.cardText, NEW.r.cardText) + 30) + '」→「' + NEW.r.cardText.slice(Math.max(0, at(OLD.r.cardText, NEW.r.cardText) - 20), at(OLD.r.cardText, NEW.r.cardText) + 30) + '」' : OLD.r.handHTML !== NEW.r.handHTML ? '配牌の HTML @' + at(OLD.r.handHTML, NEW.r.handHTML) : '下の数字の欄';
      put('FAIL', tag + '：(C) 前の版と違う所がある：' + where);
    } else put('PASS', tag + '：(C) 攻守・判定の札の字・配牌の牌と印・下の数字の欄は前の版と同じ');
  }
  ok(found.attack >= 1, '攻めの手で「1」が出た手がある（' + found.attack + ' 手・切り候補の無い攻め ' + found.attackNoCut + '）');
  ok(found.defend >= 1, '守りの手で「1」が出た手がある（' + found.defend + ' 手・切り候補の無い守り ' + found.defendNoCut + '）');
  ok(shotDone.attack && shotDone.defend, '写し：攻め ' + shotDone.attack + '・守り ' + shotDone.defend);
  put('INFO', '前の版と比べた手 ' + compared + '・違った手 ' + diffs);
  await browser.close();
  clearTimeout(timer); done = true; flush(); server.close(); process.exit(fails ? 1 : 0);
}
main().catch(e => { put('FAIL', '落ちた：' + String(e && e.stack || e).slice(0, 300)); done = true; flush(); process.exit(1); });
