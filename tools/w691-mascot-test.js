// w691-mascot-test.js -- 枠 691（丙）：マスコットの頁（phone-gate-kit/lib/mascot.js の PAGE）が、浮いた小窓の動画の止まりから自分で動かし直すかを、
//   偽の video・偽の時計で頁の script を走らせて当てる（ブラウザ無し・数秒）。使い方：node tools/w691-mascot-test.js [mascot.js の道]
//   当てる事：
//     (1) 小窓の間に pause の合図で止まる → 0.8 秒後に play() を呼び、/mascot/log に「止まりから動かし直した（pause の合図）」が一行
//     (2) 止まっていないのに currentTime が 4 秒以上進まない → 目録を読み直して play()・記録に「秒進まない」
//     (3) play() が NotAllowedError で断られる → 2・4・8 秒…と間を空けて試し直し、断りを記録に残す。通ったら間隔を戻す
//     (4) 止まりが続けて何度も起きる → 1 分に 5 回で 30 秒空ける・記録は 10 秒に一行まで（まとめた数を添える）・頁が固まらない
//     (5) 小窓を閉じた時（小窓でない時）は動かし直さない
//     (6) muted のまま（音を出さない）
'use strict';
const vm = require('vm'), path = require('path');
const M = require(path.resolve(process.argv[2] || path.join(__dirname, '..', 'phone-gate-kit', 'lib', 'mascot.js')));
const src = /<script>([\s\S]*)<\/script>/.exec(M.PAGE)[1];
let fails = 0;
const put = (ok, msg) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + msg); };

function world() {
  let now = 1e6; const timers = []; let tid = 0;
  const logs = [];
  const listeners = {};
  const v = {
    attrs: {}, paused: true, readyState: 4, networkState: 2, error: null, currentTime: 0, muted: true, playCalls: 0, srcSets: 0,
    playMode: 'ok', // ok / reject / throw
    webkitPresentationMode: 'inline',
    getAttribute(k) { return this.attrs[k] || null; }, removeAttribute(k) { delete this.attrs[k]; },
    set src(x) { this.attrs.src = x; this.srcSets++; }, get src() { return this.attrs.src || ''; },
    load() { }, addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
    play() {
      this.playCalls++;
      if (this.playMode === 'throw') throw Object.assign(new Error('x'), { name: 'NotAllowedError' });
      if (this.playMode === 'reject') return { then(ok, ng) { ng && ng({ name: 'NotAllowedError' }); return this; }, catch() { return this; } };
      this.paused = false; return { then(ok) { ok && ok(); return this; }, catch() { return this; } };
    },
    requestPictureInPicture() { return { catch() { } }; },
  };
  const el = () => ({ textContent: '', style: {} });
  const els = { v, cur: el(), s: el(), back: el(), how: el(), pip: el(), m: el() };
  const doc = { pictureInPictureElement: null, getElementById: id => els[id] || el(), addEventListener() { } };
  const ctx = {
    document: doc, navigator: {}, location: { search: '' }, window: {},
    Date: { now: () => now }, Math, String, JSON,
    fetch: (url, o) => { if (url === '/mascot/log') logs.push(String(o && o.body)); if (url === '/mascot/mode') return Promise.resolve({ text: () => Promise.resolve('mascot') }); return Promise.resolve({ text: () => Promise.resolve('') }); },
    setTimeout: (f, ms) => { timers.push({ id: ++tid, at: now + ms, f }); return tid; },
    setInterval: (f, ms) => { const t = { id: ++tid, at: now + ms, f, every: ms }; timers.push(t); return tid; },
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const fire = t => (listeners[t] || []).forEach(f => f({}));
  const run = ms => {
    const end = now + ms;
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      const t = timers[0]; if (!t || t.at > end) break;
      if (!v.paused && v.advance !== false) v.currentTime += (t.at - now) / 1000;
      now = t.at; if (t.every) t.at += t.every; else timers.shift();
      t.f();
    }
    now = end;
  };
  return { v, doc, logs, fire, run, setPip(on) { doc.pictureInPictureElement = on ? v : null; fire(on ? 'enterpictureinpicture' : 'leavepictureinpicture'); }, ctx, now: () => now };
}
const flush = () => new Promise(r => setImmediate(r));

