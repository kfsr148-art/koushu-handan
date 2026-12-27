#!/usr/bin/env node
// tooshi-test.js -- 枠 1074：配牌攻守判定を、最初から最後まで通しで動かして確かめる係（公開の版を本物の押しで辿る）。
//   置き場（窓が入れる時）：tools/tooshi-test.js。雲（.github/workflows/tooshi.yml）だけで回す。VAIO の手元では回さない。
//   今ある確かめ（check.js ⑦・adv-check.js・post-publish-test.js・w700・w703 など）で通しになっていない所だけを辿る：
//     (1) kantei  … タイトルの釦 → 牌を 13 枚、盤から一枚ずつ押す → 判定する → 声が鳴る（play が呼ばれ、声の取り寄せが 404 でない）
//                   → 人格七人を順に押す → 方言を順に押す → トップでタイトルへ戻る
//     (2) mihari  … タイトルの釦 → 見張り台 → 攻を押す → 答えが出る → 次の配牌 → ✕ でタイトルへ戻る
//     (3) tori    … タイトルの釦 → 一索の鳥 → 易しいで始める → 幕（捕まえた／逃げられた）まで待つ → やめる・✕ でタイトルへ戻る
//     (4) settei  … タイトルの釦 → ⚙️ 設定 → 効果音を入り切り → 閉じる → 開き直し（頁の読み直し）→ 入り切りが残っている → 元へ戻す
//   現場猫事件の始めから幕切れまでは adv-check.js（即死罠・時間切れの二つの幕）が今もボタンの字で辿っているので作り直さない（tooshi.yml が公開の写しに当てる）。
//   ＊読むだけ。本体には触らない（作法14）。公開の本体を取ってきて、頁の取り寄せをその写しで返す。他の公開の物（絵・声）は本物の公開から取る。
//     公開の家（kfsr148-art.github.io）の外への取り寄せは全部断る（ntfy・gist などへは出ない）。window に口を生やさない（作法15）。
//   ＊作り値：TOOSHI_BREAK＝judge／watch／setting で、取ってきた写しをわざと壊す（通しが落ちるのを見る試し・本物の公開には何もしない）。
//             TOOSHI_ONLY＝kantei,mihari などで辿る物を絞る。TOOSHI_LOCAL＝公開の代わりに読む本体の道。
//   ＊落ちた所は、押した順（steps）と写し（png）を reports/tooshi/ に残す。
//   ＊終了コード：0＝通った／10＝通しに落ちた／20＝試しの道具の側が動かなかった（公開の物が取れない・ブラウザが立たない）。
//   使い方：node tools/tooshi-test.js [公開の頁の根（既定 https://kfsr148-art.github.io/koushu-handan）]
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BASE = (process.argv[2] || 'https://kfsr148-art.github.io/koushu-handan').replace(/\/+$/, '');
const PAGE = BASE + '/koushu-handan.html';
const HOST = new URL(BASE).host;
const OUT = path.join(ROOT, 'reports', 'tooshi');
const BREAK = process.env.TOOSHI_BREAK || '';
const ONLY = (process.env.TOOSHI_ONLY || 'kantei,mihari,tori,settei').split(',').filter(Boolean);
const LIMIT_MS = 12 * 60 * 1000;
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const TAG = BREAK ? 'break-' + BREAK + '-' : '';
const REPORT = path.join(OUT, 'tooshi-' + TAG + stamp + '.md');
const T0 = Date.now();
fs.mkdirSync(OUT, { recursive: true });

const lines = [];
const flows = [];
let fails = 0, infra = 0, done = false, ver = '?';
function flush() {
  const head = ['# 通しの確かめ（枠 1074・' + stamp + ' UTC）', '',
    '- 版：v' + ver + (BREAK ? '（わざと壊した写し：' + BREAK + '）' : '（公開の版）'),
    '- 結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'),
    '- 掛かった分：' + Math.round((Date.now() - T0) / 1000) + ' 秒（Claude の使用量は 0。雲の分だけ）', '',
    '| 通し | 結果 | 秒 | 押した数 |', '|---|---|---|---|']
    .concat(flows.map(f => '| ' + f.name + ' | ' + (f.ok ? 'PASS' : 'FAIL') + ' | ' + Math.round(f.ms / 1000) + ' | ' + f.steps.length + ' |'));
  try { fs.writeFileSync(REPORT, head.concat(['', '```'], lines, ['```', '']).join('\n')); } catch (e) { }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const wait = ms => new Promise(r => setTimeout(r, ms));
