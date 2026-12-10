// w605-early-tap.js — 枠 605：本体を読み終わる前にタイトルの釦を押しても落ちないか（雲で・網を遅くして・iPhone の横の幅）。
//   ＊VAIO ではブラウザを立てない（作法18・41）。雲の job.yml が回し、reports/w605-early-tap.md を押し戻す。
//   ＊リポジトリの写し（作業木の koushu-handan.html と、直す前＝git の参照の koushu-handan.html）を、雲の中の小さな http の口から出す。
//     外へは何も送らない（ntfy は写しの中で ntfy.invalid に替える・作法14）。
//   ＊釦ごとに新しいタブ：網を遅くして（遅れ 150ms・下り 500KB/s）開き、タイトルの釦が出て closeTitleScreen がまだ無い間に押す。
//     見る物：押した時に本体を読み終えていたか／例外（Runtime.exceptionThrown と赤帯 #errBar）／読み終わった後に押した先が開いたか。
//   使い方：node scratchpad/jobs/w605-early-tap.js [--before-ref <参照>]（既定 HEAD~1 の前の版を「直す前」として一度ずつ回す）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), http = require('http');
const ROOT = path.resolve(__dirname, '..', '..');
const REF = (function () { const i = process.argv.indexOf('--before-ref'); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : ''; })();
const VW = 844, VH = 390, DSF = 3, LIMIT_MS = 150000;
const MD = path.join(ROOT, 'reports', 'w605-early-tap.md');
const BTN = [
  { k: 'tool', label: '配牌攻守判定', open: "document.getElementById('titleScreen').style.display==='none'" },
  { k: 'watch', label: '船長の見張り台', open: "document.getElementById('titleScreen').style.display==='none'" },
  { k: 'adv', label: 'ミシシッピー現場猫事件', open: "document.getElementById('titleScreen').style.display==='none'" },
  { k: 'tori', label: '一索の鳥', open: "document.getElementById('titleScreen').style.display==='none'" },
  { k: 'cat', label: '設定', open: "document.getElementById('titleScreen').style.display==='none'" },
  { k: 'info', label: '説明欄', open: "(function(){var o=document.getElementById('infoListOverlay');return !!o&&getComputedStyle(o).display!=='none';})()" },
];
const browser = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe'].filter(p => p && fs.existsSync(p))[0];
let bad = 0;
const md = ['# 枠 605：読み終わる前にタイトルの釦を押す試し', '', '- 時刻：' + new Date().toISOString(), '- 視野：' + VW + 'x' + VH + '（mobile・倍率 ' + DSF + '）・網：遅れ 150ms・下り 500KB/s'];

function serve(dir, html) {
  return new Promise((res) => {
    const T = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.txt': 'text/plain', '.png': 'image/png', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
    const s = http.createServer((q, r) => {
      let u = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '') || 'koushu-handan.html';
      if (u === 'koushu-handan.html') { r.writeHead(200, { 'Content-Type': T['.html'], 'Cache-Control': 'no-store' }); return r.end(html); }
      const f = path.resolve(dir, u);
      if (!f.startsWith(path.resolve(dir) + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); fs.createReadStream(f).pipe(r);
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

function tapOne(url, btnIndex, tmp, tag) {
  return new Promise((resolve) => {
    const prof = path.join(tmp, 'prof-' + tag);
    const child = cp.spawn(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + prof,
      '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--mute-audio', '--autoplay-policy=no-user-gesture-required', 'about:blank'],
      { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let done = false, errBuf = '';
    const fin = (r) => { if (done) return; done = true; clearTimeout(hard); try { child.kill('SIGKILL'); } catch (e) { } resolve(r); };
    const hard = setTimeout(() => fin({ err: '上限 ' + LIMIT_MS + 'ms で切った' }), LIMIT_MS);
    child.on('exit', () => fin({ err: 'ブラウザが先に落ちた' }));
    child.stderr.on('data', (d) => { errBuf += d; const m = /DevTools listening on (ws:\/\/[^\s]+)/.exec(errBuf); if (m && !child._s) { child._s = true; run(m[1]).then(fin, (e) => fin({ err: e.message })); } });
    async function run(wsUrl) {
      const ws = new WebSocket(wsUrl); let id = 0; const pend = new Map(); const ex = [];
      ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; ex.push(((d.exception && d.exception.description) || d.text || '').split('\n')[0]); }
        if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } };
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws')); });
      const send = (method, params, sid) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify(Object.assign({ id: i, method, params: params || {} }, sid ? { sessionId: sid } : {}))); });
      const t = await send('Target.createTarget', { url: 'about:blank' });
      const sid = (await send('Target.attachToTarget', { targetId: t.targetId, flatten: true })).sessionId;
      await send('Page.enable', {}, sid); await send('Runtime.enable', {}, sid); await send('Network.enable', {}, sid);
      await send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 500 * 1024, uploadThroughput: 200 * 1024 }, sid);
      await send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: DSF, mobile: true, screenWidth: VW, screenHeight: VH }, sid);
      const evv = async (x) => { const r = await send('Runtime.evaluate', { returnByValue: true, expression: x }, sid); return r && r.result ? r.result.value : undefined; };
      const t0 = Date.now();
      await send('Page.navigate', { url }, sid);
      // タイトルの釦が出て、まだ本体を読み終えていない間を待つ
      let st = null;
      for (let k = 0; k < 600; k++) {
        await new Promise(r => setTimeout(r, 50));
        try { st = await evv("(function(){var b=document.querySelectorAll('#titleScreen .title-btn');return {n:b.length,ready:typeof window.closeTitleScreen==='function',rs:document.readyState,cls:(document.getElementById('titleScreen')||{}).className||''};})()"); } catch (e) { st = null; }
        if (st && st.n >= 6) break;
      }
      if (!st || st.n < 6) { try { await send('Browser.close', {}); } catch (e) { } return { err: 'タイトルの釦が出ない' }; }
      const atTap = Object.assign({ ms: Date.now() - t0 }, st);
      await evv("document.querySelectorAll('#titleScreen .title-btn')[" + btnIndex + "].click()");
      // 読み終わるまで待つ（最大 120 秒）
      let loadedMs = null;
      for (let k = 0; k < 1200; k++) { await new Promise(r => setTimeout(r, 100)); let ok = false; try { ok = await evv("typeof window.closeTitleScreen==='function' && document.readyState!=='loading'"); } catch (e) { } if (ok) { loadedMs = Date.now() - t0; break; } }
      await new Promise(r => setTimeout(r, 1500));
      let opened = false, after = null, errBar = '';
      try { opened = !!(await evv(BTN[btnIndex].open)); after = await evv("(document.getElementById('titleScreen')||{}).className||''"); errBar = await evv("(function(){var e=document.getElementById('errBar');return e&&getComputedStyle(e).display!=='none'?e.textContent.slice(0,200):''})()"); } catch (e) { }
      try { await send('Browser.close', {}); } catch (e) { }
      return { atTap, loadedMs, opened, after, errBar, ex };
    }
  });
}

