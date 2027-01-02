// panel-view.js — 本人の画面（panel.html）が今何と出しているかを、見張りの側で組む（2026-11-21・橋の枠 十三）
//
// 目的：センコは state.json を読めるが、パネルの頭の字・まとめて写すの残りは端末の中で組まれるので見えない。
//   見張り（inbox-watch.ps1）が state.json に panelView を足す。中身は {head, label, left, basis, coreVer, at, omote, ura, all}。
// 決まり（v210・本人の枠 七十四）：数え方と字の組み立ては隣の panel-core.js 一つ。パネル（panel.html）も同じ物を
//   <script src="panel-core.js?_v=<版>"> で読む。ここに同じ字の写しを置かない（前は写しで、片方だけ先に公開されると数がずれた）。
//   ＊端末で本人が押した「写した」印は端末の中だけにある。panelView は senkoReadAt だけで数える（basis に書く）。
//   ＊生存の途切れ（lastLost）は見張りが今書いている時点では偽。
//   ＊coreVer＝この panelView を組んだ panel-core.js の版。公開のパネルの版（panel-ver.txt）と違う間は、数え方が違い得る
//     （VAIO はリポジトリの panel-core.js をすぐ読むが、公開のパネルは検査を通って配られてから替わる）。
//   ＊pub＝公開のパネルの版（v212・枠 七十七）：state.json の pubVer（見張りが compare-dest.js の控えから運ぶ実物）。段の字からは読まない。
//   ＊omote.panel.steps＝段の数と今の段（v212）：panel-core.js の stepsOf で生の段（state.json の steps.rows）から数えた物。パネルの段 N/M と同じ。
// 使い方：node panel-view.js <state.json の道> [<出し先>]   → panelView の JSON（notices.json・ntfy-sent.json は同じ場所から読む）
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = __dirname;
const PC = require(path.join(ROOT, 'panel-core.js'));
// 枠 570・571：パネルに出る字（頭・名・赤い行）の漢数字を算用数字に（~/.claude/kansuji.js。無い所＝雲では替えずにそのまま）
/* 枠 572・573：使用量の帯。usage-ledger.js tick が書く usage-band.json の text・week・session（30分より古ければ出さない・雲では無いので出さない） */
function usageBandOf() { try { const j = JSON.parse(fs.readFileSync(path.join(require('os').homedir(), '.claude', 'usage-band.json'), 'utf8')); const at = Date.parse(j.at || ''); if (!at || Date.now() - at > 30 * 60 * 1000 || typeof j.text !== 'string' || !j.text) { return null; } return { text: j.text, week: j.week || null, session: j.session || null, at: j.at }; } catch (e) { return null; } }
const KAN = (function () { try { const K = require(path.join(require('os').homedir(), '.claude', 'kansuji.js')); return (t) => (typeof t === 'string' && t) ? K.toArabic(t).text : t; } catch (e) { return (t) => t; } })();