function finish(code) {
  done = true; flush();
  const res = { kind: code === 0 ? 'ok' : (code === 10 ? 'fail' : 'infra'), ver, brk: BREAK || null, at: new Date().toISOString(),
    sec: Math.round((Date.now() - T0) / 1000), flows: flows.map(f => ({ name: f.name, ok: f.ok, sec: Math.round(f.ms / 1000), bad: f.bad.slice(0, 6) })) };
  try { fs.writeFileSync(path.join(OUT, BREAK ? 'break-result.json' : 'last-result.json'), JSON.stringify(res, null, 1)); } catch (e) { }
  process.exit(code);
}

// 写しをわざと壊す（本物の公開には何もしない）。当たらなければ道具の側の不調として 20 で返す（壊したつもりで素の物を試さないため）。
function breakCopy(src, kind) {
  const R = {
    judge: [/id="judgeBtn"/, 'id="judgeBtn" disabled style="pointer-events:none"'],
    watch: [/window\.watchAnswer = function\(/, 'window.watchAnswer = function(){ throw new Error("tooshi-break"); }; window.__tooshiOld = function('],
    setting: [/localStorage\.setItem\('seSwitch', now \? '0' : '1'\);/, '/* tooshi-break */'],
  }[kind];
  if (!R) return null;
  if (!R[0].test(src)) return null;
  return src.replace(R[0], () => R[1]);
}

// 頁の側の包み（試しの側。本体は直さない）。声は鳴らさずに、鳴らそうとした src だけ控える。外へ出る口は偽にする。
const INIT = () => {
  let a = 1074;
  Math.random = function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const W = (window.__tooshiRec = { plays: [] });
  const P = HTMLMediaElement.prototype;
  P.play = function () { try { W.plays.push({ src: String(this.currentSrc || this.src || ''), t: Date.now() }); } catch (e) { } return Promise.resolve(); };
  try { window.speechSynthesis && (window.speechSynthesis.speak = function (u) { W.plays.push({ src: 'os:' + (u && u.text || ''), t: Date.now() }); }); } catch (e) { }
  window.open = function () { return null; };
  try { Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.resolve(), readText: () => Promise.resolve('') }, configurable: true }); } catch (e) { }
};

