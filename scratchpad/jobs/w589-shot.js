// w589-shot.js — 枠 589：返事パネルの白枠（本人が黒い窓に打つ一行・panelView.humanOp）を iPhone の幅で、直す前と直した後に写す。
//   ＊VAIO ではブラウザを立てない（作法18・41）。雲の job.yml がこの台本を回し、写しを reports/ へ置いて押し戻す。
//   ＊写しに probe（作法14）：panel.html の写しを一時の置き場（koushu-w589-shot-*）に作り、fetch を作り値へ差し替える。
//     外（ntfy・push・GitHub）へは何も送らない。偽の state の humanOp に長い行（約200字・偽の字・本人の秘密は入れない）を2件入れる。
//   ＊直す前＝git の HEAD の panel.html と panel-core.js（無ければ HEAD~1）／直した後＝今の作業木の panel.html と panel-core.js。
//   ＊視野は iPhone の 390x844（mobile:true・倍率 3）。panel-yoshi-shot.js と同じ起こし方（内側の上限 LIMIT_MS）。
//   出る物：reports/w589-shots/before.png・after.png（白枠の箱を切り出した写し）・before-full.png・after-full.png（画面全体）
//           reports/w589-shot.md（各行の scrollWidth と clientWidth・行の高さと行数・字の大きさ・全文が出ているか）
//   使い方：node scratchpad/jobs/w589-shot.js          （雲）
//           node scratchpad/jobs/w589-shot.js --dry    （手元・ブラウザ無し：写しの組み立てと作り値だけ確かめる）
//           node scratchpad/jobs/w589-shot.js --before-ref <git の参照>（直す前の参照を替える。既定 HEAD）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const DRY = process.argv.includes('--dry');
const REF = (function () { const i = process.argv.indexOf('--before-ref'); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : 'HEAD'; })();
const VW = 390, VH = 844, DSF = 3, LIMIT_MS = 60000;
const OUT = path.join(ROOT, 'reports', 'w589-shots'), MD = path.join(ROOT, 'reports', 'w589-shot.md');
let bad = 0;
const ok = (m) => console.log('  ✓ ' + m), ng = (m) => { console.log('  ✗ ' + m); bad++; };

/* 偽の長い一行（本人の秘密は入れない）。見出し・本文・手順の行（1 2 3）が混ざる形 */
const LINE1 = '見本の手待ち（枠589）：見本のアプリの設定の画面で、二つ目の欄の見本の値をそのまま入れたまま共有の見本が出ている。1 その見本の共有のリンクを止める（共有の取り消し） 2 二つ目の欄を空にするか、一つ目と同じ答えを使う形に替える 3 共有のリンクを出し直して窓へ。替えるかは本人の決め（見本の字・作り値）';
const LINE2 = '見本の二件目（枠589）：見本の端末で見本の許しを一つ足す。1 設定を開く 2 見本の項目の右の釦を押して許しを入れる 3 戻って見本のパネルを開き直す 4 白枠が消えたかを見る。できなければ窓へ一行で知らせる。この行は折り返して全文が出るかを見るための作り値で、どこへも送らない（見本の字・作り値・約二百字）';

