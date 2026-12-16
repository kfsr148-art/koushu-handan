// stall-ring.js — 枠 719 の 4：VAIO が丸ごと止まった時に雲から一度だけ鳴らす（戻ったらもう一度）。
//   ＊脈：koushu-state の senko/beats.json の "snap-ring"（VAIO の撮りためが 5 分おきに刻を書く）。
//   ＊今の刻 − snap-ring.at が 20 分以上なら「止まり」。前の回が止まりでなければ ntfy に一度。
//     止まりの後に 20 分未満へ戻ったら「戻り」を一度。同じ状態では二度鳴らさない。
//   ＊日本時間 05:30〜05:45（枠 812 で 03:00 から移した）は毎日の再起動の間なので鳴らさない（状態も進めない＝明けて止まりなら鳴る）。
//   ＊前の状態は STALL_STATE のファイル（雲では actions/cache で回へ渡す）。ntfy の宛先は環境変数 NTFY_TOPIC だけ（書かない）。
//   ＊作り値：STALL_NOW（epoch 秒）・STALL_BEATS（beats.json の代わりに読むファイル）・STALL_TEST（stale｜back：試しの知らせ）・
//     STALL_NOSEND=1（ntfy を叩かず「送る」と出すだけ）。
'use strict';
const fs = require('fs');
const LIMIT_MIN = 20;
const now = Number(process.env.STALL_NOW) || Math.floor(Date.now() / 1000);
const stateFile = process.env.STALL_STATE || 'stall-state.json';

function readJson(p, d) { try { return JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, '')); } catch (e) { return d; } }
function jstHM(sec) { const d = new Date((sec + 9 * 3600) * 1000); return { h: d.getUTCHours(), m: d.getUTCMinutes(), s: String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0') }; }

async function getBeats() {
  if (process.env.STALL_BEATS) { return readJson(process.env.STALL_BEATS, null); }
  const r = await fetch('https://api.github.com/repos/kfsr148-art/koushu-state/contents/senko/beats.json?ref=main', { headers: { Accept: 'application/vnd.github.raw', 'User-Agent': 'stall-ring' } });
  if (!r.ok) { throw new Error('beats.json を読めない（HTTP ' + r.status + '）'); }
  return JSON.parse((await r.text()).replace(/^﻿/, ''));
}

async function send(title) {
  if (process.env.STALL_NOSEND === '1') { console.log('送る（試し・叩かない）：' + title); return true; }
  const topic = process.env.NTFY_TOPIC;
  if (!topic) { console.log('NTFY_TOPIC が無いので送らない：' + title); return false; }
  // 見出しに日本語を入れると fetch が断るので、ntfy の JSON 送り（宛先は本文の topic）で送る
  const r = await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic, title, message: title, priority: 4 }) });
  console.log('ntfy HTTP ' + r.status + '：' + title);
  return r.ok;
}

(async () => {
  const prev = readJson(stateFile, { stalled: false, since: 0 });
  const t = jstHM(now);
  const test = (process.env.STALL_TEST || '').trim();
  if (test === 'stale' || test === 'back') {
    const title = test === 'stale' ? '【試し】VAIO が止まっているかも（雲の見張りの試し）' : '【試し】VAIO が戻った（雲の見張りの試し）';
    await send(title);
    fs.writeFileSync(stateFile, JSON.stringify(prev));
    console.log('試し ' + test + '：状態は変えない');
    return;
  }
  let beats;
  try { beats = await getBeats(); } catch (e) { console.log(e.message + '。この回は何もしない'); fs.writeFileSync(stateFile, JSON.stringify(prev)); return; }
  const at = beats && beats['snap-ring'] && Number(beats['snap-ring'].at);
  if (!at) { console.log('snap-ring の刻が無い。この回は何もしない'); fs.writeFileSync(stateFile, JSON.stringify(prev)); return; }
  const ageMin = Math.floor((now - at) / 60);
  const quiet = t.h === 5 && t.m >= 30 && t.m < 45;   // 枠 812（2026-12-17）：毎日の再起動を 05:30 に移した
  console.log('今 ' + t.s + '（日本時間）・最後の脈 ' + jstHM(at).s + '・' + ageMin + ' 分前・前の状態 ' + (prev.stalled ? '止まり' : 'ふつう') + (quiet ? '・再起動の帯' : ''));
  const next = { stalled: prev.stalled, since: prev.since };
  if (quiet) { console.log('05:30〜05:45 は鳴らさない'); }
  else if (ageMin >= LIMIT_MIN && !prev.stalled) {
    if (await send('VAIO が ' + ageMin + ' 分止まっています（最後の脈 ' + jstHM(at).s + '）')) { next.stalled = true; next.since = at; }
  } else if (ageMin < LIMIT_MIN && prev.stalled) {
    if (await send('VAIO が戻りました（' + t.s + '・止まっていた間 ' + Math.max(0, Math.floor((at - prev.since) / 60)) + ' 分）')) { next.stalled = false; next.since = 0; }
  } else { console.log('鳴らさない（同じ状態）'); }
  fs.writeFileSync(stateFile, JSON.stringify(next));
})().catch(e => { console.log('誤り：' + e.message); process.exit(0); });