(async () => {
  // 頁を開いて目録が流れ、小窓に出た状態を作る
  const start = async () => { const w = world(); await flush(); await flush(); w.ctx.cur = 'mascot'; w.v.attrs.src = '/mascot/live.m3u8?t=1'; w.v.paused = false; w.setPip(true); w.logs.length = 0; return w; };

  { // (1)
    const w = await start(); const p0 = w.v.playCalls;
    w.v.paused = true; w.fire('pause'); w.run(900);
    put(w.v.playCalls === p0 + 1 && !w.v.paused, '(1) pause の合図の 0.8 秒後に自分で play() を呼んで動き出す（play ' + (w.v.playCalls - p0) + ' 回）');
    put(w.logs.some(l => /止まりから動かし直した（pause の合図）/.test(l)), '(1) 記録に「止まりから動かし直した（pause の合図）」が一行：' + (w.logs[0] || '無し').slice(0, 70));
    put(w.v.muted === true, '(6) 動かし直した後も muted のまま');
  }
  { // (2)
    const w = await start(); w.v.advance = false; w.v.currentTime = 10; const s0 = w.v.srcSets, p0 = w.v.playCalls;
    w.run(2000); w.run(6000);   // 2 秒ごとに見る。currentTime は 10 のまま
    put(w.v.srcSets > s0 && w.v.playCalls > p0, '(2) 止まっていないのに 4 秒以上進まない時は目録を読み直して play()（読み直し ' + (w.v.srcSets - s0) + '・play ' + (w.v.playCalls - p0) + '）');
    put(w.logs.some(l => /秒進まない/.test(l)), '(2) 記録に「絵が N 秒進まない」：' + (w.logs.find(l => /秒進まない/.test(l)) || '無し').slice(0, 70));
    const w2 = await start(); w2.v.advance = false; let t = 0; const p2 = w2.v.playCalls; for (let i = 0; i < 10; i++) { t += 1; w2.v.currentTime = t; w2.run(2000); }
    put(w2.v.playCalls === p2, '(2) 絵が進んでいる間は何もしない（play ' + (w2.v.playCalls - p2) + ' 回）');
  }
  { // (3)
    const w = await start(); w.v.playMode = 'reject'; w.v.paused = true; w.fire('pause');
    const at = []; let last = w.v.playCalls;
    for (let i = 0; i < 40; i++) { w.run(1000); if (w.v.playCalls !== last) { at.push(i + 1); last = w.v.playCalls; } }
    const gaps = at.slice(1).map((x, i) => x - at[i]);
    put(at.length >= 3 && gaps.every((g, i) => i === 0 || g >= gaps[i - 1]) && gaps[gaps.length - 1] >= 4, '(3) 断られた時は間を空けて試し直す（試した秒 ' + at.join(',') + '・間 ' + gaps.join(',') + '）');
    const ng = w.logs.filter(l => /動かし直しが断られた（NotAllowedError/.test(l));
    put(ng.length === at.length, '(3) 断りは毎回記録に残る（' + ng.length + ' 行・頭 ' + (ng[0] || '').slice(0, 60) + '）');
    w.v.playMode = 'ok'; w.logs.length = 0; w.run(70000);
    put(!w.v.paused && w.logs.some(l => /止まりから動かし直した/.test(l)), '(3) 断りが止んだら動き出し、記録に「動かし直した」');
    const p0 = w.v.playCalls; w.v.paused = true; w.fire('pause'); w.run(900);
    put(w.v.playCalls === p0 + 1, '(3) 通った後は間隔が戻り、次の止まりはすぐ動かし直す');
    const w3 = await start(); w3.v.playMode = 'throw'; w3.v.paused = true; w3.fire('pause'); w3.run(900);
    put(w3.logs.some(l => /断られた（NotAllowedError/.test(l)), '(3) play() がその場で throw しても頁は落ちず、断りを記録');
  }
  { // (4)
    const w = await start(); let n = 0; const t0 = Date.now();
    for (let i = 0; i < 60; i++) { w.v.paused = true; w.fire('pause'); w.run(1000); n++; }
    const plays = w.v.playCalls;
    put(Date.now() - t0 < 3000, '(4) 1 秒ごとに 60 回止まっても頁は固まらない（' + (Date.now() - t0) + 'ms）');
    put(plays <= 12, '(4) 続けて止まる時は 1 分に 5 回で 30 秒空ける（60 秒で play ' + plays + ' 回）');
    put(w.logs.some(l => /続けて止まるので 30 秒空ける/.test(l)), '(4) 空けた事を記録に一行');
    const ok = w.logs.filter(l => /止まりから動かし直した/.test(l));
    put(ok.length <= 7 && w.logs.some(l => /ほかに [0-9]+ 回/.test(l)), '(4) 動かし直しの記録は 10 秒に一行まで・まとめた数をどこかの行に添える（' + ok.length + ' 行）');
  }
  { // (5)
    const w = await start(); w.setPip(false); const p0 = w.v.playCalls;
    w.v.paused = true; w.fire('pause'); w.run(10000);
    put(w.v.playCalls === p0 && w.logs.length === 0, '(5) 小窓を閉じた時は動かし直さない（play ' + (w.v.playCalls - p0) + '・記録 ' + w.logs.length + '）');
    const w2 = await start(); w2.ctx.cur = 'voice'; w2.v.paused = true; w2.fire('pause'); w2.run(5000);
    put(w2.logs.filter(l => /動かし直した/.test(l)).length === 0, '(5) 声だけの型では動かし直さない');
  }
  console.log(fails ? 'FAIL ' + fails + ' 件' : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