function gitShow(ref, name) {
  try { return cp.execFileSync('git', ['show', ref + ':' + name], { cwd: ROOT, encoding: 'utf8', timeout: 60000, killSignal: 'SIGKILL', maxBuffer: 64 * 1024 * 1024 }); } catch (e) { return null; }
}
function scene(ver) {
  const now = Math.floor(Date.now() / 1000);
  return {
    panelVer: ver,
    state: {
      stat: '作業中', subj: '枠 589：白枠の写し（見本）', mikomi: '30分', startedAt: now - 600, statAt: now - 600, at: now,
      panelView: {
        red: [{ k: 'humanop', t: '🙋 オヌシが黒い窓に打つ一行：' + LINE1 }],
        humanOp: [{ frame: '枠589', line: LINE1, at: '', op: '見本' }, { frame: '枠589', line: LINE2, at: '', op: '見本' }],
        yoshiOpen: [], head: '作業中、、、。', label: 'まとめて写す', left: 0, senkoReadAt: '', coreVer: ver, at: now
      }
    },
    notices: [], ntfy: [], board: { waiting: [], recent: [] }, usage: {}
  };
}
function probe(sc) {
  return '\n<script>\n(function () {\n  var S = ' + JSON.stringify(sc) + ';\n' + String.raw`
  try { localStorage.clear(); } catch (e) {}
  var J = function (o) { return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(o); }, text: function () { return Promise.resolve(typeof o === 'string' ? o : JSON.stringify(o)); } }); };
  window.fetch = function (u) {   /* 作り値だけを返す。外へは何も送らない（POST も受けて捨てる） */
    u = String(u);
    if (u.indexOf('panel-ver.txt') >= 0) return J(String(S.panelVer));
    if (u.indexOf('notices.json') >= 0) return J(S.notices);
    if (u.indexOf('board.json') >= 0) return J(S.board);
    if (u.indexOf('seen.json') >= 0) return J({ upto: 0 });
    if (u.indexOf('state.json') >= 0) return J(S.state);
    if (u.indexOf('ntfy-sent.json') >= 0) return J(S.ntfy);
    if (u.indexOf('usage.json') >= 0) return J(S.usage);
    if (u.indexOf('ver.txt') >= 0) return J('1581');
    return J({});
  };
  try { navigator.sendBeacon = function () { return true; }; } catch (e) {}
  window.WebSocket = function () { throw new Error('写しでは繋がない'); };
  window.EventSource = function () { throw new Error('写しでは繋がない'); };
})();
` + '<' + '/script>\n';
}
function build(dir, tag, html, core) {
  const ver = (/var PANEL_VER = '([0-9]+)';/.exec(html) || [])[1] || '';
  const d = path.join(dir, tag); fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'panel-core.js'), core, 'utf8');
  const names = Array.from(new Set((html.match(/[A-Za-z0-9_-]+\.png/g) || [])));
  for (const nm of names) { const s = path.join(ROOT, nm); if (fs.existsSync(s)) { try { fs.copyFileSync(s, path.join(d, nm)); } catch (e) { } } }
  const f = path.join(d, 'panel.html');
  fs.writeFileSync(f, html.replace(/<body([^>]*)>/, (m) => m + probe(scene(ver))), 'utf8');
  return { file: f, ver: ver };
}
function findBrowser() {
  const c = [
    process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env['ProgramFiles'] && process.env['ProgramFiles'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ].filter(p => p && fs.existsSync(p));
  return c[0] || null;
}
/* 白枠の各行を測る式（ブラウザの中で回す） */
const MEASURE = "(function(){var box=document.getElementById('hopBox');var bs=box?Array.prototype.slice.call(box.querySelectorAll('button.hop-rec')):[];"
  + "var R=box?box.getBoundingClientRect():null;"
  + "return {iw:window.innerWidth,box:R?{x:R.left,y:R.top+window.scrollY,w:R.width,h:R.height}:null,rows:bs.map(function(b){var s=getComputedStyle(b),r=b.getBoundingClientRect(),lh=parseFloat(s.lineHeight)||parseFloat(s.fontSize)*1.2,pt=parseFloat(s.paddingTop)+parseFloat(s.paddingBottom)+parseFloat(s.borderTopWidth)+parseFloat(s.borderBottomWidth);"
  + "return {text:b.textContent,sw:b.scrollWidth,cw:b.clientWidth,sh:b.scrollHeight,ch:b.clientHeight,h:r.height,w:r.width,left:r.left,right:r.right,fs:s.fontSize,lh:s.lineHeight,ws:s.whiteSpace,to:s.textOverflow,ov:s.overflow,lines:Math.round((r.height-pt)/lh)};})};})()";

function shoot(browser, htmlPath, tmp, tag) {
  return new Promise((resolve) => {
    const prof = path.join(tmp, 'prof-' + tag);
    const child = cp.spawn(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=0',
      '--user-data-dir=' + prof, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--mute-audio', 'about:blank'],
      { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let done = false, errBuf = '';
    const fin = (r) => { if (done) { return; } done = true; clearTimeout(hard); try { child.kill('SIGKILL'); } catch (e) { } resolve(r); };
    const hard = setTimeout(() => fin({ err: '上限 ' + LIMIT_MS + 'ms で切った' }), LIMIT_MS);
    child.on('exit', () => fin({ err: 'ブラウザが先に落ちた' }));
    child.stderr.on('data', (d) => {
      errBuf += d; const m = /DevTools listening on (ws:\/\/[^\s]+)/.exec(errBuf);
      if (m && !child._started) { child._started = true; run(m[1]).then(fin, (e) => fin({ err: e.message })); }
    });
    async function run(wsUrl) {
      const ws = new WebSocket(wsUrl); let id = 0; const pend = new Map();
      ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } };
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws')); });
      const send = (method, params, sid) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify(Object.assign({ id: i, method, params: params || {} }, sid ? { sessionId: sid } : {}))); });
      const t = await send('Target.createTarget', { url: 'about:blank' });
      const sid = (await send('Target.attachToTarget', { targetId: t.targetId, flatten: true })).sessionId;
      await send('Page.enable', {}, sid);
      await send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: DSF, mobile: true, screenWidth: VW, screenHeight: VH }, sid);
      await send('Page.navigate', { url: 'file:///' + htmlPath.replace(/\\/g, '/') }, sid);
      await new Promise((r) => setTimeout(r, 3500));   /* 取得と描き直しが回るのを待つ */
      const ev = await send('Runtime.evaluate', { returnByValue: true, expression: MEASURE }, sid);
      const info = ev && ev.result ? ev.result.value : null;
      const full = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }, sid);
      let boxShot = null;
      if (info && info.box && info.box.h > 0) { boxShot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: Math.max(0, info.box.y - 8), width: VW, height: info.box.h + 16, scale: 1 } }, sid); }
      try { await send('Browser.close', {}); } catch (e) { }
      return { info, full: full.data, box: boxShot ? boxShot.data : null };
    }
  });
}
function judge(tag, info, md) {
  const rows = (info && info.rows) || [];
  const want = [LINE1, LINE2];
  md.push('', '## ' + tag + '（' + (info ? '幅 ' + info.iw + 'px' : '測れず') + '）', '');
  if (!rows.length) { md.push('白枠の行が無い'); ng(tag + '：白枠の行が無い'); return; }
  md.push('| 行 | 字 | 行の高さ | 行数 | scrollWidth／clientWidth | 高さ | white-space | text-overflow | overflow | 全文 | 字数（出た／元） |', '|---|---|---|---|---|---|---|---|---|---|---|');
  rows.forEach((r, i) => {
    const full = r.text.indexOf(want[i] || '\u0000') >= 0, fits = r.sw <= r.cw, inView = r.right <= info.iw + 0.5 && r.left >= -0.5;
    md.push('| ' + (i + 1) + ' | ' + r.fs + ' | ' + r.lh + ' | ' + r.lines + ' | ' + r.sw + '／' + r.cw + ' | ' + Math.round(r.h) + 'px | ' + r.ws + ' | ' + r.to + ' | ' + r.ov + ' | ' + (full ? '出ている' : '切れた') + ' | ' + r.text.length + '／' + (want[i] || '').length + ' |');
    if (fits && inView && full) { ok(tag + ' 行' + (i + 1) + '：横に溢れず（' + r.sw + '／' + r.cw + '）・' + r.lines + '行に折り返し・全文・字 ' + r.fs); }
    else { (tag === 'after' ? ng : (m) => console.log('  ・ ' + m))(tag + ' 行' + (i + 1) + '：溢れ ' + !fits + '・視野の外 ' + !inView + '・全文 ' + full); }
  });
}

