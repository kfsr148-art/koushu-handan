'use strict';
// 枠 715（2026-12-15）：受け取りで振り分ける台帳。同じ書き物に触る枠だけ並べ、触る所の違う枠はすぐ取りかかりにする。
//   台帳 frame-owner.tsv の一行＝枠の印 / 枠の頭 / 担当（窓／働き手N／雲） / 状態（取りかかり／並び／済） / 待ちの訳（並びの時だけ） /
//     触る書き物（, 区切り・分からなければ「書き物未記入」） / 鈴の刻 / 受け取りの刻 / 取りかかりの刻 / 済の刻
//   使い方：
//     node frame-owner.js add <印> <頭> [--files a,b] [--bell 刻] [--owner 働き手2]
//     node frame-owner.js start <印> [頭] [--name 仕事名] [--owner 働き手2]
//     node frame-owner.js done <印> [頭] [--name 仕事名]
//   枠 728：行の鍵は「印（刻）＋頭の枠の番号」（同じ刻で受けた別の枠を一行にまとめない）。番号は頭の「枠 NNN」（漢数字も読む）・無ければ刻だけ。
//     start／done は頭（または --name の仕事名）の番号で行を引く。番号が渡されない時は、同じ刻の行が一つならその行、二つ以上なら決められないので終了 7（何も書かない）。
//     番号の無い前の形の行も読む（同じ刻で番号の合う行が無い時は、番号の無い行に当てる）。
//     node frame-owner.js list [--json]      済でない行
//     node frame-owner.js median             直近24時間の 鈴→受け取り・受け取り→取りかかり の中央値（分）
//   台帳の道は環境変数 FRAME_OWNER_TSV で差し替えられる（試しはこれで捨ての台帳に）。今の時計は FRAME_OWNER_NOW で差し替えられる。
const fs = require('fs');
const path = require('path');

const FILE = process.env.FRAME_OWNER_TSV || path.join(__dirname, 'frame-owner.tsv');
const NOFILES = '書き物未記入';
const COLS = ['at', 'head', 'owner', 'state', 'why', 'files', 'bell', 'recv', 'start', 'done'];

function p2(n) { return (n < 10 ? '0' : '') + n; }
function nowStr() {
  if (process.env.FRAME_OWNER_NOW) { return process.env.FRAME_OWNER_NOW; }
  const d = new Date();
  return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
}
function ms(s) { const t = Date.parse(String(s || '').replace(' ', 'T')); return isNaN(t) ? null : t; }
function clean(s) { return String(s === undefined || s === null ? '' : s).replace(/[\t\r\n]+/g, ' ').trim(); }

