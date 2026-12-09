// w591-kumi.js — 枠 591 の B：組を作る頁（phone-gate-kit/kumi.html）を iPhone の幅で最初から最後まで通す。
//   ＊VAIO ではブラウザを立てない（作法18・41）。雲の job.yml がこの台本を回し、reports/ へ置いて押し戻す。
//   ＊kumi.html は読むだけ（作業木の phone-gate-kit/kumi.html を file:// で開く。頁は自分の中だけで計算し外へ送らない）。
//     公開の道（https://kfsr148-art.github.io/koushu-handan/phone-gate-kit/kumi.html）は、ある時だけ状態の番号を控える（本筋ではない・失敗しても進む）。
//   ＊画面の見本：本人の画面は使わない。phone-gate-kit/sets/jantama/kumi.json の割合と templates.json／dora-templates.json
//     （牌の絵＝24x32 の画素）で 1760x812 の作り画面を3枚（手牌13枚＋ドラ1枚）組む。
//   ＊指の操作：Emulation.setTouchEmulationEnabled ＋ Input.dispatchTouchEvent（touchStart／touchMove／touchEnd）。写真を選ぶ所だけは
//     選択窓が開けないので DOM.setFileInputFiles で入れる（「写真を選ぶ」の釦そのものの押しは対象外と明記）。
//   ＊書き出しは a.click を横取りして中身を拾う（頁の中の一時の手入れ・本体へは入れない）。
//   出る物：reports/w591-kumi-shots/NN-段.png／reports/w591-kumi-out.json（出来た kumi.json）／reports/w591-kumi.md
//   使い方：node scratchpad/jobs/w591-kumi.js （雲）／ --dry （ブラウザ無し：読み込みと作り画面の材料だけ）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..');
const DRY = process.argv.includes('--dry');
const VW = 390, VH = 844, DSF = 3, LIMIT_MS = 240000;
const PAGE = path.join(ROOT, 'phone-gate-kit', 'kumi.html');
const SETD = path.join(ROOT, 'phone-gate-kit', 'sets', 'jantama');
const OUTD = path.join(ROOT, 'reports', 'w591-kumi-shots'), OUTJ = path.join(ROOT, 'reports', 'w591-kumi-out.json'), MD = path.join(ROOT, 'reports', 'w591-kumi.md');
const PUBLIC = 'https://kfsr148-art.github.io/koushu-handan/phone-gate-kit/kumi.html';
let bad = 0;
const ok = (m) => console.log('  ✓ ' + m), ng = (m) => { console.log('  ✗ ' + m); bad++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const KUMI = JSON.parse(fs.readFileSync(path.join(SETD, 'kumi.json'), 'utf8'));
const TPL = JSON.parse(fs.readFileSync(path.join(SETD, 'templates.json'), 'utf8'));
const DTPL = JSON.parse(fs.readFileSync(path.join(SETD, 'dora-templates.json'), 'utf8'));
const KEYS = []; ['m', 'p', 's'].forEach((s) => { for (let n = 1; n <= 9; n++) KEYS.push(s + n); }); ['E', 'S', 'W', 'N', 'P', 'F', 'C'].forEach((k) => KEYS.push(k));
const ALL = KEYS.concat(['m5r', 'p5r', 's5r']).filter((k) => TPL[k]);       // 作り画面で名前を付ける牌（見本のある物）
const LAB = { E: '東', S: '南', W: '西', N: '北', P: '白', F: '發', C: '中', m5r: '赤五萬', p5r: '赤五筒', s5r: '赤五索' };
const labelOf = (k) => LAB[k] || (k[1] + { m: '萬', p: '筒', s: '索' }[k[0]]);
const HAND_KEYS = [ALL.slice(0, 13), ALL.slice(13, 26), ALL.slice(26).concat(ALL.slice(0, 13 - (ALL.length - 26)))];
const DORA_KEYS = ['p9', 's4', 'p7'].filter((k) => DTPL[k]);
while (DORA_KEYS.length < 3) DORA_KEYS.push(Object.keys(DTPL)[DORA_KEYS.length]);
const SW = KUMI.frame.width, SH = Math.round(SW / KUMI.frame.aspect);

/* 作り画面を組む式（ブラウザの中で回す）。手牌の列は hand の四角にぴったり13等分で敷き、ドラは dora の四角に一枚 */
const MAKE = "(function(P){var SW=P.SW,SH=P.SH;function img(f){var c=document.createElement('canvas');c.width=24;c.height=32;var g=c.getContext('2d'),d=g.createImageData(24,32);for(var i=0,j=0;i<f.length;i+=3,j+=4){d.data[j]=f[i];d.data[j+1]=f[i+1];d.data[j+2]=f[i+2];d.data[j+3]=255;}g.putImageData(d,0,0);return c;}"
  + "return P.photos.map(function(ph){var c=document.createElement('canvas');c.width=SW;c.height=SH;var g=c.getContext('2d');var gr=g.createLinearGradient(0,0,0,SH);gr.addColorStop(0,'#1d3b2f');gr.addColorStop(1,'#0e2219');g.fillStyle=gr;g.fillRect(0,0,SW,SH);"
  + "g.fillStyle='#2a5a46';g.fillRect(SW*0.3,SH*0.3,SW*0.4,SH*0.3);"
  + "var h=P.hand,x1=h.x1*SW,y1=h.y1*SH,cw=(h.x2-h.x1)*SW/13,ch=(h.y2-h.y1)*SH;ph.hand.forEach(function(f,i){g.drawImage(img(f),x1+cw*i,y1,cw,ch);});"
  + "var d=P.dora;g.fillStyle='#000';g.fillRect(d.x1*SW-3,d.y1*SH-3,(d.x2-d.x1)*SW+6,(d.y2-d.y1)*SH+6);g.drawImage(img(ph.dora),d.x1*SW,d.y1*SH,(d.x2-d.x1)*SW,(d.y2-d.y1)*SH);"
  + "return c.toDataURL('image/png');});})";

/* 押せる的を測る式：<44px・間隔<8px・横はみ出し */
const AUDIT = "(function(){var iw=window.innerWidth,els=Array.prototype.slice.call(document.querySelectorAll('button,label.btn,input[type=text],#cv')).filter(function(e){var r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).display!=='none';});"
  + "var rs=els.map(function(e){var r=e.getBoundingClientRect();return {id:e.id||'',t:(e.textContent||e.id||e.tagName).slice(0,12),x:r.left,y:r.top+scrollY,w:r.width,h:r.height};});"
  + "var small=rs.filter(function(r){return r.w<43.5||r.h<43.5;}).map(function(r){return r.t+'('+Math.round(r.w)+'x'+Math.round(r.h)+')';});"
  + "var tight=0,ex=[];for(var i=0;i<rs.length;i++)for(var j=i+1;j<rs.length;j++){var a=rs[i],b=rs[j];var gx=Math.max(b.x-(a.x+a.w),a.x-(b.x+b.w)),gy=Math.max(b.y-(a.y+a.h),a.y-(b.y+b.h));var gap=Math.max(gx,gy);if(gx<0&&gy<0)continue;if(gap<8-0.5&&(gx<0||gy<0||Math.hypot(gx,gy)<8)){tight++;if(ex.length<4)ex.push(a.t+'|'+b.t+':'+Math.round(Math.max(gap,0)));}}"
  + "var over=Array.prototype.slice.call(document.querySelectorAll('body *')).filter(function(e){var r=e.getBoundingClientRect();return r.width>0&&r.right>iw+0.5;}).map(function(e){return e.tagName+(e.id?'#'+e.id:'')+'→'+Math.round(e.getBoundingClientRect().right);}).slice(0,6);"
  + "return {n:rs.length,small:small,tight:tight,tightEx:ex,sw:document.documentElement.scrollWidth,iw:iw,over:over,docH:Math.ceil(document.documentElement.scrollHeight)};})()";

function findBrowser() {
  const c = [process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env['ProgramFiles'] && process.env['ProgramFiles'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter((p) => p && fs.existsSync(p));
  return c[0] || null;
}

const md = [], steps = [];
function flush(extra) {
  const L = ['# 枠 591 の B：組を作る頁（kumi.html）を iPhone の幅で通した結果', '',
    '視野 ' + VW + 'x' + VH + '（mobile・倍率 ' + DSF + '・touch の出来事）。頁＝作業木の phone-gate-kit/kumi.html（file://）。作り画面 ' + SW + 'x' + SH + ' を3枚（手牌13枚＋ドラ1枚）。', ''];
  L.push('| 段 | 結果 | 的の数 | 44px 未満 | 間隔 8px 未満の組 | 横はみ出し | メモ |', '|---|---|---|---|---|---|---|');
  steps.forEach((s) => L.push('| ' + s.name + ' | ' + s.res + ' | ' + (s.n || '') + ' | ' + (s.small && s.small.length ? s.small.length + '：' + s.small.slice(0, 5).join(' ') : '0') + ' | ' + (s.tight || 0) + (s.tightEx && s.tightEx.length ? '（' + s.tightEx.join(' ') + '）' : '') + ' | ' + (s.over && s.over.length ? s.over.join(' ') : (s.sw > s.iw ? 'scrollWidth ' + s.sw + '>' + s.iw : 'なし')) + ' | ' + (s.note || '') + ' |'));
  L.push('', ...md);
  if (extra) L.push('', ...extra);
  L.push('', '結果：' + (bad ? 'FAIL ' + bad + '件' : '全てPASS') + (DRY ? '（--dry）' : ''));
  try { fs.mkdirSync(path.dirname(MD), { recursive: true }); fs.writeFileSync(MD, L.join('\n') + '\n', 'utf8'); } catch (e) { }
}

function shootAndRun(browser, tmp) {
  return new Promise((resolve) => {
    const child = cp.spawn(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--remote-debugging-port=0', '--no-sandbox',
      '--user-data-dir=' + path.join(tmp, 'prof'), '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--mute-audio', 'about:blank'],
      { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
    let done = false, errBuf = '';
    const fin = (r) => { if (done) return; done = true; clearTimeout(hard); try { child.kill('SIGKILL'); } catch (e) { } resolve(r); };
    const hard = setTimeout(() => fin({ err: '上限 ' + LIMIT_MS + 'ms で切った' }), LIMIT_MS);
    child.on('exit', () => fin({ err: 'ブラウザが先に落ちた' }));
    child.stderr.on('data', (d) => { errBuf += d; const m = /DevTools listening on (ws:\/\/[^\s]+)/.exec(errBuf); if (m && !child._s) { child._s = true; run(m[1]).then(fin, (e) => fin({ err: e.message })); } });
    async function run(wsUrl) {
      const ws = new WebSocket(wsUrl); let id = 0; const pend = new Map();
      ws.onmessage = (ev) => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } };
      await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('ws')); });
      const t = await new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method: 'Target.createTarget', params: { url: 'about:blank' } })); });
      const sid = await new Promise((res, rej) => { const i = ++id; pend.set(i, { res: (r) => res(r.sessionId), rej }); ws.send(JSON.stringify({ id: i, method: 'Target.attachToTarget', params: { targetId: t.targetId, flatten: true } })); });
      const send = (method, params) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params: params || {}, sessionId: sid })); });
      const ev = async (expr) => { const r = await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: expr }); if (r.exceptionDetails) throw new Error('式の例外：' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text)); return r.result.value; };
      const touch = async (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts });
      const tap = async (x, y) => { await touch('touchStart', [{ x, y }]); await sleep(40); await touch('touchEnd', []); await sleep(60); };
      const drag = async (x1, y1, x2, y2) => {
        await touch('touchStart', [{ x: x1, y: y1 }]); await sleep(40);
        for (let i = 1; i <= 8; i++) { await touch('touchMove', [{ x: x1 + (x2 - x1) * i / 8, y: y1 + (y2 - y1) * i / 8 }]); await sleep(25); }
        await touch('touchEnd', []); await sleep(120);
      };
      /* 的の真ん中を（見える所へ運んでから）押す。無ければ null */
      const centerOf = (sel, txt) => ev("(function(){var s=" + JSON.stringify(sel) + ",t=" + JSON.stringify(txt || null) + ";var e=Array.prototype.slice.call(document.querySelectorAll(s)).filter(function(x){return t===null||x.textContent.replace(/ ✔/,'')===t;})[0];if(!e)return null;e.scrollIntoView({block:'center'});var r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height,l:r.left,t:r.top,r:r.right,b:r.bottom};})()");
      const cur = { name: '', small: [] };
      const tapSel = async (sel, txt, what) => {
        const c = await centerOf(sel, txt);
        if (!c) { cur.stuck = (cur.stuck || []); cur.stuck.push(what || sel + ' が見つからない'); return false; }
        if (c.w < 43.5 || c.h < 43.5) cur.small.push((what || sel) + '(' + Math.round(c.w) + 'x' + Math.round(c.h) + ')');
        if (c.l < -0.5 || c.r > VW + 0.5) { cur.stuck = (cur.stuck || []); cur.stuck.push((what || sel) + ' が視野の横の外'); }
        await sleep(60); const c2 = await centerOf(sel, txt); await tap(c2.x, c2.y); return true;
      };
      const shot = async (nn, name) => {
        const a = await ev(AUDIT);
        const s = { name: nn + ' ' + name, n: a.n, small: a.small.concat(cur.small), tight: a.tight, tightEx: a.tightEx, sw: a.sw, iw: a.iw, over: a.over };
        const stuck = cur.stuck || [];
        s.res = stuck.length ? '詰まった：' + stuck.join('／') : '出来た';
        if (stuck.length) bad++;
        s.note = cur.note || '';
        steps.push(s); cur.small = []; cur.stuck = []; cur.note = '';
        try { const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: VW, height: Math.max(VH, a.docH), scale: 1 } }); fs.mkdirSync(OUTD, { recursive: true }); fs.writeFileSync(path.join(OUTD, 'step' + nn + '.png'),   /* 名は ASCII だけ（雲の tar が日本語の名で落ちた・枠 591） */ Buffer.from(r.data, 'base64')); } catch (e) { s.note += ' 写し失敗：' + e.message; }
        flush();
      };
      const statusText = () => ev("document.getElementById('status').innerText");

      await send('Page.enable'); await send('DOM.enable');
      await send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: DSF, mobile: true, screenWidth: VW, screenHeight: VH });
      await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await send('Page.navigate', { url: 'file:///' + PAGE.replace(/\\/g, '/') });
      await sleep(1500);

      /* 01 開いた */
      cur.note = '最初の画面';
      await shot('01', '開いた');

      /* 02 写真を取り込む（作り画面3枚） */
      const pngs = await ev('(' + MAKE + ')(' + JSON.stringify({ SW, SH, hand: KUMI.hand, dora: KUMI.dora, photos: HAND_KEYS.map((ks, i) => ({ hand: ks.map((k) => TPL[k]), dora: DTPL[DORA_KEYS[i]] })) }) + ')');
      const files = pngs.map((d, i) => { const f = path.join(tmp, 'screen' + (i + 1) + '.png'); fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')); return f; });
      const doc = await send('DOM.getDocument', { depth: 1 });
      const inp = await send('DOM.querySelector', { nodeId: doc.root.nodeId, selector: '#files' });
      await send('DOM.setFileInputFiles', { files, nodeId: inp.nodeId });
      await sleep(1200);
      const pno = await ev("document.getElementById('pno').textContent");
      if (!/1 \/ 3/.test(pno)) { cur.stuck = ['写真の取り込みが 3 枚にならない（' + pno + '）']; }
      cur.note = '写真を選ぶ釦の押し（選択窓）は雲の Chrome で開けないので、入力欄へ直に入れた。「' + pno + '」';
      /* 的の大きさだけは写真を選ぶ釦（label.btn）も測る */
      const lc = await centerOf('label.btn', null); if (lc && (lc.w < 43.5 || lc.h < 43.5)) cur.small.push('写真を選ぶ(' + Math.round(lc.w) + 'x' + Math.round(lc.h) + ')');
      await shot('02', '写真を取り込む');

      /* 画面の座標：canvas の外枠（CSS px）から割合を逆算して指でなぞる */
      const box = async () => ev("(function(){var c=document.getElementById('cv');c.scrollIntoView({block:'center'});var r=c.getBoundingClientRect();return {l:r.left,t:r.top,w:r.width,h:r.height};})()");
      const dragRect = async (rc, mode, name) => {
        const mc = await centerOf(mode === 'hand' ? '#mHand' : '#mDora', null);
        if (!mc) { cur.stuck = (cur.stuck || []).concat(['モード釦が無い']); return; }
        if (mc.w < 43.5 || mc.h < 43.5) cur.small.push(name + '(' + Math.round(mc.w) + 'x' + Math.round(mc.h) + ')');
        await tap(mc.x, mc.y);
        const b = await box(); await sleep(80);
        const f = (v, o, len) => o + v * len;
        const x1 = f(rc.x1, b.l, b.w), y1 = Math.min(f(rc.y1, b.t, b.h), b.t + b.h - 0.5), x2 = f(rc.x2, b.l, b.w), y2 = Math.min(f(rc.y2, b.t, b.h), b.t + b.h - 0.5);
        cur.note = '囲んだ四角（CSS px）：' + Math.round(x2 - x1) + 'x' + Math.round(y2 - y1) + '（canvas の幅 ' + Math.round(b.w) + 'px・高さ ' + Math.round(b.h) + 'px）';
        await drag(x1, y1, x2, y2);
      };
      /* 03 手牌の帯を囲む */
      await dragRect(KUMI.hand, 'hand', '手牌の列を囲む');
      const nCut = await ev("document.querySelectorAll('#strip .cut').length");
      if (nCut !== 13) { cur.stuck = (cur.stuck || []).concat(['手牌の切り出しが 13 個にならない（' + nCut + '）']); }
      await shot('03', '手牌の帯を囲む');

      /* 04 ドラを囲む */
      await dragRect(KUMI.dora, 'dora', 'ドラ表示牌を囲む');
      const dinfo = await ev("document.getElementById('dinfo').innerText");
      if (/見つかりません/.test(dinfo)) { cur.stuck = (cur.stuck || []).concat(['ドラの面が取れない：' + dinfo]); }
      cur.note += ' ／ ドラ欄：' + dinfo;
      await shot('04', 'ドラを囲む');

      /* 05〜07 写真ごとに手牌13枚に名前→ドラに名前→次の写真 */
      const ndp = [];
      for (let p = 0; p < 3; p++) {
        const nn = '0' + (5 + p);
        const keys = HAND_KEYS[p];
        let named = 0;
        for (const k of keys) {
          if (p === 2 && named >= ALL.length - 26) break;            // 三枚目は残りの牌だけ（重ねは名前を付けない）
          const okTap = await tapSel('#pal button', labelOf(k), '名前：' + labelOf(k)); if (okTap) named++;
        }
        const dk = DORA_KEYS[p];
        await tapSel('#dpal button', labelOf(dk), 'ドラの名前：' + labelOf(dk));
        ndp.push(dk);
        cur.note = '写真 ' + (p + 1) + ' 枚目：手牌の名前 ' + named + ' 個・ドラ ' + labelOf(dk) + '／' + (await statusText()).replace(/\n/g, ' ').slice(0, 90);
        await shot(nn, '名前を付ける-写真' + (p + 1));
        if (p < 2) { await tapSel('#next', null, '次の写真'); await sleep(300); }
      }

      /* 08 いまの揃い具合 */
      const st = await statusText();
      cur.note = st.replace(/\n/g, ' ／ ');
      await shot('08', '揃い具合');

      /* 09 書き出す（a.click を横取りして中身を拾う） */
      await ev("(function(){window.__dl={};var m={};var cu=URL.createObjectURL.bind(URL);URL.createObjectURL=function(b){var u=cu(b);m[u]=b;return u;};HTMLAnchorElement.prototype.click=function(){var b=m[this.href],n=this.download;if(b)b.text().then(function(t){window.__dl[n]=t;});};})()");
      await tapSel('#out', null, '組を書き出す');
      await sleep(1800);
      const dl = await ev('JSON.stringify(window.__dl)');
      const got = JSON.parse(dl || '{}');
      cur.note = '書き出された：' + Object.keys(got).join('・');
      if (!got['kumi.json'] || !got['templates.json'] || !got['dora-templates.json']) cur.stuck = (cur.stuck || []).concat(['三つ（kumi.json・templates.json・dora-templates.json）が揃わない']);
      await shot('09', '書き出す');
      return { got };
    }
  });
}

