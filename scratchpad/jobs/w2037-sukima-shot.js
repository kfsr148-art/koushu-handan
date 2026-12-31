// w2037-sukima-shot.js — 紙 2037（panel v419）：公開の返事パネルを 390px で開き、週の棒の今の色と青の境を大きくした写しで、上下の角に下地の灰が見えないかを見る（雲・ubuntu の headless Chromium）。w2034-ao-shot.js を写して、境の測りと大きな写しを足した。
//   ＊VAIO ではブラウザを立てない（作法18・41）。job.yml がこの台本の変わった押しで回し、写しを reports/ へ置く。
//   ＊開くのは公開の頁そのもの（作り値は入れない・外へは何も送らない。読むのは頁が自分で読む state.json・usage.json だけ）。
//   ＊公開の panel-ver.txt が 418 以上になるまで最大 20 分待ってから開く（配信は check.yml の後段）。
//   ＊計算：青の長さ（%）＝ panelView.usageBand.week.ratePerHour ×（panelView.all.fullEndSec − 今）÷ 3600、棒の右の端（100 − 週の%）で止める（panel-core.js の weekAhead と同じ）。
//   出る物：reports/w2037-sukima-390.png（頁の上の部分）・reports/w2037-sukima-390-usage.png（使用量の三本だけ）・reports/w2037-sukima-390-zoom.png（境の左右 16px を 12 倍）と、この綴りの測った数（今の色の角・境の右上と右下の点に在る物）。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const ROOT = path.resolve(__dirname, '..', '..');
const BASE = 'https://kfsr148-art.github.io/koushu-handan/';
const STATE = 'https://kfsr148-art.github.io/koushu-state/state.json';
const WANT_VER = 419, VW = 390, VH = 844;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let bad = 0;
const ok = m => console.log('  ✓ ' + m), ng = m => { console.log('  ✗ ' + m); bad++; };

function findBrowser() { return ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(p => fs.existsSync(p))[0] || null; }

async function waitVer() {
  for (let i = 0; i < 80; i++) {
    try { const t = (await (await fetch(BASE + 'panel-ver.txt?_t=' + Date.now(), { cache: 'no-store' })).text()).trim(); if (Number(t) >= WANT_VER) { return t; } if (i % 8 === 0) { console.log('  公開の panel-ver.txt は ' + t + '（' + WANT_VER + ' を待つ）'); } } catch (e) { }
    await sleep(15000);
  }
  return '';
}