// 枠 728（KIME 決め 1・2）：錠と rename の出し直し。
//   錠＝<台帳>.lock を排他（wx）で作り、中に pid と刻。取れなければ 50ms おきに出し直し最大 10 秒。30 秒より古い錠は取り直す。
//   rename が EPERM／EBUSY／EACCES で落ちたら 20・40・80・160・320ms 待って 5 回まで出し直す。書いた後に読み直し、違えば一度書き直す。
const LOCK = FILE + '.lock', LOCK_WAIT = 10000, LOCK_STEP = 50, LOCK_OLD = 30000;
function sleep(n) { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, n); } catch (e) { const t = Date.now() + n; while (Date.now() < t) { } } }
function lockTake() {
  const end = Date.now() + LOCK_WAIT;
  for (;;) {
    try { const fd = fs.openSync(LOCK, 'wx'); try { fs.writeSync(fd, process.pid + '\t' + new Date().toISOString() + '\n'); } finally { fs.closeSync(fd); } return true; }
    catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM' && e.code !== 'EBUSY' && e.code !== 'EACCES') { throw e; }
      try { const st = fs.statSync(LOCK); if (Date.now() - st.mtimeMs > LOCK_OLD) { try { fs.unlinkSync(LOCK); } catch (e2) { } continue; } } catch (e3) { if (e3.code === 'ENOENT') { continue; } }
      if (Date.now() >= end) { return false; }
      sleep(LOCK_STEP);
    }
  }
}
let lockHeld = false;
function lockFree() { if (!lockHeld) { return; } lockHeld = false; try { fs.unlinkSync(LOCK); } catch (e) { } }
process.on('exit', lockFree);   // 錠の中の process.exit でも錠を残さない
function withLock(fn) {
  if (!lockTake()) { out('frame-owner: 錠が取れない（10秒）：' + LOCK); process.exit(5); }
  lockHeld = true;
  try { return fn(); } finally { lockFree(); }
}
function renameRetry(a, b) {
  const W = [20, 40, 80, 160, 320];
  for (let i = 0; ; i++) {
    try { fs.renameSync(a, b); return; }
    catch (e) { if (i >= W.length || ['EPERM', 'EBUSY', 'EACCES'].indexOf(e.code) < 0) { throw e; } sleep(W[i]); }
  }
}
function load() {
  let txt = '';
  try { txt = fs.readFileSync(FILE, 'utf8').replace(/^﻿/, ''); } catch (e) { return []; }
  return txt.split(/\r?\n/).filter(l => l.trim()).map(l => {
    const c = l.split('\t'); const r = {};
    COLS.forEach((k, i) => { r[k] = c[i] === undefined ? '' : c[i]; });
    return r;
  });
}
function save(rows) {
  const txt = rows.map(r => COLS.map(k => clean(r[k])).join('\t')).join('\n') + (rows.length ? '\n' : '');
  const t = FILE + '.' + process.pid + '.tmp';
  for (let k = 0; k < 2; k++) {
    fs.writeFileSync(t, txt); renameRetry(t, FILE);
    let back = null; try { back = fs.readFileSync(FILE, 'utf8'); } catch (e) { back = null; }
    if (back === txt) { return; }
  }
  throw new Error('書いた後の読み直しが合わない：' + FILE);
}
function fileList(r) {
  if (!r.files || r.files === NOFILES) { return []; }
  return r.files.split(',').map(norm).filter(Boolean);
}
function norm(f) { return String(f || '').trim().replace(/\\/g, '/'); }
// 枠 728：頭の「枠 NNN」の番号（算用数字・全角数字・漢数字）。無ければ ''
const KD = { '〇': 0, '零': 0, '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 }, KU = { '十': 10, '百': 100, '千': 1000 };
function kanjiNum(s) {
  let tot = 0, cur = -1, digitsOnly = true;
  for (const ch of s) { if (KU[ch]) { digitsOnly = false; break; } }
  if (digitsOnly) { return Number(Array.from(s).map(ch => KD[ch]).join('')); }   // 七二九 の形
  for (const ch of s) {
    if (ch in KD) { cur = KD[ch]; }
    else if (KU[ch]) { tot += (cur < 0 ? 1 : cur) * KU[ch]; cur = -1; }
  }
  return tot + (cur < 0 ? 0 : cur);
}
function frameNo(head) {
  const m = /枠[ 　]*([0-9０-９]+|[〇零一二三四五六七八九十百千]+)/.exec(String(head || ''));
  if (!m) { return ''; }
  const t = m[1].replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  const n = /^[0-9]+$/.test(t) ? Number(t) : kanjiNum(t);
  return isFinite(n) && n > 0 ? String(n) : '';
}
function keyOf(r) { const n = frameNo(r.head); return r.at + (n ? '|' + n : ''); }
// 印と頭（無ければ --name）で行を引く。返り：{ row } か { err, code }
function findRow(rows, at, head, name) {
  const same = rows.filter(r => r.at === at);
  if (!same.length) { return { err: '台帳に無い：' + at, code: 6 }; }
  const n = frameNo(head) || frameNo(name);
  if (n) {
    const hit = same.filter(r => frameNo(r.head) === n);
    if (hit.length) { return { row: hit[0] }; }
    const old = same.filter(r => !frameNo(r.head));   // 前の形（番号なし）の行
    if (old.length === 1) { return { row: old[0] }; }
    return { err: '台帳に無い：' + at + '（枠 ' + n + '）', code: 6 };
  }
  if (same.length === 1) { return { row: same[0] }; }
  const nm = String(name || head || '').trim();
  if (nm) { const hit = same.filter(r => String(r.head || '').indexOf(nm) >= 0); if (hit.length === 1) { return { row: hit[0] }; } }
  return { err: '同じ刻の行が ' + same.length + ' つあり、どの枠か決められない：' + at + '（頭か --name で枠の番号を渡す）', code: 7 };
}
function frameName(r) { const n = frameNo(r.head); return n ? '枠 ' + n : '枠 ' + r.at; }
// 枠 728（KIME の frame-owner の決め）：頭に【型：線B 読むだけ】のある枠は「ぶつからない」。（紙 2054：書き物未記入の枠を「全部とぶつかる」扱いにする決め・センコ は外した。重なる書き物が在る時だけぶつかる）
const READONLY = /【型[：:][ 　]*線B[ 　]*読むだけ】/;
function readOnly(r) { return READONLY.test(String(r.head || '')); }
// 今「取りかかり」の行（自分を除く）のうち、触る書き物が重なる最初の行と、重なった書き物（紙 2054：未記入は重なり無し）
function clash(row, rows) {
  if (readOnly(row)) { return null; }
  const mine = fileList(row);
  for (const o of rows) {
    if (o === row || o.state !== '取りかかり' || readOnly(o)) { continue; }
    const theirs = fileList(o);
    const hit = theirs.filter(f => mine.indexOf(f) >= 0);
    if (hit.length) { return { by: o, files: hit }; }
  }
  return null;
}
function whyOf(c) { return c.all ? NOFILES + 'のため' + frameName(c.by) + ' の後に並ぶ' : c.files.join(',') + ' を' + frameName(c.by) + ' が触っている'; }
// 並びのうち、もう重ならない行を上から取りかかりへ上げる。まだ重なる行は待ちの訳を今の重なりに書き直す
function promote(rows, NOW) {
  const up = [];
  rows.forEach(r => {
    if (r.state !== '並び') { return; }
    const c = clash(r, rows);
    if (c) { r.why = whyOf(c); return; }
    r.state = '取りかかり'; r.why = ''; r.start = NOW; up.push(r);
  });
  return up;
}
function parseArgs(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') { opt.json = true; }
    else if (/^--/.test(a)) { opt[a.slice(2)] = argv[i + 1] === undefined ? '' : argv[i + 1]; i++; }
    else { pos.push(a); }
  }
  return { pos, opt };
}
function median(a) { if (!a.length) { return null; } const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; }
function show(r) { return COLS.map(k => clean(r[k])).join('\t'); }
function out(s) { process.stdout.write(s + '\n'); }