// v206（本人の枠 六十二）：noEstimate＝作業中なのに窓が見込み（分の数）を書いていない。パネルの箱には赤い「見込み未記入」を出さず、ここ（state.json の panelView）にだけ残す。
// 材料 d＝state.json の中身、notices＝notices.json（配列）、ntfySent＝ntfy-sent.json（配列）、now＝epoch 秒
// v224（枠 百五十六）：影の仕事の箱。材料は ~/.claude/shadow-last.json（走り手 shadow-run.js が書く）。影が走っている間（状態『走行中』・始まりから10分以内）だけ載せる。済んだら null（パネルは箱ごと出さない）。金額は載せない。
function shadowBox(now) {
  try {
    const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
    const rd = f => JSON.parse(fs.readFileSync(path.join(home, f), 'utf8').replace(/^﻿/, ''));
    const s = rd('shadow-last.json');
    now = now || Math.floor(Date.now() / 1000);
    if (!s || s.state !== '走行中' || !(Number(s.startSec) > 0) || now - Number(s.startSec) > 600) { return null; }
    let day = {}; try { day = rd('shadow-day.json'); } catch (e) { }
    const tot = Math.max(1, Number(day.total) || 1), dn = Math.max(0, Math.min(tot - 1, Number(day.done) || 0));
    const end = Number(s.endSec) > 0 ? Number(s.endSec) : 0;
    const d = new Date((end || now) * 1000 + 9 * 3600 * 1000), p2 = n => String(n).padStart(2, '0');
    const t = String(s.title || '').split(String.fromCharCode(10)).join(' ').trim();
    return { k: '影の仕事', done: dn, run: 1, total: tot, now: t.length > 30 ? t.slice(0, 29) + '…' : t, endSec: end, endAt: end ? p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) : '', over: false, unk: false, lab: dn + '/' + tot };
  } catch (e) { return null; }
}
// v228（枠 百九十七・棚 #10）：今ヨシ待ちの印の一覧（~/.claude/yoshi-open.tsv の一列目＝印・古い順）。ヨシの釦の件数と、押した時に付ける『いちばん新しい印』の元。印は話題名ではないので公開してよい。
// v229（棚 #10 段③）：指さした部品（~/.claude/yubisashi.json の name・at）。無ければ null。
function yubisashiView() {
  try {
    const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
    const o = JSON.parse(fs.readFileSync(path.join(home, 'yubisashi.json'), 'utf8').replace(/^﻿/, ''));
    if (!o || typeof o.name !== 'string' || !o.name) { return null; }
    return { name: o.name.slice(0, 40), at: String(o.at || '') };
  } catch (e) { return null; }
}
// 枠 565 二・三（2026-12-09）：本人にしかできない操作（settings.json・許しを足す・ログイン・UAC 等）を、枠の受け取り（bridge-pick.js／frame-work.ps1）で見つけた時の一行。
//   元は ~/.claude/human-op-open.json（{items:[{frame, line, at, atSec, op}]}・新しい順）。~/.claude/human-op.js が在れば、その view で消す決め（card-out・台帳の行が済・本人の指示に一行の頭）を当ててから出す。
//   無い所（雲・検査の皿）では json をそのまま読む。白枠は panel.html が出す（今は red の一番上にも載せる）。
function humanOpView(now) {
  try {
    const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
    const ho = path.join(home, 'human-op.js');
    let items;
    if (fs.existsSync(ho)) { items = require(ho).view({ home: home, now: now }); }
    else { const o = JSON.parse(fs.readFileSync(path.join(home, 'human-op-open.json'), 'utf8').replace(/^﻿/, '')); items = (o && Array.isArray(o.items)) ? o.items : []; }
    return (items || []).filter(x => x && typeof x.line === 'string' && x.line).slice(0, 5).map(x => ({ key: String(x.key || ''), frame: String(x.frame || ''), line: x.line.slice(0, 1000), at: String(x.at || ''), op: String(x.op || ''), atSec: Number(x.atSec) || 0 }));
  } catch (e) { return []; }
}
function yoshiOpenList() {
  try {
    const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
    // 枠 四百三十八：問いの札が札の一覧に入るまで、その印はパネルに出さない（道具が無い所＝雲・検査では今までどおり全部）
    if (!process.env.SHADOW_HOME) { try { const ys = path.join(home, 'yoshi-shown.js'); if (fs.existsSync(ys)) { return require(ys).compute({ home: home }).shown.slice(-20); } } catch (e2) { } }
    return fs.readFileSync(path.join(home, 'yoshi-open.tsv'), 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).map(l => l.split('\t')[0]).filter(m => /^y[0-9]{4}-[0-9]{4}/.test(m)).slice(-20);
  } catch (e) { return []; }
}
// v227（枠 百九十三・棚 #11）：棚の割り振り係の素振りの最後の結果を一行にする（純粋）。材料＝~/.claude/shelf-run.json（at／would／reason／hLeft／week／room）と棚の一覧。
//   ＊「起こすなら #N（見積もり M%）」／「今は入らん（残り A%・一番軽い #N は B%）」／「動く時間の外（次は HH:MM から）」。見た刻（素振りの at）を HH:MM で添える。
function sweepLine(r, items) {
  if (!r || typeof r !== 'object' || !r.at) { return ''; }
  const t = Date.parse(r.at); if (!t) { return ''; }
  const hm = ms => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  let body = '';
  const hLeft = Number(r.hLeft);
  if (r.would && r.would.no != null) { body = '起こすなら #' + r.would.no + '（見積もり ' + (Number(r.would.pct) || 0) + '%）'; }
  else if (isFinite(hLeft) && /戻りまで [0-9.]+ 時間/.test(String(r.reason || '')) && hLeft > 8) { body = '動く時間の外（次は ' + hm(t + (hLeft - 8) * 3600000) + ' から）'; }
  else if (/1時間を切った/.test(String(r.reason || ''))) { body = '戻りまで1時間を切った（新しく起こさない）'; }
  else if (typeof r.room === 'number') {
    const arr = (Array.isArray(items) ? items : []).filter(x => Number(x.pct) > 0), min = arr.length ? arr.reduce((a, b) => (Number(b.pct) < Number(a.pct) ? b : a)) : null;
    body = '今は入らん（残り ' + r.room + '%' + (min ? '・一番軽い #' + min.no + ' は ' + (Math.round(Number(min.pct) * 15) / 10) + '%' : '') + '）';
  } else { body = String(r.reason || '').slice(0, 60); }
  return '素振り ' + hm(t) + ' 時点：' + body;
}
// 枠 二百七：1セッション≒棚 N%＝セッション100%で棚が何%ぶん（週%の単位）進むか。rows の各行は {s:セッション%, w:週%}（分け前）。s<=0 の行は使わない。
//   使える行が3件未満は今の値16を（仮）で出す。3件以上は 週%÷セッション%×100 の中央値（整数に丸める）。
/* 枠 四百四十六：cm（今の組 {m, e}）を渡すと、その組の行が3件以上ならその組の行だけで出す。足りなければ今まで通り全部の行（印は capacityBasis の「目安」・画面の字は変えない） */
function capRows(rows, cm) {
  const all = (Array.isArray(rows) ? rows : []).filter(x => x && Number(x.s) > 0 && isFinite(Number(x.w)));
  if (cm && cm.m) { const mine = all.filter(x => x.m === cm.m && x.e === cm.e); if (mine.length >= 3) { return { rows: mine, basis: '実測' + mine.length + '件（' + cm.m + '・' + cm.e + '）' }; } return { rows: all, basis: '目安（' + cm.m + '・' + cm.e + ' の実測 ' + mine.length + '件・全部の組から）' }; }
  return { rows: all, basis: '' };
}
function shelfCapacity(rows, cm) {
  const r = capRows(rows, cm).rows.slice(-20);
  if (r.length < 3) { return '1セッション≒棚 16.0%'; }   // 枠 二百十五：元が少ない間も同じ形（言葉は付けない）
  return '1セッション≒棚 ' + (Math.round(median(r.map(x => Number(x.w) / Number(x.s) * 100)) * 10) / 10).toFixed(1) + '%';   // 枠 二百四十七：0.1% まで
}
// 枠 二百四十八・二百四十九：一件ごとの記録（窓の仕事 window-history.tsv・雲の走り senko/cloud-history.tsv・棚の実測 shelf-history.tsv）から、
//   ①1セッション≒棚（セッションの増え分と週の増え分の組）と ②棚の各件の大きさ（似た仕事の実測の中央値）を出す。
function tsvRows(file) { try { const tab = String.fromCharCode(9), nl = String.fromCharCode(10); return fs.readFileSync(file, 'utf8').replace(/^﻿/, '').split(nl).filter(l => l && l.charAt(0) !== '#').map(l => l.replace(/[\r]$/, '').split(tab)); } catch (e) { return []; } }
function windowRows(home) {   // 列：刻／start・end／仕事の名／セッション%／週%／…。同じ名の start と end の差（セッションが増えた組だけ）
  const open = {}, out = [];
  tsvRows(path.join(home, 'window-history.tsv')).forEach(c => {
    const s = Number(c[3]), w = Number(c[4]); if (!isFinite(s) || !isFinite(w)) { return; }
    if (c[1] === 'start') { open[c[2]] = { s: s, w: w }; }
    else if (c[1] === 'end' && open[c[2]]) { const ds = Math.round((s - open[c[2]].s) * 10) / 10, dw = Math.round((w - open[c[2]].w) * 10) / 10; delete open[c[2]]; if (ds > 0 && dw >= 0) { out.push({ s: ds, w: dw, m: String(c[10] || ''), e: String(c[11] || '') }); } }   // 枠 四百四十六：列10・11＝モデル・エフォート
  });
  return out;
}
function cloudRows() {   // senko/cloud-history.tsv の 増えたセッション%（列9）と 増えた週%（列3）。整数の差なので、セッションが増えた組だけ
  const ks = process.env.KS_HOME || path.join(require('os').homedir(), 'Desktop', 'mahjong', 'koushu-state');
  return tsvRows(path.join(ks, 'senko', 'cloud-history.tsv')).map(c => ({ s: Number(c[8 + 1]), w: Number(c[3]) })).filter(x => isFinite(x.s) && x.s > 0 && isFinite(x.w) && x.w >= 0);
}
function bigrams(t) { const s = String(t || '').replace(/[ 　、。・（）()「」『』：:]/g, ''), o = {}; for (let i = 0; i + 1 < s.length; i++) { o[s.slice(i, i + 2)] = 1; } return o; }
function similar(a, b) { const A = bigrams(a), B = bigrams(b), ka = Object.keys(A); if (!ka.length) { return 0; } let n = 0; ka.forEach(k => { if (B[k]) { n++; } }); return n / (ka.length + Object.keys(B).length - n); }
// 棚の各件：同じ型で題が似ている（二文字組の重なり 0.15 以上）終わった実測の、週の増えの中央値。無ければ手書きの見積もり＋印（basis）。
function sizeItems(items, hist) {
  return items.map(x => {
    if (x.kumi) { return Object.assign({}, x); }   // 枠 四百五十二：組（モデル・エフォート・窓か雲か下請けか）と大きさから出した見積もり（shadow-run.js）はそのまま使う
    const sim = hist.filter(h => h.type && h.type === String(x.type || '') && similar(h.title, x.title) >= 0.15 && isFinite(h.w));
    if (sim.length) { return Object.assign({}, x, { pct: Math.round(median(sim.map(h => h.w)) * 10) / 10, basis: '実測', nSim: sim.length }); }
    return Object.assign({}, x, { basis: '手書き' });
  });
}
// v225（枠 百六十二）：棚（余った使用量で回す溜め場）の釦と一覧の材料。~/.claude/shelf.json（走り手 shadow-run.js が控える）。無ければ null。
function shelfOnly() {
  try {
    const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
    const s = JSON.parse(fs.readFileSync(path.join(home, 'shelf.json'), 'utf8').replace(/^\uFEFF/, ''));
    if (!s || !Array.isArray(s.items)) { return null; }
    let sw = ''; try { sw = sweepLine(JSON.parse(fs.readFileSync(path.join(home, 'shelf-run.json'), 'utf8').replace(/^﻿/, '')), s.items); } catch (e) { sw = ''; }
    const kx = x => (x.kumi !== undefined ? { no: x.no, title: String(x.title || '').slice(0, 80), type: String(x.type || '').slice(0, 30), kumi: String(x.kumi || '').slice(0, 40), mins: Number(x.mins) || 0, pct: (typeof x.pct === 'number' ? x.pct : null), fpct: (typeof x.fpct === 'number' ? x.fpct : null), basis: String(x.basis || '') } : { no: x.no, title: String(x.title || '').slice(0, 80), pct: Number(x.pct) || 0, type: String(x.type || '').slice(0, 30) });   // 枠 四百五十二
    let cap = null, hist = [], capBasis = ''; try { const sh = tsvRows(path.join(home, 'shelf-history.tsv')); hist = sh.map(c => ({ no: c[1], s: Number(c[2]), w: Number(c[3]), type: String(c[6] || ''), title: String(c[7] || '') })); const cr = sh.map(c => ({ s: Number(c[2]), w: Number(c[3]), m: String(c[8] || ''), e: String(c[9] || '') })).concat(windowRows(home), cloudRows()), cm = curCombo(); cap = shelfCapacity(cr, cm); capBasis = capRows(cr, cm).basis; } catch (e) { cap = shelfCapacity([]); }   // 枠 四百四十六：今の組の実測から   // 枠 二百四十八：棚の実測に窓の仕事・雲の走りの組も足す
    // 枠 965：棚の釦は採用でまだ済んでいない物を全部（nAll・all＝一件ずつの様子）、案は一覧（ideaList＝何の物か・今はやらない訳）。shelf.json に無い時（前の形）は載せない
    const allV = Array.isArray(s.all) ? s.all.slice(0, 60).map(x => ({ no: x.no, title: String(x.title || '').slice(0, 80), st: String(x.st || '').slice(0, 30), frame: String(x.frame || '').slice(0, 30) })) : null;
    const ideaV = Array.isArray(s.ideaList) ? s.ideaList.slice(0, 60).map(x => ({ no: x.no, title: String(x.title || '').slice(0, 80), what: String(x.what || '').slice(0, 80), why: String(x.why || '').slice(0, 120) })) : null;
    // 枠 986：釦の数はまだ窓に渡していない物だけ（shelf.json の nLeft・ideasLeft が数ならそれ）。渡した物は枠ごとの数（taken＝{枠の名: 件数}・20件まで・名は30字まで）
    const takenV = (s.taken && typeof s.taken === 'object' && !Array.isArray(s.taken)) ? Object.keys(s.taken).slice(0, 20).reduce((o, k) => { const v = Number(s.taken[k]); if (isFinite(v)) { o[String(k).slice(0, 30)] = v; } return o; }, {}) : null;
    const old965 = { nAll: allV ? allV.length : null, ideas: Number(s.ideas) || 0 };   // 枠 986：nLeft・ideasLeft が無い時（前の形の shelf.json）は枠 965 の数え方のまま
    /* 枠 1214：控え（札「棚-控え」・見て使わなかった案）＝ shelf.json の hikaeList（新しい順・200 件まで）。無い時（前の形）は載せない */
    const hikaeV = Array.isArray(s.hikaeList) ? s.hikaeList.slice(0, 200).map(x => ({ no: x.no, title: String(x.title || '').slice(0, 80), what: String(x.what || '').slice(0, 80), why: String(x.why || '').slice(0, 120), at: Number(x.at) || 0 })) : null;
    return { n: s.items.length, nAll: (typeof s.nLeft === 'number' && isFinite(s.nLeft)) ? s.nLeft : old965.nAll, all: allV, ideaList: ideaV, ...(hikaeV ? { hikaeList: hikaeV } : {}), ideas: (typeof s.ideasLeft === 'number' && isFinite(s.ideasLeft)) ? s.ideasLeft : old965.ideas, taken: takenV, sweep: sw, capacity: cap, capacityBasis: capBasis, pct: Math.round(sizeItems(s.items.slice(0, 30).map(kx), hist).reduce((t, x) => t + (typeof x.pct === 'number' ? x.pct : 0), 0) * 10) / 10, fpct: Math.round(s.items.slice(0, 30).reduce((t, x) => t + (typeof x.fpct === 'number' ? x.fpct : 0), 0) * 10) / 10, unest: s.items.slice(0, 30).filter(x => x.kumi !== undefined && x.pct === null).length + s.items.slice(0, 30).filter(x => x.kumi === undefined && !(Number(x.pct) > 0)).length, items: sizeItems(s.items.slice(0, 30).map(kx), hist) };   // 枠 四百五十二：組の見積もり（週％・Fable％・元）を通す。未見積もりは合計に入れず数だけ出す
  } catch (e) { return null; }
}
// v236（枠 二百三十一）：雲の待ち（雲に並んでまだ終わっていない枠）。~/.claude/cloud-queue.json（cloud-queue.js が60秒に一度組む）。無い・900秒より古い時は null。棚（shelf.json）とは別の欄で、棚を消さない。
//   ＊検査（SHADOW_HOME 指定）では台本を呼ばない。
function cloudQueueView() {
  try {
    const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
    const cqf = path.join(home, 'cloud-queue.json'), bomRe = new RegExp('^' + String.fromCharCode(0xFEFF));
    if (!process.env.SHADOW_HOME) {
      let age = 1e9; try { age = Date.now() / 1000 - Number(JSON.parse(fs.readFileSync(cqf, 'utf8').replace(bomRe, '')).epoch || 0); } catch (e) { }
      if (age > 60) { require('child_process').spawnSync(process.execPath, [path.join(home, 'cloud-queue.js')], { timeout: 45000, windowsHide: true }); }
    }
    const q = JSON.parse(fs.readFileSync(cqf, 'utf8').replace(bomRe, ''));
    if (!q || !Array.isArray(q.items) || (Date.now() / 1000 - Number(q.epoch || 0)) >= 900) { return null; }
    return { n: q.items.length, pct: Math.round((Number(q.pct) || 0) * 10) / 10, fb: (Number(q.fb) > 0 ? Number(q.fb) : 3), items: q.items.slice(0, 30).map(x => ({ no: x.no, title: String(x.title || '').slice(0, 80), pct: Number(x.pct) || 0, type: String(x.status || '') + (x.est ? '・見込み推定' : '') })) };
  } catch (e) { return null; }
}
// v237（枠 二百三十五）：返事パネルの下の「見込み」「今まで」の場所に出す『送った枠 N件・使用予定 M%』。送ってまだ終わっていない枠＝窓（作業中の一件＋順番待ち foot.wait）＋雲（cloud-queue.json の待ち・走行中）を合わせて数える（窓も雲も分けない）。
//   使用予定％＝雲の枠は order-in.md 頭の「見込み：週 N%」の合計（無い枠は推定）・窓の枠は一件あたり fb（終わった雲の枠の実測の中央値・3件に満たない間は3）。小数一桁まで。雲の材料が無い時も窓だけで出す。
/* 枠 三百五十二：予定%の元を一つにする。元＝①今の枠の台帳（frame-budget.json＝枠を受けた時の見込みの使用量・使った分を引いた残り）②台帳に無い待ちの枠は、直近24時間に済んだ枠の実測（window-history.tsv の始め→終わりの週%の差）の中央値。件数×1%の決め打ちは使わない。実測が3件に満たず台帳も無い時だけ、昔の数え（fb）へ戻る。 */
function sentEst() {
  try {
    const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude'), now = Math.floor(Date.now() / 1000);
    const rows = String(fs.readFileSync(path.join(home, 'window-history.tsv'), 'utf8')).split(String.fromCharCode(10)).map(l => l.split(String.fromCharCode(9))).filter(c => c.length >= 5);
    const deltas = []; let st = null;
    const cm = curCombo(), mineD = [], durA = [], durM = [];   // 枠 四百四十六：今の組（end 行の列10・11）の分も別に数える   // 枠 966：分あたりの%（durA・durM＝その枠の分）
    rows.forEach(c => { const t = Number(c[0]); if (c[1] === 'start') { st = { t: t, w: Number(c[4]) }; } else if (c[1] === 'end' && st) { if (t >= now - 86400) { const dl = Number(c[4]) - st.w, mn = (t - st.t) / 60; if (dl > 0 && dl < 20) { deltas.push(dl); durA.push([dl, mn]); if (cm.m && c[10] === cm.m && c[11] === cm.e) { mineD.push(dl); durM.push([dl, mn]); } }   /* 0 は預けた・含めた枠の見かけの一件（使っていない）なので数えない */ } st = null; } });
    // 枠 966（足し）：枠ごとの見込み。frame-est.json の分（job-sync frame-in が受けた時に控える min）×直近24時間の実測の「分あたりの週%」（%の合計÷分の合計）。分が無い枠・実測が3件に満たない時は per（中央値）で数える
    const dur = (mineD.length >= 3 ? durM : durA).filter(x => x[1] > 0), sumMin = dur.reduce((a, x) => a + x[1], 0), perMin = (dur.length >= 3 && sumMin > 0) ? dur.reduce((a, x) => a + x[0], 0) / sumMin : 0;
    let byNo = {}; try { const fe = JSON.parse(fs.readFileSync(path.join(home, 'frame-est.json'), 'utf8')); if (perMin > 0) { Object.keys(fe).forEach(k => { const mn = Number(fe[k] && fe[k].min) || 0; if (mn > 0) { byNo[k] = Math.round(mn * perMin * 100) / 100; } }); } } catch (e) { byNo = {}; }
    let cur = null;
    try { const b = JSON.parse(fs.readFileSync(path.join(home, 'frame-budget.json'), 'utf8')), u = JSON.parse(fs.readFileSync(path.join(home, 'usage-frac.json'), 'utf8')), wn = Number(u.w.pct) + Number(u.w.frac || 0); if (b && !b.over && typeof b.est === 'number' && typeof b.startW === 'number') { cur = { est: b.est, used: Math.max(0, Math.round((wn - b.startW) * 100) / 100) }; } } catch (e) { }
    const useMine = mineD.length >= 3, dd = useMine ? mineD : deltas;
    let cb = ''; try { cb = String(JSON.parse(fs.readFileSync(path.join(home, 'frame-budget.json'), 'utf8')).basis || ''); } catch (e) { }
    return { per: dd.length >= 3 ? Math.round(median(dd) * 100) / 100 : 0, nPer: dd.length, cur: cur, byNo: byNo, perMin: Math.round(perMin * 10000) / 10000, basis: (useMine ? '実測' + mineD.length + '件' : '目安') + '（' + (cm.m || '?') + '・' + (cm.e || '?') + '）', curBasis: cb };
  } catch (e) { return null; }
}
function sentView(d, cl, capPct, est, live) {
  // 枠 966 の足し（2026-12-22・本人「枠1件で考えて0.何パーセントって出てるけど、そうじゃなくて、全部足した数を知りたい」）：
  //   「枠 N件・予定 N%」と「セッション N%」は、まだ終わっていない枠を全部（今の枠の残り＋待っている枠・預けた枠・下請けの枠）足した数にする（枠 四百三十の「待ちは入れない」をやめる）。
  //   枠の並びは「残り N件」と待ちの一覧と同じ PC.frameList(foot.allList, 今の仕事の名)。足しの鈴・済んだ枠は台帳（orders-count.js・bridge-ledger.js）で並びに入らない。
  //   枠ごとの見込み：今の枠＝台帳（frame-budget.json）の残り、ほか＝frame-est.json の分×分あたりの週%（est.byNo）、無い枠は直近24時間の実測の中央値（est.per）。雲の待ち（棚）は%にだけ足す（件数は枠の並びと揃える）。
  const FL = (d && d.foot && Array.isArray(d.foot.allList)) ? PC.frameList(d.foot, (typeof live === 'string') ? live : '') : null;
  if (FL) {
    const fb = (cl && cl.fb > 0) ? cl.fb : 3, nc = cl ? cl.n : 0, pc = cl ? cl.pct : 0, hasEst = !!(est && (est.per > 0 || est.cur)), per = (est && est.per > 0) ? est.per : fb;
    let kb = 0, km = 0, kp = 0;
    const items = FL.map(x => { let p, by; if (x.now && hasEst && est.cur) { p = Math.max(0, Math.round((est.cur.est - est.cur.used) * 100) / 100); by = '台帳'; kb++; } else if (hasEst && est.byNo && x.no && est.byNo[x.no] > 0) { p = est.byNo[x.no]; by = '見込み'; km++; } else { p = per; by = hasEst ? '実測' : '昔の数え'; kp++; } return { no: String(x.no || ''), t: String(x.t || '').slice(0, 40), now: !!x.now, pct: p, by: by }; });
    const sum = Math.round((items.reduce((a, x) => a + x.pct, 0) + pc) * 10) / 10, cap = (Number(capPct) > 0) ? Number(capPct) : 16;
    const src = [(kb ? '台帳 ' + kb + '件' : ''), (km ? '見込み ' + km + '件' : ''), (kp ? (hasEst ? '実測 ' : '昔の数え ') + kp + '件' : ''), (nc ? '雲 ' + nc + '件' : '')].filter(Boolean).join('＋');
    return { n: items.length, nw: items.length, nc: nc, pct: sum, src: src, sess: Math.round(sum / cap * 1000) / 10, items: items, basis: est ? { per: est.basis || '', cur: est.curBasis || '' } : null };
  }
  // 枠の並び（foot.allList）が無い時だけ、前の数え（今の枠一件＋雲）
  const nw = (d && d.stat === '作業中') ? 1 : 0;
  const fb = (cl && cl.fb > 0) ? cl.fb : 3, nc = cl ? cl.n : 0, pc = cl ? cl.pct : 0;
  let pct = Math.round((nw * fb + pc) * 10) / 10, src = '';
  if (est && (est.per > 0 || est.cur)) {   // 枠 三百五十二：台帳と実測から出す（件数×1%の決め打ちをやめる）
    const working = d && d.stat === '作業中', per = est.per > 0 ? est.per : fb;
    const curPart = working ? (est.cur ? Math.max(0, Math.round((est.cur.est - est.cur.used) * 100) / 100) : per) : 0;
    pct = Math.round((curPart + pc) * 10) / 10;
    src = [(working ? (est.cur ? '台帳 1件' : '実測 1件') : ''), (nc ? '雲 ' + nc + '件' : '')].filter(Boolean).join('＋');
  }
  const cap = (Number(capPct) > 0) ? Number(capPct) : 16;
  /* v241（枠 二百四十二）：セッション N%＝予定の週%を『1セッション≒棚 N%』（セッション100%で週が何%進むか・実測の中央値）で割り戻した、5時間枠を食う見込み。整数・「約」は付けない */
  return { n: nw + nc, nw: nw, nc: nc, pct: pct, src: src, sess: Math.round(pct / cap * 1000) / 10, basis: est ? { per: est.basis || '', cur: est.curBasis || '' } : null };   // 枠 四百四十六：どの組の実測から出たか（画面の字は変えない）   // 枠 二百四十七：0.1% まで
}
// 棚（koushu-ops の印「棚」の課題）はいつも元にして今まで通りに出し、雲の待ちは shelf.cloud として横に足す（棚が無くても雲があれば、空の棚に雲だけ載せる）。
// 枠 886（v353）：掘り出しの置き場（~/.claude/okiba.json・okiba.js が掘り出しの記録から作る）。釦の件数（待ち＋当て中）と、優先度の順の上 15 件（訳つき）。無ければ null。
function horiView() {
  try {
    const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
    const o = JSON.parse(fs.readFileSync(path.join(home, 'okiba.json'), 'utf8').replace(/^\uFEFF/, ''));
    const its = Array.isArray(o.items) ? o.items : [];
    const wt = its.filter(x => x && x.state === '待ち').slice(0, 60);   /* 枠 903：釦の数は全部の「待ち」なのに一覧だけ 15 件で切っていた（18 と 15）。一覧も「待ち」の全部にし、数は一覧の長さそのもの */
    return { n: wt.length, all: its.length, used: its.filter(x => x && (x.state === '使った' || x.state === '当て中')).length, at: String(o.at || ''), items: wt.map(x => ({ t: String(x.title || '').slice(0, 90), u: String(x.url || ''), why: String(x.why || '').slice(0, 160), st: String(x.state || ''), p: Number(x.prio) || 0, r: String(x.result || '').slice(0, 160) })) };
  } catch (e) { return null; }
}
// 枠 1156（v388）：「置き場 N件」「YouTube N件」の釦を外したので、置き場（reports/horidashi/okiba）と YouTube の要点の置き場を毎回読んで並べる組み（horiTop・ytTop）はやめた。
//   置き場そのもの・hiku.py・掘り出しの釦・YouTube の要点の釦は残す。残すのは、尽きるまで掘る走りの様子だけ（reports/horidashi/hori/state.json の done・updatedAt・total）。
//   パネルは done が false で updatedAt が 20 分以内の間だけ「掘るのを止める」と「今 N件貯まった（HH:MM）」を出す（n＝state の total の数だけ）。読めない時は null。
function horiRunView() {
  try { const st = JSON.parse(fs.readFileSync(path.join(process.env.HD_HORI_DIR || path.join(ROOT, 'reports', 'horidashi'), 'hori', 'state.json'), 'utf8').replace(/^\uFEFF/, '')); const ua = Date.parse(String(st.updatedAt || '')); return { done: st.done === true, at: isNaN(ua) ? 0 : Math.floor(ua / 1000), n: (typeof st.total === 'number' && st.total >= 0) ? Math.floor(st.total) : null }; } catch (e) { return null; }
}
function shelfView() {
  const sh = shelfOnly(), cl = cloudQueueView();
  if (!sh && !cl) { return null; }
  const out = sh || { n: 0, sweep: '', capacity: null, pct: 0, items: [] };
  out.cloud = cl;
  return out;
}
// v226（枠 百六十五）：今走っている仕事一つの週の使用量。見込み＝似た型（見込み時間が近い）の終わった仕事の実測の中央値から。今まで＝仕事の始まりの週%と今の週%の差。
//   ＊週%は整数なので粗い。終わった仕事の実測は ~/.claude/job-week-history.tsv（刻／見込み分／増えた週%／経過分）に貯める（棚の見積もりの学びにも使う）。
//   ＊weekJobStep は純粋（ファイルを触らない）。weekJobUpdate が ~/.claude の job-week.json・job-week-history.tsv を読み書きする（CLI の見張りの呼びだけから呼ぶ。検査の panelView は書かない）。
function mikomiMin(v) { const m = String(v == null ? '' : v).match(/([0-9]+)/); return m ? parseInt(m[1], 10) : 0; }
function median(a) { const b = a.slice().sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : 0; }
// 枠 百七十六：額→週% の換算 k（週% / USD）。点＝週%が一つ上がった変わり目の額（statusline-usage.js が cost-pct.json に控える）。最初と最後の点の差から出す。点が2つ未満・額が増えていない時は null（換算が立つまで整数の今まで）。
function convK(points) {
  const p = Array.isArray(points) ? points.filter(x => x && typeof x.pct === 'number' && typeof x.cost === 'number') : [];
  if (p.length < 2) { return null; }
  const a = p[0], b = p[p.length - 1], dc = b.cost - a.cost, dp = b.pct - a.pct;
  return (dc > 0.5 && dp > 0) ? dp / dc : null;
}
function pct1(v) { return v < 0.05 ? '0.1%未満' : (Math.round(v * 10) / 10).toFixed(1) + '%'; }
function weekJobStep(store, d, pct, now, hist, cost, k) {
  store = (store && typeof store === 'object') ? store : {}; hist = Array.isArray(hist) ? hist : [];
  const out = { store: store, view: null, finish: null };
  const working = d && d.stat === '作業中' && Number(d.startedAt) > 0;
  const key = working ? (String(d.startedAt) + '|' + String(d.subj || '')) : '';
  const havePct = (typeof pct === 'number' && isFinite(pct));
  if (store.key && store.key !== key) {   /* 前の仕事が終わった（別の仕事に替わった）。実測を一行返す */
    const dl = havePct || typeof store.lastPct === 'number' ? ((typeof store.lastPct === 'number' ? store.lastPct : pct) - store.startPct) : null;
    const el = Math.max(0, Math.round((now - (store.startedAt || now)) / 60));
    const endCost = (typeof cost === 'number' && isFinite(cost)) ? cost : store.lastCost;
    const dcs = (typeof endCost === 'number' && typeof store.startCost === 'number') ? Math.max(0, endCost - store.startCost) : null;
    if (dl !== null && el >= 2 && store.mikomi > 0 && dl >= 0) { out.finish = { at: now, mikomi: store.mikomi, delta: dl, minutes: el, cost: dcs }; }
    store = out.store = {};
  }
  if (!working) { return out; }
  const haveCost = (typeof cost === 'number' && isFinite(cost));
  if (!store.key) { store = out.store = { key: key, startedAt: Number(d.startedAt), startPct: havePct ? pct : null, lastPct: havePct ? pct : null, mikomi: mikomiMin(d.mikomi), startCost: haveCost ? cost : null, lastCost: haveCost ? cost : null }; }
  if (haveCost) { if (store.startCost === null || store.startCost === undefined) { store.startCost = cost; } store.lastCost = cost; }
  if (havePct) { if (store.startPct === null || store.startPct === undefined) { store.startPct = pct; } store.lastPct = pct; }
  if (mikomiMin(d.mikomi) > 0) { store.mikomi = mikomiMin(d.mikomi); }
  const dn = (typeof store.lastPct === 'number' && typeof store.startPct === 'number') ? Math.max(0, store.lastPct - store.startPct) : null;
  const mk = store.mikomi || 0, near = hist.filter(h => h.mikomi > 0 && mk > 0 && h.mikomi >= mk * 0.5 && h.mikomi <= mk * 2 && h.minutes > 0).slice(-20);
  let est = '—';
  const kk = (typeof k === 'number' && k > 0) ? k : null, nearC = near.filter(h => typeof h.cost === 'number' && h.cost > 0);
  if (kk && nearC.length >= 3 && mk > 0) { const v = median(nearC.map(h => h.cost / h.minutes)) * mk * kk; est = '約' + pct1(v); }   // 換算が立っていれば額から（小数一桁）
  else if (near.length >= 3 && mk > 0) { const v = median(near.map(h => h.delta / h.minutes)) * mk; est = v < 1 ? '1%未満' : ('約' + Math.round(v) + '%'); }
  const dcNow = (typeof store.lastCost === 'number' && typeof store.startCost === 'number') ? Math.max(0, store.lastCost - store.startCost) : null;
  const nowTxt = (kk && dcNow !== null) ? pct1(dcNow * kk) : (dn === null ? '—' : (dn < 1 ? '1%未満' : (Math.round(dn) + '%')));
  out.view = { est: '見込み ' + est, now: '今まで ' + nowTxt, n: near.length, k: kk };
  return out;
}
function weekJobUpdate(d, now) {
  const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
  const rdj = f => { try { return JSON.parse(fs.readFileSync(path.join(home, f), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return null; } };
  now = now || Math.floor(Date.now() / 1000);
  const u = rdj('usage.json'); let pct = null;
  try { const at = Date.parse(u.at || ''); const wk = u.rate_limits && u.rate_limits.seven_day; if (wk && typeof wk.used_percentage === 'number' && at > 0 && Date.now() - at < 30 * 60 * 1000) { pct = wk.used_percentage; } } catch (e) { }
  let hist = [];
  try { hist = fs.readFileSync(path.join(home, 'job-week-history.tsv'), 'utf8').split(String.fromCharCode(10)).filter(l => l && l[0] !== '#').map(l => { const c = l.split(String.fromCharCode(9)); return { at: Number(c[0]), mikomi: Number(c[1]), delta: Number(c[2]), minutes: Number(c[3]), cost: (c[4] !== undefined && c[4] !== '') ? Number(c[4]) : null }; }); } catch (e) { }
  let cost = null; try { if (u && typeof u.cost_usd === 'number' && Date.now() - Date.parse(u.at || '') < 30 * 60 * 1000) { cost = u.cost_usd; } } catch (e) { }
  const cpj = rdj('cost-pct.json'), kconv = (cpj && u && cpj.session === u.session_id) ? convK(cpj.points) : null;
  const r = weekJobStep(rdj('job-week.json'), d, pct, now, hist, cost, kconv);
  try { fs.writeFileSync(path.join(home, 'job-week.json'), JSON.stringify(r.store)); } catch (e) { }
  if (r.finish) { try { fs.appendFileSync(path.join(home, 'job-week-history.tsv'), [r.finish.at, r.finish.mikomi, r.finish.delta, r.finish.minutes, (r.finish.cost === null || r.finish.cost === undefined) ? '' : r.finish.cost.toFixed(3)].join(String.fromCharCode(9)) + String.fromCharCode(10)); } catch (e) { } }
  return r.view;
}
// 枠 515（棚 45）：今走っている枠一つの5時間枠（rl の five_hour）の使用量。始まりは job-sync.js の frame-in が ~/.claude/frame-use.json に控えた
//   受け取り時の five_hour の%と resets_at。見張りの呼びのたびに frame-use-live.json へ「最後に見た%と resets_at・リセット前に使った分の足し」を書き継ぐ。
//   ＊fuseStep は純粋（ファイルを触らない）。リセット（resets_at が10分を越えて進んだ・resets_at が無ければ%が下がった）をまたいだら、
//     その窓で使った分（窓の最後に見た% − 窓の始まり。始まりの窓は受け取り時の%・後の窓は 0）を carried に足す。
//     窓の最後の値を一度も見ていない（始まりの後に一度も見ずにリセットを越えた）時は、その窓は100%まで使ったと見て足し、guess（見当）を立てる。
function fuseStep(rec, smp) {
  const r = Object.assign({}, rec || {});
  if (!smp || typeof smp.pct !== 'number' || !isFinite(smp.pct)) { return r; }
  const reset = Number(smp.reset) || 0;
  if (typeof r.startPct !== 'number') { return { startPct: smp.pct, startReset: reset, lastPct: smp.pct, lastReset: reset, carried: 0, guess: false, resets: 0, seen: false, late: true }; }
  if (typeof r.lastPct !== 'number') { r.lastPct = r.startPct; r.lastReset = Number(r.startReset) || 0; }
  r.carried = Number(r.carried) || 0; r.resets = Number(r.resets) || 0;
  const lr = Number(r.lastReset) || 0;
  const crossed = (reset > 0 && lr > 0) ? (reset - lr > 600) : (smp.pct < r.lastPct);
  if (crossed) {
    const seg0 = r.resets === 0 ? r.startPct : 0;
    if (r.seen) { r.carried += Math.max(0, r.lastPct - seg0); } else { r.carried += Math.max(0, 100 - seg0); r.guess = true; }
    r.resets += 1;
  }
  r.lastPct = smp.pct; if (reset > 0) { r.lastReset = reset; } r.seen = true;
  return r;
}
// 始まり（{pct, reset}）から見た値の並びを畳む。検査の作り値もこれで通す
function fuseCalc(start, samples) {
  let r = (start && typeof start.pct === 'number') ? { startPct: start.pct, startReset: Number(start.reset) || 0, lastPct: start.pct, lastReset: Number(start.reset) || 0, carried: 0, guess: false, resets: 0, seen: false } : {};
  (Array.isArray(samples) ? samples : []).forEach(s => { r = fuseStep(r, s); });
  return r;
}
function fuseUsed(r) { if (!r || typeof r.startPct !== 'number') { return null; } return (Number(r.carried) || 0) + Math.max(0, (typeof r.lastPct === 'number' ? r.lastPct : r.startPct) - ((Number(r.resets) || 0) === 0 ? r.startPct : 0)); }
// パネルの表の仕事の箱に出す一行。shared＝この枠の間に同時に走った枠がある（含めた枠・下請けや雲に手を付けた枠）
function fuseLine(r, shared) {
  const u = fuseUsed(r); if (u === null) { return ''; }
  const R = x => Math.round(x);
  return 'この枠で使った分 ' + (r.guess ? '約' : '') + R(u) + '%（' + (r.late ? '見始め' : '始まり') + R(r.startPct) + '%→' + (r.resets ? (r.resets > 1 ? 'リセット' + r.resets + '回→' : 'リセット→') : '') + '今' + R(r.lastPct) + '%' + (r.guess ? '・リセット前は100%と見た' : '') + '）' + (shared ? '・同時に走った枠の分と分けられない' : '');
}
function frameUseUpdate(d, now) {
  const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
  const rdj = f => { try { return JSON.parse(fs.readFileSync(path.join(home, f), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return null; } };
  let FM = null; try { FM = require(path.join(home, 'frame-measure.js')); FM.sample(home, rdj('usage.json')); } catch (e) { FM = null; }   /* 枠 925：%の移りは仕事が無い間も控える */
  let job = '', frames = [], pend = 0;
  try { const t = fs.readFileSync(path.join(home, 'job-steps.txt'), 'utf8').replace(/^\uFEFF/, ''); job = ((/^仕事:[ ]*(.*)$/m.exec(t) || [])[1] || '').trim(); frames = ((/^枠:[ ]*(.*)$/m.exec(t) || [])[1] || '').split(/[・,、]/).map(x => x.trim()).filter(x => /^20[0-9]{2}-/.test(x)); pend = (t.match(/^\[(?!x\])[^\]]*\]/gm) || []).length; } catch (e) { }
  const live = rdj('frame-use-live.json') || {};
  if (!job || !frames.length || !pend) { if (live.key) { try { fs.writeFileSync(path.join(home, 'frame-use-live.json'), '{}'); } catch (e) { } } return null; }
  const key = frames.slice().sort()[0], led = rdj('frame-use.json') || {}, st = (led.frames && led.frames[key]) || null;
  let rec = (live.key === key && live.rec) ? live.rec : ((st && typeof st.startPct === 'number') ? fuseCalc({ pct: st.startPct, reset: st.startReset }, []) : {});
  const u = rdj('usage.json');
  try { const at = Date.parse(u.at || ''), fh = u.rate_limits && u.rate_limits.five_hour; if (fh && typeof fh.used_percentage === 'number' && at > 0 && Date.now() - at < 30 * 60 * 1000 && !(st && st.recAt && at < Date.parse(String(st.recAt).replace(' ', 'T')) - 60000)) { rec = fuseStep(rec, { pct: fh.used_percentage, reset: Number(fh.resets_at) || 0 }); } } catch (e) { }
  const handed = (d && d.foot && Array.isArray(d.foot.handedList)) ? d.foot.handedList.length : 0;
  const shared = !!(live.key === key && live.shared) || frames.length > 1 || handed > 0;
  try { fs.writeFileSync(path.join(home, 'frame-use-live.json'), JSON.stringify({ key: key, rec: rec, shared: shared, at: now || Math.floor(Date.now() / 1000) })); } catch (e) { }
  /* 枠 925：手を付けていた間に増えた分だけを数える（預けて戻した枠を「戻りの前は100%まで使った」と数えない）。数え方は ~/.claude/frame-measure.js 一つ。無い所（雲の検査）は今までの数え方 */
  try { const no9 = (/枠[ ]*([0-9]+)/.exec(job) || [])[1], u9 = FM && no9 ? FM.used(FM.spans(home, now || Math.floor(Date.now() / 1000)), no9, FM.cumul(FM.samples(home))) : null; if (u9 && typeof rec.startPct === 'number') { rec = Object.assign({}, rec, { resets: Math.max(u9.resets, Number(rec.resets) || 0), guess: false, carried: u9.pct - Math.max(0, rec.lastPct - (Math.max(u9.resets, Number(rec.resets) || 0) ? 0 : rec.startPct)) }); } } catch (e) { }
  const used = fuseUsed(rec);
  return used === null ? null : { key: key, line: fuseLine(rec, shared), used: Math.round(used), start: rec.startPct, now: rec.lastPct, resets: rec.resets || 0, guess: !!rec.guess, shared: shared };
}
// 枠 三百七十五（v277）：頭の字の「何をしているか・なぜか」。窓が枠を受けた時に控え（~/.claude/work-note.txt）へ「ねこ: <平たい普通の言葉の一文>」と書く（鍵の名はそのまま）。枠の番号は外す。行が無ければ空。
function nyaLine() {
  try {
    const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
    const m = /^\uFEFF?ねこ[ 　]*[:：](.*)$/m.exec(fs.readFileSync(path.join(home, 'work-note.txt'), 'utf8'));
    return m ? PC.noFrame(m[1]) : '';
  } catch (e) { return ''; }
}
// v278（枠 三百七十六）：直しの輪の数の元はリポジトリ直下の fix-loop.json 一つ（輪の札を書く時に書き替える）。無い・読めない時は null＝「直しの輪：まだ」
// 枠 四百五十三：直しの輪の中身（助言の文で、まだ直っていない所）。元は雲の見本（koushu-state の senko/advice-sample.md・版が上がるたびに advice-sample.yml が作る）の「機械の篩」。
//   { n, of, ver, at, types:[{ name, plain, count, ex }] }。型の名は分かる言葉（plain）にし、型ごとに見本の文を一つ。読めなければ null。
const LOOP_PLAIN = { '二度言い': '同じ事を二度言っている', '頭だけ方言': '頭の一言だけ方言になっている', '二重語尾': '語尾が二重になっている', '語尾の三回': '同じ語尾が三回出る', '語尾の二文続き': '同じ語尾が二文続く', '牌の名': '配っていない牌の名を言う', '決まり文句': '決まり文句が重なる', '切れ文': '文が途中で切れている', '中身のかぶり': '中身がかぶっている' };
function loopDetail() {
  try {
    const ks = process.env.KS_HOME || path.join(require('os').homedir(), 'Desktop', 'mahjong', 'koushu-state');
    const t = fs.readFileSync(path.join(ks, 'senko', 'advice-sample.md'), 'utf8').replace(/^\uFEFF/, '');
    const ver = (/^版：([0-9]+)/m.exec(t) || [])[1] || '', at = (/^作った刻：([0-9-]+ [0-9:]+)/m.exec(t) || [])[1] || '';
    const m = /^引っかかった文：([0-9]+)／([0-9]+)件（([^）]*)）/m.exec(t); if (!m) { return null; }
    const types = m[3].split('・').map(x => { const mm = /^(.+?)[ ]*([0-9]+)$/.exec(x.trim()); return mm ? { name: mm[1], count: Number(mm[2]) } : null; }).filter(Boolean);
    types.forEach(ty => { ty.plain = LOOP_PLAIN[ty.name] || ty.name; const ex = t.split(/\r?\n/).find(l => /^- (見本|固定) /.test(l) && l.indexOf('印：' + ty.name + '｜') >= 0) || ''; const p = ex.split('｜'); ty.ex = p.length > 1 ? String(p[p.length - 1]).replace(/^訳：/, '').replace(/：([^：（）]+)$/, '「$1」').slice(0, 140) : ''; ty.who = p.length > 1 ? String(p[1]) : ''; });
    return { n: Number(m[1]), of: Number(m[2]), ver: ver, at: at, types: types };
  } catch (e) { return null; }
}
function loopData() { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'fix-loop.json'), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return null; } }
// v287（枠 四百三十九）：今動いているモデルとエフォート。元は一つ＝~/.claude/statusline-last.json（Claude Code が下の帯へ渡した最後の JSON）の model.display_name と effort.level。
//   name・effort は元の字のまま（取れない方は空）、at＝そのファイルの更新の刻（秒・無ければ 0）、label＝パネルが出す短い字（PC.modelLabel。取れない方は『不明』）。検査（SHADOW_HOME）はその置き場から読む。
function curCombo() { try { const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude'); const j = JSON.parse(fs.readFileSync(path.join(home, 'statusline-last.json'), 'utf8').replace(/^\uFEFF/, '')); return { m: String((j.model && j.model.display_name) || '').split(' ')[0], e: ({ low: '低', medium: '中', high: '高', xhigh: '特高', max: '最大' })[String((j.effort && j.effort.level) || '')] || '' }; } catch (e) { return { m: '', e: '' }; } }   // 枠 四百四十六：今動いている組（use-rate.js の combo と同じ決め）
function modelView() {
  const out = { name: '', effort: '', at: 0, label: '' };
  try {
    const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude'), f = path.join(home, 'statusline-last.json');
    out.at = Math.floor(fs.statSync(f).mtimeMs / 1000);
    const j = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
    if (j && j.model && typeof j.model.display_name === 'string') { out.name = j.model.display_name.trim().slice(0, 40); }
    if (j && j.effort && typeof j.effort.level === 'string') { out.effort = j.effort.level.trim().slice(0, 20); }
  } catch (e) { }
  out.label = PC.modelLabel(out);
  return out;
}
// 2026-12-07 橋の枠 534（528 の赤三つ）：①受け取りが3分を超えた（受信箱の橋の合図・急ぎ・止めの行が [ ] のまま3分）
//   ②手伝い0本なのに拾える件が残る（下請けが動いていないのに、台帳の開いた行に読むだけ・調べの枠がある）
//   ③見張りが止まった（watch-notify の足跡 watch-status.log が6分動かない）。パネルは表の仕事の箱に赤で出す（state.json が6分古い時はパネルが自分で④を出す）。
//   SHADOW_HOME＝作り値の皿。
// 枠 875（2026-12-17・本人「本人がする事が無い異変は、出す意味がない」）：異変（red）は「本人の手が要る物」と「今も止まっていて自動では直らない物」だけ。
//   本人の手：黒い窓に打つ一行（humanop）・本人の一言が要る止まり（tomari）／自動で直らない：同じ手伝いが二度落ちた（helper・出し直さない）・見張りが 6 分超止まったまま（watch・番の起こし直しが効いていない）。
//   詰まり番の行は、番が付けた hand（本人を鳴らした後・本人に一行・本人に上げる脇）に従う。それ以外（番の起こし直しの済んだ記録・窓や番が自分で直せる間の受け取りの遅れ・拾える件・鈴だけ）は calm（様子の側）
const RED_KINDS = { humanop: 1, tomari: 1, helper: 1, watch: 1 };
// 2026-12-19 枠 924（本人「すぐ出ちゃうような異変は出てこないようにして」）：異変（red）は10分続いた物だけ出す。書くのは見張りの呼び（下の main）だけで、panelView そのものは変えない。
//   ＊すぐ出す物：オヌシが黒い窓に打つ一行（humanop）・本人の一言が要る止まり（tomari）。どちらも本人が動くまで消えない。
//   ＊同じ物は数字を除いた字で見る。3分までの途切れは続いた物と見る。出さずに消えた物は ihen-kieta.tsv に中身を残す（始まり・最後・字）。
const HOLD = 600, HOLD_GAP = 180, HOLD_NOW = { humanop: 1, tomari: 1 };
function holdRed(red, now, home) {
  const f = path.join(home, 'ihen-hold.json'); let H = {}; try { H = JSON.parse(fs.readFileSync(f, 'utf8')) || {}; } catch (e) { }
  const out = [];
  (red || []).forEach(function (x) {
    if (HOLD_NOW[x.k]) { out.push(x); return; }
    const k = x.k + '|' + String(x.t).replace(/[0-9]+/g, '#'), h = H[k] && now - H[k].last <= HOLD_GAP ? H[k] : { at: now };
    h.last = now; h.t = x.t; if (now - h.at >= HOLD) { h.shown = 1; out.push(x); } H[k] = h;
  });
  Object.keys(H).forEach(function (k) {
    if (now - H[k].last <= HOLD_GAP) { return; }
    if (!H[k].shown) { try { const hm = s => new Date((s + 32400) * 1000).toISOString().slice(0, 19).replace('T', ' '); fs.appendFileSync(path.join(home, 'ihen-kieta.tsv'), [hm(H[k].at), hm(H[k].last), String(H[k].t).replace(/[\t\r\n]+/g, ' ')].join('\t') + '\n'); } catch (e) { } }
    else if (!tameHasNow(now, home, k.split('|')[0], H[k].t)) { try { const hm = s => new Date((s + 32400) * 1000).toISOString().slice(0, 19).replace('T', ' '); fs.appendFileSync(path.join(home, 'ihen-kieta.tsv'), [hm(H[k].at), hm(H[k].last), '【赤を消した】' + String(H[k].t).replace(/[\t\r\n]+/g, ' ') + '／元の条件が消えた', hm(now)].join('\t') + '\n'); } catch (e) { } }   // 枠 1037 の足し：赤に出した物の元が無くなって見張りが消した時も一行（一つ目・二つ目は前の行と同じ始まり・最後、四つ目に消した刻。足すだけ）
    delete H[k];
  });
  try { fs.writeFileSync(f, JSON.stringify(H)); } catch (e) { }
  return out;
}
function isRed(x) { return x.hand !== undefined ? !!x.hand : !!RED_KINDS[x.k]; }
// 枠 1094・1096（2026-12-25・本人「保存して消えて、別のボタンのところに溜まり続ける」「赤く出るようにするんじゃなくて」）：異変の帳面（一代目の ~/.claude/ihen-chou.json・書くのはここだけ）。
//   出た異変は必ず一行（10分の関門の前の字＝自分で消えた物も）。同じ種類（k と、数字を # にした字）は一行にまとめ、回数（n）と最後の刻（last）を増やす。3分までの途切れは同じ回。
//   しまう・直したの頼みは yoshi-btn-recv.js が ihen-shimau.jsonl に一行ずつ足し（パネルの『ihenshimau <id|all>』『ihenshimau+ <字>』・窓の『ihennaoshita <id>』）、ここが次の回に帳面へ移す（読んだ行の数は帳面の qN）。
//   返す物（state.json の panelView.ihen・公開に出る）：box＝まだしまっていない新しい物（10分の関門を越えて出た物・本人の答えが要る物は除く・終わって一日で溜まった方へ）／
//   tamatta＝しまった物と、箱に出ずに消えた物（新しい順・100 行まで見せる・帳面からは消さない）／hito＝本人の答えか手が要る物（今も続く止まり・同じ件は一件）。
//   字は ihenSafe で鍵・話題の名・会話の番号・番地・使う人の名を落としてから帳面に書く。
const IHEN_HITO = { tomari: 1, humanop: 1 }, IHEN_GAP = 180, IHEN_BOX_DAY = 86400, IHEN_ROWS = 500, IHEN_SHOW = 100;
function ihenKey(x) { return String(x.k || '') + '|' + String(x.t || '').replace(/[0-9]+/g, '#'); }
function ihenId(key) { let h = 5381; for (let i = 0; i < key.length; i++) { h = ((h * 33) ^ key.charCodeAt(i)) >>> 0; } return 'i' + h.toString(36); }
function ihenSafe(t, home) {
  let s = String(t || '').replace(/[\t\r\n]+/g, ' ');
  ['yoshi-btn-topic.txt', 'rc-ntfy-topic.txt', 'client-err-topic.txt'].forEach(function (f) { try { const v = String(fs.readFileSync(path.join(home, f), 'utf8')).replace(/^\uFEFF/, '').trim(); if (v.length >= 6) { s = s.split(v).join('（話題）'); } } catch (e) { } });
  let u = ''; try { u = require('os').userInfo().username || ''; } catch (e) { u = ''; }
  s = s.replace(/https?:[/][/][^ 　）)」]+/g, '（番地）').replace(/session_[A-Za-z0-9_-]+/g, '（会話）').replace(/(sk-|ghp_|github_pat_|xox[a-z]-|AKIA|AIza)[A-Za-z0-9_-]*/g, '（鍵）').replace(/eyJ[A-Za-z0-9_-]{10,}/g, '（鍵）')
    .replace(/[0-9a-fA-F]{16,}/g, '（長い番号）').replace(/[A-Za-z0-9+/_=-]{32,}/g, '（長い字）').replace(/(Users|home)[/\\][^/\\ ]+/gi, '$1/…');
  if (u.length >= 3) { s = s.split(u).join('…'); }
  return s.slice(0, 160);
}
function ihenHow(r) { return r.live ? 'まだ' : (r.fixed ? '窓が直した' : '自分で直った'); }
function ihenInBox(r, now) { return !IHEN_HITO[r.k] && !!r.shownCur && !(Number(r.shimai) >= Number(r.cur)) && (r.live || now - Number(r.end) < IHEN_BOX_DAY); }
function ihenTomariDone(home, t) {   // 止まりの字の頭の鍵（「止まり：<鍵>（」）が tomari.jsonl で done になっていれば、窓が直した
  const m = /止まり：([^（]+)（/.exec(String(t || '')); if (!m) { return false; }
  try { let last = null; fs.readFileSync(path.join(home, 'tomari.jsonl'), 'utf8').split('\n').forEach(function (l) { if (l.indexOf(m[1]) < 0) { return; } try { const r = JSON.parse(l); if (r && r.key === m[1]) { last = r; } } catch (e) { } }); return !!(last && last.t === 'done'); } catch (e) { return false; }
}
function ihenChou(raw, shown, now, home) {
  const f = path.join(home, 'ihen-chou.json'); let C = {}; try { C = JSON.parse(fs.readFileSync(f, 'utf8')) || {}; } catch (e) { C = {}; }
  const R = (C.rows && typeof C.rows === 'object') ? C.rows : {}, byId = {}; Object.keys(R).forEach(function (k) { byId[R[k].id] = k; });
  // 一 しまう・直したの頼み（読んでいない行だけ・ファイルが縮んでいたら頭から）
  let Q = []; try { Q = fs.readFileSync(path.join(home, 'ihen-shimau.jsonl'), 'utf8').split('\n').filter(Boolean); } catch (e) { Q = []; }
  const X = (C.ext && typeof C.ext === 'object') ? C.ext : {}; let qN = Number(C.qN) || 0; if (qN > Q.length) { qN = 0; }
  let GM = Array.isArray(C.gamen) ? C.gamen.slice() : [];   // 枠 1203：画面の異変（新しい 20 件・一日で落とす）
  Q.slice(qN).forEach(function (l) { let q = null; try { q = JSON.parse(l); } catch (e) { return; } if (!q) { return; } const at = Number(q.at) > 0 ? Number(q.at) : now;
    if (q.op === 'shimau' && q.id === 'all') { Object.keys(R).forEach(function (k) { if (ihenInBox(R[k], now)) { R[k].shimai = at; } }); X.all = at; }
    else if (q.op === 'shimau' && /^nozoku-[a-z-]{1,30}$/.test(String(q.id || ''))) { X[q.id] = at; }   // 枠 1099：窓を覗く帳面（ihen-nozoku.jsonl）の行は向こうの帳面を書かず、しまった刻だけここ（ext）に控える
    else if (q.op === 'shimau' && byId[q.id]) { R[byId[q.id]].shimai = at; }
    else if (q.op === 'shimau+' && q.t) { const x = { k: 'panel', t: ihenSafe(q.t, home) }, key = ihenKey(x); if (!R[key]) { R[key] = { id: ihenId(key), k: 'panel', t: x.t, first: at, cur: at, last: at, n: 1, live: 0, end: at, shownCur: 1, fixed: 0, shimai: 0 }; byId[R[key].id] = key; } R[key].shimai = at; }
    else if (q.op === 'naoshita' && byId[q.id]) { R[byId[q.id]].fixed = at; }
    else if (q.op === 'gamen' && q.t) { GM.push({ at: at, t: ihenSafe(q.t, home) }); } });   // 枠 1203：画面が足した異変（受け口の『ihengamen <字>』）
  qN = Q.length;
  // 二 今の回の異変（関門の前の字）を帳面へ。続きなら last を、新しい回なら n を進める
  const live = {}; (raw || []).forEach(function (x) { if (!x || !x.t) { return; } const key = ihenKey(x), t = ihenSafe(x.t, home); live[key] = 1; let r = R[key];
    if (!r) { r = R[key] = { id: ihenId(key), k: String(x.k || ''), t: t, first: now, cur: now, last: now, n: 1, live: 1, end: 0, shownCur: 0, fixed: 0, shimai: 0 }; byId[r.id] = key; return; }
    if (r.live || now - Number(r.last) <= IHEN_GAP) { r.live = 1; r.last = now; r.end = 0; r.t = t; return; }
    r.n = (Number(r.n) || 0) + 1; r.cur = now; r.last = now; r.live = 1; r.end = 0; r.shownCur = 0; r.fixed = 0; r.t = t; });
  (shown || []).forEach(function (x) { const r = x && R[ihenKey(x)]; if (r) { r.shownCur = 1; } });
  Object.keys(R).forEach(function (k) { const r = R[k]; if (r.live && !live[k]) { r.live = 0; r.end = now; if (r.k === 'tomari' && ihenTomariDone(home, r.t)) { r.fixed = now; } } });
  // 三 行が多すぎたら、終わった物の古い方から帳面の外へ（500 行より上だけ）
  const ks = Object.keys(R); if (ks.length > IHEN_ROWS) { ks.filter(k => !R[k].live).sort((a, b) => Number(R[a].last) - Number(R[b].last)).slice(0, ks.length - IHEN_ROWS).forEach(k => { delete R[k]; }); }
  GM = GM.filter(g => g && g.t && now - Number(g.at) < IHEN_BOX_DAY).slice(-20);
  try { fs.writeFileSync(f, JSON.stringify({ v: 1, qN: qN, at: now, rows: R, ext: X, gamen: GM })); } catch (e) { }
  // 四 見せる形（公開に出る：id・種類・字・刻・回数・どうなったか だけ）
  const v = r => ({ id: r.id, k: r.k, t: r.t, at: Number(r.cur) || Number(r.first) || 0, last: Number(r.last) || 0, shimai: Number(r.shimai) || 0, n: Number(r.n) || 1, how: ihenHow(r) });
  // 枠 1156：見せるのは直っていない物（how が「まだ」＝今も続く物）だけ。自分で直った・窓が直した物は box にも tamatta にも出さず数えない（帳面には残す）。
  //   同じ物がまた出れば帳面の行が live に戻るので、また出る。hito（本人の手待ち）も済んでいない物だけ（止まりの帳面で done の物は除く）
  const all = Object.keys(R).map(k => R[k]).filter(r => ihenHow(r) === 'まだ'), box = all.filter(r => ihenInBox(r, now)).sort((a, b) => b.last - a.last);
  const tam = all.filter(r => !ihenInBox(r, now) && !(r.live && IHEN_HITO[r.k]) && !(r.live && !r.shownCur && !(Number(r.shimai) >= Number(r.cur)))).sort((a, b) => Math.max(b.shimai || 0, b.end || 0, b.last || 0) - Math.max(a.shimai || 0, a.end || 0, a.last || 0));
  const G = {}, hito = []; all.filter(r => r.live && r.k === 'tomari' && !ihenTomariDone(home, r.t)).sort((a, b) => a.first - b.first).forEach(function (r) {   // humanop は白い太枠（#hopBox）が今の場所で出す
    const g = ((/(?:^|[^0-9a-f])([0-9a-f]{7,40})(?![0-9a-f])/.exec(r.t) || [])[1]) || ((/止まり：([^（]+)（/.exec(r.t) || [])[1] || r.t).split('-').slice(0, 2).join('-');
    if (G[g]) { G[g].n++; G[g].ids.push(r.id); return; } G[g] = { t: String(r.t).replace(/^🙋[ ]*/, '').replace(/^本人の一言が要る止まり：/, ''), n: 1, at: Number(r.first) || 0, ids: [r.id] }; hito.push(G[g]); });
  // 五 枠 1099：窓を覗く帳面（~/.claude/ihen-nozoku.jsonl・nozoku.js が書く・形ごとに一行・同じ id の後の行が今）も同じ箱に出す。しまった刻は ext（id ごと・全部しまうは ext.all）。
  //   詰まり番と重なった印（tb：7|<枠> は詰まり番の居続け koe の同じ枠の行・3|… は空回り spin の行）がある物は、詰まり番の側の行を箱から外して一つに畳む
  let bx = box.map(v), tm = tam.map(v); const NZ = {}; try { fs.readFileSync(path.join(home, 'ihen-nozoku.jsonl'), 'utf8').split('\n').forEach(function (l) { if (!l.trim()) { return; } try { const z = JSON.parse(l); if (z && /^nozoku-[a-z-]{1,30}$/.test(String(z.id || ''))) { NZ[z.id] = z; } } catch (e) { } }); } catch (e) { }
  Object.keys(NZ).forEach(function (id) { const z = NZ[id], st = String(z.state || z.how || ''), lv = st === '止まっている', cur = Number(z.ep) || Number(z.first) || Number(z.at) || 0, last = Number(z.last) || cur;
    const sh = Math.max(Number(z.shimai) || 0, Number(X[id]) || 0, (Number(X.all) || 0) >= cur ? Number(X.all) : 0), row = { id: id, k: String(z.kind || 'nozoku'), t: ihenSafe(z.t || z.what || '', home), at: Number(z.first) || cur, last: last, shimai: sh >= cur ? sh : 0, n: Number(z.count) || Number(z.n) || 1, how: lv ? 'まだ' : st };
    if (!lv) { return; }   // 枠 1156：止まっていない（直った）窓を覗く行は出さない・数えない
    const inB = !(sh >= cur); if (inB) { bx.push(row); } else { tm.push(row); }
    const tb = String(z.tb || ''), fno = String(z.fno || ''); if (inB && tb) { bx = bx.filter(function (r) { return !((/^7[|]/.test(tb) && r.k === 'koe' && fno && r.t.indexOf('枠 ' + fno) >= 0) || (/^3[|]/.test(tb) && r.k === 'spin')); }); row.t += '（詰まり番の行と一つに）'; } });
  bx.sort((a, b) => b.last - a.last); tm.sort((a, b) => Math.max(b.shimai || 0, b.last || 0) - Math.max(a.shimai || 0, a.last || 0));
  return { box: bx, tamatta: tm.slice(0, IHEN_SHOW), tamattaN: tm.length, hito: hito, mada: 1, gamen: GM.slice().reverse() };   // 枠 1203：gamen＝画面が足した異変（新しい順）   // 枠 1156：mada＝まだの物だけに絞った印（パネルは tamattaN をそのまま数に使う）
}
// 枠 1037：溜める異変の表は詰まり番（~/.claude/tsumari-ban.js）の一か所、溜めの控えは詰まり番だけが書く tsumari-state.json の tame。ここは読むだけ（書かない）。
//   表か控えが読めない所（雲・控えが無い・壊れた）は「表が無い＝全部すぐ直す」：list をそのまま返し、数の一行も出さない。
function tameView(now) { const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude'); try { const tn = JSON.parse(fs.readFileSync(path.join(home, 'tsumari-now.json'), 'utf8')); if (!tn || !(now - Number(tn.at) >= -120 && now - Number(tn.at) < 300)) { return null; } } catch (e) { return null; } try {   // 詰まり番の出（tsumari-now.json）が 5分の内の時だけ効かせる。古い・無い時は全部すぐ直す・数を出さない
  const T = require(path.join(home, 'tsumari-ban.js')); if (!T || typeof T.tameState !== 'function') { return null; } const H = T.tameState(home); return H ? { T: T, H: H } : null; } catch (e) { return null; } }