(async function main() {
  if (!browser) { md.push('', '- ブラウザが無いので飛ばした（PASS ではない）'); fs.writeFileSync(MD, md.join('\n') + '\n'); console.log('ブラウザ無し・飛ばした'); return; }
  const now = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8');
  const sets = [['直した後', now]];
  const ref = REF || 'HEAD~1';
  let before = null; try { before = cp.execFileSync('git', ['show', ref + ':koushu-handan.html'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 60000, killSignal: 'SIGKILL' }); } catch (e) { }
  if (before && /titleGo/.test(before)) before = null;   // 直す前の形でなければ回さない
  if (before) sets.push(['直す前（' + ref + '）', before]);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w605-'));
  try {
    for (const [name, html0] of sets) {
      const html = html0.split('ntfy.sh').join('ntfy.invalid');
      const ver = (/data-ver="(\d+)"/.exec(html) || [])[1];
      const srv = await serve(ROOT, html); const url = 'http://127.0.0.1:' + srv.address().port + '/koushu-handan.html';
      md.push('', '## ' + name + '（版 ' + ver + '）', '', '| 釦 | 押した時（開いてから・釦の数・本体を読み終えていたか・薄い印） | 読み終わり | 押した先が開いた | 例外 | 赤帯 |', '|---|---|---|---|---|---|');
      for (let i = 0; i < BTN.length; i++) {
        const r = await tapOne(url, i, tmp, name.length + '-' + i);
        if (r.err) { md.push('| ' + BTN[i].label + ' | ' + r.err + ' | | | | |'); if (name === '直した後') { bad++; console.log('  ✗ ' + BTN[i].label + '：' + r.err); } continue; }
        const early = !r.atTap.ready;
        md.push('| ' + BTN[i].label + ' | ' + r.atTap.ms + 'ms・' + r.atTap.n + '・' + (r.atTap.ready ? '読み終えていた' : 'まだ') + '・' + (r.atTap.cls || '（無し）') + ' | ' + (r.loadedMs === null ? '読み終わらず' : r.loadedMs + 'ms') + ' | ' + (r.opened ? '開いた' : '開かない') + ' | ' + (r.ex.length ? r.ex.length + '件：' + r.ex.slice(0, 2).join(' ／ ').replace(/\|/g, '｜') : '0') + ' | ' + (r.errBar ? r.errBar.replace(/\|/g, '｜') : '無し') + ' |');
        if (name === '直した後') {
          const good = early && r.opened && r.ex.length === 0 && !r.errBar;
          if (good) console.log('  ✓ ' + BTN[i].label + '：読み終わる前に押した・例外 0・開いた'); else { bad++; console.log('  ✗ ' + BTN[i].label + '：早く押せた ' + early + '・開いた ' + r.opened + '・例外 ' + r.ex.length + '・赤帯 ' + !!r.errBar); }
        }
      }
      srv.close();
    }
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } }
  md.push('', '- 結果：' + (bad ? 'FAIL ' + bad + '件' : 'PASS（直した後の6つの釦とも、読み終わる前に押して例外 0・読み終わった後に押した先が開いた）'));
  fs.writeFileSync(MD, md.join('\n') + '\n');
  console.log(bad ? 'FAIL ' + bad : 'PASS');
  process.exitCode = bad ? 1 : 0;
})();