const { pos, opt } = parseArgs(process.argv.slice(2));
const ev = pos[0];
const NOW = nowStr();

if (ev === 'add') {
  withLock(() => {
    const at = clean(pos[1]), head = clean(pos.slice(2).join(' '));
    if (!at || !head) { out('frame-owner: 使い方：add <印> <頭> [--files a,b] [--bell 刻] [--owner 担当]'); process.exit(2); }
    const rows = load();
    const files = typeof opt.files === 'string' ? opt.files.split(',').map(norm).filter(Boolean) : [];
    const myKey = keyOf({ at: at, head: head });
    const ex = rows.find(r => keyOf(r) === myKey);   // 枠 728：鍵＝印＋頭の枠の番号
    if (ex) {   // 同じ枠の受け直し：状態は替えず、書き物と鈴だけ足りない所を埋める
      if (files.length && (!ex.files || ex.files === NOFILES)) { ex.files = files.join(','); }
      if (opt.bell && !ex.bell) { ex.bell = clean(opt.bell); }
      save(rows); out('frame-owner: 受け直し（状態は替えない）\n' + show(ex)); process.exit(0);
    }
    const r = { at: at, head: head, owner: clean(opt.owner) || '窓', state: '取りかかり', why: '', files: files.length ? files.join(',') : NOFILES, bell: clean(opt.bell), recv: NOW, start: NOW, done: '' };
    const c = clash(r, rows);
    if (c) { r.state = '並び'; r.why = whyOf(c); r.start = ''; }
    rows.push(r); save(rows);
    out('frame-owner: ' + (r.state === '並び' ? '並びへ（' + r.why + '）' : '取りかかり（' + r.owner + '）') + '\n' + show(r));
  });
} else if (ev === 'start') {
  withLock(() => {
    const at = clean(pos[1]); const rows = load(); const f = findRow(rows, at, clean(pos.slice(2).join(' ')), clean(opt.name)), r = f.row;
    if (!r) { out('frame-owner: ' + f.err); process.exit(f.code); }
    r.state = '取りかかり'; r.why = ''; if (!r.start) { r.start = NOW; } if (opt.owner) { r.owner = clean(opt.owner); }
    save(rows); out('frame-owner: 取りかかり\n' + show(r));
  });
} else if (ev === 'done') {
  withLock(() => {
    const at = clean(pos[1]); const rows = load(); const f = findRow(rows, at, clean(pos.slice(2).join(' ')), clean(opt.name)), r = f.row;
    if (!r) { out('frame-owner: ' + f.err); process.exit(f.code); }
    if (r.state !== '済') { r.state = '済'; r.why = ''; r.done = NOW; }
    const up = promote(rows, NOW);
    save(rows);
    out('frame-owner: 済\n' + show(r) + up.map(u => '\n上げた：' + show(u)).join(''));
  });
} else if (ev === 'list') {
  const rows = load().filter(r => r.state !== '済');
  if (opt.json) { out(JSON.stringify(rows.map(r => Object.assign({}, r, { files: fileList(r), filesUnknown: !fileList(r).length, name: frameName(r) })))); }
  else { rows.forEach(r => out(show(r))); }
} else if (ev === 'median') {
  const now = ms(NOW), rows = load().filter(r => { const t = ms(r.recv); return t !== null && now - t <= 24 * 3600000 && now >= t; });
  const a = [], b = [];
  rows.forEach(r => {
    const bl = ms(r.bell), rc = ms(r.recv), st = ms(r.start);
    if (bl !== null && rc !== null && rc >= bl) { a.push((rc - bl) / 60000); }
    if (rc !== null && st !== null && st >= rc) { b.push((st - rc) / 60000); }
  });
  const f = (m, n) => (m === null ? '—' : (Math.round(m * 10) / 10) + '分') + '（' + n + '件）';
  out('直近24時間の中央値：鈴→受け取り ' + f(median(a), a.length) + '・受け取り→取りかかり ' + f(median(b), b.length));
} else {
  out('frame-owner: 出来事は add／start／done／list／median のどれか'); process.exit(2);
}
