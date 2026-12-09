#!/usr/bin/env node
/* 枠 586：公開の本体で、声が voice/… の新しい道から取れて鳴る（復号できる）かを雲のブラウザで試す（作法14：写しに probe）。
   公開の koushu-handan.html を取り、<base> を公開の番地にして、本体の advFetchVoice（新しい道→古い直下の順）で数本の声を取って復号する。
   wav.wav の声（attack・defend・数の声）は Audio で voice/wav/ から読み込めるかを見る。古い直下の道が 404 になったかも数える。
   出し先：reports/w586-voice-play.md。本体には触らない。 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const SITE = 'https://kfsr148-art.github.io/koushu-handan/';
const browser = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(p => fs.existsSync(p));
const out = path.resolve(__dirname, '..', '..', 'reports', 'w586-voice-play.md');
const used = fs.readFileSync(path.resolve(__dirname, '..', '..', 'voice-used.txt'), 'utf8').split(/\r?\n/).filter(Boolean).map(s => s.replace(/\.(m4a|wav\.wav)$/, ''));
const pick = re => used.filter(n => re.test(n)).slice(0, 2);
const NAMES = [].concat(pick(/^advy-[0-9]/), pick(/^advy-[a-f]/), pick(/^advx-butler-/), pick(/^advx-ichihime-/), pick(/^advw-/), pick(/^advn-|^advd-|^advs-/));
const WAVS = ['attack', 'defend', '0', '5', '13'];
async function main() {
  const lines = ['# 枠 586：公開の本体で声を鳴らす試し', '', '- 時刻：' + new Date().toISOString()];
  if (!browser) { lines.push('- ブラウザが無いので飛ばした'); fs.writeFileSync(out, lines.join('\n') + '\n'); return; }
  const r = await fetch(SITE + 'koushu-handan.html?_=' + Date.now()); let html = await r.text();
  const ver = (/data-ver="(\d+)"/.exec(html) || [])[1]; lines.push('- 公開の本体の版：' + ver);
  const PROBE = `<script>window.addEventListener('load', function(){ setTimeout(async function(){
    var res = { m4a: [], wav: [] };
    for (const nm of ${JSON.stringify(NAMES)}) {
      var t0 = Date.now(), row = { nm: nm, path: window.__w586 ? window.__w586.advVoicePath(nm) : '(無い)' };
      try { var pcm = await window.__w586.advFetchVoice(nm); row.ok = !!pcm && pcm.length > 0; row.samples = pcm ? pcm.length : 0; } catch (e) { row.ok = false; row.err = String(e && e.message || e); }
      try { var a = await fetch(nm + '.m4a', { method: 'HEAD' }); row.oldTop = a.status; } catch (e) { row.oldTop = 'err'; }
      row.ms = Date.now() - t0; res.m4a.push(row);
    }
    for (const w of ${JSON.stringify(WAVS)}) {
      var ok = await new Promise(function(done){ var au = new Audio('voice/wav/' + w + '.wav.wav'); au.preload = 'auto';
        au.addEventListener('loadeddata', function(){ done(true); }, { once: true }); au.addEventListener('error', function(){ done(false); }, { once: true }); setTimeout(function(){ done('時間切れ'); }, 8000); });
      res.wav.push({ nm: w, ok: ok });
    }
    var d = document.createElement('pre'); d.id = 'w586res'; d.textContent = 'W586RES:' + btoa(unescape(encodeURIComponent(JSON.stringify(res)))) + ':W586END'; document.body.appendChild(d);
  }, 1500); });<\/script>`;
  // 写しの中だけ：閉じた関数を probe から呼べるよう、advVoicePath の直後に口を一つ足す（本体には足さない・作法15）
  const anchor = "return 'voice/wav/' + nm;";
  const ai = html.indexOf(anchor); if (ai < 0) { lines.push('- 本体に advVoicePath が無い（公開がまだ古い版）'); fs.writeFileSync(out, lines.join('\n') + '\n'); console.log(lines.join('\n')); process.exitCode = 1; return; }
  const close = html.indexOf('}', ai + anchor.length);
  html = html.slice(0, close + 1) + '\n  window.__w586 = { advFetchVoice: advFetchVoice, advVoicePath: advVoicePath };' + html.slice(close + 1);
  html = html.replace(/<head>/i, () => '<head><base href="' + SITE + '">').replace(/<\/body>/i, () => PROBE + '</body>');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w586-'));
  const file = path.join(tmp, 'page.html'); fs.writeFileSync(file, html);
  const args = ['--headless=new', '--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required', '--disable-web-security', '--user-data-dir=' + path.join(tmp, 'p'), '--virtual-time-budget=60000', '--dump-dom', 'file://' + file];
  const rr = cp.spawnSync(browser, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 180000, killSignal: 'SIGKILL' });
  const hit = /W586RES:([A-Za-z0-9+/=]+):W586END/.exec(rr.stdout || '');
  fs.rmSync(tmp, { recursive: true, force: true });
  if (!hit) { lines.push('- 結果を拾えなかった（' + (rr.error ? rr.error.message : '印が無い') + '）'); fs.writeFileSync(out, lines.join('\n') + '\n'); console.log(lines.join('\n')); process.exitCode = 1; return; }
  const res = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8'));
  const okN = res.m4a.filter(x => x.ok).length, wOk = res.wav.filter(x => x.ok === true).length, old404 = res.m4a.filter(x => x.oldTop === 404).length;
  lines.push('- 助言の声（advFetchVoice）：' + okN + '／' + res.m4a.length + ' 本が復号できた', '- 古い直下の道が 404：' + old404 + '／' + res.m4a.length, '- wav.wav の声（voice/wav/）：' + wOk + '／' + res.wav.length + ' 本が読み込めた', '', '| 名 | 道 | 復号 | 長さ(24kHz) | 古い直下 | ms |', '|---|---|---|---|---|---|');
  for (const x of res.m4a) lines.push('| ' + x.nm + ' | ' + x.path + ' | ' + (x.ok ? 'ok' : 'NG ' + (x.err || '')) + ' | ' + (x.samples || 0) + ' | ' + x.oldTop + ' | ' + x.ms + ' |');
  lines.push('', '| wav | 読み込み |', '|---|---|'); for (const x of res.wav) lines.push('| ' + x.nm + ' | ' + x.ok + ' |');
  fs.writeFileSync(out, lines.join('\n') + '\n'); console.log(lines.join('\n'));
}
main().catch(e => { fs.writeFileSync(out, '# 枠 586：声を鳴らす試し\n\n落ちた：' + e.message + '\n'); console.error(e); process.exitCode = 1; });
