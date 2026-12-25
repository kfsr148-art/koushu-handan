#!/usr/bin/env node
/* 枠 577：設定の「審判の重み」の写し（読むだけ・写しに probe・作法14）。
   決まった局（advice-common の khFixed の 0〜2）を、重みの形ごとに判定して判定カードを撮る（844x390）。
   形：全員5（今の判定）／全員0（猫の気まぐれ）／一人だけ（線を引けた6人：執事・軍師・現場猫・枝豆・紳士・大元）／一人だけ（線を引けない例：ずんだ）。
   出し先：reports/w577-shots/<形>-<局>.png と、標準出力の表（判定の字・真ん中の絵・下の字・一言）。本体には触らない。 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const common = require(path.join(ROOT, 'tools', 'advice-common.js'));
const src = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8');
const KEYS = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei', 'cat', 'eda', 'ai', 'usagi', 'oomoto'];
const only = k => { const o = {}; KEYS.forEach(x => { o[x] = (x === k) ? 5 : 0; }); return o; };
const all = n => { const o = {}; KEYS.forEach(x => { o[x] = n; }); return o; };
const CASES = [['all5', all(5)], ['all0', all(0)]].concat(['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei', 'cat', 'eda', 'ai', 'usagi', 'oomoto'].map(k => ['solo-' + k, only(k)]));
// 二回目（v1575 の直し後）：一人だけ（人柄でない審判・大元）と全員0で、人柄の助言の行が出ないかを見る
const HANDS = [0, 1, 2];
const PROBE = `
${common.FIXED_JS}
window.addEventListener('load', function(){ setTimeout(function(){
  var res = { err: null };
  try {
    var h = (location.hash || '#').slice(1).split('|');
    var idx = Number(h[1]) || 0;
    localStorage.setItem('judgeWeights', decodeURIComponent(h[0]));
    var dials = [''].concat(Object.keys(ADV_DIALECT));
    try { window.closeTitleScreen(); } catch (e0) { }
    var f = khFixed(idx, ADV_TONE_KEYS, dials);
    document.getElementById('qiText').value = tilesToInput(f.tiles);
    rebuildHand();
    currentTone = f.tone; currentDialect = f.dial;
    khSeed(idx);
    document.getElementById('judgeBtn').click();
    khUnseed();
    setTimeout(function(){
      try {
        var card = document.querySelector('.verdict-card');
        if (card) card.scrollIntoView();
        var q = function(sel){ var e = card && card.querySelector(sel); return e ? (e.textContent || '').replace(/\\s+/g, ' ').trim() : ''; };
        var mid = card && card.querySelector('.verdict-mascot');
        res.mode = window._judgeMode ? window._judgeMode.mode : '';
        res.kanji = q('.verdict-kanji'); res.note = q('.judge-note');
        res.mid = mid ? (mid.querySelector('img') ? ('絵:' + mid.querySelector('img').alt) : mid.textContent.trim()) : '';
        res.lines = card ? [].slice.call(card.querySelectorAll('.tone-angle')).filter(function(e){ return getComputedStyle(e).display !== 'none'; }).map(function(e){ return (e.textContent || '').replace(/\\s+/g, ' ').trim(); }).filter(Boolean) : [];
      } catch (e) { res.err = String(e && e.message || e); }
      if (h[2] === 's') return;   /* 絵を撮る回は印を置かない（印が画面を覆って判定カードが写らなかった） */
      var d = document.createElement('div'); d.textContent = 'KHSH_BEGIN' + btoa(unescape(encodeURIComponent(JSON.stringify(res)))) + 'KHSH_END'; document.body.appendChild(d);
    }, 600);
  } catch (e) { res.err = String(e && e.message || e); var d2 = document.createElement('div'); d2.textContent = 'KHSH_BEGIN' + btoa(unescape(encodeURIComponent(JSON.stringify(res)))) + 'KHSH_END'; document.body.appendChild(d2); }
}, 600); });
`;
const browser = [
  process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
  process.env['ProgramFiles'] && process.env['ProgramFiles'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
].filter(p => p && fs.existsSync(p))[0];
if (!browser) { console.log('ブラウザが無い（この検査は飛ばした）'); process.exit(0); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w577-'));
const probe = path.join(tmp, 'probe.html');
if (src.split('window.shuffleHand = shuffleHand;').length !== 2) { console.log('差し込みの錨が無い'); process.exit(1); }
fs.writeFileSync(probe, src.replace('window.shuffleHand = shuffleHand;', () => 'window.shuffleHand = shuffleHand;' + PROBE), 'utf8');
const OUTD = path.join(ROOT, 'reports', 'w577-shots');
fs.mkdirSync(OUTD, { recursive: true });
const base = sz => ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--window-size=' + sz, '--force-device-scale-factor=1', '--mute-audio'];
const t0 = Date.now();
console.log('| 形 | 局 | 決め方 | 判定 | 真ん中 | 下の字 | 一言 | 絵 |');
console.log('|---|---|---|---|---|---|---|---|');
let n = 0;
for (const [name, w] of CASES) {
  for (const i of HANDS) {
    if (Date.now() - t0 > 900000) { console.log('| ' + name + ' | ' + i + ' | 時間切れ（15分） | | | | | |'); continue; }
    const url = 'file:///' + probe.replace(/\\/g, '/') + '#' + encodeURIComponent(JSON.stringify(w)) + '|' + i;
    const r1 = cp.spawnSync(browser, base('844,390').concat(['--user-data-dir=' + path.join(tmp, 'p1-' + n), '--virtual-time-budget=15000', '--dump-dom', url]), { encoding: 'utf8', maxBuffer: 128 * 1024 * 1024, timeout: 60000 });
    const hit = /KHSH_BEGIN([A-Za-z0-9+/=]+)KHSH_END/.exec(String(r1.stdout || ''));
    let m = { err: '結果を取り出せない' };
    if (hit) { try { m = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8')); } catch (e) { m = { err: '結果を読めない' }; } }
    const png = path.join(OUTD, name + '-' + i + '.png');
    cp.spawnSync(browser, base('844,390').concat(['--user-data-dir=' + path.join(tmp, 'p2-' + n), '--virtual-time-budget=15000', '--screenshot=' + png, url + '|s']), { encoding: 'utf8', timeout: 60000 });
    n++;
    console.log('| ' + name + ' | ' + i + ' | ' + (m.err ? '落ち：' + m.err : m.mode) + ' | ' + (m.kanji || '') + ' | ' + (m.mid || '') + ' | ' + (m.note || '') + ' | ' + ((m.lines || []).join(' ／ ').slice(0, 80)) + ' | ' + (fs.existsSync(png) ? 'reports/w577-shots/' + name + '-' + i + '.png' : '無し') + ' |');
  }
}
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
console.log('\n' + n + '枚・' + Math.round((Date.now() - t0) / 1000) + '秒');
