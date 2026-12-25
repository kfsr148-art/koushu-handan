// w665-safari-hls.js -- 枠 665：/mascot の頁の video が本物の Safari（macOS の雲・safaridriver）で絵を出すかを見る。
//   受け口は雲の中に偽を立てる：phone-gate-kit/lib/mascot.js の Live と makeRoute をそのまま使い、127.0.0.1 の http で /mascot 以下だけを出す。
//   番地・鍵は本物を使わない（picKey は走りごとの乱数）。本体と受け口は直さない。
//   見る型：(a) /mascot の頁そのまま（頁の作りを変えない）→ /mascot/pic に attack
//           (b) video に live.m3u8 を直に src にした最小の頁
//           (c) matsu-0.ts 一本だけの VOD の m3u8（EXT-X-ENDLIST）の頁
//   使い方（雲の macOS）：sudo safaridriver --enable; safaridriver -p 4444 & ; node tools/w665-safari-hls.js
//   結果：reports/w665-safari-<UTC刻>.md に PASS/FAIL/INFO を一行ずつ。FAIL があれば終了コード 1。上限 4 分。
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), cp = require('child_process');

const ROOT = path.join(__dirname, '..');
const KIT = path.join(ROOT, 'phone-gate-kit');
const mascot = require(path.join(KIT, 'lib', 'mascot.js'));
const MASCOT_DIR = path.join(KIT, 'mascot');
const WD_PORT = Number(process.env.SAFARIDRIVER_PORT) || 4444;
const WD = 'http://127.0.0.1:' + WD_PORT;
const LIMIT_MS = 4 * 60 * 1000;

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const REPORT = path.join(ROOT, 'reports', 'w665-safari-' + stamp + '.md');
const lines = [];
let fails = 0, done = false;
function flush() {
  const head = ['# w665 /mascot の video を本物の Safari で見る（' + stamp + ' UTC）', '',
    '- 受け口は雲の中の偽（mascot.js の Live・makeRoute をそのまま・知らせ方 mascot・picKey は走りごとの乱数）', '- 見る型：(a) /mascot の頁そのまま → /mascot/pic に attack／(b) live.m3u8 を直に src／(c) matsu-0.ts 一本の VOD', '',
    '結果：' + (done ? (fails ? 'FAIL ' + fails + ' 件' : 'PASS') : '途中'), '', '```'];
  try { fs.mkdirSync(path.dirname(REPORT), { recursive: true }); fs.writeFileSync(REPORT, head.concat(lines, ['```', '']).join('\n')); } catch (e) { console.error('控えを書けない：' + e.message); }
}
function put(kind, msg) { if (kind === 'FAIL') fails++; const l = kind + ' ' + msg; lines.push(l); console.log(l); flush(); }
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---- 偽の受け口 ----
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w665-'));
const MODEF = path.join(tmp, 'mascot-mode.txt');
fs.writeFileSync(MODEF, 'mascot');   // 既定は voice（目録 404）なので、本人の側と同じく mascot にしておく
const PIC_KEY = crypto.randomBytes(16).toString('hex');
const gateLog = [];
const live = new mascot.Live();
const route = mascot.makeRoute({ live, dir: MASCOT_DIR, modeFile: MODEF, picKey: PIC_KEY, log: m => gateLog.push(m) });
const reqs = [];   // { t, p, code }
const PAGE_B = '<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>b</title>'
  + '<body style="background:#0d1b16"><video id="v" playsinline controls muted autoplay src="/mascot/live.m3u8?t=b" style="width:120px;height:136px;background:#000"></video></body></html>';
const PAGE_C = '<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>c</title>'
  + '<body style="background:#0d1b16"><video id="v" playsinline controls muted autoplay src="/w665/vod.m3u8" style="width:120px;height:136px;background:#000"></video></body></html>';
const VOD = ['#EXTM3U', '#EXT-X-VERSION:3', '#EXT-X-PLAYLIST-TYPE:VOD', '#EXT-X-TARGETDURATION:1', '#EXT-X-MEDIA-SEQUENCE:0', '#EXTINF:1.000,', 'matsu-0.ts', '#EXT-X-ENDLIST', ''].join('\n');
const server = http.createServer((q, res) => {
  let p = q.url.split('?')[0]; try { p = decodeURIComponent(p); } catch (e) { }
  res.on('finish', () => reqs.push({ t: Date.now(), p: q.url, code: res.statusCode }));
  if (route(q, res, p)) return;
  q.resume();
  const send = (code, type, b) => { res.writeHead(code, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(b), 'Cache-Control': 'no-store' }); res.end(b); };
  if (p === '/w665/b') return send(200, 'text/html; charset=utf-8', PAGE_B);
  if (p === '/w665/c') return send(200, 'text/html; charset=utf-8', PAGE_C);
  if (p === '/w665/vod.m3u8') return send(200, 'application/vnd.apple.mpegurl', VOD);
  if (p === '/w665/matsu-0.ts') { const b = fs.readFileSync(path.join(MASCOT_DIR, 'matsu-0.ts')); res.writeHead(200, { 'Content-Type': 'video/mp2t', 'Content-Length': b.length, 'Cache-Control': 'no-store' }); return res.end(b); }
  send(404, 'text/plain', 'no');
});