(async function main() {
  console.log('枠 589：白枠の写し（' + VW + 'x' + VH + '・倍率 ' + DSF + '・直す前＝' + REF + '）');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w589-shot-'));   /* 目印 koushu-（作法35） */
  const md = ['# 枠 589：白枠（本人が黒い窓に打つ一行）の写し', '', '視野 ' + VW + 'x' + VH + '（mobile・倍率 ' + DSF + '）。偽の state に長い行（' + LINE1.length + '字・' + LINE2.length + '字）を2件。外へは何も送らない（写しに probe・作法14）。', '直す前＝git の ' + REF + ' の panel.html／直した後＝作業木の panel.html。'];
  try {
    const curH = fs.readFileSync(path.join(ROOT, 'panel.html'), 'utf8'), curC = fs.readFileSync(path.join(ROOT, 'panel-core.js'), 'utf8');
    let befH = gitShow(REF, 'panel.html'), befC = gitShow(REF, 'panel-core.js');
    if (befH && befH === curH) { const h2 = gitShow(REF + '~1', 'panel.html'), c2 = gitShow(REF + '~1', 'panel-core.js'); if (h2 && h2 !== curH) { befH = h2; befC = c2; md.push('（' + REF + ' が直した後と同じだったので、直す前は ' + REF + '~1）'); } }
    if (!befH || !befC) { ng('直す前の panel.html／panel-core.js を git から取れない（' + REF + '）'); }
    const pages = [];
    if (befH && befC) { pages.push(['before', build(tmp, 'before', befH, befC)]); }
    pages.push(['after', build(tmp, 'after', curH, curC)]);
    for (const [tag, p] of pages) {
      const s = fs.readFileSync(p.file, 'utf8');
      if (s.indexOf('var S = ') > 0 && s.indexOf('"humanOp":[') > 0 && s.indexOf('<script src="panel-core.js?_v=' + p.ver + '"></script>') > 0) { ok(tag + '：写しに probe（humanOp 2件・panel v' + p.ver + '）'); } else { ng(tag + '：写しの組み立てが違う'); }
    }
    if (DRY) { console.log(bad ? 'FAIL ' + bad + '件' : '全てPASS（--dry：ブラウザは立てていない）'); return; }
    const br = findBrowser();
    if (!br) { ng('ブラウザが無い（撮れない）'); md.push('', 'ブラウザが無いので撮れなかった（PASS ではない）。'); return; }
    fs.mkdirSync(OUT, { recursive: true });
    for (const [tag, p] of pages) {
      const r = await shoot(br, p.file, tmp, tag);
      if (!r || r.err || !r.full) { ng(tag + '：撮れなかった（' + (r && r.err) + '）'); md.push('', '## ' + tag, '', '撮れなかった（' + (r && r.err) + '）'); continue; }
      fs.writeFileSync(path.join(OUT, tag + '-full.png'), Buffer.from(r.full, 'base64'));
      fs.writeFileSync(path.join(OUT, tag + '.png'), Buffer.from(r.box || r.full, 'base64'));
      md.push('', '写し：reports/w589-shots/' + tag + '.png（白枠の箱）・' + tag + '-full.png（画面全体）・panel v' + p.ver);
      judge(tag, r.info, md);
    }
    console.log(bad ? 'FAIL ' + bad + '件' : '全てPASS');
  } finally {
    md.push('', '結果：' + (bad ? 'FAIL ' + bad + '件' : '全てPASS') + (DRY ? '（--dry）' : ''));
    if (!DRY) { try { fs.mkdirSync(path.dirname(MD), { recursive: true }); fs.writeFileSync(MD, md.join('\n') + '\n', 'utf8'); } catch (e) { } }
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
    process.exitCode = bad ? 1 : 0;
  }
})();
