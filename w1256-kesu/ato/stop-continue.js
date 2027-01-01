// stop-continue.js — 窓が札を一枚書くたびに待機へ戻る件（棚の採用・枠 二百八十一・本人の決め・2026-11-24）
//   ＊Stop の鉤（turn-mark.js の Stop の分）が呼ぶ。台帳（orders-open.tsv）に『受け取った手つかずの枠』が残っていれば、一番古い枠を訳にして止まりを差し止める（decision: block）。
//   ＊手つかず＝台帳の橋の枠の行のうち、受領済み（項目が『（橋）…』）・状態が未了・その行の枠の印が job-sync.log の frame-in に一度も出ていない物。
//   ＊差し止めは『台帳の残りが前の差し止めより減っている時』だけ（進んでいない時は止まらせる）。続けての差し止めは 7 回まで（本体は 8 回続くと止める決まり＝CLAUDE_CODE_STOP_HOOK_BLOCK_CAP・上限は上げない）。
//   ＊差し止めない時：本人の返事待ち（控えの『待ち』が なし でない／段に [決]／ヨシ待ちが一覧にある）・枠が無い・読めない・壊れた時は、必ず止まらせる側（何もしない）に倒す。
//   使い方  turn-mark.js が require して decide(入力JSON) を呼ぶ。返り値＝差し止める訳の文字列／null（止まらせる）。作り値：SC_HOME（置き場）・SC_NOW。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const HOME = process.env.SC_HOME || path.join(os.homedir(), '.claude');
const TAB = String.fromCharCode(9), NL = String.fromCharCode(10);
const CAP = 7;   // 続けての差し止めの上限（本体の 8 の手前）
const rd = f => { try { return fs.readFileSync(path.join(HOME, f), 'utf8').replace(/^﻿/, ''); } catch (e) { return ''; } };
function handed(state) { return !!require(process.env.SC_OC || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan/orders-count.js').handedBy(state); }
function untouched() {
  const log = rd('job-sync.log').split(NL).map(l => l.split(TAB)).filter(c => c.length >= 3 && c[1] === 'frame-in');
  const stamps = new Set(); log.forEach(c => { (String(c[2] || '').match(/[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}/g) || []).forEach(t => stamps.add(t)); });   // 枠 750：「A・B・C」とまとめて着手した枠の印を全部数える（前は頭の一つだけ）
  const rows = rd('orders-open.tsv').split(NL).filter(Boolean).slice(-600).map(l => l.replace(String.fromCharCode(13), '').split(TAB)).filter(c => c.length >= 4);
  const now = Number(process.env.SC_NOW) || Date.now();
  const open = rows.filter(c => /橋（文書の枠を読む）/.test(c[1]) && /^（橋）/.test(c[2] || '') && /^未了/.test(c[3] || '') && !/^未了：(引き継ぎ先|一件目と同じ)/.test(c[3] || '')
    && !handed(c[3])   /* 2026-11-27 枠 四百一：下請け・雲で手を付けた枠は手つかずでない（判じは orders-count.js 一つ） */
    && !stamps.has(String(c[0])) && (now - Date.parse(String(c[0]).replace(' ', 'T'))) < 24 * 3600e3);
  open.sort((a, b) => Date.parse(a[0].replace(' ', 'T')) - Date.parse(b[0].replace(' ', 'T')));
  return open;
}
function waitingForHonnin() {
  const note = rd('work-note.txt'), m = /^待ち[:：][ ]*(.*)$/m.exec(note);
  if (m && m[1].trim() && !/^なし/.test(m[1].trim())) { return true; }
  if (/^\[決\]/m.test(rd('job-steps.txt'))) { return true; }
  if (rd('yoshi-open.tsv').split(NL).some(l => /^y[0-9]{4}-[0-9]{4}/.test(l.replace(/^﻿/, '')))) { return true; }
  return false;
}
// 枠 949（棚 #90）：一枠済んだ印 clear-want.txt（job-sync card-out が書く）が 15 分以内なら差し止めない（窓を止まらせ、常駐が /clear と next を打つ）
function clearWanted() {
  const t = rd('clear-want.txt'); if (!t.trim()) { return false; }
  const now = Number(process.env.SC_NOW) || Date.now();
  let at = Date.parse(String(t.split(TAB)[0] || '').trim().replace(' ', 'T'));
  if (isNaN(at)) { try { at = fs.statSync(path.join(HOME, 'clear-want.txt')).mtimeMs; } catch (e) { return false; } }
  return now - at >= -60e3 && now - at < 15 * 60e3;
}
function decide(input) {
  try {
    const open = untouched(), f = path.join(HOME, 'stop-continue.json');
    let st = {}; try { st = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { st = {}; }
    const save = o => { try { fs.writeFileSync(f, JSON.stringify(o)); } catch (e) { } };
    // 枠 969（★2）：門（枠 823）が受けていない鈴で道具を断っている間は、ここは「着手して続けて」と差し止めない（一つが止めている間に別の一つが進めと言わない）。受けたかの決めは uketori.js 一つ
    try { if (require('./uketori.js').gateLate(HOME, Math.floor((Number(process.env.SC_NOW) || Date.now()) / 1000)).length) { save({ blocks: 0, prev: open.length, at: Math.floor(Date.now() / 1000), gate: true }); return null; } } catch (e) { }
    if (clearWanted()) { save({ blocks: 0, prev: open.length, at: Math.floor(Date.now() / 1000), clearWant: true }); return null; }   // 枠 949：一枠済んだ→止まらせる
    if (!open.length || waitingForHonnin()) { save({ blocks: 0, prev: open.length, at: Math.floor(Date.now() / 1000) }); return null; }   // 残り無し・本人待ち → 止まらせる（連続はここで切れる）
    const prev = (typeof st.prev === 'number' && st.blocks > 0) ? st.prev : Infinity, blocks = st.blocks || 0;
    if (blocks >= CAP) { save({ blocks: 0, prev: open.length, at: Math.floor(Date.now() / 1000), capped: true }); return null; }   // 上限（本体の 8 の手前）で止まらせる
    if (blocks > 0 && !(open.length < prev)) { save({ blocks: 0, prev: open.length, at: Math.floor(Date.now() / 1000), stuck: true }); return null; }   // 進んでいない → 止まらせる
    save({ blocks: blocks + 1, prev: open.length, at: Math.floor(Date.now() / 1000) });
    // 枠 745：「（橋）」の後ろの任意の【…】を許し、一行に二枠の行は全部の番号を拾う（digest-make.js の受領の式と揃える）
    const o = open[0]; let nm = /^（橋）(?:（橋）)?(?:橋の)?(?:【[^】]*】)?(枠 [^（：]+)/.exec(o[2] || '');
    if (nm) { const all = [], re = /(?:^（橋）(?:（橋）)?(?:橋の)?|・)(?:【[^】]*】)?枠 ([0-9]+)/g; let k; while ((k = re.exec(o[2] || ''))) { all.push(k[1]); } if (all.length > 1) { nm = [null, '枠 ' + all.join('・')]; } }
    return '受け取ったのに手つかずの枠が台帳に ' + open.length + ' 件残っています（一番古い：' + (nm ? nm[1] : String(o[2] || '').slice(0, 30)) + '・受領 ' + String(o[0]).slice(5, 16) + '）。待機に戻らず、この枠から job-sync frame-in で着手して続けてください（差し止め ' + (blocks + 1) + '／' + CAP + ' 回目・残りが減らなければ止まります）。';
  } catch (e) { return null; }   // 読めない・壊れた時は必ず止まらせる側
}
module.exports = { decide, untouched };
