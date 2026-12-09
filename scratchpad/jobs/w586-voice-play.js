#!/usr/bin/env node
/* 枠 586：公開の本体の声の取り方で、声が voice/… の新しい道から取れて鳴る（復号できる）かを雲のブラウザで試す（作法14：写しに probe）。
   三度目の形：本体まるごとを開くと起動の重い仕事とタイマーで probe が終わる前に写されたので、公開の koushu-handan.html から
   声を取る関数（advVoicePath・advFetchVoice・advAudioCtx・advTrimPcm・advDecodeM4a・advDecodeWav）を字のまま抜き出し、小さな頁に入れて回す。
   wav.wav の声（attack・defend・数の声）は Audio で voice/wav/ から読み込めるかを見る。古い直下の道が 404 になったかも数える。
   出し先：reports/w586-voice-play.md。本体には触らない。 */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const SITE = 'https://kfsr148-art.github.io/koushu-handan/';
const ROOT = path.resolve(__dirname, '..', '..');
const browser = [
  process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
].filter(p => p && fs.existsSync(p))[0];
const out = process.env.W586_OUT || path.join(ROOT, 'reports', 'w586-voice-play.md');
const used = fs.readFileSync(path.join(ROOT, 'voice-used.txt'), 'utf8').split(/\r?\n/).filter(Boolean).map(s => s.replace(/\.(m4a|wav\.wav)$/, ''));
const pick = re => used.filter(n => re.test(n)).slice(0, 2);
const NAMES = [].concat(pick(/^advy-[0-9]/), pick(/^advy-[a-f]/), pick(/^advx-butler-/), pick(/^advx-ichihime-/), pick(/^advw-/), pick(/^adv[nds]-/));
const WAVS = ['attack', 'defend', '0', '5', '13'];
const FN = ['advVoicePath', 'advFetchVoice', 'advAudioCtx', 'advTrimPcm', 'advDecodeM4a', 'advDecodeWav'];
// 関数を字のまま抜き出す（頭の「function 名(」から、波かっこが閉じる所まで。字の中の波かっこは数えない）
function grab(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) { return null; }
  let d = 0, q = null, k = src.indexOf('{', i);
  for (; k < src.length; k++) {
    const c = src[k], p = src[k - 1];
    if (q) { if (c === q && p !== '\\') { q = null; } continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '{') { d++; } else if (c === '}') { d--; if (d === 0) { return src.slice(i, k + 1); } }
  }
  return null;
}
async function main() {
  const lines = ['# 枠 586：公開の本体で声を鳴らす試し', '', '- 時刻：' + new Date().toISOString()];
  if (!browser) { lines.push('- ブラウザが無いので飛ばした'); fs.writeFileSync(out, lines.join('\n') + '\n'); return; }
  const html = await (await fetch(SITE + 'koushu-handan.html?_=' + Date.now())).text();
  lines.push('- 公開の本体の版：' + ((/data-ver="(\d+)"/.exec(html) || [])[1]));
  const parts = FN.map(n => [n, grab(html, n)]);
  const miss = parts.filter(x => !x[1]).map(x => x[0]);
  if (miss.length) { lines.push('- 本体に無い関数：' + miss.join('・') + '（公開がまだ古い版か、作りが変わった）'); fs.writeFileSync(out, lines.join('\n') + '\n'); console.log(lines.join('\n')); process.exitCode = 1; return; }
  // advDecodeWav が使う下回り（IMA の表など）が無ければ wav への落ちは試さない（m4a の新しい道が本命）
  const code = 'let _advAC = null;\n' + parts.map(x => x[1]).join('\n');
  const PROBE = `(async function(){
    var res = { m4a: [], wav: [] }, put = function(){ var d = document.getElementById('w586r') || document.body.appendChild(Object.assign(document.createElement('pre'), { id: 'w586r' })); d.textContent = 'W586RES:' + btoa(unescape(encodeURIComponent(JSON.stringify(res)))) + ':W586END'; }, to = function(p, ms){ return Promise.race([p, new Promise(function(_, ng){ setTimeout(function(){ ng(new Error(ms + 'ms で返らない')); }, ms); })]); };
    for (const nm of ${JSON.stringify(NAMES)}) {
      var t0 = Date.now(), row = { nm: nm, path: advVoicePath(nm) };
      try { var r0 = await to(fetch(row.path + '.m4a', { cache: 'no-store' }), 15000); row.http = r0.status; var ab0 = await to(r0.arrayBuffer(), 15000); row.bytes = ab0.byteLength; var h0 = new Uint8Array(ab0, 4, 4); row.mp4 = String.fromCharCode(h0[0], h0[1], h0[2], h0[3]) === 'ftyp'; } catch (e) { row.http = 'err ' + (e && e.message || e); }
      try { var pcm = await to(advFetchVoice(nm), 5000); row.ok = !!pcm && pcm.length > 0; row.samples = pcm ? pcm.length : 0; } catch (e) { row.ok = false; row.err = String(e && e.message || e); }
      try { var a = await to(fetch(nm + '.m4a', { method: 'HEAD', cache: 'no-store' }), 10000); row.oldTop = a.status; } catch (e) { row.oldTop = 'err'; }
      row.ms = Date.now() - t0; res.m4a.push(row); document.title = 'W586P ' + res.m4a.length; put();
    }
    for (const w of ${JSON.stringify(WAVS)}) {
      var ok = await new Promise(function(done){ var au = new Audio('voice/wav/' + w + '.wav.wav'); au.preload = 'auto';
        au.addEventListener('loadeddata', function(){ done(true); }, { once: true }); au.addEventListener('error', function(){ done(false); }, { once: true }); au.load(); setTimeout(function(){ done('時間切れ'); }, 10000); });
      res.wav.push({ nm: w, ok: ok }); put();
    }
    res.done = true; put();
  })().catch(function(e){ var d = document.createElement('pre'); d.textContent = 'W586RES:' + btoa(unescape(encodeURIComponent(JSON.stringify({ err: String(e && e.message || e) })))) + ':W586END'; document.body.appendChild(d); });`;
  const page = '<!DOCTYPE html><html><head><meta charset="utf-8"><base href="' + SITE + '"></head><body><script>\n' + code + '\n' + PROBE + '\n<\/script></body></html>';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w586-'));
  const file = path.join(tmp, 'page.html'); fs.writeFileSync(file, page);
  const args = ['--headless=new', '--no-sandbox', '--disable-gpu', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-web-security',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--user-data-dir=' + path.join(tmp, 'p'), '--virtual-time-budget=400000', '--dump-dom',
    'file:///' + file.split(path.sep).join('/').replace(/^\/+/, '')];
  const rr = cp.spawnSync(browser, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 150000, killSignal: 'SIGKILL' });
  const hit = /W586RES:([A-Za-z0-9+/=]+):W586END/.exec(rr.stdout || '');
  const ttl = (/<title>([^<]*)<\/title>/.exec(rr.stdout || '') || [])[1] || '';
  fs.rmSync(tmp, { recursive: true, force: true });
  if (!hit) { lines.push('- 結果を拾えなかった（' + (rr.error ? rr.error.message : '印が無い') + '・途中の印 ' + ttl + '）'); fs.writeFileSync(out, lines.join('\n') + '\n'); console.log(lines.join('\n')); process.exitCode = 1; return; }
  const res = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8'));
  if (res.err) { lines.push('- probe が落ちた：' + res.err); fs.writeFileSync(out, lines.join('\n') + '\n'); console.log(lines.join('\n')); process.exitCode = 1; return; }
  const getN = res.m4a.filter(x => x.http === 200 && x.mp4).length;
  lines.push('- 新しい道（本体の advVoicePath）で取れた MP4：' + getN + '／' + res.m4a.length + ' 本（HTTP 200・頭が ftyp）');
  if (!res.done) { lines.push('- 途中で写された（声 ' + res.m4a.length + ' 本・wav ' + res.wav.length + ' 本まで）'); }
  const okN = res.m4a.filter(x => x.ok).length, wOk = res.wav.filter(x => x.ok === true).length, old404 = res.m4a.filter(x => x.oldTop === 404).length;
  lines.push('- 助言の声（本体の advFetchVoice）：' + okN + '／' + res.m4a.length + ' 本が新しい道から取れて復号できた', '- 古い直下の道が 404：' + old404 + '／' + res.m4a.length,
    '- wav.wav の声（voice/wav/）：' + wOk + '／' + res.wav.length + ' 本が読み込めた', '', '| 名 | 道 | 取得 | 大きさ | 復号 | 長さ（24kHz の標本数） | 古い直下 | ms |', '|---|---|---|---|---|---|---|---|');
  for (const x of res.m4a) { lines.push('| ' + x.nm + ' | ' + x.path + ' | ' + x.http + (x.mp4 ? '・MP4' : '') + ' | ' + (x.bytes || 0) + ' | ' + (x.ok ? 'ok' : 'NG ' + (x.err || '')) + ' | ' + (x.samples || 0) + ' | ' + x.oldTop + ' | ' + x.ms + ' |'); }
  lines.push('', '| wav | 読み込み |', '|---|---|'); for (const x of res.wav) { lines.push('| ' + x.nm + ' | ' + x.ok + ' |'); }
  fs.writeFileSync(out, lines.join('\n') + '\n'); console.log(lines.join('\n'));
}
main().catch(e => { fs.writeFileSync(out, '# 枠 586：声を鳴らす試し\n\n落ちた：' + e.message + '\n'); console.error(e); process.exitCode = 1; });
