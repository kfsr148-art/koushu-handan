#!/usr/bin/env node
/* shashin.js — 紙 1841 の「確かめと押し」1（紙 1853 で回す）：⚙️設定を 5 つの大きさで開き、溢れと釦の字・高さを数え、写しを w1841-serifu/ に置く。
   本体には触らない（写しを一時の所に作り、包みの内側へ設定を開く一片を差し込んで headless Edge で開く）。
   使い方  node w1841-serifu/shashin.js [大きさ…]   例：node w1841-serifu/shashin.js 320x568 900x300
           大きさを渡さなければ 320x568・390x844・568x320・844x390・900x300 の全部（一つ 10 秒ほど）
   出す物：一つの大きさごとに「溢れ（横・縦・画面の外の釦）・外の釦の字と高さ」の一行と、w1841-serifu/settings-<大きさ>.png */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const SIZES = process.argv.slice(2).length ? process.argv.slice(2) : ['320x568', '390x844', '568x320', '844x390', '900x300'];
function browserPath() {
  return [
    process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env['ProgramFiles'] && process.env['ProgramFiles'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ].filter(p => p && fs.existsSync(p))[0];
}
const PROBE = `
window.addEventListener('load', function(){ setTimeout(function(){
  var res = {};
  try {
    if(typeof catRoomOpen === 'function') catRoomOpen();
    var ov = document.getElementById('catRoomOverlay');
    var bs = Array.prototype.filter.call((ov || document).querySelectorAll('button'), function(b){ return b.offsetParent !== null; });
    var W = innerWidth, H = innerHeight;
    res.overX = document.documentElement.scrollWidth > W + 1;
    res.out = bs.filter(function(b){ var r = b.getBoundingClientRect(); return r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1; }).map(function(b){ return b.textContent.trim(); });
    res.btn = bs.map(function(b){ var r = b.getBoundingClientRect(); return b.textContent.trim() + '=' + Math.round(r.height) + '@' + Math.round(r.top); });
    var tops = {}; bs.forEach(function(b){ tops[Math.round(b.getBoundingClientRect().top)] = 1; }); res.rows = Object.keys(tops).length;
  } catch(e){ res.err = String(e && e.stack || e); }
  var d = document.createElement('div'); d.id = 'khsh'; d.style.display = 'none';
  d.textContent = 'KHSH_BEGIN' + btoa(unescape(encodeURIComponent(JSON.stringify(res)))) + 'KHSH_END';
  document.body.appendChild(d);
}, 600); });
`;
const browser = browserPath();
if (!browser) { console.error('ブラウザが無い'); process.exit(2); }
const html = fs.readFileSync(process.env.SHASHIN_HTML || path.join(ROOT, 'koushu-handan.html'), 'utf8');   // SHASHIN_HTML：前の版の一枚と比べる時（写しの名に -mae を付ける）
const mark = 'window.shuffleHand = shuffleHand;';
if (html.indexOf(mark) < 0) { console.error('差し込み先が無い'); process.exit(3); }
let bad = 0;
for (const sz of SIZES) {
  const [w, h] = sz.split('x');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-shashin-'));
  const pf = path.join(tmp, 'probe.html');
  fs.writeFileSync(pf, html.replace(mark, () => mark + PROBE), 'utf8');
  const url = 'file:///' + pf.replace(/\\/g, '/');
  const base = ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--window-size=' + w + ',' + h, '--mute-audio', '--virtual-time-budget=8000'];
  const d = cp.spawnSync(browser, base.concat(['--user-data-dir=' + path.join(tmp, 'p1'), '--dump-dom', url]), { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: 40000, killSignal: 'SIGKILL' });
  const png = path.join(__dirname, 'settings-' + sz + (process.env.SHASHIN_HTML ? '-mae' : '') + '.png');
  cp.spawnSync(browser, base.concat(['--user-data-dir=' + path.join(tmp, 'p2'), '--screenshot=' + png, url]), { encoding: 'utf8', timeout: 40000, killSignal: 'SIGKILL' });
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  const hit = /KHSH_BEGIN([A-Za-z0-9+/=]+)KHSH_END/.exec(String(d.stdout || ''));
  if (!hit) { console.log(sz + '：結果を取り出せない'); bad++; continue; }
  const r = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8'));
  const ng = !!r.err || r.overX || r.out.length > 0;
  if (ng) bad++;
  console.log((ng ? 'だめ　' : 'よし　') + sz + '：横の溢れ ' + (r.overX ? 1 : 0) + '・画面の外の釦 ' + (r.out ? r.out.length : '?') + '・段 ' + r.rows + '・' + (r.err || r.btn.join(' ／ ')) + '・写し ' + (fs.existsSync(png) ? path.basename(png) : '無し'));
}
process.exit(bad ? 1 : 0);