async function main() {
  console.log('# 紙 2037 公開の頁 390px：週の棒の今の色と青の境の隙間');
  const v = await waitVer();
  if (!v) { ng('公開の panel-ver.txt が 20 分たっても ' + WANT_VER + ' にならない'); return; }
  ok('公開の panel-ver.txt ＝ ' + v);
  const br = findBrowser(); if (!br) { ng('ブラウザが無い'); return; }
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'w2037-'));
  const child = cp.spawn(br, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-sandbox', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--no-first-run', '--no-default-browser-check', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((res, rej) => { let b = ''; const t = setTimeout(() => rej(new Error('DevTools が出ない')), 30000); child.stderr.on('data', d => { b += d; const m = /DevTools listening on (ws:\/\/[^\s]+)/.exec(b); if (m) { clearTimeout(t); res(m[1]); } }); });
  const ws = new WebSocket(wsUrl); let id = 0; const pend = new Map(), errs = [];
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') { errs.push('exception: ' + ((m.params.exceptionDetails && (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || m.params.exceptionDetails.text)) || '').slice(0, 200)); }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') { errs.push('console.error: ' + (m.params.args || []).map(a => a.value || a.description || '').join(' ').slice(0, 200)); }
    if (m.method === 'Log.entryAdded' && m.params.entry && m.params.entry.level === 'error') { errs.push('log: ' + String(m.params.entry.text || '').slice(0, 200) + ' ' + String(m.params.entry.url || '').slice(0, 120)); } };
  await new Promise(r => { ws.onopen = r; });
  const send = (method, params, sid) => new Promise((res, rej) => { const i = ++id; pend.set(i, { res, rej }); ws.send(JSON.stringify(Object.assign({ id: i, method, params: params || {} }, sid ? { sessionId: sid } : {}))); });
  try {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId: sid } = await send('Target.attachToTarget', { targetId, flatten: true });
    await send('Runtime.enable', {}, sid); await send('Log.enable', {}, sid); await send('Page.enable', {}, sid);
    await send('Emulation.setDeviceMetricsOverride', { width: VW, height: VH, deviceScaleFactor: 2, mobile: true }, sid);
    await send('Page.navigate', { url: BASE + 'panel.html?_t=' + Date.now() }, sid);
    let k = null;
    for (let i = 0; i < 60; i++) {
      await sleep(1000);
      const r = await send('Runtime.evaluate', { returnByValue: true, expression: '(function(){var R=function(e){var r=e.getBoundingClientRect();return{l:r.left,r:r.right,w:r.width,t:r.top,h:r.height};};var bar=document.querySelector("#usageTag .u-bar.u-wk");if(!bar||document.getElementById("usageTag").hidden){return null;}bar.scrollIntoView({block:"center"});var u=bar.closest(".u"),cur=bar.querySelector("i:not(.u-ahead)"),ah=bar.querySelector("i.u-ahead"),wj=document.getElementById("wjEnd");return{ver:(document.getElementById("verTag")||{}).textContent||"",num:u.querySelector(".u-num").textContent,reset:u.querySelector(".u-reset").textContent,bar:R(bar),cur:cur?R(cur):null,ahead:ah?R(ah):null,aheadText:ah?ah.textContent:"",aheadBg:ah?getComputedStyle(ah).backgroundColor:"",curBg:cur?getComputedStyle(cur).backgroundColor:"",curRad:cur?(function(s){return[s.borderTopLeftRadius,s.borderTopRightRadius,s.borderBottomRightRadius,s.borderBottomLeftRadius].join(",");})(getComputedStyle(cur)):"",hit:(cur&&ah)?(function(){var c=cur.getBoundingClientRect();return[c.top+0.5,c.bottom-0.5].map(function(y){var e=document.elementFromPoint(c.right-0.5,y);return e===cur?"cur":e===ah?"ahead":(e&&e.className)||"無し";});})():null,wjColor:wj?getComputedStyle(wj).color:"",wjText:wj?wj.textContent:"",tag:R(document.getElementById("usageTag")),bars:document.querySelectorAll("#usageTag .u-bar").length,aheads:document.querySelectorAll("#usageTag .u-ahead").length,docOver:document.documentElement.scrollWidth>innerWidth,vw:innerWidth,nowSec:Date.now()/1000,sy:window.scrollY};})()' }, sid);
      k = r && r.result && r.result.value; if (k && i >= 8) { break; }
    }
    let st = null; try { st = await (await fetch(STATE + '?_t=' + Date.now(), { cache: 'no-store' })).json(); } catch (e) { }
    if (!k) { ng('週の棒が出ない（使用量の三本が読めない）'); }
    else {
      console.log('  頁：' + k.ver.trim() + '・' + String(k.wjText).trim() + '・週 ' + k.num + '（' + String(k.reset).trim() + '）・棒 ' + k.bars + ' 本・青 ' + k.aheads + ' 本');
      const pv = (st && st.panelView) || {}, rate = pv.usageBand && pv.usageBand.week ? pv.usageBand.week.ratePerHour : null, end = pv.all ? pv.all.fullEndSec : null;
      const p = parseFloat(k.num), exp = (typeof rate === 'number' && typeof end === 'number' && end > k.nowSec && rate > 0) ? Math.min(rate * (end - k.nowSec) / 3600, Math.max(0, 100 - p)) : 0;
      console.log('  state.json：ratePerHour ' + rate + '・fullEndSec ' + end + '（今から ' + (typeof end === 'number' ? ((end - k.nowSec) / 3600).toFixed(2) : '?') + ' 時間）→ 計算の青 ' + exp.toFixed(2) + '%（棒 ' + k.bar.w.toFixed(1) + 'px なら ' + (k.bar.w * exp / 100).toFixed(1) + 'px）');
      if (exp > 0) {
        if (!k.ahead) { ng('計算では青が出るのに出ていない'); }
        else {
          const got = k.ahead.w / k.bar.w * 100;
          console.log('  測った青：' + k.ahead.w.toFixed(1) + 'px（棒の ' + got.toFixed(2) + '%）・今の色の右 ' + k.cur.r.toFixed(1) + 'px・青の左 ' + k.ahead.l.toFixed(1) + 'px・青の右 ' + k.ahead.r.toFixed(1) + 'px・棒の右 ' + k.bar.r.toFixed(1) + 'px・青の色 ' + k.aheadBg + '（終了予定の字 ' + k.wjColor + '）');
          if (Math.abs(k.ahead.l - k.cur.r) <= 1.5) { ok('青は今の色のすぐ先（間 ' + Math.abs(k.ahead.l - k.cur.r).toFixed(1) + 'px）'); } else { ng('青が今の色のすぐ先に無い'); }
          if (Math.abs(got - exp) <= 0.5) { ok('青の長さは計算と合う（ずれ ' + Math.abs(got - exp).toFixed(2) + '%）'); } else { ng('青の長さが計算と合わない（測った ' + got.toFixed(2) + '%・計算 ' + exp.toFixed(2) + '%）'); }
          if (k.ahead.r <= k.bar.r + 0.5) { ok('青は棒の右の端の内'); } else { ng('青が棒の右の端を越えた'); }
          if (k.aheadText === '' && k.aheadBg === k.wjColor) { ok('青に字は無く、終了予定の字と同じ青'); } else { ng('青に字があるか、終了予定と違う色'); }
        }
      } else if (k.ahead) { ng('計算では青が出ないのに出た'); } else { ok('計算でも頁でも青は出ない（値が片方無いか、終了予定が過ぎた）'); }
      if (!k.docOver && k.bar.r <= k.vw) { ok('390px で画面から溢れない'); } else { ng('390px で溢れた'); }
      console.log('  今の色：' + k.curBg + '・角（左上,右上,右下,左下）' + k.curRad + '・境の右上と右下の点：' + JSON.stringify(k.hit));
      if (k.ahead) {
        if (k.curRad === '4px,0px,0px,4px') { ok('青と並ぶ今の色の右の角は 0（左は前の 4px）'); } else { ng('今の色の角が違う（' + k.curRad + '）'); }
        if (Math.abs(k.ahead.l - k.cur.r) <= 0.1) { ok('今の色と青の間は空かない（' + (k.ahead.l - k.cur.r).toFixed(2) + 'px）'); } else { ng('今の色と青の間が空いた（' + (k.ahead.l - k.cur.r).toFixed(2) + 'px）'); }
        if (k.hit && k.hit[0] === 'cur' && k.hit[1] === 'cur') { ok('境の右上・右下の点は今の色（灰の下地が出ない）'); } else { ng('境の右上・右下の点が今の色でない'); }
      } else { ng('青が出ていないので境を見られない（今の state.json で青が出ない時刻）'); }
      const zx = Math.max(0, (k.ahead ? k.ahead.l : k.cur.r) - 16), zy = Math.max(0, k.bar.t + (k.sy || 0) - 6);   // 文書の座標（captureBeyondViewport）
      const s3 = await send('Page.captureScreenshot', { format: 'png', clip: { x: zx, y: zy, width: 32, height: k.bar.h + 12, scale: 12 }, captureBeyondViewport: true }, sid);
      fs.writeFileSync(path.join(ROOT, 'reports', 'w2037-sukima-390-zoom.png'), Buffer.from(s3.data, 'base64'));
      ok('写し：reports/w2037-sukima-390-zoom.png（境の左右 16px・12 倍）');
      const s1 = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: VW, height: Math.ceil(k.tag.t + (k.sy || 0) + k.tag.h + 40), scale: 1 }, captureBeyondViewport: true }, sid);
      fs.writeFileSync(path.join(ROOT, 'reports', 'w2037-sukima-390.png'), Buffer.from(s1.data, 'base64'));
      const s2 = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: Math.max(0, k.tag.t + (k.sy || 0) - 4), width: VW, height: k.tag.h + 8, scale: 2 }, captureBeyondViewport: true }, sid);
      fs.writeFileSync(path.join(ROOT, 'reports', 'w2037-sukima-390-usage.png'), Buffer.from(s2.data, 'base64'));
      ok('写し：reports/w2037-sukima-390.png・reports/w2037-sukima-390-usage.png');
    }
    if (!errs.length) { ok('コンソールの赤い字 0'); } else { ng('コンソールの赤い字 ' + errs.length + '：' + errs.slice(0, 5).join(' ／ ')); }
  } finally { try { ws.close(); } catch (e) { } try { child.kill('SIGKILL'); } catch (e) { } }
}
main().then(() => { console.log(bad ? 'NG ' + bad + ' 件' : 'ALL OK'); process.exit(bad ? 1 : 0); }, e => { console.log('  ✗ 止まった：' + e.message); process.exit(1); });