// 詰まり番の行（src tb）は番が付けた tame の印に従う。ほかの元（落ち・棚…）は、詰まり番が同じ元を見て書いた tame の行がある時だけ溜める（無ければすぐ直す側）
//   二度目の裏取りの後：一度赤に出た物（ihen-hold.json で shown）は溜めない（元が消えて holdRed が消すまで赤のまま）。鍵は holdRed と同じ「k|字の数を # にした物」（字は KAN の後）
function markTame(list, now) {
  const V = tameView(now); if (!V) { return list.map(function (x) { const o = Object.assign({}, x); delete o.tame; return o; }); }
  const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude'); let HR = {}; try { HR = JSON.parse(fs.readFileSync(path.join(home, 'ihen-hold.json'), 'utf8')) || {}; } catch (e) { }
  return list.map(function (x) {
    const key = V.T.tameKey(x.k, x.t), hk = x.k + '|' + String(KAN(x.t)).replace(/[0-9]+/g, '#'), shown = !!(HR[hk] && HR[hk].shown);
    if (shown) { return Object.assign({}, x, { tame: 0, tameShown: key || '' }); }
    if (x.src === 'tb') { return x; }
    return Object.assign({}, x, { tame: (key && V.T.tameIsNow(V.H, x.k, x.t, now) && V.H[key]) ? 1 : 0 });
  });
}
// 枠 1037：この字（k・t）が今の回に溜めているか（詰まり番の出が 5分の内の時だけ）。holdRed は溜めている物を「赤を消した」に書かない。k でなく tameKey(k, t) で比べる
function tameHasNow(now, home, k, t) { try { const tn = JSON.parse(fs.readFileSync(path.join(home, 'tsumari-now.json'), 'utf8')); if (!tn || !(now - Number(tn.at) >= -120 && now - Number(tn.at) < 300)) { return false; } const T = require(path.join(home, 'tsumari-ban.js')), H = T.tameState(home); if (!H) { return false; } const key = T.tameKey(k, t); if (!key) { return false; } return (!!H[key] && !H[key].gone && !H[key].up) || (tn.items || []).some(x => x && x.tame && T.tameKey(x.k, x.t) === key); } catch (e) { return false; } }
// 件数＝控えで溜めている物（消していない・移していない）。控えが読めない時は 0（数の一行を出さない）
function tameCount(now, list) { const V = tameView(now); if (!V) { return 0; } const red = {}; (list || []).forEach(function (x) { if (x.tameShown) { red[x.tameShown] = 1; } }); return Object.keys(V.H).filter(function (k) { return /^tame\|/.test(k) && V.H[k] && !V.H[k].gone && !V.H[k].up && !red[k]; }).length; }   // 赤に出ている物は数えない
function redThree(d, now) {
  const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude'), o = [];
  // 2026-12-09 枠 564：詰まり番（~/.claude/tsumari-ban.js・毎分）が tsumari-now.json に出す行（①鈴だけで枠なし・②急ぎが割り込めない・③空回り・④受領が無い・⑤番の起こし直し）。
  //   新しい（5分以内）間は、受け取り3分超と鈴だけで枠なしはここを読まずに詰まり番の行を出す（同じ事を二か所で見ない）。古い・無い時は今までの見方に戻る。
  let tb = null; try { tb = JSON.parse(fs.readFileSync(path.join(home, 'tsumari-now.json'), 'utf8')); if (!tb || !Array.isArray(tb.items) || !(now - Number(tb.at) >= -120 && now - Number(tb.at) < 300)) { tb = null; } } catch (e) { tb = null; }
  if (tb) { tb.items.forEach(function (x) { if (x && x.t) { o.push({ k: String(x.k || 'tsumari'), t: String(x.t).slice(0, 80), hand: x.hand === undefined ? undefined : !!x.hand, src: 'tb', tame: x.tame ? 1 : 0 }); } }); }   // 枠 1037：番が付けた溜めの印（tame）を運ぶ
  try {
    const nl = String.fromCharCode(10), tab = String.fromCharCode(9);
    if (!tb) fs.readFileSync(path.join(home, 'inbox.txt'), 'utf8').split(nl).forEach(function (l) {
      const m = /^\[ \] ([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})[ ]+(.*)$/.exec(l.replace(/\r$/, ''));
      if (!m || !/橋（合図|急ぎ|止め/.test(m[7])) { return; }
      const at = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5], +m[6]) / 1000;
      if (now - at > 180) { o.push({ k: 'uketori', t: '受け取りが3分を超えた：' + m[4] + ':' + m[5] + ' ' + m[7].slice(0, 24) + '（' + Math.floor((now - at) / 60) + '分）' }); }
    });
    const U = d.ura || {}, run = (U.sub && Array.isArray(U.sub.items)) ? U.sub.items.length : 0;
    if (!run) {
      // 枠 749：段が全部済んで job-steps/done/ に移った枠（仕事名と段の頭の番号）は拾える件に数えない（台帳の行が閉じ損ねて「受領」のまま残った物・例 枠 735）
      const doneN = {}; const readDone = function () { try { fs.readdirSync(path.join(home, 'job-steps', 'done')).forEach(function (f) { const t = fs.readFileSync(path.join(home, 'job-steps', 'done', f), 'utf8'); let m; const re = /^(?:仕事:[^0-9]*|\[x\] )([0-9]{3,4})/mg; while ((m = re.exec(t))) { doneN[m[1]] = 1; } }); } catch (e) { } };   // 枠 918：済んだ台帳（350本）を読むのは、拾える件の見込みが残った時だけ（前は毎回全部読み、一回1秒・巡回と検査が遅い元）
      // 枠 804（12-16）：窓が frame-in で取った枠（frame-flow.tsv の frame-in の行に受領の印がある・--merge も同じ）は窓の物で、手伝いが拾える件ではない（797 の「…元を調べて直す」を窓が作っている最中に拾える件に数えていた）
      const taken = {}; try { fs.readFileSync(path.join(home, 'frame-flow.tsv'), 'utf8').split(nl).forEach(function (l) { const c = l.split(tab); if (c[1] === 'frame-in' && c[3]) { taken[String(c[3]).trim()] = 1; } }); } catch (e) { }
      const pick = fs.readFileSync(path.join(home, 'orders-open.tsv'), 'utf8').split(nl).map(function (l) { return l.split(tab); })
        .filter(function (c) { const at = Date.parse(String(c[0]).replace(' ', 'T') + '+09:00') / 1000; return c.length >= 4 && at > now - 3 * 86400 && !taken[String(c[0]).trim()] && !/^(済|時間切|該当せず|未了：手を付けた)/.test(String(c[c.length - 1])) && /調べ|読むだけ|洗い出し|照らし|突き合わせ/.test(String(c[2] || '')); });
      // 枠 854（12-17・本人「本当に困っている時だけ出す」）：窓が作業中（足跡が10分以内）なら、受けた枠が今の仕事の後ろに並んでいるだけで困っていない（09:30 の空鳴り：849 を作っている間に 851 が並んでいた）。
      //   出すのは、窓が手を止めていて（作業中でない・足跡が10分より古い）、拾える件の一番古い物が10分以上待っている時だけ。
      const busy854 = String(d.stat || '') === '作業中' && now - Number(d.evAt || 0) < 600;
      const old854 = pick.reduce(function (m, c) { const at = Date.parse(String(c[0]).replace(' ', 'T') + '+09:00') / 1000; return at > 0 && at < m ? at : m; }, now);
      if (busy854 || now - old854 < 600) { pick.length = 0; }
      if (pick.length) { readDone(); const rest = pick.filter(function (c) { return !(((/枠[ ]*([0-9]{3,4})/.exec(String(c[2] || '')) || [])[1]) in doneN); }); if (!rest.length || now - Math.min.apply(null, rest.map(function (c) { return Date.parse(String(c[0]).replace(' ', 'T') + '+09:00') / 1000; })) < 600) { pick.length = 0; } else { pick.splice.apply(pick, [0, pick.length].concat(rest)); } }
      if (pick.length) { o.push({ k: 'idle', t: '手伝い0本なのに拾える件が' + pick.length + '件：' + String(pick[0][2] || '').replace(/^（[^）]*）/, '').slice(0, 24) }); }
    }
    // 2026-12-07 橋の枠 535：同じ手伝いが二度落ちた時は出し直さず赤（helper-watch.js が helpers-ledger.json の byKey[*].red に書く・24時間）
    try { const HL = JSON.parse(fs.readFileSync(path.join(home, 'helpers-ledger.json'), 'utf8')); Object.keys(HL.byKey || {}).forEach(function (k) { const x = HL.byKey[k], f = (x && x.fails) || []; if (x && x.red && f.length && now - Number(f[f.length - 1].at) < 86400) { o.push({ k: 'helper', t: String(x.red).slice(0, 80) }); } }); } catch (e) { }
    const ws = path.join(home, 'watch-status.log');
    if (fs.existsSync(ws)) { const age = now - Math.floor(fs.statSync(ws).mtimeMs / 1000); if (age > 360) { o.push({ k: 'watch', t: '見張りが止まった：watch-notify の足跡が' + Math.floor(age / 60) + '分動かない' }); } }
  } catch (e) { }
  // 2026-12-17 枠 815・818：調べ直しても済まず本人の一言が要る止まり（tomari.jsonl の「本人へ上げる」・断られた命令は分け「権限」）を異変に。tomari.js done で消える・7日で出さない・inbox.txt が無くても出すので外に置く
  // 枠 1189（12-29 センコ「書いて残す形から、今の様子を毎回数え直す形に」）：止まりの控え（tomari.jsonl）は記録として残し、異変には入れない（上の 815・818 の口を外した）。本人の手待ちは手待ちの一覧（oitaView）に今まで通り出る。
  //   代わりに今の様子を見る：git の錠（index.lock・HEAD.lock・refs の *.lock）が 30 分より古いまま在れば出す。錠が無くなれば次の回で出ない（消す仕組みは作らない）。見る repo は IHEN_LOCK_ROOTS（; 区切り・試しの作り値）か koushu-handan・koushu-state。
  try {
    const mj = path.join(require('os').homedir(), 'Desktop', 'mahjong'), roots = process.env.IHEN_LOCK_ROOTS ? String(process.env.IHEN_LOCK_ROOTS).split(';').filter(Boolean) : [path.join(mj, 'koushu-handan'), path.join(mj, 'koushu-state')], found = [];
    const look = function (dir, rel, depth) { let es = []; try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; } es.forEach(function (e) { const p = path.join(dir, e.name), r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) { if (depth > 0 && (rel === '' ? e.name === 'refs' : true)) { look(p, r, depth - 1); } return; } if (!(rel === '' ? /^(index|HEAD|config|packed-refs|shallow)\.lock$/.test(e.name) : /\.lock$/.test(e.name))) { return; }   /* 見るのは本の .git の錠と refs の下だけ（置き去りの作業場 worktrees と git の作りかけ next-index-*.lock は押しを止めないので数えない） */ try { const age = now - Math.floor(fs.statSync(p).mtimeMs / 1000); if (age > 1800) { found.push({ r: r, age: age }); } } catch (x) { } }); };
    roots.forEach(function (rt) { const g = path.join(rt, '.git'); look(g, '', 4); found.splice(0).forEach(function (x) { o.push({ k: 'lock', hand: true, t: '🔒 古い錠が残っている：' + path.basename(rt) + ' の .git/' + x.r + '（' + Math.floor(x.age / 60) + '分前から）' }); }); });
  } catch (e) { }
  // 2026-12-19 枠 918：落ちたままの走り（手元の検査も雲も）・拾えない走りの番号。同じ種類が後で成功するか、24時間で消える
  try { const OC = require(path.join(home, 'ochita.js')); OC.rows(home, now).slice(-3).forEach(function (x) { o.push({ k: 'ochita', hand: true, t: OC.line(x).slice(0, 90) }); }); } catch (e) { }
  // 2026-12-19 枠 901：棚の素振りが材料を読めずに止まった時は、訳まで異変へ（shelf-run.js の stop:1・読めるようになれば次の回で消える・一時間で出さない）
  try { const SR = JSON.parse(fs.readFileSync(path.join(home, 'shelf-run.json'), 'utf8')), sa = Date.parse(SR.at || '') / 1000; if (SR.stop && now - sa >= 0 && now - sa < 3600) { o.push({ k: 'shelf', hand: true, t: '棚の素振りが止まっている：' + String(SR.reason || '').slice(0, 90) }); } } catch (e) { }
  // 2026-12-09 枠 556 五：鈴だけで枠なし（bridge-ledger.js --none が bell-noframe.json に {at, mark, hm} を書く・枠を受けた呼びで消す）。inbox.txt が無くても出すので外の try に置く。
  if (!tb) try { const BN = JSON.parse(fs.readFileSync(path.join(home, 'bell-noframe.json'), 'utf8')), ba = Number(BN && BN.at); if (ba > 0 && now - ba >= 0) { o.push({ k: 'bellnoframe', t: '鈴だけで枠なし（' + (String(BN.hm || '') || '刻不明') + ' の鈴・橋に新しい枠が無い）' }); } } catch (e) { }
  // 枠 953：見回り（~/.claude/mimawari-w953.js）が見つけた「異変に出ていない」ずれ（mimawari-red.json・3 時間で出さない）
  try { const MW = JSON.parse(fs.readFileSync(path.join(home, 'mimawari-red.json'), 'utf8')), ma = Number(MW && MW.at); if (ma > 0 && now - ma >= 0 && now - ma < 10800) { (MW.items || []).forEach(function (x) { if (x && x.t) { o.push({ k: 'mimawari', hand: true, t: String(x.t).slice(0, 90) }); } }); } } catch (e) { }
  return o;
}
// 枠 749（v311）：一番新しい札（24 時間以内）の本文の「実機:」の行。済んだ枠の見る所を、読む札でなく仕事が無い時の箱の一行にする
function jikkiOf(rows, now) {
  const a = (Array.isArray(rows) ? rows : []).filter(c => c && Number(c.time) > 0 && now - Number(c.time) < 86400).sort((x, y) => Number(y.time) - Number(x.time));
  if (!a.length) { return ''; }
  const m = /(?:^|\n)実機[:：][ ]*([^\n]+)/.exec(String(a[0].message || ''));
  return m ? m[1].trim() : '';
}
// 枠 783（2026-12-16・本人「くわしくを開いても最初の表示のままずっと止まっているように見える。進んだら一つ進めて表示を変えるような形で」）：
//   今の段の中で起きた事（雲の走りを起こした・声を何本作った・走りが終わった／落ちた）を、今の段が始まった刻から新しい順に。
//   ＊元は見張りが書く記録だけ（~/.claude/frame-flow.tsv で今の段の始まり、kumo-wait.log で段の中の出来事）。新しい記録は作らない。
//   ＊声の本数の見込みの行は一本の走りにつき一番新しい一行だけ（「作った a/b本」が進むたびに字が替わる）。
//   ＊返す物：{ since: 'HH:MM', runs: 雲を起こした回数, ok, ng, rows: [{at:'HH:MM', t, c}] }（rows は新しい順に 6 行まで）。段の中に何も無ければ null。
function stepLogOf(d, now) {
  try {
    const home = process.env.STEPLOG_HOME || path.join(require('os').homedir(), '.claude');
    const job = String((d && d.steps && d.steps.job) || (d && d.subj) || ''), fm = /枠[ ]*([0-9]+)/.exec(job); if (!fm) { return null; }
    const fno = fm[1], tab = String.fromCharCode(9), nl = /\r?\n/;
    const jst = (s) => { const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(s); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5], +m[6]) / 1000) : 0; };
    let since = 0;
    fs.readFileSync(path.join(home, 'frame-flow.tsv'), 'utf8').split(nl).forEach(l => { const c = l.split(tab); if (c[2] === fno && /^(frame-in|step-done|resume)$/.test(c[1] || '') && jst(c[0]) <= now) { since = Math.max(since, jst(c[0])); } });
    if (!since) { return null; }
    const yr = new Date((now + 9 * 3600) * 1000).getUTCFullYear(), hm = (t) => { const x = new Date((t + 9 * 3600) * 1000), p = n => String(n).padStart(2, '0'); return p(x.getUTCHours()) + ':' + p(x.getUTCMinutes()); };
    const ev = []; let runs = 0, ok = 0, ng = 0, lastProg = -1;
    fs.readFileSync(path.join(home, 'kumo-wait.log'), 'utf8').split(nl).forEach(l => {
      const m = /^([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2}) +(.*)$/.exec(l); if (!m) { return; }
      const at = Math.floor(Date.UTC(yr, +m[1] - 1, +m[2], +m[3] - 9, +m[4], +m[5]) / 1000); if (at < since || at > now + 60) { return; }
      const b = m[6];
      let w = /^waiting +(.+)$/.exec(b);
      if (w) { runs++; ev.push({ at, t: '☁ 雲で ' + runs + ' 回目：' + w[1].replace(/^枠 [0-9]+ /, ''), c: 'run' }); lastProg = -1; return; }
      w = /^走りが終わった：(success|failure)/.exec(b);
      if (w) { if (w[1] === 'success') { ok++; ev.push({ at, t: '✓ ' + (runs ? runs + ' 回目' : '前から待っていた走り') + 'が通った', c: 'ok' }); } else { ng++; ev.push({ at, t: '✗ ' + (runs ? runs + ' 回目' : '前から待っていた走り') + 'が落ちた（直してやり直す）', c: 'bad' }); } lastProg = -1; return; }
      w = /作った ([0-9]+)\/([0-9]+)本/.exec(b);
      if (w && /^見込み（声・本数）/.test(b)) { const row = { at, t: '🔊 声を作っている：' + w[1] + '／' + w[2] + ' 本', c: 'prog' }; if (lastProg >= 0) { ev[lastProg] = row; } else { ev.push(row); lastProg = ev.length - 1; } }
    });
    // 783 の残り 1（12-16）：雲でない段（窓の手で長く続く段）の中の出来事も拾う。元は今ある記録だけ（新しい記録は作らない）：
    //   働き手の始めと済み（~/.claude/job-sync.log の hataraki の行・今の枠の仕事だけ）と、このリポジトリで窓が作った commit（.git/logs/HEAD の「commit:」の行・題の頭だけ。名と宛先は出さない）
    const tailRd = (f, n) => { try { const st = fs.statSync(f), fd = fs.openSync(f, 'r'), len = Math.min(st.size, n), b = Buffer.alloc(len); fs.readSync(fd, b, 0, len, st.size - len); fs.closeSync(fd); return b.toString('utf8'); } catch (e) { return ''; } };
    tailRd(path.join(home, 'job-sync.log'), 300000).split(nl).forEach(l => {
      const c = l.split(tab); if (c[1] !== 'hataraki' || !new RegExp('枠[ ]*' + fno + '(?![0-9])').test(c[3] || '')) { return; }
      const at = jst(c[0]); if (at < since || at > now + 60) { return; }
      const m = /^(hataraki-[0-9]+) +(start|done|fail)(?: +(.*))?$/.exec(c[2] || ''); if (!m) { return; }
      ev.push({ at, t: '🧑 ' + m[1] + (m[2] === 'start' ? ' 始めた：' + String(m[3] || '').replace(/^枠 [0-9]+ /, '').slice(0, 30) : (m[2] === 'done' ? ' 済んだ' : ' 落ちた')), c: m[2] === 'fail' ? 'ng' : 'hand' });
    });
    tailRd(path.join(process.env.STEPLOG_REPO || __dirname, '.git', 'logs', 'HEAD'), 200000).split(nl).forEach(l => {
      const m = / ([0-9]{9,11}) [+-][0-9]{4}\tcommit: (.*)$/.exec(l); if (!m) { return; }
      const at = +m[1]; if (at < since || at > now + 60) { return; }
      ev.push({ at, t: '📝 commit：' + m[2].slice(0, 36), c: 'hand' });
    });
    ev.sort((a, b) => a.at - b.at);
    const rows = ev.slice().reverse().slice(0, 6).map(x => ({ at: hm(x.at), t: x.t, c: x.c }));
    return { since: hm(since), runs, ok, ng, rows };
  } catch (e) { return null; }
}