async function main() {
  const killer = setTimeout(() => { put('FAIL', '上限 12 分で切った'); finish(10); }, LIMIT_MS);
  let src = '';
  try {
    if (process.env.TOOSHI_LOCAL) src = fs.readFileSync(process.env.TOOSHI_LOCAL, 'utf8');
    else { const r = await fetch(PAGE + '?_=' + Date.now(), { headers: { 'Cache-Control': 'no-cache' } }); if (!r.ok) throw new Error('HTTP ' + r.status); src = await r.text(); }
  } catch (e) { put('INFRA', '公開の本体が取れない：' + String(e.message).slice(0, 120)); return finish(20); }
  ver = (/data-ver="([0-9]+)"/.exec(src) || [])[1] || '?';
  if (BREAK) {
    const b = breakCopy(src, BREAK);
    if (!b) { put('INFRA', '壊す所が写しに見つからない（' + BREAK + '）'); return finish(20); }
    src = b; put('INFO', '写しをわざと壊した：' + BREAK);
  }
  let chromium;
  try { ({ chromium } = require('playwright')); } catch (e) { put('INFRA', 'playwright が無い'); return finish(20); }
  // 枠 1134：Playwright の同梱 Chromium は m4a（AAC）を解けず、声の取り寄せが .wav.wav の控えへ落ちて 404 になる。AAC を解ける Google Chrome を先に使う
  const browser = await chromium.launch({ channel: 'chrome' }).catch(e => { put('INFO', 'Google Chrome が立たないので同梱の Chromium で回す（m4a が解けず声の 404 が出うる）'); return chromium.launch().catch(e2 => null); });
  if (!browser) { put('INFRA', 'ブラウザが立たない'); return finish(20); }

  async function openPage() {
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
    await ctx.addInitScript(INIT);
    const rec = { errs: [], bad: [], cut: {} };
    await ctx.route('**/*', rt => {
      const u = rt.request().url();
      let h = ''; try { h = new URL(u).host; } catch (e) { }
      if (u.split('?')[0] === PAGE) return rt.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: src });
      if (h === HOST || /^(data|blob):/.test(u)) return rt.continue();
      rec.cut[h] = (rec.cut[h] || 0) + 1; return rt.abort();
    });
    const page = await ctx.newPage();
    page.on('pageerror', e => rec.errs.push(String(e && e.message || e).slice(0, 160)));
    page.on('dialog', d => d.dismiss().catch(() => { }));
    page.on('response', r => { try { if (r.status() >= 400 && new URL(r.url()).host === HOST) rec.bad.push(r.status() + ' ' + r.url().replace(BASE, '').split('?')[0]); } catch (e) { } });
    return { ctx, page, rec };
  }
  async function toTitle(page) {
    await page.goto(PAGE, { waitUntil: 'load', timeout: 90000 });
    await page.waitForSelector('#titleScreen:not(.t-loading)', { timeout: 60000 });
    await wait(500);
  }
  const titleShown = page => page.evaluate(() => { const t = document.getElementById('titleScreen'); return !!t && getComputedStyle(t).display !== 'none' && t.getBoundingClientRect().height > 0; });
  // 落ちの字：一行目と、呼びの控え（call log）の終わりの 4 行（なぜ押せなかったかが出る所）。v1652 の雲では 200 字で切れて訳が見えなかった。
  const errText = e => { const ls = String(e && e.message || e).split('\n').map(s => s.trim()).filter(Boolean); return [ls[0]].concat(ls.slice(1).filter(l => !/locator resolved to/.test(l)).slice(-4)).join(' / ').slice(0, 500); };
  // 本物の押し。v1652 の雲で、牌 m3 と「攻」は押せていた（写しに一枚目・答えが出ていた）のに page.click が 5 秒で時間切れになった。
  //   押した後の待ち（noWaitAfter）を外し、待ちを 15 秒にする。それでも時間切れなら、押した後の様子（effect）が出ていれば通ったとみなし INFO に残す。様子が出ていなければ落ち。
  async function press(page, target, effect, label) {
    const loc = typeof target === 'string' ? page.locator(target).first() : target;
    try { await loc.click({ timeout: 15000, noWaitAfter: true }); return; }
    catch (e) {
      if (effect) { await wait(300); if (await effect().catch(() => false)) { put('INFO', label + '：押しは効いたが返りが時間切れ（' + errText(e).slice(0, 160) + '）'); return; } }
      throw e;
    }
  }

  // 一つの通し。押した順を steps に積み、落ちたらその場の写しを撮って先へ進まない（同じ通しの残りは押さない）。
  async function flow(name, body) {
    if (ONLY.indexOf(name) < 0) return;
    const f = { name, ok: true, ms: 0, steps: [], bad: [] }; flows.push(f);
    const t = Date.now();
    let P;
    try {
      P = await openPage();
      const step = async (what, fn) => { f.steps.push(what); return fn(); };
      const need = (c, msg) => { if (!c) { const e = new Error(msg); e.need = true; throw e; } };
      await step('公開の頁を開いてタイトルを待つ', () => toTitle(P.page));
      await body(P.page, step, need, P.rec);
      need(P.rec.errs.length === 0, '頁の誤り：' + P.rec.errs.slice(0, 3).join(' ／ '));
    } catch (e) {
      f.ok = false; f.bad.push(errText(e));
      // 頁が開かない・タイトルが出ない所で止まったのは、本体より取り寄せの側の不調のことが多い。落ちに数えず 20 へ回す（post-publish と同じ分け方）
      if (f.steps.length <= 1 && !e.need) { infra++; put('INFRA', name + '：' + f.bad[0]); }
      else put('FAIL', name + '：' + f.bad[0] + '（押した順：' + f.steps.join(' → ') + '）');
      if (P) { try { const png = path.join(OUT, 'tooshi-' + TAG + stamp + '-' + name + '.png'); await P.page.screenshot({ path: png }); put('INFO', name + '：写し ' + path.relative(ROOT, png).replace(/\\/g, '/')); } catch (x) { } }
    }
    if (P) {
      const cut = Object.keys(P.rec.cut); if (cut.length) put('INFO', name + '：外への取り寄せを断った ' + cut.map(h => h + '×' + P.rec.cut[h]).join('・'));
      if (P.rec.bad.length) put('INFO', name + '：公開の家で 400 以上 ' + P.rec.bad.slice(0, 6).join('・'));
      try { await P.ctx.close(); } catch (e) { }
    }
    f.ms = Date.now() - t;
    if (f.ok) put('PASS', name + '（' + Math.round(f.ms / 1000) + ' 秒・' + f.steps.length + ' 手）');
  }

  // (1) 判定の通し
  await flow('kantei', async (page, step, need, rec) => {
    await step('タイトルの「配牌攻守判定」を押す', () => page.click('[onclick*="titleGo(\'tool\')"]', { timeout: 10000 }));
    await step('盤が出るのを待つ', () => page.waitForSelector('#judgeBtn:visible', { timeout: 15000 }));
    if (await page.locator('#clearBtn:visible').count()) await step('クリアを押す', () => page.click('#clearBtn'));
    const HAND = ['m3', 'm4', 'm5', 'm5', 'p2', 'p3', 'p6', 'p7', 's1', 's1', 's8', 's9', 'C'];
    const handN = () => page.evaluate(() => document.querySelectorAll('#hand .tile').length);
    for (const c of HAND) {
      const n0 = await handN();
      // 赤五も data-code="m5" なので data-red="0" で並の牌に絞る
      await step('盤の牌 ' + c + ' を押す', () => press(page, '#pickerBody .tile.pick[data-code="' + c + '"][data-red="0"]', async () => (await handN()) > n0, 'kantei：牌 ' + c));
    }
    need((await handN()) === 13, '盤から押した牌が 13 枚にならない（' + (await handN()) + ' 枚）');
    const t0 = await page.evaluate(() => Date.now());
    await step('判定するを押す', () => press(page, '#judgeBtn', async () => (await page.locator('.verdict-card').count()) > 0, 'kantei：判定する'));
    await step('判定の札を待つ', () => page.waitForSelector('.verdict-card', { timeout: 15000 }).catch(() => null));
    need(await page.locator('.verdict-card').count(), '判定の札が出ない');
    const card = await page.evaluate(() => (document.querySelector('.verdict-card').innerText || '').replace(/\s+/g, ' ').trim());
    need(card.length >= 30, '判定の札の字が短すぎる（' + card.length + '字）');
    await wait(2500);
    const plays = await page.evaluate(t0 => window.__tooshiRec.plays.filter(p => p.t >= t0).map(p => p.src.slice(0, 120)), t0);
    put('INFO', 'kantei：判定の後の play ' + plays.length + ' 回：' + plays.slice(0, 4).map(s => s.replace(BASE, '')).join('・'));
    need(plays.length >= 1, '判定の後に声が一つも鳴らない');
    const audio404 = rec.bad.filter(b => /\.(m4a|wav|mp3)$/.test(b));
    need(audio404.length === 0, '声の取り寄せが落ちた：' + audio404.slice(0, 3).join('・'));
    const TONES = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei'];
    const said = {};
    for (const tn of TONES) {
      await step('人格 ' + tn + ' を押す', () => press(page, '.tone-row [data-tone="' + tn + '"]:visible', null, 'kantei：人格 ' + tn));
      await wait(350);
      said[tn] = await page.evaluate(() => { const e = document.querySelector('.scene-line'); return e ? e.innerText.trim() : ''; });
    }
    const kinds = new Set(Object.values(said).filter(Boolean));
    put('INFO', 'kantei：人格七人の字 ' + kinds.size + ' 通り');
    need(kinds.size >= 2, '人格を替えても助言の字が変わらない（' + kinds.size + ' 通り）');
    const nd = await page.locator('.dialect-row .dialect-btn:visible').count();
    need(nd >= 2, '方言の釦が見えない（' + nd + '）');
    for (let i = 0; i < nd; i++) { await step('方言 ' + (i + 1) + ' 番目を押す', () => press(page, page.locator('.dialect-row .dialect-btn:visible').nth(i), null, 'kantei：方言 ' + (i + 1))); await wait(250); }
    // 横持ちの判定の後は盤面（.panel）ごと畳まれ、トップは見えない（本体 1156 行 body.judged .panel { display: none; }・決めた作り）。
    //   人と同じく、判定の札の末尾の「配牌攻守判定」（.next-hand-row .nh-btn → nextDeal）で盤面を戻してからトップを押す。
    if (!(await page.locator('#topBtn:visible').count())) {
      await step('判定の札の「配牌攻守判定」を押して盤面へ戻る', () => press(page, '.next-hand-row .nh-btn:visible', async () => (await page.locator('#topBtn:visible').count()) > 0, 'kantei：配牌攻守判定'));
      await page.waitForSelector('#topBtn:visible', { timeout: 10000 }).catch(() => null);
      need(await page.locator('#topBtn:visible').count(), '判定の後に「配牌攻守判定」を押しても盤面（トップ）が戻らない');
    }
    await step('トップを押す', () => press(page, '#topBtn', () => titleShown(page), 'kantei：トップ'));
    await wait(600);
    need(await titleShown(page), 'トップを押してもタイトルへ戻らない');
  });

  // (2) 見張り台の通し
  await flow('mihari', async (page, step, need) => {
    await step('タイトルの「船長の見張り台」を押す', () => page.click('[onclick*="titleGo(\'watch\')"]', { timeout: 10000 }));
    await step('見張り台を待つ', () => page.waitForSelector('#watchOverlay.show', { timeout: 15000 }));
    if (await page.locator('#watchGuideOverlay:visible').count()) await step('見かたを閉じる', () => page.evaluate(() => window.watchGuideClose()));
    const h0 = await page.evaluate(() => document.getElementById('watchHand').innerHTML);
    need(h0.length > 50, '見張り台に配牌が出ない');
    const answered = () => page.evaluate(() => { const n = document.getElementById('watchNext'); return !!n && getComputedStyle(n).display !== 'none'; });
    await step('攻を押す', () => press(page, '#watchAtk', answered, 'mihari：攻'));
    await wait(800);
    const msg = await page.evaluate(() => (document.getElementById('watchMsg').innerText || '').trim());
    need(msg.length > 0 || await page.locator('#watchNext:visible').count(), '攻を押しても答えが出ない');
    if (await page.locator('#watchNext:visible').count()) {
      await step('次の配牌を押す', () => press(page, '#watchNext', async () => (await page.evaluate(() => document.getElementById('watchHand').innerHTML)) !== h0, 'mihari：次の配牌'));
      await wait(600);
      const h1 = await page.evaluate(() => document.getElementById('watchHand').innerHTML);
      need(h1 !== h0, '次の配牌を押しても配牌が変わらない');
    }
    await step('✕ を押す', () => press(page, '#watchOverlay [onclick*="watchClose"]:visible', () => titleShown(page), 'mihari：✕'));
    await wait(600);
    need(await titleShown(page), '見張り台を閉じてもタイトルへ戻らない');
  });

  // (3) 一索の鳥の通し（幕まで待つ。捕まえても逃げられても良い）
  await flow('tori', async (page, step, need) => {
    await step('タイトルの「一索の鳥」を押す', () => page.click('[onclick*="titleGo(\'tori\')"]', { timeout: 10000 }));
    await step('易しいで始める', () => page.click('[onclick*="toriStart(\'easy\')"]:visible', { timeout: 15000 }));
    await step('幕を待つ（最大 120 秒）', () => page.waitForFunction(() => /捕まえた|逃げられた/.test((document.getElementById('toriPanel') || {}).innerText || ''), null, { timeout: 120000 }).catch(() => null));
    const end = await page.evaluate(() => ((document.querySelector('#toriPanel h2') || {}).innerText || '').trim());
    need(/捕まえた|逃げられた/.test(end), '一索の鳥が幕まで行かない');
    put('INFO', 'tori：幕「' + end + '」');
    const quit = page.locator('#toriPanel .tori-btn:visible', { hasText: 'やめる' });
    if (await quit.count()) await step('やめるを押す', () => quit.first().click({ timeout: 5000 }));
    else await step('✕ を押す', () => page.click('.tori-close:visible', { timeout: 5000 }));
    await wait(600);
    need(await titleShown(page), '一索の鳥を抜けてもタイトルへ戻らない');
  });

  // (4) 設定を入り切りして開き直す通し
  await flow('settei', async (page, step, need) => {
    const SE = /^効果音：(ON|OFF)$/;
    const label = () => page.evaluate(() => { const b = Array.from(document.querySelectorAll('#catRoomOverlay button')).find(x => /^効果音：(ON|OFF)$/.test(x.textContent.trim())); return b ? b.textContent.trim() : ''; });
    // 枠 706 から効果音の釦は「音 ▾」の組の中（組を開くまで頁に無い）。開き直すと組は閉じているので、毎回「音 ▾」を押して開く。
    const openSet = async () => {
      await step('タイトルの「⚙️ 設定」を押す', () => page.click('[onclick*="titleGo(\'cat\')"]', { timeout: 10000 }));
      await step('設定を待つ', () => page.waitForSelector('#catRoomOverlay', { state: 'visible', timeout: 15000 }));
      if (!SE.test(await label())) await step('「音 ▾」を押して組を開く', () => press(page, page.locator('#catRoomOverlay .cat-group-btn', { hasText: /^音 / }), async () => SE.test(await label()), 'settei：音 ▾'));
    };
    await openSet();
    const a = await label(); need(SE.test(a), '設定に効果音の釦が無い');
    await step('「' + a + '」を押す', () => page.locator('#catRoomOverlay button', { hasText: a }).first().click({ timeout: 5000 }));
    const b = await label(); need(b && b !== a, '効果音を押しても字が変わらない（' + a + '→' + b + '）');
    await step('✕ 閉じるを押す', () => page.locator('#catRoomOverlay button', { hasText: '✕ 閉じる' }).first().click({ timeout: 5000 }));
    await wait(500); need(await titleShown(page), '設定を閉じてもタイトルへ戻らない');
    await step('頁を読み直す', () => toTitle(page));
    await openSet();
    const c = await label(); need(c === b, '開き直すと効果音の入り切りが残っていない（' + b + ' のはずが ' + c + '）');
    await step('「' + c + '」を押して元へ戻す', () => page.locator('#catRoomOverlay button', { hasText: c }).first().click({ timeout: 5000 }));
    need(await label() === a, '元へ戻らない');
    await step('✕ 閉じるを押す', () => page.locator('#catRoomOverlay button', { hasText: '✕ 閉じる' }).first().click({ timeout: 5000 }));
  });

  await browser.close().catch(() => { });
  clearTimeout(killer);
  put('INFO', '一回に掛かった分：' + Math.round((Date.now() - T0) / 1000) + ' 秒（通しごと：' + flows.map(f => f.name + ' ' + Math.round(f.ms / 1000)).join('・') + '）');
  finish(fails ? 10 : (infra ? 20 : 0));
}
main().catch(e => { put('INFRA', '道具が落ちた：' + String(e && e.stack || e).slice(0, 300)); finish(20); });
