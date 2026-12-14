// ack-signal.js -- 枠 709：頼みを受けた直後（判定の前）の「受付の合図」を、知らせ方ごとに出し分ける。
//   声＋マスコット／マスコットだけ … 小窓の絵を「判定中」へ先に閉める（枠 703 の Live.begin。音なし・小窓は止めない）
//   声だけ／文だけ                … 浮いた小窓が無いので、使う人自身の知らせ（data/notify-topic.txt の ntfy の題）へ短い一通を送る
//   ショートカットが受け取る物（声の m4a・文の 200）は変えない。送るのは待たずに投げるだけ（判定を遅らせない・落ちても頼みは止めない）。
//   題は記録に出さない。題の無い受け口では何もしない（合図が出ない＝知らせの題が無い）。
'use strict';
const fs = require('fs');

const WINDOW_MODES = ['both', 'mascot'];   // 小窓のある知らせ方
const PUSH_MODES = ['voice', 'none'];      // 小窓の無い知らせ方
const GAP_MS = 3000;                       // 続けて叩いた時に一通にまとめる間（busy の頼みも同じ）
const TITLE = '受け付けた（判定中）';

function routeFor(mode) { return WINDOW_MODES.includes(mode) ? 'window' : PUSH_MODES.includes(mode) ? 'push' : ''; }

// o: { live, topicFile, base, fetch, log, now, gapMs, timeoutMs }
function makeAck(o) {
  const now = o.now || (() => Date.now());
  const doFetch = o.fetch || ((u, init) => fetch(u, init));
  const log = o.log || (() => { });
  const gap = o.gapMs === undefined ? GAP_MS : o.gapMs;
  let last = -Infinity;
  const readTopic = () => { try { return fs.readFileSync(o.topicFile, 'utf8').replace(/^﻿/, '').trim(); } catch (e) { return ''; } };
  // 戻り値：'window'（絵を閉めた）／'push'（一通を投げた）／'skip-gap'／'no-topic'／''（知らせ方が分からない）
  return function ack(mode) {
    const r = routeFor(mode);
    if (r === 'window') { o.live.begin(); return 'window'; }
    if (r !== 'push') return '';
    const t = readTopic();
    if (!t) return 'no-topic';
    const n = now();
    if (n - last < gap) return 'skip-gap';
    last = n;
    const init = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: t, title: TITLE, message: mode === 'voice' ? '声を作っています' : '文を作っています', tags: ['hourglass_flowing_sand'] }) };
    try { if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) init.signal = AbortSignal.timeout(o.timeoutMs || 10000); } catch (e) { }
    Promise.resolve().then(() => doFetch(String(o.base).replace(/\/+$/, '') + '/', init))
      .then(res => log(res && res.ok ? '受付の合図を知らせへ送った' : '受付の合図を知らせへ送れなかった（' + (res && res.status) + '）'))
      .catch(e => log('受付の合図を知らせへ送れなかった（' + String(e && e.message).slice(0, 80) + '）'));
    return 'push';
  };
}

module.exports = { makeAck, routeFor, WINDOW_MODES, PUSH_MODES, GAP_MS, TITLE };
