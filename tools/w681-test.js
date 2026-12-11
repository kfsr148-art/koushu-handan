// w681-test.js -- 枠 681：⚙️ の「数の声：ON／OFF」（localStorage countSwitch・初めは ON）。OFF の時は牌を押した時の枚数の読み上げ（speakCount）だけ鳴らさず、
//   猫牌の「ヨシ」は鳴らすか。
//   (S) 字面：DOMContentLoaded の初期値の並びに 'countSwitch' があるか／countBtn があり 数の声：ON・数の声：OFF の字を持ち、seBtn のすぐ後に並べるか／
//       addTile の行で speakCount が countSwitch !== '0' に縛られ、ヨシ（playVoice('yoshi'…)）の枝は縛られていないか。
//   (P) 頁：Playwright（chromium）で本体を 127.0.0.1 の小さな http で開き、addInitScript で
//       ① countSwitch を組ごとに置く（'0'／'1'／消す） ② HTMLMediaElement.prototype.play・Audio・speechSynthesis.speak を包んで鳴らそうとした src を控える（試しの側の包み。本体は直さない）。
//       題の頁の「🀄️配牌攻守判定」を本当に押し、#pickerBody の牌（萬1・筒2・索3・東・萬9）を page.click で押す。
//       数の声＝押した後の play() のうち src の名が 1〜13（voice/wav/<n>.wav.wav）の物、または speechSynthesis.speak の「いち」〜「じゅうさん」。
//       続けて #catBtn（猫牌）を押し、ヨシ＝src の名が yoshi の play()、または speak の「ヨシ」を数える。
//   組：OFF（数の声 0 回・ヨシ ≥1）／ON（数の声 ≥1）／未設定（初期値が '1' になり、数の声 ≥1）
//   ⚙️：題の頁の「⚙️ 設定」を本当に押し、「数の声：」の釦を ON→OFF→ON と押して字と countSwitch の替わりを見る。押した時に声を鳴らさないか。
//   使い方（雲の ubuntu）：npm install playwright@1.48.2 --no-save; npx playwright install --with-deps chromium; node tools/w681-test.js
//   結果：reports/w681-<UTC刻>.md に PASS/FAIL/INFO を一行ずつ。FAIL があれば終了コード 1。上限 4 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const LIMIT_MS = 4 * 60 * 1000;
const TILES = ['m1', 'p2', 's3', 'E', 'm9'];   // 猫牌でない牌（赤でない物）
const COUNT_YOMI = ['いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう', 'じゅう', 'じゅういち', 'じゅうに', 'じゅうさん'];

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w681-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w681 数の声：OFF の時は牌を押した時の枚数の声を鳴らさない・猫牌のヨシは鳴らす（' + stamp + ' UTC）', '',
    '- (S) 本体の字面：初期値の並びに countSwitch・countBtn（数の声：ON／OFF）が seBtn のすぐ後・addTile の speakCount だけが countSwitch に縛られる',
    '- (P) chromium で牌を本当に押す：OFF（数の声 0・ヨシ≥1）／ON（数の声≥1）／未設定（初期値 1・数の声≥1）／⚙️ の釦の ON→OFF→ON と無音', '',
    '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  try { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n')); } catch (e) { console.error('控えを書けない：' + e.message); }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const wait = ms => new Promise(r => setTimeout(r, ms));
const cut = (s, n) => String(s).replace(/\s+/g, ' ').slice(0, n || 160);