function compare(got) {
  const L = ['## 出来た kumi.json と作り画面の置き位置とのずれ', ''];
  let kj = null; try { kj = JSON.parse(got['kumi.json']); } catch (e) { }
  if (!kj) { L.push('kumi.json が読めない'); ng('kumi.json が読めない'); return L; }
  fs.mkdirSync(path.dirname(OUTJ), { recursive: true }); fs.writeFileSync(OUTJ, JSON.stringify(kj, null, 2) + '\n', 'utf8');
  L.push('出力：reports/w591-kumi-out.json', '', '| 欄 | 置いた割合 | 出来た割合 | ずれ（割合） | ずれ（作り画面 ' + SW + 'x' + SH + ' の画素） |', '|---|---|---|---|---|');
  let worst = 0;
  ['hand', 'dora'].forEach((n) => ['x1', 'y1', 'x2', 'y2'].forEach((k) => {
    const a = KUMI[n][k], b = kj[n][k], d = b - a, px = Math.abs(d) * ((k[0] === 'x') ? SW : SH); worst = Math.max(worst, px);
    L.push('| ' + n + '.' + k + ' | ' + a.toFixed(3) + ' | ' + b.toFixed(4) + ' | ' + (d >= 0 ? '+' : '') + d.toFixed(4) + ' | ' + px.toFixed(1) + ' |');
  }));
  L.push('', '最大のずれ：' + worst.toFixed(1) + ' 画素（作り画面の上）。手牌の1枚の幅は ' + (((KUMI.hand.x2 - KUMI.hand.x1) * SW) / 13).toFixed(1) + ' 画素・ドラの四角は ' + ((KUMI.dora.x2 - KUMI.dora.x1) * SW).toFixed(0) + 'x' + ((KUMI.dora.y2 - KUMI.dora.y1) * SH).toFixed(0) + ' 画素。');
  L.push('（指でなぞる画面は幅約 366 CSS px。1 CSS px ＝ 割合で約 0.0027・作り画面で約 4.8 画素。ずれの大半はこの刻み。）');
  try {
    const t = JSON.parse(got['templates.json']), d = JSON.parse(got['dora-templates.json']);
    const exp = new Set(ALL), have = Object.keys(t);
    L.push('', '手牌の見本：' + have.length + ' 種類が出来た（作り画面に置いた ' + exp.size + ' 種類のうち）。ドラの見本：' + Object.keys(d).length + ' 種類（' + Object.keys(d).join('・') + '）。');
    let tot = 0, cnt = 0; have.forEach((k) => { if (TPL[k] && t[k]) { let s = 0; for (let i = 0; i < t[k].length; i++) s += Math.abs(t[k][i] - TPL[k][i]); tot += s / t[k].length; cnt++; } });
    L.push('元の見本 templates.json との画素の平均の差：' + (cnt ? (tot / cnt).toFixed(1) : '—') + '（0〜255。小さいほど元の牌の絵どおりに切り出せた）。');
    if (have.length < exp.size) { L.push('足りない：' + ALL.filter((k) => !t[k]).map(labelOf).join(' ')); ng('手牌の見本が足りない'); } else ok('手牌の見本 ' + have.length + ' 種類');
  } catch (e) { L.push('見本の読み取りに失敗：' + e.message); }
  if (worst > 12) { ng('出来た割合のずれが大きい（' + worst.toFixed(1) + ' 画素）'); } else ok('割合のずれ ' + worst.toFixed(1) + ' 画素以内');
  return L;
}

