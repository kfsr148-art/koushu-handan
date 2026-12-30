// 直す前・後の panel.html を作り値の state.json（今の 3 行の形）で開き、「鳴らし直す」を押した箱を撮る（本物の ntfy は叩かない・fetch は作り値）
// node shot.js <ブラウザ> <panel.html> <出す png> <幅> <作業の置き場>
'use strict';
const cp = require('child_process'), path = require('path'), fs = require('fs');
const [browser, src, png, W, tmp] = process.argv.slice(2);
const vw = Number(W) || 390, now = Math.floor(Date.now() / 1000);
const rows = [
  { no: '1216', name: '枠 1216：控えの預けを直し、跡の無い枠を確かめる', min: 518, over: 659, why: '本人の手が要る：控えの押しにも門を掛けるか。掛けるなら…／橋かパネルでどれにするかを一行。決まるまでは…', te: true },
  { no: '1216', name: '枠 1216：今：控えを打ち直して commit と押しを見る', min: 421, over: 392, why: '本人の手が要る：控えの押しにも門を掛けるか。掛けるなら…／橋かパネルでどれにするかを一行。決まるまでは…', te: true },
  { no: '1226', name: '枠 1226：今：札', min: 344, over: 347, why: '本人の手が要る：10 時ごろの一回の貼りだけ（その一行はまとめた紙が返った後に札で出す）…', te: true }];
const st = { stat: '手待ち', statAt: now - 60, at: now, ev: 'Stop', evAt: now - 60, panelView: { stall: { at: now - 120, rows: rows, after: {} } } };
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
  for (let k = 0; k < 40; k++) { await new Promise(r => setTimeout(r, 300)); try { const v = (await send('Runtime.evaluate', { expression: "!!document.getElementById('btnNarashi')", returnByValue: true }, sid)).result.value; if (v) { break; } } catch (e) { } }
  await new Promise(r => setTimeout(r, 1500));
  const ev = async x => (await send('Runtime.evaluate', { expression: x, returnByValue: true }, sid)).result.value;
  await ev("(function(){var b=document.getElementById('btnNarashi');if(b)b.click();return 1;})()");
  await new Promise(r => setTimeout(r, 700));
  const R = await ev("(function(){var b=document.getElementById('btnNarashi'),x=document.getElementById('narashiBox');if(!b||!x)return {miss:[!!b,!!x],url:location.href,len:document.body?document.body.innerHTML.length:0};var p=b.getBoundingClientRect(),q=x.getBoundingClientRect();return {y:Math.min(p.top,q.top)+scrollY,h:Math.max(p.bottom,q.bottom)-Math.min(p.top,q.top),btn:b.textContent,docW:document.documentElement.scrollWidth,vw:document.documentElement.clientWidth};})()");
  console.log(JSON.stringify(R));
  if (R) { const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: Math.max(0, R.y - 8), width: vw, height: R.h + 16, scale: 1 } }, sid); fs.writeFileSync(png, Buffer.from(s.data, 'base64')); console.log('撮った ' + png); }
  try { await send('Browser.close', {}); } catch (e) { }
  bye(0);
}
