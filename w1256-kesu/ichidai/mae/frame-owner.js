'use strict';
// 枠 715（2026-12-15）：受け取りで振り分ける台帳。同じ書き物に触る枠だけ並べ、触る所の違う枠はすぐ取りかかりにする。
//   台帳 frame-owner.tsv の一行＝枠の印 / 枠の頭 / 担当（窓／働き手N／雲） / 状態（取りかかり／並び／済） / 待ちの訳（並びの時だけ） /
//     触る書き物（, 区切り・分からなければ「書き物未記入」） / 鈴の刻 / 受け取りの刻 / 取りかかりの刻 / 済の刻
//   使い方：
//     node frame-owner.js add <印> <頭> [--files a,b|読むだけ] [--after 枠N・枠M] [--fsrc 見当] [--bell 刻] [--owner 働き手2]
//     node frame-owner.js judge <印> <頭> [add と同じ旗]   枠 983：書かずに add の判じ（状態・待ちの訳・つながり rel）を JSON で出す。require でも judge() を使える
//     node frame-owner.js start <印> [頭] [--name 仕事名] [--owner 働き手2]
//     node frame-owner.js done <印> [頭] [--name 仕事名] [--also "印|印"]   枠 983（裏取り 2 回目）：--also の印（--merge で束ねた枠）も同じ錠の中で済にする（同じ刻の行が二つ以上の印は決められないので飛ばす）
//     node frame-owner.js sweep [--orders orders-open.tsv] [--dry]   枠 983（裏取り 2 回目）：済でない行のうち、orders-open.tsv で印の行がどれも「未了」で始まらない（済・時間切など）枠と、印が orders に一行も無く受けて 24 時間を超えた枠を済にして並びを上げ直す。未了の行が一つでもある枠と、orders に無い 24 時間以内の枠と、預け（job-stack.json）・今の仕事（job-steps.txt の「枠:」）にある枠は残す（--stack・--steps で道を替えられる）。--dry は書かずに出すだけ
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
// 枠 983（棚 #91・案1）：11 列目 after（この枠の後でないとできない枠の番号・「・」区切り）・12 列目 fsrc（files の出どころ：窓＝--files／見当＝枠の文の字面から拾った／空＝前の形）。
//   前の形（10 列）の行は after・fsrc を空として読む。files に「読むだけ」と書いた枠は【型：線B 読むだけ】と同じく何ともぶつからない。
const COLS = ['at', 'head', 'owner', 'state', 'why', 'files', 'bell', 'recv', 'start', 'done', 'after', 'fsrc'];
const READFILES = '読むだけ';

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
  if (!r.files || r.files === NOFILES || r.files === READFILES || r.fsrc === '見当') { return []; }   // 枠 983（裏取り 1 回目 条件 4）：見当の書き物は判じに使わない（未記入と同じ＝全部とぶつかる）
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
function readOnly(r) { return READONLY.test(String(r.head || '')) || r.files === READFILES; }
// 枠 983（棚 #91）：after の枠の番号（「枠 997・枠 998」「997,998」どれも読む）。自分の番号は外す
function afterList(r) {
  const me = frameNo(r.head), seen = [];
  String(r.after || '').replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).split(/[・,、 　]+/).forEach(x => { const m = /([0-9]+)/.exec(x); if (m && m[1] !== me && seen.indexOf(m[1]) < 0) { seen.push(String(Number(m[1]))); } });
  return seen;
}
// after の枠の行（同じ番号が二行あれば受け取りの遅い方）。無ければ null
function rowOfNo(rows, n) { let hit = null; rows.forEach(o => { if (frameNo(o.head) === n && (!hit || String(o.recv) >= String(hit.recv))) { hit = o; } }); return hit; }
// after の枠のうち、台帳にあってまだ済でない最初の行（台帳に無い枠は待たない：受けていない・台帳より前に済んだ、のどちらか分からないため）
function afterBlock(row, rows) {
  for (const n of afterList(row)) { const o = rowOfNo(rows, n); if (o && o !== row && o.state !== '済') { return { by: o, files: [], after: true }; } }
  return null;
}
// 今「取りかかり」の行（自分を除く）のうち、触る書き物が重なる最初の行と、重なった書き物（自分が未記入なら files は空で all=true・相手が未記入の取りかかりは数えない＝裏取り 4 回目）
// 枠 983：先に after を見る（after の枠が済でなければ、読むだけの枠も並ぶ）
function clash(row, rows) {
  const ab = afterBlock(row, rows); if (ab) { return ab; }
  if (readOnly(row)) { return null; }
  const mine = fileList(row);
  for (const o of rows) {
    if (o === row || o.state !== '取りかかり' || readOnly(o)) { continue; }
    const theirs = fileList(o);
    if (!mine.length) { return { by: o, files: [], all: true }; }   // 自分が未記入：今まで通り全部とぶつかる（安全側）
    // 枠 983（裏取り 4 回目）：相手が未記入の取りかかりは、窓が --files で書き物を名指しした枠を止めない（未記入の古い枠が一つずつ上がって、後の枠を全部並びにするため）。
    //   訳：未記入は「何を触るか分からない」だけで、名指しされた書き物と重なる元にならない。名指しした枠どうしの重なりは下で今まで通り見る
    if (!theirs.length) { continue; }
    const hit = theirs.filter(f => mine.indexOf(f) >= 0);
    if (hit.length) { return { by: o, files: hit }; }
  }
  return null;
}
function whyOf(c) { return c.after ? frameName(c.by) + ' の後（--after・' + frameName(c.by) + ' が' + (c.by.state || '未') + '）' : c.all ? NOFILES + 'のため' + frameName(c.by) + ' の後に並ぶ' : c.files.join(',') + ' を' + frameName(c.by) + ' が触っている'; }
// 枠 983（棚 #91）：つながり（パネルの「くわしく」と段の台帳の「つながり:」に出す）。
//   same＝済でないほかの行で、触る書き物（どちらも分かっている物）が重なる枠／after＝この枠の後でないとできない枠。未記入どうしの「全部とぶつかる」は出さない（何も表していないため）
function relOf(row, rows) {
  const out = [], mine = fileList(row);
  afterList(row).forEach(n => { const o = rowOfNo(rows, n); out.push({ kind: 'after', no: n, state: o ? o.state : '', text: '枠 ' + n + ' の後' + (!o ? '（台帳に無い）' : o.state === '済' ? '（済）' : '') }); });
  if (mine.length && !readOnly(row)) {
    rows.forEach(o => {
      if (o === row || o.state === '済' || readOnly(o)) { return; }
      const hit = fileList(o).filter(f => mine.indexOf(f) >= 0), n = frameNo(o.head);
      if (hit.length && !out.some(x => x.kind === 'same' && x.no === (n || o.at))) { out.push({ kind: 'same', no: n || o.at, files: hit, text: frameName(o) + ' と同じ所・順に' }); }
    });
  }
  return out;
}
function relText(rel) { return rel.map(x => x.text).join('／'); }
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
    if (a === '--json' || a === '--dry') { opt[a.slice(2)] = true; }   // 枠 983：--dry も値を取らない旗
    else if (/^--/.test(a)) { opt[a.slice(2)] = argv[i + 1] === undefined ? '' : argv[i + 1]; i++; }
    else { pos.push(a); }
  }
  return { pos, opt };
}
function median(a) { if (!a.length) { return null; } const b = a.slice().sort((x, y) => x - y); return b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2; }
function show(r) { return COLS.map(k => clean(r[k])).join('\t'); }
function out(s) { process.stdout.write(s + '\n'); }