async function pubStatus() {
  try { const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), 8000); const r = await fetch(PUBLIC, { method: 'GET', signal: ac.signal }); clearTimeout(tm); return PUBLIC + ' → HTTP ' + r.status; }
  catch (e) { return PUBLIC + ' → 取れず（' + e.message + '）'; }
}

(async function main() {
  console.log('枠 591 の B：組を作る頁を iPhone の幅で通す（' + VW + 'x' + VH + '・倍率 ' + DSF + '）');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w591-kumi-'));
  let extra = null;
  try {
    if (!fs.existsSync(PAGE)) { ng('phone-gate-kit/kumi.html が無い'); return; }
    const html = fs.readFileSync(PAGE, 'utf8');
    ['mHand', 'mDora', 'cv', 'files', 'pal', 'dpal', 'out', 'next'].forEach((i) => { if (html.indexOf('id="' + i + '"') < 0) ng('頁に #' + i + ' が無い（頁の作りが変わった）'); });
    ok('kumi.html を読んだ（' + html.length + ' 字）・牌 ' + ALL.length + ' 種類・作り画面 ' + SW + 'x' + SH + '・手牌の組 ' + HAND_KEYS.map((a) => a.length).join('/') + '・ドラ ' + DORA_KEYS.join(','));
    md.push('頁の公開の道：' + (DRY ? '（--dry では取らない）' : await pubStatus()) + '。この走りは作業木の同じ頁を file:// で開いた（本体からの kumi.html の道はリポジトリ直下には無い）。', '',
      '見るべき所：的が44px未満の物／横はみ出し／ドラの四角は指でなぞる画面（幅約 366px）の上で約 11x15 px しかない点（段 04 のメモ）。');
    if (DRY) { return; }
    const br = findBrowser();
    if (!br) { ng('ブラウザが無い（撮れない）'); md.push('ブラウザが無いので通せなかった（PASS ではない）。'); return; }
    const r = await shootAndRun(br, tmp);
    if (r.err) { ng('通し切れなかった：' + r.err); md.push('通し切れなかった：' + r.err); return; }
    extra = compare(r.got);
    steps.forEach((s) => { if (/^詰まった/.test(s.res)) console.log('  ・ ' + s.name + ' ' + s.res); });
  } catch (e) { ng('例外：' + e.message); md.push('例外：' + e.stack); }
  finally {
    if (!DRY) flush(extra);
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
    console.log(bad ? 'FAIL ' + bad + '件' : '全てPASS' + (DRY ? '（--dry）' : ''));
    process.exitCode = bad ? 1 : 0;
  }
})();