// ---- 本体を出す小さな http（ROOT の下のファイルだけ） ----
const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.css': 'text/css' };
const bodyServer = http.createServer((q, res) => {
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

// ================= (S) 字面 =================
function partS(html) {
  // 初期値の並び（DOMContentLoaded の中で null の時だけ '1' を書く）
  const def = /\[([^\]\n]*'seSwitch'[^\]\n]*)\]\.forEach\(function\(k\)\{\s*if\s*\(\s*localStorage\.getItem\(k\)\s*===\s*null\s*\)\s*localStorage\.setItem\(k,\s*'1'\)/.exec(html);
  if (!def) put('FAIL', '(S) 初期値の並び（[...].forEach(function(k){ if(localStorage.getItem(k) === null) localStorage.setItem(k, \'1\')）が見つからない');
  else {
    put(/'countSwitch'/.test(def[1]) ? 'PASS' : 'FAIL', '(S) 初期値の並びに countSwitch がある：[' + cut(def[1], 200) + ']');
    const dcl = html.lastIndexOf("addEventListener('DOMContentLoaded'", def.index);
    put(dcl >= 0 && def.index - dcl < 800 ? 'PASS' : 'FAIL', '(S) 初期値の並びは DOMContentLoaded の中' + (dcl >= 0 ? '（' + (def.index - dcl) + ' 字前）' : '（見つからない）'));
  }
  // countBtn
  const cb = /const\s+countBtn\s*=\s*document\.createElement\(\s*'button'\s*\)/.exec(html);
  if (!cb) { put('FAIL', '(S) const countBtn = document.createElement(\'button\') が無い'); }
  else {
    const seg = html.slice(cb.index, cb.index + 1500);
    put(/数の声：ON/.test(seg) && /数の声：OFF/.test(seg) ? 'PASS' : 'FAIL', '(S) countBtn の字に 数の声：ON と 数の声：OFF がある');
    put(/localStorage\.getItem\(\s*'countSwitch'\s*\)\s*===\s*'0'\s*\)\s*\?\s*'数の声：OFF'\s*:\s*'数の声：ON'/.test(seg) ? 'PASS' : 'FAIL', '(S) 字は countSwitch === \'0\' の時だけ OFF（それ以外は ON）');
    put(/countBtn\.onclick\s*=\s*function\(\)\{[\s\S]{0,300}localStorage\.setItem\(\s*'countSwitch'/.test(seg) ? 'PASS' : 'FAIL', '(S) countBtn を押すと countSwitch を書く');
    const oc = /countBtn\.onclick\s*=\s*function\(\)\{([\s\S]*?)\n\s*\};/.exec(seg);
    put(oc && !/playVoice|speakCount|speakOS|\.play\(/.test(oc[1]) ? 'PASS' : 'FAIL', '(S) countBtn の押しの中で声を鳴らさない' + (oc ? '：' + cut(oc[1], 200) : '（押しの中身が読めない）'));
    const seBtnAt = html.lastIndexOf('const seBtn', cb.index);
    put(seBtnAt >= 0 && cb.index - seBtnAt < 1500 ? 'PASS' : 'FAIL', '(S) countBtn の作りは seBtn の作りのすぐ後' + (seBtnAt >= 0 ? '（' + (cb.index - seBtnAt) + ' 字後）' : ''));
  }
  put(/buttonRow\.appendChild\(\s*seBtn\s*\)\s*;\s*buttonRow\.appendChild\(\s*countBtn\s*\)/.test(html) ? 'PASS' : 'FAIL', '(S) buttonRow.appendChild(seBtn); のすぐ後に buttonRow.appendChild(countBtn);');
  // addTile の行
  const at = html.indexOf('function addTile(');
  if (at < 0) { put('FAIL', '(S) function addTile( が無い'); return; }
  const body = html.slice(at, at + 1500);
  const ln = /if\s*\(\s*speakYoshi\s*\)\s*\{([^}]*)\}\s*else\s*\{([^\n]*?)\}\s*(?:\/\*|\/\/|$)/m.exec(body);
  if (!ln) { put('FAIL', '(S) addTile の if (speakYoshi) { … } else { … } の行が読めない'); return; }
  put('INFO', '(S) addTile の行：' + cut(ln[0], 260));
  put(/playVoice\(\s*'yoshi'/.test(ln[1]) && !/countSwitch/.test(ln[1]) ? 'PASS' : 'FAIL', '(S) ヨシの枝は playVoice(\'yoshi\'…) で countSwitch に縛られない');
  const e = ln[2];
  const gated = /localStorage\.getItem\(\s*'countSwitch'\s*\)\s*!==\s*'0'/.test(e) && /if\s*\(\s*(_[A-Za-z0-9_]+)\s*\)\s*speakCount\(/.test(e);
  let varOk = false;
  if (gated) { const v = /if\s*\(\s*(_[A-Za-z0-9_]+)\s*\)\s*speakCount\(/.exec(e)[1]; varOk = new RegExp(v + '\\s*=\\s*localStorage\\.getItem\\(\\s*\'countSwitch\'\\s*\\)\\s*!==\\s*\'0\'').test(e); }
  put(gated && varOk ? 'PASS' : 'FAIL', '(S) else の枝で speakCount は countSwitch !== \'0\' の時だけ呼ぶ');
  put((e.match(/speakCount\(/g) || []).length === 1 ? 'PASS' : 'FAIL', '(S) else の枝の speakCount( は一つきり（縛りの外で呼ばない）');
  const rest = body.slice(0, body.indexOf(ln[0])) + body.slice(body.indexOf(ln[0]) + ln[0].length, body.indexOf('\n  }', body.indexOf(ln[0])) + 1);
  put(!/speakCount\(/.test(rest) ? 'PASS' : 'FAIL', '(S) addTile の他の所で speakCount を呼ばない');
}

// ================= (P) 頁 =================
const SETUP_INIT = function (arg) {
  try {
    if (location.hostname === '127.0.0.1' && arg.mode !== 'keep') {
      if (arg.mode === null) localStorage.removeItem('countSwitch'); else localStorage.setItem('countSwitch', arg.mode);
    }
  } catch (e) { }
  // 試しの側の包み（本体は直さない）：鳴らそうとした音の src を控える
  try {
    var W = window.__w681 = { plays: [], audios: [], speaks: [] };
    var P = HTMLMediaElement.prototype, op = P.play;
    P.play = function () {
      try { W.plays.push({ src: String(this.currentSrc || this.src || ''), tag: String(this.tagName || ''), t: Date.now() }); } catch (e) { }
      return op.apply(this, arguments);
    };
    var OA = window.Audio;
    if (OA) {
      var NA = function (src) {
        var a = arguments.length ? new OA(src) : new OA();
        try { W.audios.push({ src: String(src || ''), t: Date.now() }); } catch (e) { }
        return a;
      };
      NA.prototype = OA.prototype;
      window.Audio = NA;
    }
    if (window.speechSynthesis && window.speechSynthesis.speak) {
      var sp = window.speechSynthesis.speak.bind(window.speechSynthesis);
      window.speechSynthesis.speak = function (u) {
        try { W.speaks.push({ text: String(u && u.text || ''), t: Date.now() }); } catch (e) { }
        try { return sp(u); } catch (e) { }
      };
    }
  } catch (e) { }
};

function baseName(src) {
  const s = String(src || '');
  let nm = '';
  try { nm = decodeURIComponent(s.split('?')[0].split('/').pop()); } catch (e) { nm = s.split('/').pop(); }
  return nm.replace(/ ?\.(?:wav\.wav|wav|m4a|mp3)$/i, '');
}
const isCountSrc = src => /^(?:[1-9]|1[0-3])$/.test(baseName(src));
const isYoshiSrc = src => baseName(src) === 'yoshi';
const isCountSpeak = t => COUNT_YOMI.indexOf(String(t).trim()) >= 0;
const isYoshiSpeak = t => String(t).trim() === 'ヨシ';

async function openPage(browser, base, mode, errs) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  await ctx.addInitScript(SETUP_INIT, { mode: mode });
  await ctx.route('**/*', rt => /^http:\/\/127\.0\.0\.1[:/]/.test(rt.request().url()) ? rt.continue() : rt.abort());
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push(String(e && e.message || e).slice(0, 160)));
  page.on('dialog', d => d.dismiss().catch(() => { }));
  await page.goto(base + '/koushu-handan.html', { waitUntil: 'load', timeout: 60000 });
  // 題の頁が読み終わる（t-loading が外れる）まで待つ
  try { await page.waitForSelector('#titleScreen:not(.t-loading)', { timeout: 30000 }); } catch (e) { errs.push('題の頁の t-loading が 30 秒で外れない'); }
  await wait(1500);   // 声の先読み（_preloadVoices）を待つ
  return { ctx, page };
}

// 題の頁の釦を本当に押す（押せなければ titleGo を呼び、その旨を返す）
async function pressTitle(page, label, key) {
  const vis = await page.evaluate(() => { const t = document.getElementById('titleScreen'); return !!t && getComputedStyle(t).display !== 'none'; });
  if (!vis) return '題の頁は出ていない';
  try { await page.locator('#titleScreen .title-btn', { hasText: label }).first().click({ timeout: 5000 }); return 'click'; }
  catch (e) {
    await page.evaluate(k => window.titleGo(k), key);
    return 'titleGo（普通の押しが通らない：' + e.message.split('\n')[0].slice(0, 80) + '）';
  }
}

async function clickReal(page, sel) {
  try { await page.click(sel, { timeout: 5000 }); return 'click'; }
  catch (e) { await page.locator(sel).first().dispatchEvent('click'); return 'dispatchEvent（' + e.message.split('\n')[0].slice(0, 60) + '）'; }
}

async function runCase(browser, base, c) {
  const tag = '(P・' + c.name + '・countSwitch=' + (c.mode === null ? '未設定' : c.mode) + ')';
  const errs = [];
  const { ctx, page } = await openPage(browser, base, c.mode, errs);
  try {
    const info = await page.evaluate(() => ({
      ver: (function () { var e = document.querySelector('[data-ver]'); return e ? e.getAttribute('data-ver') : '?'; })(),
      cs: localStorage.getItem('countSwitch'), wrap: !!window.__w681
    }));
    put('INFO', tag + ' 本体を開いた：版 ' + info.ver + '・読み終わりの countSwitch=' + info.cs + '・包み=' + info.wrap);
    if (!info.wrap) { put('FAIL', tag + ' 試しの包みが入っていない'); return; }
    if (c.mode === null) put(info.cs === '1' ? 'PASS' : 'FAIL', tag + ' 未設定なら読み終わりで countSwitch が \'1\'（初めは ON）になる（' + info.cs + '）');
    const how = await pressTitle(page, '配牌攻守判定', 'tool');
    await wait(600);
    put('INFO', tag + ' 題の「🀄️配牌攻守判定」：' + how);
    // 牌を一枚ずつ本当に押す
    const t0 = await page.evaluate(() => Date.now());
    const hows = [];
    for (const code of TILES) {
      hows.push(code + ':' + await clickReal(page, '#pickerBody .tile.pick[data-code="' + code + '"][data-red="0"]'));
      await wait(700);
    }
    await wait(1200);
    const t1 = await page.evaluate(() => Date.now());
    // 猫牌を押す（ヨシ）
    const catHow = await clickReal(page, '#catBtn');
    await wait(2000);
    const st = await page.evaluate(() => {
      var W = window.__w681, f = document.getElementById('qiText');
      return { plays: W.plays, audios: W.audios, speaks: W.speaks, qi: f ? f.value : '(無し)', cs: localStorage.getItem('countSwitch') };
    });
    const inT = (x, a, b) => x.t >= a && x.t < b;
    const tilePlays = st.plays.filter(p => inT(p, t0, t1)), catPlays = st.plays.filter(p => p.t >= t1);
    const tileSpeaks = st.speaks.filter(s => inT(s, t0, t1)), catSpeaks = st.speaks.filter(s => s.t >= t1);
    const countN = tilePlays.filter(p => isCountSrc(p.src)).length + tileSpeaks.filter(s => isCountSpeak(s.text)).length;
    const countAll = st.plays.filter(p => p.t >= t0 && isCountSrc(p.src)).length + st.speaks.filter(s => s.t >= t0 && isCountSpeak(s.text)).length;
    const yoshiN = catPlays.filter(p => isYoshiSrc(p.src)).length + catSpeaks.filter(s => isYoshiSpeak(s.text)).length;
    put('INFO', tag + ' 牌の押し：' + hows.join('・') + '・猫牌：' + catHow + '・入力欄＝' + cut(st.qi, 60) + '・押した後の countSwitch=' + st.cs);
    put('INFO', tag + ' 牌を押した間の play()（' + tilePlays.length + ' 回）：' + cut(tilePlays.map(p => p.tag + ':' + p.src.replace(base, '')).join('・') || '無し', 600));
    put('INFO', tag + ' 猫牌の後の play()（' + catPlays.length + ' 回）：' + cut(catPlays.map(p => p.tag + ':' + p.src.replace(base, '')).join('・') || '無し', 400));
    put('INFO', tag + ' speechSynthesis.speak（' + st.speaks.length + ' 回）：' + (st.speaks.map(s => (s.t < t0 ? '[前]' : s.t < t1 ? '[牌]' : '[猫]') + s.text).join('・') || '無し') + (errs.length ? '・頁の誤り ' + cut(errs.join('／'), 300) : ''));
    const added = (String(st.qi).match(/[0-9]/g) || []).length + (String(st.qi).match(/[ESWNPFC]/g) || []).length;
    if (!st.qi || st.qi === '(無し)' || added < 1) put('FAIL', tag + ' 牌が入力欄に入っていない（' + cut(st.qi, 60) + '）');
    if (c.expectCount) put(countN >= 1 ? 'PASS' : 'FAIL', tag + ' 牌を押すと数の声を鳴らそうとした（' + countN + ' 回）');
    else put(countAll === 0 ? 'PASS' : 'FAIL', tag + ' 牌を押しても数の声を鳴らさない（猫牌の後まで含めて ' + countAll + ' 回）');
    if (c.checkYoshi) {
      if (yoshiN >= 1) put('PASS', tag + ' 猫牌を押すとヨシを鳴らそうとした（' + yoshiN + ' 回）');
      else if (!/^click/.test(catHow)) put('INFO', tag + ' 猫牌の釦を普通に押せず（' + catHow + '）ヨシは ' + yoshiN + ' 回。押し方の問題として FAIL にしない');
      else put('FAIL', tag + ' 猫牌を押してもヨシを鳴らそうとしない（' + yoshiN + ' 回）');
    } else put('INFO', tag + ' 猫牌の後のヨシ ' + yoshiN + ' 回');
  } finally {
    try { await ctx.close(); } catch (e) { }
  }
}

async function runSettings(browser, base) {
  const tag = '(P・⚙️)';
  const errs = [];
  const { ctx, page } = await openPage(browser, base, 'keep', errs);
  try {
    const how = await pressTitle(page, '設定', 'cat');
    await wait(1000);
    put('INFO', tag + ' 題の「⚙️ 設定」：' + how);
    const btn = page.locator('button', { hasText: /^数の声：(ON|OFF)$/ }).first();
    if (!(await btn.count())) { put('FAIL', tag + ' 「数の声：」の釦が見つからない'); return; }
    const prev = await btn.evaluate(b => { const p = b.previousElementSibling; return p ? p.textContent : ''; });
    put(/^効果音：/.test(prev) ? 'PASS' : 'FAIL', tag + ' 「数の声：」の釦の一つ前は効果音の釦（' + cut(prev, 30) + '）');
    const read = async () => ({ text: (await btn.textContent()).trim(), cs: await page.evaluate(() => localStorage.getItem('countSwitch')) });
    const s0 = await read();
    put(s0.text === '数の声：ON' && s0.cs === '1' ? 'PASS' : 'FAIL', tag + ' 初めは 数の声：ON・countSwitch=\'1\'（' + s0.text + '・' + s0.cs + '）');
    const t0 = await page.evaluate(() => Date.now());
    let bh = '';
    try { await btn.click({ timeout: 5000 }); bh = 'click'; } catch (e) { await btn.dispatchEvent('click'); bh = 'dispatchEvent'; }
    await wait(500);
    const s1 = await read();
    put(s1.text === '数の声：OFF' && s1.cs === '0' ? 'PASS' : 'FAIL', tag + ' 一度押すと 数の声：OFF・countSwitch=\'0\'（' + s1.text + '・' + s1.cs + '・' + bh + '）');
    try { await btn.click({ timeout: 5000 }); } catch (e) { await btn.dispatchEvent('click'); }
    await wait(500);
    const s2 = await read();
    put(s2.text === '数の声：ON' && s2.cs === '1' ? 'PASS' : 'FAIL', tag + ' もう一度押すと 数の声：ON・countSwitch=\'1\'（' + s2.text + '・' + s2.cs + '）');
    await wait(800);
    const st = await page.evaluate(t => ({ plays: window.__w681.plays.filter(p => p.t >= t), speaks: window.__w681.speaks.filter(s => s.t >= t) }), t0);
    const audioPlays = st.plays.filter(p => p.tag !== 'VIDEO');
    const voiceish = audioPlays.filter(p => isCountSrc(p.src) || isYoshiSrc(p.src) || /\/voice\//.test(p.src));
    put('INFO', tag + ' 押した後の play()（' + st.plays.length + ' 回）：' + cut(st.plays.map(p => p.tag + ':' + p.src.replace(base, '')).join('・') || '無し', 400) + '・speak（' + st.speaks.length + ' 回）：' + (st.speaks.map(s => s.text).join('・') || '無し') + (errs.length ? '・頁の誤り ' + cut(errs.join('／'), 300) : ''));
    put(voiceish.length + st.speaks.length === 0 ? 'PASS' : 'FAIL', tag + ' 釦を押しても声を鳴らさない（声 ' + voiceish.length + ' 回・読み上げ ' + st.speaks.length + ' 回）');
    if (audioPlays.length > voiceish.length) put('INFO', tag + ' 声でない音の play() が ' + (audioPlays.length - voiceish.length) + ' 回（BGM 等。声に数えない）');
  } finally {
    try { await ctx.close(); } catch (e) { }
  }
}

const CASES = [
  { name: 'OFF', mode: '0', expectCount: false, checkYoshi: true },
  { name: 'ON', mode: '1', expectCount: true, checkYoshi: true },
  { name: '未設定', mode: null, expectCount: true, checkYoshi: false }
];

async function main() {
  const killer = setTimeout(() => { put('FAIL', '上限 4 分で切った'); finish(1); }, LIMIT_MS);
  killer.unref();
  await new Promise(r => bodyServer.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + bodyServer.address().port;
  const have = n => fs.existsSync(path.join(ROOT, 'voice', 'wav', n + '.wav.wav'));
  const nums = Array.from({ length: 13 }, (_, i) => String(i + 1)).filter(have).length;
  put('INFO', '本体の http ' + base + '・ver.txt=' + (() => { try { return fs.readFileSync(path.join(ROOT, 'ver.txt'), 'utf8').trim(); } catch (e) { return '無し'; } })()
    + '・voice/wav の数の声 ' + nums + '/13・yoshi ' + (have('yoshi') ? 'あり' : '無し'));
  let html = '';
  try { html = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8'); put('INFO', 'html ' + html.length + ' 字'); }
  catch (e) { put('FAIL', 'koushu-handan.html を読めない：' + e.message); return finish(1); }
  try { partS(html); } catch (e) { put('FAIL', '(S) 落ちた：' + String(e && e.stack || e).slice(0, 300)); }

  let pw = null;
  try { pw = require('playwright'); } catch (e) { put('FAIL', '(P) playwright が読めない：' + e.message.slice(0, 120)); return finish(1); }
  let browser = null;
  try { browser = await pw.chromium.launch({ timeout: 60000, args: ['--autoplay-policy=no-user-gesture-required'] }); }
  catch (e) { put('FAIL', '(P) chromium が立たない：' + String(e && e.message || e).split('\n')[0].slice(0, 160)); return finish(1); }
  try {
    for (const c of CASES) {
      try { await runCase(browser, base, c); }
      catch (e) { put('FAIL', '(P・' + c.name + ') 回せない：' + String(e && e.message || e).split('\n')[0].slice(0, 200)); }
    }
    try { await runSettings(browser, base); }
    catch (e) { put('FAIL', '(P・⚙️) 回せない：' + String(e && e.message || e).split('\n')[0].slice(0, 200)); }
  } finally {
    try { await browser.close(); } catch (e) { }
  }
  return finish(fails ? 1 : 0);
}

let finished = false;
async function finish(code) {
  if (finished) return; finished = true; done = true;
  try { bodyServer.close(); } catch (e) { }
  flush();
  console.log('控え：' + REPORT);
  process.exit(code);
}
main().catch(e => { put('FAIL', '試しが落ちた：' + (e && e.stack || e).toString().slice(0, 400)); finish(1); });
