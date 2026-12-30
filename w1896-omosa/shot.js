// 紙 1896：panel.html を作り値の state.json（panelView.omosa）で開き、「見張りの重さ」を押した箱を撮る（本物の ntfy は叩かない・fetch は作り値）
//   node w1896-omosa/shot.js <ブラウザ> <panel.html> <出す png> <幅> <作業の置き場> [<2台目の数の json（kazoe.js の出した物）>]
//   1台目は作り値（11 の見張り・3 桁の数・「待ちの登録」の今日だけ普段の 2 倍を超えて赤・12-26 は 0・12-24 は「－」）。2台目は渡した json（無ければ作り値）。
//   w1865-narashi/shot.js の形をそのまま使う（20 秒で切る・終わったらブラウザを落とす）
'use strict';
const cp = require('child_process'), path = require('path'), fs = require('fs');
const [browser, src, png, W, tmp, niFile] = process.argv.slice(2);
const vw = Number(W) || 390, now = Math.floor(Date.now() / 1000);
const AT = '2026-12-30T16:13:00+09:00', D7 = ['12-30', '12-29', '12-28', '12-27', '12-26', '12-25', '12-24'];
const hiOf = (vals) => { const o = {}; vals.forEach((v, i) => { if (v !== null) { o[D7[i]] = v; } }); return o; };
const NA = ['秒の書き忘れ', '長い命令', '窓の中で待つ', '待ちの登録', '広い Grep', '重い物は雲へ', 'ぶつかり', 'つなぎ方'];
const ichi = { v: 1, at: AT, dai: 1, rows: NA.map((na, i) => ({ na: na, hi: hiOf(na === '待ちの登録' ? [30, 5, 6, 4, 5, 5, null] : [212 - i * 25, 198 - i * 23, 220 - i * 26, 205 - i * 24, 0, 210 - i * 25, null]) })) };
let ni = { v: 1, at: AT, dai: 2, rows: NA.slice(0, 5).map((na, i) => ({ na: na, hi: hiOf([389 - i * 70, 194 - i * 40, 9, null, null, null, null]) })) };
if (niFile) { ni = JSON.parse(fs.readFileSync(niFile, 'utf8')); }
const st = { stat: '手待ち', statAt: now - 60, at: now, ev: 'Stop', evAt: now - 60, panelView: { omosa: { ichi: ichi, ni: ni } } };
const raw = fs.readFileSync(src, 'utf8'), pv = (/var PANEL_VER = '([0-9]+)'/.exec(raw) || [])[1] || '0';
const stub = '<script>(function(){var S=' + JSON.stringify(st) + ';var J=function(o){return Promise.resolve({ok:true,status:200,json:function(){return Promise.resolve(o);},text:function(){return Promise.resolve(typeof o==="string"?o:JSON.stringify(o));}});};window.fetch=function(u){u=String(u);if(u.indexOf("state.json")>=0)return J(S);if(u.indexOf("panel-ver.txt")>=0)return J("' + pv + '");if(u.indexOf("notices.json")>=0||u.indexOf("ntfy-sent.json")>=0)return J([]);return J({});};window.EventSource=undefined;window.WebSocket=undefined;})();</script>';

const html = raw.replace(/<body([^>]*)>/, m => m + stub);
const f = path.join(tmp, 'shot-' + path.basename(png, '.png') + '.html');
fs.writeFileSync(f, html, 'utf8'); fs.copyFileSync(path.join(path.dirname(src), 'panel-core.js'), path.join(tmp, 'panel-core.js'));
const prof = path.join(tmp, 'prof-' + process.pid);
const child = cp.spawn(browser, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true });
let err = '', done = false; const bye = c => { if (done) return; done = true; try { child.kill('SIGKILL'); } catch (e) { } setTimeout(() => process.exit(c), 50); };
setTimeout(() => { console.log('時間切れ'); bye(1); }, 20000);
child.stderr.on('data', d => { err += d; const m = /DevTools listening on (ws:\/\/[^\s]+)/.exec(err); if (m && !child._s) { child._s = 1; go(m[1]).catch(e => { console.log('ERR ' + e.message); bye(1); }); } });
async function go(u) {
  const ws = new WebSocket(u); let id = 0; const pend = new Map();
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } };
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('ws')); });
  const send = (method, params, sessionId) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify(Object.assign({ id: i, method, params: params || {} }, sessionId ? { sessionId } : {}))); });
  const t = await send('Target.createTarget', { url: 'about:blank' }), sid = (await send('Target.attachToTarget', { targetId: t.targetId, flatten: true })).sessionId;
  await send('Page.enable', {}, sid);
  await send('Emulation.setDeviceMetricsOverride', { width: vw, height: 1600, deviceScaleFactor: 1, mobile: true, screenWidth: vw, screenHeight: 1600 }, sid);
  await send('Page.navigate', { url: 'file:///' + f.replace(/\\/g, '/') }, sid);
  for (let k = 0; k < 40; k++) { await new Promise(r => setTimeout(r, 300)); try { const v = (await send('Runtime.evaluate', { expression: "!!document.getElementById('btnOmosa')", returnByValue: true }, sid)).result.value; if (v) { break; } } catch (e) { } }
  await new Promise(r => setTimeout(r, 1500));
  const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true }, sid)).result.value;
  await ev("(function(){var b=document.getElementById('btnOmosa');if(b)b.click();return 1;})()");
  await new Promise(r => setTimeout(r, 700));
  const R = await ev("(function(){var b=document.getElementById('ihenRow'),x=document.getElementById('omosaBox');if(!b||!x)return {miss:[!!b,!!x]};x.scrollIntoView&&x.scrollIntoView({block:'nearest'});var p=b.getBoundingClientRect(),q=x.getBoundingClientRect(),ts=[].slice.call(x.querySelectorAll('table')).map(function(t){return {r:Math.round(t.getBoundingClientRect().right),sw:t.scrollWidth,cw:t.clientWidth};});return {y:Math.min(p.top,q.top)+scrollY,h:Math.max(p.bottom,q.bottom)-Math.min(p.top,q.top),open:!x.hidden,red:x.querySelectorAll('td.om-r').length,ts:ts,boxR:Math.round(q.right),docW:document.documentElement.scrollWidth,vw:document.documentElement.clientWidth};})()");
  console.log(JSON.stringify(R));
  if (R && !R.miss) { const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: Math.max(0, R.y - 8), width: vw, height: R.h + 16, scale: 1 } }, sid); fs.writeFileSync(png, Buffer.from(s.data, 'base64')); console.log('撮った ' + png); }
  try { await send('Browser.close', {}); } catch (e) { }
  bye(0);
}