// ---- WebDriver（fetch だけ） ----
let sid = null;
async function wd(method, p, body) {
  const r = await fetch(WD + p, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('WebDriver ' + method + ' ' + p + ' → ' + r.status + ' ' + JSON.stringify(j.value || j).slice(0, 300));
  return j.value;
}
const exec = (script, args) => wd('POST', '/session/' + sid + '/execute/sync', { script, args: args || [] });
const SAMPLE = 'var v=document.querySelector("video");if(!v)return null;var e=v.error;'
  + 'return {rs:v.readyState,ns:v.networkState,ec:e?e.code:0,em:e?String(e.message||""):"",w:v.videoWidth,h:v.videoHeight,t:Math.round(v.currentTime*1000)/1000,paused:v.paused,ended:v.ended,src:String(v.currentSrc||"").replace(/^https?:\\/\\/[^/]+/,""),ev:(window.__w665ev||[]).slice(-12).join(",")}';
const HOOK = 'var v=document.querySelector("video");if(!v||window.__w665ev)return 0;window.__w665ev=[];var t0=Date.now();'
  + '["loadstart","loadedmetadata","loadeddata","canplay","playing","waiting","stalled","suspend","error","emptied","ended","pause"].forEach(function(n){v.addEventListener(n,function(){window.__w665ev.push(n+"@"+((Date.now()-t0)/1000).toFixed(1))})});return 1';
const fmt = s => s ? 'rs=' + s.rs + ' ns=' + s.ns + ' err=' + s.ec + (s.em ? '(' + s.em + ')' : '') + ' ' + s.w + 'x' + s.h + ' t=' + s.t + (s.paused ? ' paused' : '') + (s.ended ? ' ended' : '') + ' src=' + s.src + ' ev=[' + s.ev + ']' : '（video が無い）';

async function watch(tag, sec) {
  const out = [];
  for (let i = 0; i < sec; i++) {
    await wait(1000);
    let s = null; try { s = await exec(SAMPLE); } catch (e) { s = null; put('INFO', tag + ' ' + (i + 1) + 's 読めない：' + e.message.slice(0, 160)); }
    out.push(s); put('INFO', tag + ' ' + (i + 1) + 's ' + fmt(s));
  }
  return out;
}
function reqSummary(tag, since) {
  const r = reqs.filter(x => x.t >= since), by = {};
  r.forEach(x => { const k = x.p.split('?')[0] + ' ' + x.code; by[k] = (by[k] || 0) + 1; });
  put('INFO', tag + ' 受け口に来た頼み：' + (Object.keys(by).map(k => k + '×' + by[k]).join('・') || '無し'));
  return r;
}
function judge(tag, ss, needAdvance) {
  const ok = ss.filter(Boolean), last = ok[ok.length - 1];
  const pic = ok.some(s => s.rs >= 2 && s.w > 0);
  const err = ok.find(s => s.ec);
  put(pic ? 'PASS' : 'FAIL', tag + ' 絵が出た（readyState>=2 かつ videoWidth>0）' + (last ? '：最後 rs=' + last.rs + ' ' + last.w + 'x' + last.h : ''));
  put(err ? 'FAIL' : 'PASS', tag + ' error が出ない' + (err ? '：code=' + err.ec + ' ' + err.em : ''));
  if (needAdvance) {
    const t0 = ok.length ? ok[0].t : 0, t1 = last ? last.t : 0;
    put(t1 > t0 + 2 ? 'PASS' : 'FAIL', tag + ' currentTime が進む（2 秒より多く）：' + t0 + '→' + t1);
  }
  return { pic, err: !!err, last };
}

async function main() {
  const killer = setTimeout(() => { put('FAIL', '上限 4 分で切った'); finish(1); }, LIMIT_MS);
  killer.unref();
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port, base = 'http://127.0.0.1:' + port;
  put('INFO', '偽の受け口 ' + base + '（/mascot 以下と /w665/ の試しの頁だけ）・知らせ方 ' + route.mode());
  try { put('INFO', 'Safari の版：' + cp.execSync('defaults read /Applications/Safari.app/Contents/Info CFBundleShortVersionString', { encoding: 'utf8', timeout: 10000 }).trim()); } catch (e) { put('INFO', 'Safari の版を defaults で読めない'); }
  try { put('INFO', 'macOS：' + cp.execSync('sw_vers -productVersion', { encoding: 'utf8', timeout: 10000 }).trim()); } catch (e) { }

  // safaridriver を待つ
  let up = false;
  for (let i = 0; i < 30 && !up; i++) { try { const r = await fetch(WD + '/status'); up = r.ok; } catch (e) { } if (!up) await wait(1000); }
  if (!up) { put('FAIL', 'safaridriver が ' + WD + ' で立っていない'); return finish(1); }
  const ses = await wd('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } });
  sid = ses.sessionId;
  put('INFO', 'Safari の版（WebDriver）：' + (ses.capabilities && ses.capabilities.browserVersion) + '・' + (ses.capabilities && ses.capabilities.platformName));

  // ---- (a) /mascot の頁そのまま ----
  let since = Date.now();
  await wd('POST', '/session/' + sid + '/url', { url: base + '/mascot' });
  put('INFO', '(a) UA：' + await exec('return navigator.userAgent'));
  put('INFO', '(a) MediaSource=' + await exec('return typeof window.MediaSource') + '・ManagedMediaSource=' + await exec('return typeof window.ManagedMediaSource') + '・canPlayType(m3u8)=' + JSON.stringify(await exec('return document.createElement("video").canPlayType("application/vnd.apple.mpegurl")')));
  try { await exec(HOOK); } catch (e) { }
  const a1 = await watch('(a)', 10);
  reqSummary('(a)', since);
  const ra = judge('(a) /mascot 開いて10秒', a1, true);
  if (!ra.pic) {   // 頁の作りは変えない。自動再生が止められていた時の切り分けだけ（INFO）
    try { const s = await exec('var v=document.querySelector("video");var r="";try{v.play().then(function(){},function(e){window.__w665play=String(e&&e.name)})}catch(e){r=String(e.name)}return r'); await wait(3000); put('INFO', '(a) 試しに play() を呼んだ後：' + fmt(await exec(SAMPLE)) + ' play の断り=' + (await exec('return window.__w665play||""') || s || '無し')); } catch (e) { put('INFO', '(a) play() の試し：' + e.message.slice(0, 160)); }
  }

  // /mascot/pic に attack
  since = Date.now();
  const pr = await fetch(base + '/mascot/pic', { method: 'POST', body: 'attack|' + PIC_KEY });
  put(pr.status === 200 ? 'PASS' : 'FAIL', '(a) /mascot/pic attack → ' + pr.status + '・Live の状態=' + live.state);
  const a2 = await watch('(a) attack 後', 6);
  const r2 = reqSummary('(a) attack 後', since);
  const ok2 = a2.filter(Boolean), t0 = ok2.length ? ok2[0].t : 0, tl = ok2.length ? ok2[ok2.length - 1].t : 0;
  put(tl > t0 + 2 ? 'PASS' : 'FAIL', '(a) attack 後の 6 秒 currentTime が進み続ける：' + ok2.map(s => s.t).join('→'));
  const e2 = ok2.find(s => s.ec);
  put(e2 ? 'FAIL' : 'PASS', '(a) attack 後に error が出ない' + (e2 ? '：code=' + e2.ec + ' ' + e2.em : ''));
  put(r2.some(x => /\/mascot\/seme-[0-2]\.ts/.test(x.p)) ? 'PASS' : 'FAIL', '(a) attack 後に seme の切れを取りに来た');
  try { await wd('POST', '/session/' + sid + '/url', { url: 'about:blank' }); } catch (e) { }

  // ---- (b) live.m3u8 を直に src ----
  live.setState('matsu');
  since = Date.now();
  await wd('POST', '/session/' + sid + '/url', { url: base + '/w665/b' });
  try { await exec(HOOK); } catch (e) { }
  const b1 = await watch('(b)', 10);
  reqSummary('(b)', since);
  const rb = judge('(b) live.m3u8 を直に src', b1, true);
  try { await wd('POST', '/session/' + sid + '/url', { url: 'about:blank' }); } catch (e) { }

  // ---- (c) matsu-0.ts 一本の VOD ----
  since = Date.now();
  await wd('POST', '/session/' + sid + '/url', { url: base + '/w665/c' });
  try { await exec(HOOK); } catch (e) { }
  const c1 = await watch('(c)', 6);
  reqSummary('(c)', since);
  const rc = judge('(c) matsu-0.ts 一本の VOD', c1, false);

  put('INFO', '並べ：(a) 頁そのまま=' + (ra.pic ? '絵が出る' : '出ない') + '／(b) 直に src=' + (rb.pic ? '絵が出る' : '出ない') + '／(c) 一本の VOD=' + (rc.pic ? '絵が出る' : '出ない'));
  put('INFO', '受け口の記録：' + (gateLog.join('／') || '無し'));
  put('INFO', '目録の今（試しの後）：' + live.playlist().split('\n').join(' | '));
  return finish(fails ? 1 : 0);
}

let finished = false;
async function finish(code) {
  if (finished) return; finished = true; done = true;
  if (sid) { try { await Promise.race([wd('DELETE', '/session/' + sid), wait(5000)]); } catch (e) { } }
  try { server.close(); } catch (e) { }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  flush();
  console.log('控え：' + REPORT);
  process.exit(code);
}
main().catch(e => { put('FAIL', '試しが落ちた：' + (e && e.stack || e).toString().slice(0, 400)); finish(1); });