// 枠 983（棚 #91）：add と judge で同じ行を作る。files の出どころは --fsrc・--files があって --fsrc が無ければ「窓」。fsrc が見当の files は記すだけで判じ（fileList）に効かない。受け直しでは窓の files が見当の files を置き換える
function rowFrom(at, head, opt, NOW) {
  const files = typeof opt.files === 'string' ? opt.files.split(',').map(norm).filter(Boolean) : [];
  const after = typeof opt.after === 'string' ? opt.after : '';
  const r = { at: at, head: head, owner: clean(opt.owner) || '窓', state: '取りかかり', why: '', files: files.length ? files.join(',') : NOFILES, bell: clean(opt.bell), recv: NOW, start: NOW, done: '', after: '', fsrc: files.length ? (clean(opt.fsrc) || '窓') : '' };
  r.after = afterList(Object.assign({}, r, { after: after })).join('・');
  return r;
}
// 判じ：add と同じ判じを、書かずに返す（job-sync の frame-in が段の台帳の「つながり:」を書くのに使う）。受け直しは前の行の状態のまま
function judge(at, head, opt, rows, NOW) {
  rows = rows || load(); NOW = NOW || nowStr();
  const r = rowFrom(at, head, opt || {}, NOW), ex = rows.find(o => keyOf(o) === keyOf(r));
  let row = r, again = false;
  if (ex) { again = true; row = Object.assign({}, ex); if (r.files !== NOFILES && r.fsrc !== '見当' && (!row.files || row.files === NOFILES || row.fsrc === '見当')) { row.files = r.files; row.fsrc = r.fsrc; } if (r.after && !row.after) { row.after = r.after; } }
  const others = rows.filter(o => o !== ex);
  if (!again) { const c = clash(row, others); if (c) { row.state = '並び'; row.why = whyOf(c); row.start = ''; } }
  const rel = relOf(row, others);
  return { again: again, state: row.state, why: row.why, files: fileList(row), filesRaw: row.files, fsrc: row.fsrc || '', readOnly: readOnly(row), after: afterList(row), rel: rel, relText: relText(rel) };
}
// 枠 983（裏取り 2 回目 条件 8）：済んだ枠の閉じ残し。印（「・」で束ねた前の形の印は全部）が orders-open.tsv に一行以上あり、どの行も「未了」で始まらない枠を済にする。
//   閉じないと、書き物未記入の古い「並び」が done の promote で取りかかりに上がり、clash の「相手の files が空なら全部とぶつかる」で後の枠を全部「並び」にする。
//   裏取り 4 回目：keep（印の Set）にある枠は閉じない（預け job-stack.json の frames・今の仕事 job-steps.txt の「枠:」。orders が「該当せず」でも段が残っている枠がある＝枠 999）
//   返り：{ closed: [行], keepOpen: n（未了の行がある）, keepNone: n（台帳 orders に無い）, keepJob: n（預け・今の仕事にある） }。rows を書き替える（save は呼ぶ側）
function closeStale(rows, ordersText, NOW, keep) {
  const st = {}; String(ordersText || '').replace(/^﻿/, '').split(/\r?\n/).forEach(l => { const c = l.split('\t'); const a = clean(c[0]); if (!a || c.length < 4) { return; } const open = /^未了/.test(clean(c[3])); st[a] = st[a] === 'open' || open ? 'open' : 'closed'; });
  const res = { closed: [], keepOpen: 0, keepNone: 0, keepJob: 0 }; keep = keep || new Set();
  rows.forEach(r => {
    if (r.state === '済') { return; }
    const parts = String(r.at || '').split('・').map(clean).filter(Boolean);
    if (parts.some(a => keep.has(a))) { res.keepJob++; return; }
    const ks = parts.map(a => st[a] || 'none');
    if (ks.indexOf('open') >= 0) { res.keepOpen++; return; }
    // orders に無い印：受けて 24 時間を超えた行だけ閉じる（orders-open の時間切（自動）と同じ 1 日。束ねた枠の印が orders に一行も無い 12-16 の行が promote で取りかかりに上がり、後の枠を全部並びにしたため）。24 時間以内（受けたばかりで orders にまだ無い枠）は残す
    const rc = ms(r.recv) || ms(parts[0]), nw = ms(NOW);
    if (!parts.length || (ks.indexOf('none') >= 0 && !(rc !== null && nw !== null && nw - rc > 24 * 3600000))) { res.keepNone++; return; }
    res.closed.push({ row: r, was: r.state + (ks.indexOf('none') >= 0 ? '（orders に無い・24 時間より前）' : '') }); r.state = '済'; r.why = ''; r.done = NOW;
  });
  return res;
}
module.exports = { judge: judge, load: load, relOf: relOf, relText: relText, afterList: afterList, frameNo: frameNo, closeStale: closeStale, COLS: COLS };
if (require.main !== module) { return; }

