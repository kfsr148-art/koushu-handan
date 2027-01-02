#!/usr/bin/env node
// worker1304.js - tameshi1304.js の B の働き手一人（写しの列だけ）。node worker1304.js <kakari.js> <置き場> <ichidai|nidaime> <控え> <tmp>
//   toru する。枠の紙に「OOKI: N」があれば最初の一手で N 枚に分ける（wakeru）。小さい紙・小さい枠は 150〜450 ms 持ってから sumi。
//   取る・分ける・済みの呼びの前後の刻（t0・t1）を控えに一行ずつ書く。二回続けて取る物が無く、全部の枠が済んだら終わる。
'use strict';
const fs = require('fs'), path = require('path');
const [KJ, storeDir, who, logF, tmp] = process.argv.slice(2);
const K = require(KJ), st = K.dirStore(storeDir);
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const log = o => fs.appendFileSync(logF, JSON.stringify(Object.assign({ who }, o)) + '\n');
const kamiText = k => { try { return fs.readFileSync(path.join(storeDir, 'shigoto', k), 'utf8'); } catch (e) { return ''; } };
// 写しの置き場（dirStore）は書いている間に読むと字が途中で切れることがある（紙 w1303 の NG と同じ・試しの置き場だけの事）。読めるまで読み直す
const nj = () => { for (let i = 0; ; i++) { try { return JSON.parse(st.get('narabi/narabi.json').text); } catch (e) { if (i >= 50) throw e; sleep(10); } } };
// kakari.js の読み（kawaru）も写しの置き場の書きかけを読むと JSON の字が切れて投げる。読みで投げた時は何も書いていないので呼び直す
const yomu = f => { for (let i = 0; ; i++) { try { return f(); } catch (e) { if (!(e instanceof SyntaxError) || i >= 50) throw e; sleep(10); } } };
let empty = 0; const end = Date.now() + 22000;
while (Date.now() < end) {
  let t0 = Date.now(); const r = yomu(() => K.toru(st, who)); let t1 = Date.now();
  if (!r.waku) { if (nj().items.every(x => x.sumi) && ++empty >= 2) break; sleep(30 + Math.floor(Math.random() * 60)); continue; }
  empty = 0;
  const x = nj().items.find(y => y.waku === r.waku), wake = !!(x && x.wake);
  log({ ev: 'take', waku: r.waku, kami: r.kami || '', wake, t0, t1 });
  if (!r.kami || !wake) {
    const big = ((x && x.kami) || []).map(kamiText).map(t => /OOKI: ([0-9]+)/.exec(t)).find(Boolean);
    if (big && !wake) {
      const ps = []; for (let i = 1; i <= Number(big[1]); i++) { const p = path.join(tmp, 'w-' + who + '-' + process.pid + '-' + r.waku + '-' + i + '.md'); fs.writeFileSync(p, '# ' + r.waku + ' ' + i + '\n- 触る：f-' + r.waku + '-' + i + '\n'); ps.push(p); }
      t0 = Date.now(); const w = yomu(() => K.wakeru(st, who, r.waku, ps, '')); t1 = Date.now();
      log({ ev: 'wakeru', waku: r.waku, ok: !!w.waketa, t0, t1 });
      log({ ev: 'end', waku: r.waku, kami: r.kami || '', t0, t1 });
      continue;
    }
  }
  sleep(150 + Math.floor(Math.random() * 300));
  t0 = Date.now(); const s = yomu(() => r.kami ? K.sumi(st, who, r.waku, r.kami) : K.sumi(st, who, r.waku)); t1 = Date.now();
  log({ ev: 'end', waku: r.waku, kami: r.kami || '', ok: !s.dame, t0, t1 });
}