// 枠 996（v378）：止まった枠と並びの待ち（返事パネルの「鳴らし直す」「先に」）。元は ~/.claude/job-steps/*.txt（一枠一枚・done/ と shelf/ は見ない）。
//   一枚から：「仕事:」の行の枠 N／「枠:」の受領の刻（日本の時計）／「見込み N分」（司令・回しの行）／段（[ ] と [x]）／「つながり:」の「並び：…」。
//   止まった＝残りの段があり、段が一つ以上済んでいるか窓の今の仕事（stat が作業中の subj の頭の枠）で、受領＋見込みの刻を過ぎ、一枚の刻（段が最後に動いた刻）から 15 分以上たった物。
//   rows＝[{no, name, min（何分進んでいない）, over（見込みを何分過ぎた）}]（進んでいない長い順）／after＝{枠の番号: 並びの字}（「の後」を含み「未記入」を含まない物だけ＝前へ出せない訳）。読めない時は null
// 枠 1221：rows に why（訳の一行・stall-auto.js が調べて書いた物・無ければ ''）と te（本人の手が要るか・真偽）を足す。元は ~/.claude/stall-auto.json の frames[枠]。
//   ①（走りの終わりや決まった刻を待っている）と分けた枠は、その刻（untilAt）まで rows に出さない。raw を真で呼ぶと隠さずに出す（stall-auto.js が使う・hide に隠す刻）
function stallView(d, now, raw) {
  try {
    const base = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude'), dir = path.join(base, 'job-steps');
    if (!fs.existsSync(dir)) { return null; }
    let sa = {}; try { sa = (JSON.parse(fs.readFileSync(path.join(base, 'stall-auto.json'), 'utf8').replace(/^\uFEFF/, '')) || {}).frames || {}; } catch (e) { sa = {}; }
    let nlast = {}; try { nlast = JSON.parse(fs.readFileSync(path.join(base, 'narashi-last.json'), 'utf8').replace(/^\uFEFF/, '')) || {}; } catch (e) { nlast = {}; }
    const cur = {}; if (String(d.stat || '') === '作業中') { const sh = String(d.subj || '').split('：')[0].replace(/（[^）]*）/g, ''); if (/枠/.test(sh)) { (sh.match(/[0-9]+/g) || []).forEach(k => { cur[String(Number(k))] = true; }); } }
    const rows = [], after = {};
    fs.readdirSync(dir).filter(f => /^[0-9]{8}-[0-9]{6}-[0-9]+[.]txt$/.test(f)).forEach(f => {
      const p = path.join(dir, f), t = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''), mt = Math.floor(fs.statSync(p).mtimeMs / 1000);
      const job = ((/^仕事:[ ]*(.*)$/m.exec(t) || [])[1] || '').trim(), fk = (/枠[ 　]*([0-9]+)/.exec(job) || [])[1]; if (!fk) { return; }
      const no = String(Number(fk)), nara = ((/^つながり:.*?並び：([^｜\r\n]*)/m.exec(t) || [])[1] || '').trim();
      if (nara && /の後/.test(nara) && !/未記入/.test(nara)) { after[no] = nara.slice(0, 60); }
      const open = (t.match(/^\[ \]/gm) || []).length, done = (t.match(/^\[x\]/gim) || []).length;
      if (!open || !(done > 0 || cur[no])) { return; }
      const fm = /^枠:[ ]*([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2})(?::([0-9]{2}))?/m.exec(t), mk = Number((/見込み[ ]*([0-9]+)分/.exec(t) || [])[1]) || 0;
      if (!fm || !mk) { return; }
      const inAt = Math.floor(Date.UTC(+fm[1], +fm[2] - 1, +fm[3], +fm[4] - 9, +fm[5], +(fm[6] || 0)) / 1000), min = Math.floor((now - mt) / 60), over = Math.floor((now - inAt - mk * 60) / 60);
      const se = sa[no] || {}, hide = Number(se.untilAt) > now ? Number(se.untilAt) : 0;
      // 枠 1238：鳴らした控え（stall-auto.json の rungAt と、釦の鳴らし直しの narashi-last.json の刻の新しい方）が無い枠と、鳴らして 30 分たっていない枠は出さない（件数にも入れない）。
      //   ただし見込みを過ぎて 45 分たっても鳴らした控えが無い枠は出す（鳴らす側が止まった時に止まりが隠れないように）。raw の時は今まで通り全部出す（stall-auto.js が鳴らす元）
      const rungAt = Math.max(Number(se.rungAt) || 0, Number(nlast[no]) || 0), early = rungAt ? (now - rungAt < 1800) : (over < 45);
      if (over > 0 && min >= 15 && (raw || (!hide && !early))) { rows.push(Object.assign({ no: no, name: job.replace(/^（橋）/, '').replace(/\s+/g, ' ').slice(0, 60), min: min, over: over, why: String(se.why || (rungAt ? '調べ待ち（鳴らして ' + Math.floor((now - rungAt) / 60) + ' 分・まだ動かない）' : '鳴らした控えが無い（見込みを ' + over + ' 分過ぎた・鳴らす側が止まっているかもしれない）')).slice(0, 80), te: !!se.te }, raw && hide ? { hide: hide } : {})); }
    });
    rows.sort((a, b) => b.min - a.min);
    return { rows: rows, after: after, at: now };
  } catch (e) { return null; }
}
function panelView(d, notices, ntfySent, now) {
  d = d || {}; now = now || Math.floor(Date.now() / 1000);
  const rows = Array.isArray(notices) ? notices : [];
  // ---- 残り（パネルの mergedTodo と同じ PC.todoList。端末の写した印は渡さない）----
  const todoL = PC.todoList({ rows: rows, ntfySent: ntfySent, readAt: PC.senkoEpoch(d.senkoReadAt) }), left = todoL.length;
  // 枠 748（v310）：読む札だけの数（look）と、仕事が全部無いか（idle）。idle の間は頭の字に終わりの札の数を数えない。枠 756（v313）：言葉の行は出さず、真偽（quiet）だけ出す
  const saikiV = saikiView(now);   // 枠 1154：再起動の印（~/.claude/saiki-mark.js・無い所では null）
  const look = PC.lookCount(todoL), hops0 = humanOpView(now), redAll0 = saikiDrop(markTame(redThree(d, now), now), saikiV, now), red0 = redAll0.filter(x => !x.tame);   // 枠 1037：溜める物は数えない／枠 1154 足し2：印がある間はその台の異変を外す
  const sp0 = PC.stepsOf(d), idle = PC.idleOf({ stat: d.stat, lost: false, checking: false, detail: (typeof d.detail === 'string') ? d.detail : '', ura: d.ura || null, yoshiN: yoshiOpenList().length, waitN: (d.foot && Number(d.foot.wait) > 0) ? Number(d.foot.wait) : 0, stepTotal: sp0.total, stepDone: sp0.done,
    owedAt: (typeof d.cardOwedAt === 'number') ? d.cardOwedAt : 0, owedEta: (typeof d.cardOwedEta === 'number') ? d.cardOwedEta : 0, rows: rows, kumo: ((typeof d.kumo === 'string') && d.kumo) ? d.kumo : ((typeof d.temoto === 'string') ? d.temoto : ''), now: now, look: look, redN: red0.filter(x => x.k !== 'bellnoframe').length, frames: d.frames, jikki: jikkiOf(rows, now), humanOp: hops0.map(x => x.line) });
  // ---- 頭の字（パネルの headText と同じ PC.headText）----
  const head = PC.headText({ stat: d.stat, cloud: (typeof d.cloud === 'string') ? d.cloud : '', detail: (typeof d.detail === 'string') ? d.detail.replace(/（なし）/g, '') : '', ura: d.ura || null, lost: false,
    owedAt: (typeof d.cardOwedAt === 'number') ? d.cardOwedAt : 0, owedEta: (typeof d.cardOwedEta === 'number') ? d.cardOwedEta : 0, rows: rows, kumo: ((typeof d.kumo === 'string') && d.kumo) ? d.kumo : ((typeof d.temoto === 'string') ? d.temoto : ''), left: idle ? 0 : left, yoshiN: yoshiOpenList().length, statAt: (typeof d.statAt === 'number') ? d.statAt : 0, now: now, stepTotal: PC.stepsOf(d).total, stepDone: PC.stepsOf(d).done, waitN: (d.foot && Number(d.foot.wait) > 0) ? Number(d.foot.wait) : 0 });   // v250（枠 二百七十一）：ヨシ待ちが一件でもあれば作業中より先にヨシ待ち（パネルの headText と同じ）
  const shelfV = shelfView();
  const hops = hops0;   // 枠 565：本人が黒い窓に打つ一行（白枠の一番上・今は red の一番上にも）
  return { stepLog: stepLogOf(d, now), ...(function () { const all0 = hops.map(x => ({ k: 'humanop', t: '🙋 オヌシが黒い窓に打つ一行：' + x.line })).concat(redAll0.map(x => Object.assign({}, x, { t: KAN(x.t) }))); const strip = x => ({ k: x.k, t: x.t });
    // 枠 1037：溜める物は異変にも様子にも出さず、件数だけの一行を様子の側に一つ（控えが読めない時は出さない）
    const all = all0.filter(x => !x.tame), tn = tameCount(now, all0);
    return { red: all.filter(isRed).map(strip), calm: all.filter(x => !isRed(x)).map(strip).concat(tn > 0 ? [{ k: 'tame', t: '溜めた異変 ' + tn + ' 件（一日一回まとめて直す）' }] : []), tameN: tn }; })(), humanOp: hops, usageBand: usageBandOf(), title: (PC.jobTitle({ eta: d.eta, stat: d.stat, subj: d.subj })), model: modelView(), loopLine: PC.loopLine(loopData()), loopDetail: loopDetail(), nya: nyaLine(), shadowBox: shadowBox(now), shelf: shelfV, hori: horiView(), horiRun: horiRunView(), stall: stallView(d, now), sent: sentView(d, shelfV ? shelfV.cloud : null, (function () { const m = /([0-9]+(?:[.][0-9]+)?)%/.exec(String((shelfV && shelfV.capacity) || '')); return m ? Number(m[1]) : 16; })(), sentEst(), (function () { try { return PC.jobTitle({ eta: { omote: omoteView(d, now) }, stat: d.stat, subj: String(d.subj || '') }); } catch (e) { return ''; } })()), yoshiOpen: yoshiOpenList(), yubisashi: yubisashiView(), head: KAN(head), label: PC.todoLabel(left), left: left, look: look, quiet: !!idle, basis: 'センコの読み（senkoReadAt）だけで数えた。本人が端末で押した「写した」印は含まない', senkoReadAt: String(d.senkoReadAt || ''), coreVer: PC.VER, pub: { ver: String(d.pubVer || ''), at: Number(d.pubVerAt) || 0, line: PC.pubLine({ pubVer: d.pubVer, pubVerAt: d.pubVerAt, coreVer: PC.VER }) }, noEstimate: (String(d.stat || '') === '作業中' && !/[0-9]/.test(String(d.mikomi == null ? '' : d.mikomi))), jobEnd: jobEnd(d), omote: omoteView(d, now), ura: uraView(d, now), all: allView(d, now), ...(saikiV ? { saiki: saikiV } : {}), at: now };
}
// 枠 1154：再起動の印（panelView.saiki＝panel-core.js の saikiMark が読む形）。組む所は ~/.claude/saiki-mark.js 一つ。読めない所（雲・検査の皿に無い）は null で今までと同じ
function saikiMod() { try { return require(path.join(process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude'), 'saiki-mark.js')); } catch (e) { return null; } }
function saikiView(now) { const SM = saikiMod(); if (!SM) { return null; } try { return SM.view(null, now); } catch (e) { return null; } }
function saikiDrop(list, sv, now) { const SM = saikiMod(); if (!SM || !sv) { return list; } try { return SM.dropRed(list, sv, now); } catch (e) { return list; } }
// v203（枠 五十）：omote／ura は {lines（様子を写すと同じ字。パネルの画面には出さない）, endAt（HH:MM・JST）, endSec, src（元の数の一言）, 元の数…}。E は d.eta（endat.js）。
// v204（枠 五十一）：panel＝パネルの箱が今出している物だけ（gauge＝ゲージの横の小さい字・end＝「全部終わる見込み HH:MM」の一行。裏方は done／run も）。src・始まり・lines は state.json の中だけ。
// v210（枠 七十四）：panel.eta＝箱の頭の「あと N分（HH:MM ごろ）」（パネルと同じ PC.headEta。表と全部は今の仕事の見込みを過ぎたら赤＝PC.workLate）。
// v213（本人の枠 八十三）：今の仕事の見込みの終わりは PC.mikomiEnd 一つ（見込みを書いた刻 mikomiAt＋見込み・増えた段は endat.js の cur.endSec）
// 枠 926（2026-12-20）：仕事が無い待機中は d.mikomi が空で来る（inbox-watch.ps1 が空にする）ので、終わりの刻は出ない。この台本だけの変更でも雲はパネルの検査を走らせる（scope-pick.js）
function curEndOf(d) { const E = (d.eta && typeof d.eta === 'object') ? d.eta : null; return (E && E.omote && E.omote.cur && Number(E.omote.cur.endSec) > 0) ? Number(E.omote.cur.endSec) : 0; }
function jobEnd(d) { const e = PC.mikomiEnd({ mikomi: d.mikomi, mikomiAt: d.mikomiAt, startedAt: d.startedAt, curEnd: curEndOf(d) }); const hm = (x) => { const t = new Date((x + 9 * 3600) * 1000); return ('0' + t.getUTCHours()).slice(-2) + ':' + ('0' + t.getUTCMinutes()).slice(-2); }; return { mikomi: String(d.mikomi || ''), mikomiAt: Number(d.mikomiAt) || 0, endSec: e, endAt: e > 0 ? hm(e) : '' }; }
function lateOf(d, now) { return PC.workLate(d.stat, d.startedAt, d.mikomi, now, d.mikomiAt, curEndOf(d)); }
function etaOf(box, late, now) { const has = !!(box && box.total > 0 && box.total - box.done > 0); return PC.headEta(has ? box : null, now, late); }
function omoteView(d, now) {
  now = now || Math.floor(Date.now() / 1000);
  const E = (d.eta && typeof d.eta === 'object') ? d.eta : null, eo = (E && E.omote) || {};
  const st = Number(eo.startSec) > 0 ? Number(eo.startSec) : d.startedAt;
  const box = PC.boxSpec(E, d.ura, 'omote');
  const so = PC.stepsOf(d);   // v212（枠 七十七）：段は生の段（d.steps.rows）から毎回数える。無い古い state は stepTotal/stepDone/sNow
  return Object.assign({ lines: [PC.endLine(E, 'omote')].concat(PC.omoteLines({ stat: d.stat, subj: d.subj, steps: d.steps, sNow: d.sNow, stepDone: d.stepDone, stepTotal: d.stepTotal, startedAt: st, mikomi: d.mikomi })) }, eo, { panel: { gauge: PC.omoteGauge(so.now, so.done, so.total), steps: { from: so.from, done: so.done, total: so.total, now: so.now }, end: PC.endShort(E, 'omote'), box: box, eta: box ? etaOf(box, lateOf(d, now), now) : null, frames: PC.framesOf(d) } });   // 枠 728：枠ごとの担当と待ちの訳（パネルの omoteRows の frames と同じ PC.framesOf）
}
function uraView(d, now) {
  now = now || Math.floor(Date.now() / 1000);
  const E = (d.eta && typeof d.eta === 'object') ? d.eta : null, c = PC.uraCount(d.ura), g = PC.uraGauge(d.ura, E), box = PC.boxSpec(E, d.ura, 'ura');
  return Object.assign({ lines: [PC.endLine(E, 'ura')].concat(PC.uraLines(d.ura)) }, (E && E.ura) || {}, { panel: { gauge: g ? g.lab : '', done: c.done, run: c.run, end: PC.endShort(E, 'ura'), box: box, eta: box ? etaOf(box, false, now) : null } });
}
// v205（枠 五十六）：全部＝表と裏方を合わせた箱（endat.js の all）。panel.box＝パネルの一番上の箱が出している物（名・今動かしている物・区切り・刻）
function allView(d, now) {
  now = now || Math.floor(Date.now() / 1000);
  const E = (d.eta && typeof d.eta === 'object') ? d.eta : null, box = PC.boxSpec(E, d.ura, 'all');
  return Object.assign({}, (E && E.all) || {}, { panel: { box: box, eta: box ? etaOf(box, lateOf(d, now), now) : null } });
}

// 紙 w1270（v425・本人 1-1 13:26〜13:28「返事パネルに箱を置いて」）：列からこぼれた枠の箱（narabi.json の hako・kakari.js が items から移し hakoIri { at, by } を足す）。
//   載せるのは 枠の番号・紙の名・その台に無い道（yarenai の nai）・入れた刻だけ。道と名は字を [A-Za-z0-9._/~-] に絞って長さを切る（紙の本文は載せない）。hako が無い・配列でない時は 0 件
function hakoOf(nj) {
  const A = (nj && Array.isArray(nj.hako)) ? nj.hako.filter(x => x && typeof x === 'object') : [];
  const safe = (s, n) => String(s == null ? '' : s).replace(/[^A-Za-z0-9._\/~-]/g, '').slice(0, n);
  const nai = (y) => ((y && Array.isArray(y.nai)) ? y.nai : []).map(p => safe(p, 80)).filter(Boolean).slice(0, 4);
  const items = A.slice(0, 20).map(x => {
    const y = (x.yarenai && typeof x.yarenai === 'object') ? x.yarenai : {}, n1 = nai(y.ichidai), n2 = nai(y.nidaime), why = [];
    if (n1.length) { why.push('1台目に無い：' + n1.join('・')); }
    if (n2.length) { why.push('2台目に無い：' + n2.join('・')); }
    const hi = (x.hakoIri && typeof x.hakoIri === 'object') ? x.hakoIri : {};
    return { waku: safe(x.waku, 8), kami: (Array.isArray(x.kami) ? x.kami : []).map(k => safe(k, 60)).filter(Boolean).slice(0, 4), why: why.join(' ／ '), at: Math.floor(Number(hi.at) || 0) };
  });
  return { n: A.length, items: items };
}
// 紙 w1272（v427・本人 1-1 13:38〜13:51「共通の列っていうボタンを押したら、…仕事の番番号と、…簡単な説明と、…ニンニクマシマシ…ニンニク少なめっていうのが表示されて、今どうなってるかっていうのが監視できる。」）：
//   共通の列（narabi.json の items のうち済んでいない物）。並びは kakari.js の juni と同じ（段の高い順・段の中は seq の順）。箱（hako）の物は items に無いので載らず、modosu で列に戻れば載る。
//   一件に 枠の番号・段（-1〜3）・今やっている台（taken.by の名）・列に入った刻（at）・簡単な説明（紙 kami[0] の一行目・setsuOf が紙の字を返す）。上から 30 件。名と番号の字は絞る。
function retsuOf(nj, setsuOf) {
  const A = (nj && Array.isArray(nj.items)) ? nj.items.filter(x => x && typeof x === 'object' && !x.sumi) : [];
  const safe = (s, n) => String(s == null ? '' : s).replace(/[^A-Za-z0-9._\/~-]/g, '').slice(0, n);
  const tierOf = x => (x.tier != null ? Number(x.tier) : (x.sys ? 1 : 0));
  /* 紙 w1288（v429）：枠ごとに段を最後に替えた刻（kiroku の dan・ageru の at）＝danAt。パネルは押した刻より後に列が替わったのをこれで見て、押した段の当てを外す（panel-core.js の retsuOshi） */
  const danAt = {}; (nj && Array.isArray(nj.kiroku) ? nj.kiroku : []).forEach(k => { if (k && (k.ji === 'dan' || k.ji === 'ageru') && Number(k.at) > 0) { const w = safe(k.waku, 8); danAt[w] = Math.max(danAt[w] || 0, Math.floor(Number(k.at))); } });
  const line = setsuLine;   /* 紙 w1328-wake-kazu-wake-30（v435）：中身は下の setsuLine（hitoOf と同じ物・字は前と同じ） */
  const items = A.map((x, i) => ({ x, i })).sort((p, q) => (tierOf(q.x) - tierOf(p.x)) || ((Number(p.x.seq) || 0) - (Number(q.x.seq) || 0)) || (p.i - q.i)).slice(0, 30).map(({ x }) => {
    const t = tierOf(x), km = (Array.isArray(x.kami) ? x.kami : []).map(k => safe(k, 80)).filter(Boolean);
    let setsu = ''; if (km.length && typeof setsuOf === 'function') { try { setsu = line(setsuOf(km[0])); } catch (e) { setsu = ''; } }
    const w = safe(x.waku, 8);
    return Object.assign({ waku: w, tier: (Number.isInteger(t) && t >= -1 && t <= 3) ? t : 0, by: (x.taken && typeof x.taken === 'object') ? safe(x.taken.by, 12) : '', at: Math.floor(Number(x.at) || 0), setsu: setsu }, danAt[w] ? { danAt: danAt[w] } : {}, x.wake ? { wake: 1 } : {});   /* 紙 w1328-wake-kazu-wake-29（v434）：分けた枠（kakari.js wakeru の x.wake）は wake: 1 */
  });
  return { n: A.length, items: items };
}
// 紙の一行目（頭の空行と # を飛ばす・秘密らしい字は捨てる・80 字まで）。retsuOf と hitoOf が使う（紙 w1328-wake-kazu-wake-30 で retsuOf の中から出した・字は前と同じ）
function setsuLine(tx) {
  const l = String(tx == null ? '' : tx).replace(/^\uFEFF/, '').split(/\r?\n/).map(s => s.trim()).find(s => s.length > 0) || '';
  const s = l.replace(/^#+[ ]*/, '').split('').map(c => { const k = c.charCodeAt(0); return (k < 32 || k === 127) ? ' ' : c; }).join('').replace(/[ ]+/g, ' ').trim();
  if (/sk-|ghp_|github_pat_|xox[a-z]-|AKIA|AIza|eyJ[A-Za-z0-9_-]{10,}|https?:[/][/]|[A-Za-z0-9+/_=-]{24,}|[0-9a-fA-F]{16,}/.test(s)) { return ''; }
  return s.slice(0, 80);
}
// 紙 w1328-wake-kazu-wake-30（v435・本人 1-2 20:26〜20:27「列がバーッと出るような感じかな。」「16列のそれが出るっていうのに、ちょっと作っちゃって」）：「様子」の釦の16人の一覧の材料。
//   今走っている紙（narabi.json の items のうち済んでいない物の 走りの控え hashiru＝{ kami, by, at }・控えが無い枠は枠の印 taken＝{ by, at } と紙 kami[0]）を一件ずつ。
//   at は紙を取った刻（kakari.js の hashiruTasu・taken の at）。生きている印（iki）の刻は使わない。by は台の名（ichidai／nidaime）・説明は紙の一行目（setsuOf が紙の字を返す）。古い順に 40 件まで
function hitoOf(nj, setsuOf) {
  const A = (nj && Array.isArray(nj.items)) ? nj.items.filter(x => x && typeof x === 'object' && !x.sumi) : [];
  const safe = (s, n) => String(s == null ? '' : s).replace(/[^A-Za-z0-9._\/~-]/g, '').slice(0, n);
  const rows = [];
  A.forEach(x => {
    const w = safe(x.waku, 8), km = (Array.isArray(x.kami) ? x.kami : []).map(k => safe(k, 80)).filter(Boolean);
    const hs = (Array.isArray(x.hashiru) ? x.hashiru : []).filter(h => h && typeof h === 'object' && safe(h.kami, 80) && safe(h.by, 12));
    if (hs.length) { hs.forEach(h => rows.push({ waku: w, by: safe(h.by, 12), kami: safe(h.kami, 80), at: Math.floor(Number(h.at) || 0) })); }
    else if (x.taken && typeof x.taken === 'object' && safe(x.taken.by, 12)) { rows.push({ waku: w, by: safe(x.taken.by, 12), kami: km[0] || '', at: Math.floor(Number(x.taken.at) || 0) }); }
  });
  rows.sort((p, q) => p.at - q.at);
  const items = rows.slice(0, 40).map(r => { let setsu = ''; if (r.kami && typeof setsuOf === 'function') { try { setsu = setsuLine(setsuOf(r.kami)); } catch (e) { setsu = ''; } } return Object.assign(r, { setsu: setsu }); });
  return { n: rows.length, items: items };
}
// 枠 1198 の chokuN の数え（nidaimeView の中から出した・数え方は前のまま）＋紙 w1270：箱（nj.hako）の枠の紙も列の紙と同じく除く。S＝shigoto/ の名・K＝kekka/ の名の印。列（items）が無ければ null
function chokuCount(S, K, nj) {
  const its = (nj && Array.isArray(nj.items)) ? nj.items.concat(Array.isArray(nj.hako) ? nj.hako.filter(x => x && typeof x === 'object') : []) : null;
  if (!its) { return null; }
  const kn = {}, wk = {}; its.forEach(x => { (x.kami || []).forEach(k => { kn[String(k)] = 1; }); if (x.waku != null) { wk[String(Number(x.waku))] = 1; } });
  return S.filter(n => !K[n] && !kn[n] && !(/^w([0-9]+)-/.test(n) && wk[String(Number(/^w([0-9]+)-/.exec(n)[1]))])).length;
}

// 枠 1041（v376）：二代目の様子（panelView.nidaime）。元は枝 nidaime（koushu-state）の shigoto/（待ちの紙）と kekka/（返った紙）。
//   読む頻度：見張りの呼び（require.main の時）だけ・控え（~/.claude/nidaime-view.json）が 3 分より新しければ読まない。
//   取ってくるのは `git fetch -q origin nidaime`。裏取り 5：見張り（inbox-watch.ps1）は時間の上限なしで待つので、fetch は切り離して起こし（detached・20 秒で自分を切る）、
//   終わったら ~/.claude/nidaime-fetch.txt に刻を書く。nidaimeView 自身は控えと手元の ref（ls-tree・log・show）を読むだけ（網に出ない）。
//   3 分に一度：控えの at が 3 分より新しければ何もしない。ls-tree が落ちた時も、前の様子のまま at だけ新しくして控えを書く（毎回 git を叩かない）。
//   検査（panel-check の panelView の呼び）からは走らない（網と git に触らない）。NIDAIME_NOFETCH=1 で取ってこない（作り値の試し）。
//   載せる物：{ at, fetchedAt, wait: { n, names（上から 8 件） }, now: { name, startAt }|null（印の runName＝今の紙の名。始まりの刻は同じ紙の kekka/<番号>-hajimeta.md がある時だけ。印が無い間は hajimeta のある待ちの紙）,
//     last: { name, at（kekka/<名> を書いた commit の刻）, startAt（頭の刻）, st: 済み|落ちた|受けない|不明 }|null, iki（枝の nidaime-iki.json・枠 1038 の生きている印）|null }。紙の本文は載せない。
function nidaimeView(nowArg) {
  const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
  const ks = process.env.KS_HOME || path.join(require('os').homedir(), 'Desktop', 'mahjong', 'koushu-state');
  const now = nowArg || Math.floor(Date.now() / 1000), cf = path.join(home, 'nidaime-view.json'), cp = require('child_process');
  let prev = null; try { prev = JSON.parse(fs.readFileSync(cf, 'utf8')); } catch (e) { prev = null; }
  if (prev && now - Number(prev.at) >= 0 && now - Number(prev.at) < 180) { return prev.view || null; }   /* 3 分に一度（読めなかった回の控えも守る） */
  if (!fs.existsSync(path.join(ks, '.git'))) { return null; }
  const keep = (v, err) => { const o = v ? Object.assign({}, v) : null; if (o && err) { o.err = err; } try { fs.writeFileSync(cf, JSON.stringify({ at: now, view: o }), 'utf8'); } catch (e) { } return o; };   /* 落ちた時も at を新しくして 3 分に一度を守る */
  const git = (a, t) => { const r = cp.spawnSync('git', ['-C', ks].concat(a), { timeout: t || 10000, windowsHide: true, encoding: 'utf8' }); return r.status === 0 ? String(r.stdout || '') : null; };
  const ff = path.join(home, 'nidaime-fetch.txt');
  if (!process.env.NIDAIME_NOFETCH) {   /* 切り離して起こす（待たない）。子は spawnSync の timeout 20 秒で git を切り、通った時だけ刻を書く */
    const W = "const cp=require('child_process'),fs=require('fs');const r=cp.spawnSync('git',['-C',process.argv[1],'fetch','-q','origin','nidaime'],{timeout:20000,windowsHide:true});if(r.status===0){try{fs.writeFileSync(process.argv[2],String(Math.floor(Date.now()/1000)));}catch(e){}}";
    try { cp.spawn(process.execPath, ['-e', W, ks, ff], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch (e) { }
  }
  let fetchedAt = Number(String((function () { try { return fs.readFileSync(ff, 'utf8'); } catch (e) { return ''; } })()).trim()) || 0;   /* 枝を取ってきた刻（前の切り離しの起こしが書いた物）。無ければ 0＝パネルは「古い」と出す */
  if (process.env.NIDAIME_NOFETCH && !fetchedAt) { fetchedAt = now; }
  const ls = git(['ls-tree', '-r', '--name-only', 'origin/nidaime', '--', 'shigoto', 'kekka']);
  if (ls === null) { return keep(prev && prev.view, 'ls-tree が読めない'); }
  const NL = String.fromCharCode(10), S = [], K = {};
  ls.split(NL).forEach(l => { const m = /^(shigoto|kekka)\/([^/]+\.md)$/.exec(l.trim()); if (!m) { return; } if (m[1] === 'shigoto') { S.push(m[2]); } else { K[m[2]] = 1; } });
  const inS = {}; S.forEach(x => { inS[x] = 1; });
  const wait = S.filter(x => !K[x]).sort();
  const stamp = t => { const m = /([0-9]{4}-[0-9]{2}-[0-9]{2})[ T]([0-9]{2}):([0-9]{2})/.exec(String(t || '')); if (!m) { return 0; } const v = Date.parse(m[1] + 'T' + m[2] + ':' + m[3] + ':00+09:00'); return isNaN(v) ? 0 : Math.floor(v / 1000); };
  let cur = null;
  for (const w of wait) { const p = /^([0-9]+[a-z]?)-/.exec(w); if (p && K[p[1] + '-hajimeta.md']) { const tx = git(['show', 'origin/nidaime:kekka/' + p[1] + '-hajimeta.md']); cur = { name: w, startAt: stamp(tx) }; break; } }
  let last = null;
  const lg = git(['log', '-n', '40', '--format=@@%ct', '--name-only', 'origin/nidaime', '--', 'kekka']);
  if (lg) { let at = 0; for (const l of lg.split(NL)) { const t = l.trim(); if (/^@@[0-9]+$/.test(t)) { at = Number(t.slice(2)); continue; } const m = /^kekka\/([^/]+\.md)$/.exec(t); if (m && inS[m[1]] && K[m[1]]) { last = { name: m[1], at: at }; break; } } }
  if (last) { const tx = String(git(['show', 'origin/nidaime:kekka/' + last.name]) || '').slice(0, 800); last.startAt = stamp(tx); last.st = /落ちた/.test(tx) ? '落ちた' : (/受けない/.test(tx) ? '受けない' : (/済み|結果/.test(tx) ? '済み' : '不明')); }
  /* 枠 1104（v382）：二台目の印は枝の iki/iki.json（nidaime-iki.ps1 が書く・鍵は t（ISO の刻）・free_mb・loop_window・paper・last_skip・rc{ name, pid, bridge }）。
     前は根の nidaime-iki.json だけを読んでいて、枝に無いので iki がいつも null になり「解除中・まだ」「手元 ?本」「空き ?」と出ていた。新しい置き場を先に読み、無ければ前の置き場と前の鍵の名も読む。
     会話の番号（bridge・session_ の字）は state.json（公開）に載せない（枠 1052）：繋がっている時の先は番号の無い会話の一覧 https://claude.ai/code だけ。rc.at は印の刻（rc に刻が無いので） */
  const ikiAt = v => { if (typeof v === 'number') { return v > 0 ? Math.floor(v) : 0; } const ms = Date.parse(String(v || '')); return isNaN(ms) ? 0 : Math.floor(ms / 1000); };
  let iki = null; const ik = git(['show', 'origin/nidaime:iki/iki.json']) || git(['show', 'origin/nidaime:nidaime-iki.json']); if (ik) { try { const j = JSON.parse(ik.replace(/^\uFEFF/, '')); if (j && typeof j === 'object') { const at0 = ikiAt(j.at != null ? j.at : j.t), rn = (j.runName != null ? j.runName : j.paper), fm = (j.freeMb != null ? j.freeMb : j.free_mb), kw = (typeof j.kuroimado === 'boolean') ? j.kuroimado : ((typeof j.loop_window === 'boolean') ? j.loop_window : null), R0 = (j.rc && typeof j.rc === 'object') ? j.rc : null, rcLive = !!(R0 && (/^session_[A-Za-z0-9_]+$/.test(String(R0.bridge || '')) || /^https:\/\/claude\.ai\/code(\/session_[A-Za-z0-9_]+)?$/.test(String(R0.url || '')))); iki = { at: at0, runName: (typeof rn === 'string' && /^[0-9A-Za-z][0-9A-Za-z._-]{0,60}$/.test(rn)) ? rn : null, freeMb: (fm == null || !isFinite(Number(fm))) ? null : Number(fm), kuroimado: kw, skip: String(j.skip || j.last_skip || '').slice(0, 80), rc: R0 ? { name: String(R0.name || '').slice(0, 40), pid: Number(R0.pid) || 0, url: rcLive ? 'https://claude.ai/code' : '', at: ikiAt(R0.at) || at0 } : null }; } } catch (e) { iki = null; } }
  /* 枠 1186：二代目が仕事中も進む印（列の narabi/narabi.json の iki.nidaime.at・kakari.js が ima・toru・nobasu のたびに今にする）。iki.json の刻は仕事の間進まないので、パネルは仕事中の「切断中」の見分けにこれを使う */
  if (iki) { let ha = 0; const nb = git(['show', 'origin/nidaime:narabi/narabi.json']); if (nb) { try { const j = JSON.parse(nb.replace(/^\uFEFF/, '')); ha = ikiAt(j && j.iki && j.iki.nidaime && j.iki.nidaime.at); } catch (e) { ha = 0; } } iki.hatarakiAt = ha; }
  /* 枠 1200 足し1：二代目が一代目と三代目を見た刻（印の mita { ichi, san }・秒か ISO の刻）を iki.mita に。欄が無い印では載せない */
  if (iki && ik) { try { const j = JSON.parse(ik.replace(/^\uFEFF/, '')), M = j && j.mita; if (M && typeof M === 'object') { const mi = { ichi: ikiAt(M.ichi), san: ikiAt(M.san) }; if (mi.ichi || mi.san) { iki.mita = mi; } } } catch (e) { } }
  /* 枠 1200：二代目の休み（枝の iki/yasumi-ni.json {on, at}・受け口の yasumi2 が書く）。無ければ載せない */
  let yasumi = null; { const yx = git(['show', 'origin/nidaime:iki/yasumi-ni.json']); if (yx) { try { const j = JSON.parse(yx.replace(/^\uFEFF/, '')); if (j && typeof j.on === 'boolean') { yasumi = { on: j.on, at: Math.floor(Number(j.at) || 0) }; } } catch (e) { yasumi = null; } } }
  if (iki && iki.runName) { const p = /^([0-9]+[a-z]?)-/.exec(iki.runName); let st0 = 0; if (p && K[p[1] + '-hajimeta.md']) { st0 = stamp(git(['show', 'origin/nidaime:kekka/' + p[1] + '-hajimeta.md'])); } cur = { name: iki.runName, startAt: st0 }; }   /* 裏取り 1：今の紙は印の runName（字）。印に紙が無い時は印を信じて「今の紙なし」 */
  else if (iki) { cur = null; }
  /* 枠 1154：二代目の再起動の印（枝の iki/saiki.json・二代目が落とす前に書いて押す・形は ~/.claude/saiki-mark.js の印と同じ）。載せるのは刻・分・訳だけ */
  let saiki = null; const skx = git(['show', 'origin/nidaime:iki/saiki.json']); if (skx) { try { const j = JSON.parse(skx.replace(/^\uFEFF/, '')); if (j && typeof j === 'object' && Number(j.at) > 0) { saiki = { dai: 2, at: Math.floor(Number(j.at)), min: Number(j.min) || 0, why: String(j.why == null ? '' : j.why).slice(0, 12), backAt: Math.floor(Number(j.backAt) || 0) }; } } catch (e) { saiki = null; } }
  /* 枠 1198（12-29 センコ）：列（narabi.json）を通さず二代目に直に置いた紙のうち、まだ返っていない数（chokuN）。枝の shigoto/ にあって kekka/ に同じ名が無い紙から、
     列の枠の紙（items の kami の名・名の頭が「w<枠の番号>-」の物）を除く（列の枠は foot.allSplit の数え方に入っているので二重に数えない）。列が読めない時は載せない（0 と書かない） */
  /* 紙 w1270（v425）：箱（nj.hako）の枠の紙も列の紙と同じく除く（箱の紙は shigoto/ に残るので、除かないと2台目の待ちに数えられる）。narabi.json が読めた時だけ hako を載せる */
  /* 紙 w1272（v427）：共通の列（retsuOf）も同じ narabi.json から。説明は枝の shigoto/<紙の名> の一行目（shigoto/ に無い紙は説明なし） */
  let chokuN = null, hako = null, retsu = null, wake = null, wakeKazu = null, hito = null; { const nbx = git(['show', 'origin/nidaime:narabi/narabi.json']); if (nbx) { try { const nj = JSON.parse(nbx.replace(/^\uFEFF/, '')); hako = hakoOf(nj); chokuN = chokuCount(S, K, nj); retsu = retsuOf(nj, k => (inS[k] ? git(['show', 'origin/nidaime:shigoto/' + k]) : '')); hito = hitoOf(nj, k => (inS[k] ? git(['show', 'origin/nidaime:shigoto/' + k]) : '')); wake = PC.wakeCount(nj); wakeKazu = PC.wakeKazu(nj); } catch (e) { chokuN = null; } } }
  /* 紙 w1304（v431）：1台目の同時に働ける人数＝~/.claude/idle-wake.js の「const HELPERS = N」（窓のほかの手伝い）＋窓 1。読めない時は載せない（panel-core.js の wakeOf が DAI_HITO の 4・2台目は 12） */
  if (wake) { try { const m = /const HELPERS = ([0-9]+);/.exec(fs.readFileSync(path.join(home, 'idle-wake.js'), 'utf8')); if (m) { wake.hito = { ichidai: Number(m[1]) + 1 }; } } catch (e) { } }
  /* 枠 1222：紙一枚の分（kamiMin）＝枝の shigoto/ に置いた刻から kekka/ に同じ名が返った刻まで（どちらも初めて足した commit の刻）の、新しく置いた方から 10 枚の中央値（分）。endat.js が全部の終わりの 2台目に使う。読めなければ載せない（endat は仮に 20 分） */
  let kamiMin = 0, kamiN = 0; { const la = git(['log', '-n', '300', '--diff-filter=A', '--format=@@%ct', '--name-only', 'origin/nidaime', '--', 'shigoto', 'kekka']); if (la) { let at = 0; const sa = {}, ka = {}; la.split(NL).forEach(l => { const t = l.trim(); if (/^@@[0-9]+$/.test(t)) { at = Number(t.slice(2)); return; } const m = /^(shigoto|kekka)\/([^/]+\.md)$/.exec(t); if (!m) { return; } const o = m[1] === 'shigoto' ? sa : ka; if (!(m[2] in o)) { o[m[2]] = at; } }); const ds = Object.keys(ka).filter(n => sa[n] > 0 && ka[n] >= sa[n]).sort((x, y) => sa[y] - sa[x]).slice(0, 10).map(n => (ka[n] - sa[n]) / 60).sort((x, y) => x - y); if (ds.length) { const h = ds.length >> 1; kamiMin = Math.round((ds.length % 2 ? ds[h] : (ds[h - 1] + ds[h]) / 2) * 10) / 10; kamiN = ds.length; } } }
  const view = { ...(wake ? { wake: wake } : {}), ...(wakeKazu ? { wakeKazu: wakeKazu } : {}), at: now, fetchedAt: fetchedAt, wait: { n: wait.length, names: wait.slice(0, 8) }, now: cur, last: last, iki: iki, ...(saiki ? { saiki: saiki } : {}), ...(chokuN !== null ? { chokuN: chokuN } : {}), ...(hako ? { hako: hako } : {}), ...(retsu ? { retsu: retsu } : {}), ...(hito ? { hito: hito } : {}), ...(kamiN > 0 ? { kamiMin: kamiMin, kamiN: kamiN } : {}), ...(yasumi ? { yasumi: yasumi } : {}) };
  return keep(view, '');
}

// 枠 1065（v381）：三台目の様子（panelView.sandaime）。元は ~/.claude/sandaime-iki.json（枠 1066 の読み手 sandaime-iki.js が 10 分おきに書く控え）。網には出ない（控えを読むだけ）。
//   載せるのは刻だけ：{ iki: { at: 三台目の生きている印を最後に見た刻 }, shiraseAt: 三台目の最後の ntfy の刻 }（無い刻は 0）。話題の名・番地・err の字は載せない（state.json は公開）。
//   控えが読めなければ null（何も足さない）。読み手は読めない回（yomenai）に sandaimeAt を null で書くので、見た中で一番新しい刻を ~/.claude/sandaime-view.json に覚える（刻一つだけ）。
function sandaimeView() {
  const home = process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
  const rdj = f => { try { const j = JSON.parse(fs.readFileSync(path.join(home, f), 'utf8').replace(/^\uFEFF/, '')); return (j && typeof j === 'object') ? j : null; } catch (e) { return null; } };
  const L = rdj('sandaime-iki.json'); if (!L) { return null; }
  const M = rdj('sandaime-view.json') || {};
  const num = v => { const x = Number(v); return (isFinite(x) && x > 0) ? Math.floor(x) : 0; };
  const tk = /^[0-9]+$/.test(String(L.tomariKey || '')) ? num(L.tomariKey) : 0;   // 止まりの鍵＝止まる前の最後の印の刻
  const at = Math.max(num(L.sandaimeAt), tk, num(M.at));
  if (at > num(M.at)) { try { fs.writeFileSync(path.join(home, 'sandaime-view.json'), JSON.stringify({ at: at })); } catch (e) { } }
  /* 枠 1199：三代目が一代目・二代目を読めた最後の刻（組 9 の印の尾・sandaime-iki.js が控える）。0（まだ・古い印だけ）の時は載せない */
  const m1 = num(L.mita1), m2 = num(L.mita2);
  /* 枠 1229：三代目の休み（~/.claude/sandaime-yasumi.json {on, at}・受け口の yasumi3 が枝 sandaime-oki の iki/yasumi-san.json に押せた時に写す）。無ければ載せない */
  const Y = rdj('sandaime-yasumi.json'), yasumi = (Y && typeof Y.on === 'boolean') ? { on: Y.on, at: Math.floor(Number(Y.at) || 0), kiku: !!(m1 || m2) } : null;   /* kiku＝三代目が組9 を走らせている印（mita1・mita2 は組9 の印の尾だけが持つ・無い間は休みを読まない） */
  return Object.assign({ iki: { at: at }, shiraseAt: num(L.shiraseAt) }, m1 ? { mita1: m1 } : {}, m2 ? { mita2: m2 } : {}, yasumi ? { yasumi: yasumi } : {});
}

// 枠 1150（v387）：置いた物の一覧（panelView.oita）。元は ~/.claude/oita-ichiran.md（『- 枠 N｜止まっている事｜本人にしてもらう事』の行）と、
//   ~/.claude/oita-okuri.json（{items:[{id, frame, act, words, to:'ichi'|'ni', text}]}・窓へ送る一行 text はこのファイルにだけ在り、ここから外へ出さない）。
//   出す物：一覧の一行ずつ {frame, words}、送る一行がある物は {id, frame, act, words, to, btn:true, sent}。sent＝受け口の答え済み（oita-btn-answered.tsv）に id が在る。
//   settings.json・関門・許しの表・ログインに当たる物は釦にしない（OITA_NG・受け口も同じ物差しで断る）。字は番地・会話の番号・鍵らしい形を伏せ、公開してよい形だけ（state.json は公開）。
const OITA_NG = /settings[.]json|skillOverrides|permissions?|許し|関門|ゲート|gate|ログイン|サインイン|sign[ -]?in|login|auth|Defender|UAC/i;
const OITA_ID = /^o[0-9]{1,5}(-[a-z0-9]{1,8})?$/;
function oitaSafe(s, n) {
  let t = String(s || '').split('').map(c => { const k = c.charCodeAt(0); return (k < 32 || k === 127) ? ' ' : c; }).join('').replace(/[ ]+/g, ' ').trim();
  if (/(?:^|[^A-Za-z0-9])(sk-|ghp_|github_pat_|xox[a-z]-|AKIA|AIza)|eyJ[A-Za-z0-9_-]{10,}|[A-Za-z0-9+/_=-]{32,}|[0-9a-fA-F]{16,}/.test(t)) { return ''; }
  return t.replace(/https?:[/][/][^ 　）)」]+/g, '（番地）').replace(/session_[A-Za-z0-9_-]+/g, '（会話）').slice(0, n || 120);
}
function oitaView(homeArg) {
  const home = homeArg || process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
  const rdt = f => { try { return fs.readFileSync(path.join(home, f), 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
  const md = rdt('oita-ichiran.md'); if (!md) { return []; }
  let ok = []; try { const o = JSON.parse(rdt('oita-okuri.json') || '{}'); ok = (o && Array.isArray(o.items)) ? o.items : []; } catch (e) { ok = []; }
  const ans = new Set(rdt('oita-btn-answered.tsv').split(/\r?\n/).filter(Boolean).map(l => l.split('\t')[1]));
  const out = [];
  md.split(/\r?\n/).forEach(l => {
    const m = /^- 枠[ ]*([0-9]{1,5})｜([^｜]*)｜(.*)$/.exec(l.trim()); if (!m) { return; }
    const fr = m[1], ngLine = OITA_NG.test(m[2] + m[3]);
    const btns = ngLine ? [] : ok.filter(x => x && String(x.frame) === fr && OITA_ID.test(String(x.id || '')) && typeof x.text === 'string' && x.text.trim() && (x.to === 'ichi' || x.to === 'ni')
      && oitaSafe(x.act, 12) && oitaSafe(x.words) && oitaSafe(x.words) === String(x.words).trim() && !OITA_NG.test(String(x.act) + x.words + x.text));
    if (btns.length) { btns.forEach(x => out.push({ id: x.id, frame: fr, act: oitaSafe(x.act, 12), words: String(x.words).trim(), to: x.to, btn: true, sent: ans.has(x.id) })); return; }
    const w = oitaSafe(m[3]); if (w) { out.push({ frame: fr, words: '枠 ' + fr + '：' + w }); }
  });
  return out.slice(0, 20);
}

// 枠 1234（紙 1896 の下書き「一」）：見張りの重さ（panelView.omosa = { ichi, ni }）。形は kazoe.js の { v:1, at, dai, rows:[{ na, hi:{ "MM-DD": 数 } }] }。
//   1台目の数は ~/.claude/omosa-kazoe.js（kazoe.js の写し・Claude は使わない）が控え ~/.claude/omosa-ichi.json に書く。
//   数えるのは重い（この機で 20〜29 秒）ので panelView() の中では走らせず、見張りの呼び（require.main の時）だけ omosaKick が切り離して起こす（detached・待たない）。
//   10 分に一度まで：控えが 10 分より新しいか、起こした刻（~/.claude/omosa-ichi-oki.txt）が 10 分より新しければ起こさない（数えている間に二本目を起こさない）。
//   2台目の分は nidaimeView が fetch 済みの手元の ref から git show origin/nidaime:iki/omosa.json で読むだけ（網には出ない・置く手は 2台目の側）。
//   形が違う物は捨てる。両方とも無ければ欄を出さない（パネルは「まだ数えていない」）。
//   裏取りの直し：数えを時間で切り上げた控え（kire:true）は kire を通し、表の一番上に「途中まで数えた」の行（数は無く全部「－」）を足す。
//     画面（panel-core.js の omosaView）は変えない（見張りの名の欄にそのまま出る・パネルの版を上げずに済む）。
//   omosaView の二つ目（gitShow）は試しの時だけ渡す（2台目の分を git を呼ばずに作り値で返す）。
const OMOSA_KIRE_NA = '途中まで数えた';
function omosaOne(text) {
  try {
    const j = JSON.parse(String(text || '').replace(/^\uFEFF/, ''));
    if (!j || j.v !== 1 || !Array.isArray(j.rows) || !isFinite(Date.parse(j.at))) return null;
    const rows = j.rows.slice(0, 40).filter(r => r && typeof r.na === 'string' && r.na && r.hi && typeof r.hi === 'object')
      .map(r => { const hi = {}; for (const k of Object.keys(r.hi)) { const n = Number(r.hi[k]); if (/^[0-9]{2}-[0-9]{2}$/.test(k) && Number.isInteger(n) && n >= 0) hi[k] = n; } return { na: r.na.slice(0, 12), hi }; });
    const o = { v: 1, at: String(j.at), dai: j.dai === 2 ? 2 : 1, rows };
    if (j.kire === true) { o.kire = true; o.rows = [{ na: OMOSA_KIRE_NA, hi: {} }].concat(rows); }
    return o;
  } catch (e) { return null; }
}
function omosaView(homeArg, gitShow) {
  const home = homeArg || process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
  const ks = process.env.KS_HOME || path.join(require('os').homedir(), 'Desktop', 'mahjong', 'koushu-state');
  let ichi = null, ni = null;
  try { ichi = omosaOne(fs.readFileSync(path.join(home, 'omosa-ichi.json'), 'utf8')); } catch (e) { ichi = null; }
  try {
    if (typeof gitShow === 'function') { const t = gitShow(['show', 'origin/nidaime:iki/omosa.json']); if (typeof t === 'string') { ni = omosaOne(t); } }
    else if (fs.existsSync(path.join(ks, '.git'))) { const r = require('child_process').spawnSync('git', ['-C', ks, 'show', 'origin/nidaime:iki/omosa.json'], { timeout: 10000, windowsHide: true, encoding: 'utf8' }); if (r.status === 0) { ni = omosaOne(r.stdout); } }
  } catch (e) { ni = null; }
  return (ichi || ni) ? { ichi, ni } : null;
}
function omosaKick(homeArg, nowArg) {
  if (process.env.OMOSA_NOKAZOE) { return false; }
  const home = homeArg || process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude');
  const now = nowArg || Math.floor(Date.now() / 1000), js = path.join(home, 'omosa-kazoe.js'), out = path.join(home, 'omosa-ichi.json'), oki = path.join(home, 'omosa-ichi-oki.txt');
  if (!fs.existsSync(js)) { return false; }   /* 雲・よその機には無い */
  try { if (now - Math.floor(fs.statSync(out).mtimeMs / 1000) < 600) { return false; } } catch (e) { }
  try { const t = Number(String(fs.readFileSync(oki, 'utf8')).trim()) || 0; if (now - t >= 0 && now - t < 600) { return false; } } catch (e) { }
  try { fs.writeFileSync(oki, String(now), 'utf8'); } catch (e) { return false; }   /* 刻が書けない時は起こさない（10 分に一度が守れない） */
  try { require('child_process').spawn(process.execPath, [js, '--home', home, '--dai', '1', '--limit-ms', '20000', '--out', out], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch (e) { return false; }   /* 子は 30 秒で自分を切る */
  return true;
}

// 字の組み立ては panel-core.js の物をそのまま出す（panel-check.js・endat の検査が読む口。写しではない）
module.exports = { omosaOne, omosaView, omosaKick, oitaView, OITA_NG, stallView, nidaimeView, hakoOf, chokuCount, retsuOf, hitoOf, sandaimeView,holdRed, ihenChou, ihenSafe, ihenKey, markTame, tameCount, modelView, sentView, sentEst, shelfCapacity, sweepLine, convK, weekJobStep, fuseStep, fuseCalc, fuseUsed, fuseLine, panelView, senkoEpoch: PC.senkoEpoch, omoteLines: PC.omoteLines, uraLines: PC.uraLines, endLine: PC.endLine, endShort: PC.endShort, uraCount: PC.uraCount, boxSpec: PC.boxSpec, uraBusyText: PC.uraBusyText, ntfyOfCard: PC.ntfyOfCard, core: PC };

if (require.main === module) {
  // 使い方：node panel-view.js <state.json の道> [<出し先の道>]  出し先が無ければ標準出力（PowerShell の文字化けを避けるため、見張りは道を渡す）
  const rd = (f) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/^﻿/, '')); } catch (e) { return []; } };
  let d = {}; try { d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8').replace(/^﻿/, '')); } catch (e) { }
  // v202：見張りは ura（裏方）を panelView の後に足すので、state に ura が無ければ見張りの控え（~/.claude/ura-out.json＝一つ前の巡回の物）を読む
  if (!d.ura) { try { d.ura = JSON.parse(fs.readFileSync(path.join(require('os').homedir(), '.claude', 'ura-out.json'), 'utf8').replace(/^﻿/, '')); } catch (e) { } }
  // v203（枠 五十）：表と裏方の全部終わる見込みは、隣の endat.js で組む（~/.claude の台帳・段の台帳・下請けと雲の控えを読む）。こけたら eta 無しで今までどおり
  let nvPre = null; try { nvPre = nidaimeView(); } catch (e) { nvPre = null; }   /* 枠 1222：二代目の様子を先に読み、全部の終わり（endat.js）に直に置いた紙の数と一枚の分を渡す（下の pvo.nidaime も同じ物） */
  if (!d.eta) { try { d.eta = require(path.join(ROOT, 'endat.js')).compute(nvPre ? Object.assign({}, d, { panelView: Object.assign({}, d.panelView || {}, { nidaime: nvPre }) }) : d); } catch (e) { } }
  const pvo = panelView(d, rd('notices.json'), rd('ntfy-sent.json')), redRaw = (pvo.red || []).slice(); try { pvo.red = holdRed(pvo.red, Math.floor(Date.now() / 1000), process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude')); } catch (e) { }   /* 枠 924 */   try { pvo.ihen = ihenChou(redRaw, pvo.red, Math.floor(Date.now() / 1000), process.env.SHADOW_HOME || path.join(require('os').homedir(), '.claude')); } catch (e) { }   /* 枠 1094・1096：異変の帳面（関門の前の字を全部・関門を越えた物に出た印） */ try { pvo.weekJob = weekJobUpdate(d); } catch (e) { pvo.weekJob = null; }   try { pvo.frameUse = frameUseUpdate(d); } catch (e) { pvo.frameUse = null; }   pvo.nidaime = nvPre;   try { const sv = sandaimeView(); if (sv) { pvo.sandaime = sv; } } catch (e) { }   try { pvo.oita = oitaView(); } catch (e) { pvo.oita = []; }   try { omosaKick(); } catch (e) { }   try { const om = omosaView(); if (om) { pvo.omosa = om; } } catch (e) { }   /* 枠 1234：見張りの重さ（1台目の数は切り離して 10 分に一度・控えを読むだけ） */   try { const SM = saikiMod(); if (SM) { SM.writeAite(null, pvo.saiki || null, Math.floor(Date.now() / 1000)); } } catch (e) { }   /* 枠 1154：よその台が再起動中なら jibun-saiki.ps1 が待つ（aite-saiki.txt） */   /* 枠 1150（v387）：置いた物の一覧（id と何が起きるかの字だけ・貼る字は載せない） */   /* 枠 1065（v381）：三台目の一行（~/.claude/sandaime-iki.json の刻だけ・読めなければ足さない） */   /* 枠 1041（v376）：二代目の様子（見張りの呼びの時だけ・3 分に一度） */   /* 枠 515（棚 45）：今の枠の5時間枠の使用量 */   /* v226：見張りの呼びの時だけ週の使用量を控えて載せる */
  const out = JSON.stringify(pvo);
  if (process.argv[3]) { fs.writeFileSync(process.argv[3], out, 'utf8'); } else { process.stdout.write(out); }
}