const { pos, opt } = parseArgs(process.argv.slice(2));
const ev = pos[0];
const NOW = nowStr();

if (ev === 'add') {
  withLock(() => {
    const at = clean(pos[1]), head = clean(pos.slice(2).join(' '));
    if (!at || !head) { out('frame-owner: 使い方：add <印> <頭> [--files a,b|読むだけ] [--after 枠N・枠M] [--fsrc 見当] [--bell 刻] [--owner 担当]'); process.exit(2); }
    const rows = load();
    const r = rowFrom(at, head, opt, NOW);
    const ex = rows.find(o => keyOf(o) === keyOf(r));   // 枠 728：鍵＝印＋頭の枠の番号
    if (ex) {   // 同じ枠の受け直し：状態は替えず、書き物・後の枠・鈴だけ足りない所を埋める
      if (r.files !== NOFILES && r.fsrc !== '見当' && (!ex.files || ex.files === NOFILES || ex.fsrc === '見当')) { ex.files = r.files; ex.fsrc = r.fsrc; }
      if (r.after && !ex.after) { ex.after = r.after; }   // 枠 983：受け直しで --after を足せる（前に無ければ）
      if (opt.bell && !ex.bell) { ex.bell = clean(opt.bell); }
      save(rows); out('frame-owner: 受け直し（状態は替えない）\n' + show(ex)); process.exit(0);
    }
    const c = clash(r, rows);
    if (c) { r.state = '並び'; r.why = whyOf(c); r.start = ''; }
    rows.push(r); save(rows);
    out('frame-owner: ' + (r.state === '並び' ? '並びへ（' + r.why + '）' : '取りかかり（' + r.owner + '）') + '\n' + show(r));
  });
} else if (ev === 'judge') {   // 枠 983：読むだけ。add と同じ引数で、書かずに判じを JSON で出す
  const at = clean(pos[1]), head = clean(pos.slice(2).join(' '));
  if (!at || !head) { out('frame-owner: 使い方：judge <印> <頭> [--files a,b|読むだけ] [--after 枠N]'); process.exit(2); }
  out(JSON.stringify(judge(at, head, opt, load(), NOW)));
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
    // 枠 983（裏取り 2 回目 条件 8）：--also の印（card-out が --merge で束ねた枠を渡す）。頭も名も渡さない（束ねた仕事名の頭の番号は札の枠の番号なので）。同じ刻の行が二つ以上なら findRow が決められず飛ばす
    const also = String(opt.also || '').split('|').map(clean).filter(a => a && a !== at), alsoDone = [], alsoSkip = [];
    if (!r && !also.length) { out('frame-owner: ' + f.err); process.exit(f.code); }
    if (r && r.state !== '済') { r.state = '済'; r.why = ''; r.done = NOW; }
    also.forEach(a => { const g = findRow(rows, a, '', ''); if (!g.row) { alsoSkip.push(g.err); return; } if (g.row.state !== '済') { g.row.state = '済'; g.row.why = ''; g.row.done = NOW; alsoDone.push(g.row); } });
    const up = promote(rows, NOW);
    save(rows);
    out('frame-owner: 済\n' + (r ? show(r) : f.err) + alsoDone.map(u => '\n束ねた枠も済：' + show(u)).join('') + alsoSkip.map(s => '\n束ねた枠を飛ばした：' + s).join('') + up.map(u => '\n上げた：' + show(u)).join(''));
    if (!r) { process.exit(f.code); }
  });
} else if (ev === 'sweep') {   // 枠 983（裏取り 2 回目 条件 8）：済んだ枠の閉じ残しを済にして並びを上げ直す（行は消さない）
  const doIt = () => {
    const rows = load(), ord = String((() => { try { return fs.readFileSync(opt.orders || path.join(path.dirname(FILE), 'orders-open.tsv'), 'utf8'); } catch (e) { return null; } })() || '');
    if (!ord.trim()) { out('frame-owner: sweep：orders-open.tsv が読めない・空なので何もしない'); process.exit(8); }
    // 裏取り 4 回目：預け（job-stack.json の各仕事の frames と steps の「枠:」）と今の仕事（job-steps.txt の「枠:」）の印は閉じない。どちらかが読めない時は何もしない（閉じてはいけない枠を閉じないため）
    const dir = path.dirname(FILE), keep = new Set(), frLine = s => { const m = /^枠:[ 　]*(.*)$/m.exec(String(s || '')); if (m) { m[1].split('・').map(clean).filter(Boolean).forEach(a => keep.add(a)); } };
    let stk = null, stp = null;
    try { stk = JSON.parse(fs.readFileSync(opt.stack || path.join(dir, 'job-stack.json'), 'utf8').replace(/^﻿/, '') || '[]'); } catch (e) { stk = e.code === 'ENOENT' ? [] : null; }
    try { stp = fs.readFileSync(opt.steps || path.join(dir, 'job-steps.txt'), 'utf8'); } catch (e) { stp = e.code === 'ENOENT' ? '' : null; }
    if (!Array.isArray(stk) || stp === null) { out('frame-owner: sweep：job-stack.json か job-steps.txt が読めないので何もしない'); process.exit(8); }
    stk.forEach(j => { (j && Array.isArray(j.frames) ? j.frames : []).forEach(a => keep.add(clean(a))); frLine(j && j.steps); }); frLine(stp);
    const res = closeStale(rows, ord, NOW, keep), up = res.closed.length ? promote(rows, NOW) : [];
    if (!opt.dry && res.closed.length) { save(rows); }
    const nB = res.closed.filter(x => /^並び/.test(x.was)).length, nN = res.closed.filter(x => /orders に無い/.test(x.was)).length;
    out('frame-owner: sweep' + (opt.dry ? '（--dry・書いていない）' : '') + '：済にした ' + res.closed.length + ' 行（並び ' + nB + '・取りかかり ' + (res.closed.length - nB) + '・うち orders に無い古い行 ' + nN + '）・残した 未了 ' + res.keepOpen + '・orders に無い ' + res.keepNone + '・預けか今の仕事 ' + res.keepJob + '・上げた ' + up.length
      + res.closed.map(x => '\n済にした：' + x.was + '\t' + show(x.row)).join('') + up.map(u => '\n上げた：' + show(u)).join(''));
  };
  if (opt.dry) { doIt(); } else { withLock(doIt); }
} else if (ev === 'list') {
  const all = load(), rows = all.filter(r => r.state !== '済');
  if (opt.json) { out(JSON.stringify(rows.map(r => { const rel = relOf(r, all); return Object.assign({}, r, { files: fileList(r), filesUnknown: !fileList(r).length && !readOnly(r), name: frameName(r), after: afterList(r), rel: rel, relText: relText(rel) }); }))); }   // 枠 983：after・rel を足した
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
  out('frame-owner: 出来事は add／judge／start／done／sweep／list／median のどれか'); process.exit(2);
}
