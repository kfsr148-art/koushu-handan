// endat.js — 表（窓が受けた枠の全部）と裏方（下請けと雲の全部）の「全部終わる見込みの刻」を組む（2026-11-21・本人の枠 五十）。
//   リポジトリ直下に置く（雲の panel-check --static が作り値で回せるように）。読む控えは ~/.claude の物。
//   require して compute(d) を呼ぶ（d＝state.json の中身）。panel-view.js が panelView の omote／ura に足す。
//   単独で：node endat.js <state.json の道>  → {omote, ura} の JSON を標準出力へ（確かめ用）。
//
// 決まり：
//   ＊表の終わり＝今の仕事（job-steps.txt）の見込みの終わりだけ。順番待ち（state.json の foot）は始めていないので、見込みの刻にもゲージの区切りにも入れない（枠 四百二十九・四百三十）。
//     今の仕事の終わり＝「見込みを書いた刻（v213・state.json の mikomiAt）」＋（見込みの分＋増えた段×一段の分）。始まり（その仕事を初めて見た刻）は endat-base.json に控えて「始まり」に出すだけ。
//     ＊始まりは付け直さない。段が増えた・枠が来た時は、終わりだけを足し算で延ばす（控えの「開始:」は読むだけで直さない）。
//     ＊見込みが書き替えられた時は、書き替えを見た刻から新しい見込みで数え直す（v212・枠 七十七。前は「その時の開始:」からの刻と比べて遅い方）。
//       その後に増えた段は「新しい見込み÷その時の残りの段」で延ばす。段は state.json の生の段（d.steps）を先に使う（panel-core.js の stepsOf と同じ数え方）。
//     ＊比＝直近24時間の「実測÷見込み」の中央値。見込みは note-missed-dropped.log の控えの写し（開始・件名・見込み）、実測は台帳の「終わりの札 HH:MM」まで。
//     順番待ち一件＝直近24時間の台帳の一枠あたりの実測（前の枠の終わりか受領の遅い方から、終わりの札まで）の中央値。合図だけの行（橋（合図 …））は数えない。
//   ＊裏方＝動いている下請け（subagents.jsonl）と雲の走り（ura-cloud.json）の全部。一本の終わり＝始まり＋直近24時間の済んだ物の中央値（雲は流れの名ごと）。
//     全部終わる刻＝その中で一番遅い物。
//   ＊今の刻は使わない（state.json の指紋が毎分変わらないように）。過ぎた刻もそのまま出す。日付の境（直近24時間）と下請けの打ち切り（30分）だけ今の刻を見る。
//   ＊v205（本人の枠 五十五・五十六）：ゲージの区切り（seg＝{done,total,run}）を omote／ura に、二つを合わせた all（全部）を足す。区切りの束は endat-bundle.json に控える（bundle() の頭）。
//   ＊v213（本人の枠 八十三）：今の仕事の終わり＝見込みを書いた刻（state.json の mikomiAt）＋見込みの分（＋増えた段×一段の分）。比は掛けない。見込みが無ければ出さない。
//     （本人の枠 八十四）：雲の一本の所要は、その流れ自身の直近5本の中央値（24時間→7日→30日と広げる）。記録が無い流れは「見込み不明」（unknown）。
//   ＊作り値：ENDAT_NOW・ENDAT_STEPS・ENDAT_ORDERS・ENDAT_NOTES・ENDAT_SUBLOG・ENDAT_CLOUD・ENDAT_BASE（控えの置き場）・ENDAT_BUNDLE（束の控え）・ENDAT_EST（estimates.json）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const H = path.join(os.homedir(), '.claude');
const P = (k, f) => process.env[k] || path.join(H, f);
const NL = String.fromCharCode(10), TAB = String.fromCharCode(9);
const KAN = '[一二三四五六七八九十百〇零0-9]+';

function rd(p) { try { return fs.readFileSync(p, 'utf8').replace(/^﻿/, ''); } catch (e) { return ''; } }
function rj(p, d) { try { return JSON.parse(rd(p)); } catch (e) { return d; } }
function med(a) { a = a.filter(x => isFinite(x)).sort((x, y) => x - y); if (!a.length) { return 0; } const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
function hm(sec) { if (!(sec > 0)) { return ''; } const d = new Date((sec + 9 * 3600) * 1000); return ('0' + d.getUTCHours()).slice(-2) + ':' + ('0' + d.getUTCMinutes()).slice(-2); }
function jstSec(s) { const m = /^([0-9]{4}-[0-9]{2}-[0-9]{2})[ T]([0-9]{2}:[0-9]{2}(?::[0-9]{2})?)/.exec(String(s || '')); if (!m) { return 0; } const t = Date.parse(m[1] + 'T' + (m[2].length === 5 ? m[2] + ':00' : m[2]) + '+09:00'); return isNaN(t) ? 0 : Math.floor(t / 1000); }
function day0(now) { return Math.floor((now + 9 * 3600) / 86400) * 86400 - 9 * 3600; }
function nums(s) {   // 「枠 三十・三十一」「枠 二十五〜二十八」→ 番号の集まり
  const o = new Set(), re = new RegExp('枠[ 　]*(' + KAN + '(?:[・〜～]' + KAN + ')*)', 'g'); let m;
  while ((m = re.exec(String(s || '')))) { m[1].split(/[・〜～]/).forEach(x => { if (x) { o.add(x); } }); }
  return o;
}
function r1(x) { return Math.round(x * 10) / 10; }

// ---- 直近24時間の台帳：一枠あたりの実測と、枠の番号ごとの終わりの刻 ----
function ordersToday(now) {
  const t0 = now - 86400, rows = [];
  rd(P('ENDAT_ORDERS', 'orders-open.tsv')).split(/\r?\n/).forEach(l => {
    const a = l.split(TAB); if (a.length < 4) { return; }
    const rc = jstSec(a[0]); if (!(rc >= t0)) { return; }
    if (/頭：橋（合図/.test(a[2])) { return; }
    const m = /終わりの札 ([0-9]{1,2}):([0-9]{2})/.exec(a[3]); if (!/^済/.test(a[3]) || !m) { return; }
    let cl = day0(rc) + Number(m[1]) * 3600 + Number(m[2]) * 60; if (cl < rc) { cl += 86400; }
    rows.push({ rc, cl, nums: nums(a[2]) });
  });
  rows.sort((x, y) => x.cl - y.cl || x.rc - y.rc);
  const svc = []; let prev = 0;
  rows.forEach(r => { const s = r.cl - Math.max(r.rc, prev); if (s >= 60) { svc.push(s / 60); } prev = Math.max(prev, r.cl); });
  return { rows, frameMin: med(svc), frameN: svc.length };
}
// ---- 直近24時間の「実測÷見込み」：控えの写し（開始・件名・見込み）と、台帳の終わりの札 ----
function ratioToday(now, rows) {
  const t0 = now - 86400, seen = {}, rs = [];
  let cur = {};
  const flush = () => {
    const st = jstSec(cur.st), mk = cur.mk || 0;
    if (st >= t0 && mk > 0 && !seen[st]) {
      seen[st] = 1; const ns = nums(cur.subj); let cl = 0;
      rows.forEach(r => { let hit = false; ns.forEach(n => { if (r.nums.has(n)) { hit = true; } }); if (hit && r.cl > cl) { cl = r.cl; } });
      if (cl > st) { rs.push(((cl - st) / 60) / mk); }
    }
    cur = {};
  };
  rd(P('ENDAT_NOTES', 'note-missed-dropped.log')).split(/\r?\n/).forEach(l => {
    if (/^--- /.test(l)) { flush(); return; }
    let m;
    if ((m = /^開始:[ ]*(.+)$/.exec(l))) { cur.st = m[1].trim(); }
    else if ((m = /^件名:[ ]*(.+)$/.exec(l))) { cur.subj = m[1]; }
    else if ((m = /^見込み:[ ]*([0-9]+)[ ]*分/.exec(l))) { cur.mk = Number(m[1]); }
  });
  flush();
  // estimates.json に直近24時間の行（mikomi と min の組）があれば足す
  const E = rj(P('ENDAT_EST', 'estimates.json'), null);
  if (E && Array.isArray(E.rows)) { E.rows.forEach(x => { const at = Math.floor(Date.parse(x.at || '') / 1000); if (at >= t0 && Number(x.mikomi) > 0 && Number(x.min) > 0) { rs.push(Number(x.min) / Number(x.mikomi)); } }); }
  const r = med(rs);
  return { r: r > 0 ? r : 1, n: rs.length };
}
// ---- 今の仕事（job-steps.txt）と、その始まりの控え（endat-base.json） ----
function curJob(d, now) {
  // v212（本人の枠 七十七）：段は state.json の生の段（d.steps＝{job, rows:[{k,t}]}・見張りが job-steps.txt から写す）を先に使う（panel-core.js の stepsOf と同じ数え方：
  //   済みは k が 'x' の段だけ・[雲]／[決] は未済）。生の段が無い時（古い state・作り値）は job-steps.txt を同じ決まりで読む（行を詰めて頭が [ ]・[x]・[雲]・[決]）。
  let job = '', flags = [];
  const SR = (d.steps && typeof d.steps === 'object' && Array.isArray(d.steps.rows)) ? d.steps.rows : null;
  if (SR) { job = String(d.steps.job || '').trim(); flags = SR.filter(x => x && typeof x === 'object').map(x => String(x.k) === 'x'); }
  else {
    const tx = rd(P('ENDAT_STEPS', 'job-steps.txt')), m = /^仕事:[ 　]*(.+)$/m.exec(tx);
    job = m ? m[1].trim() : '';
    tx.split(/\r?\n/).forEach(l => { const z = /^\[( |x|雲|決|下)\]/.exec(l.trim());   /* 枠 1002：[下] */ if (z) { flags.push(z[1] === 'x'); } });   // v205：段ごとの済み（上から順）。束の区切りに使う
  }
  const all = flags.length, left = flags.filter(f => !f).length;
  const mk = (String(d.mikomi || '').match(/([0-9]+)/) || [])[1]; const mikomi = mk ? Number(mk) : 0;
  const st = Number(d.startedAt) || Number(d.statAt) || 0;
  // v213（本人の枠 八十三・作法25 の裁定）：見込みは「窓が見込みを書いた刻」（state.json の mikomiAt・書き手は inbox-watch.ps1 の Publish-Status 一人）から数える。
  //   ＊mikomiAt が載っていない古い state（作り値）だけ、前の決め（最初は始まり・書き替えは見た刻）で数える。
  const hasAt = typeof d.mikomiAt === 'number', mAt = hasAt ? Math.max(0, Number(d.mikomiAt) || 0) : 0;
  const bp = P('ENDAT_BASE', 'endat-base.json'); let b = rj(bp, null), ch = false;
  if (!job || !left) { return { job, all, left: 0, base: null, flags, mikomi }; }
  if (!b || b.job !== job) { b = { job, start: st, mikomi0: mikomi, steps0: all, mk: 0, mkAt: 0 }; ch = true; }
  if (!(b.mikomi0 > 0) && mikomi > 0) { b.mikomi0 = mikomi; ch = true; }
  if (mikomi > 0) {
    const first = !(b.mk > 0 && b.mkAt > 0 && b.mkSteps > 0);
    // 最初の見込みは仕事の全部の段にかかる（一段＝見込み÷その時の段数）・書き替えはその時の残りの段にかかる（一段＝見込み÷残り）
    const set = (at) => { b.rew = !first; b.mk = mikomi; b.mkAt = at; b.mkSteps = all; b.mkLeft = first ? all : left; ch = true; };
    if (hasAt) { if (mAt > 0 && (mAt !== b.mkAt || mikomi !== b.mk || first)) { set(mAt); } }
    else if (first) { set(st); }
    else if (mikomi !== b.mk) { set(now); }
  }
  // ↑ v212（枠 七十七）：書き替えの刻と、その時の段の数・残りを控えに持つ。v213：刻は state.json の mikomiAt（見張りが控える）をそのまま写す。今の刻は使わない（古い state の書き替えだけ見た刻）。
  if (ch) { try { fs.writeFileSync(bp, JSON.stringify(b)); } catch (e) { } }
  return { job, all, left, base: b, flags, mikomi, hasAt, mAt };
}
// ---- 束（v205・本人の枠 五十五・五十六）：ゲージの区切りの集まり。控え＝endat-bundle.json（endat-base.json と同じ流儀・今の刻は指紋に使わない） ----
//   表＝今の仕事の段（一段一区切り）。順番待ちの枠は始まっていないので数えない（枠 四百三十）。裏方＝今の束で動き出した下請けと雲（一本一区切り）。
//   ＊来た区切りは足す（M が増える）。見えなくなった区切りは消さずに済み（塗る）。ただし順番待ちの枠が今の仕事になった（新しい仕事の段が現れた）回は、
//     その枠の区切りは段に置き換わったので外す。
//   ＊残りが0になったら束は「手すき」。手すきの後に新しい区切りが来たら束を始め直す（済みを捨てる）。手すきが30分続いたら束を空にする（日付の境と同じく今の刻を見るのはここだけ）。
//   ＊裏方は state.json の ura（下請けの items・雲の running）が無い回は触らない。
function bundle(d, J, wl, now) {
  const bp = P('ENDAT_BUNDLE', 'endat-bundle.json'), b0 = rj(bp, null), was = JSON.stringify(b0);
  const b = (b0 && typeof b0 === 'object' && b0.o && b0.u) ? b0 : { o: {}, u: {}, oIdle: 0, uIdle: 0 };
  // 表
  const live = {};
  if (J.job) { (J.flags || []).forEach((f, i) => { live['s:' + J.job + '#' + (i + 1)] = f ? 1 : 0; }); }
  // 枠 四百三十：始まっていない順番待ちは区切りに数えない（帯が終わらなくなる）。前の控えに残る待ちの区切り（w:）も外す
  Object.keys(b.o).forEach(k => { if (/^w:/.test(k)) { delete b.o[k]; } });
  let oLeft = Object.keys(live).filter(k => !live[k]).length;
  if (oLeft > 0 && b.oIdle > 0) { b.o = {}; b.oIdle = 0; }
  // 枠 929（2026-12-20）：表のゲージは今の枠の段だけ。前は、替わる前の枠の段も足したまま・預けた枠の残りの段まで「済み」にしていた（段 0/6 の時に 6/12）。今の枠の段が無い時だけ、残っていた区切りを済みにして箱を閉じる
  const onNow = Object.keys(live).length > 0;
  Object.keys(b.o).forEach(k => { if (!(k in live)) { if (onNow) { delete b.o[k]; } else { b.o[k] = 1; } } });
  const jobOpen = (J.flags || []).some(f => !f);   // 新しく見えた済みの段は、その仕事に残りの段がある時だけ数える（済んだ仕事の段が次の束に紛れない）
  Object.keys(live).forEach(k => { if ((k in b.o) || !live[k] || jobOpen) { b.o[k] = live[k]; } });
  if (oLeft === 0) { if (!(b.oIdle > 0)) { b.oIdle = now; } else if (now - b.oIdle > 1800) { b.o = {}; } }
  // 裏方
  const U = (d.ura && typeof d.ura === 'object') ? d.ura : null;
  if (U) {
    const A = x => Array.isArray(x) ? x : [], ul = {};
    A((U.sub || {}).items).forEach(x => { if (x && x.id != null) { ul['sub:' + x.id] = 0; } });
    A((U.cloud || {}).running).forEach(x => { if (x && x.id != null) { ul['cloud:' + x.id] = 0; } });
    // v207（本人の枠 六十四）：一塊＝0本から動き出し、また全部済んで0本に戻るまで。その間に始まった物は全部数え（巡回の合間に始まって済んだ物も、
    //   下請けと雲の済んだ一覧＝recent に新しく現れた id から拾う）、済んだ物は消さず済み（緑）で残す。塊の前から済んだ一覧にあった id（uPre）は数えない。
    const rIds = [];
    A((U.sub || {}).recent).forEach(x => { if (x && x.id != null) { rIds.push('sub:' + x.id); } });
    A((U.cloud || {}).recent).forEach(x => { if (x && x.id != null) { rIds.push('cloud:' + x.id); } });
    if (!Array.isArray(b.uPre)) { b.uPre = rIds.filter(k => !(k in b.u)); }   // 古い控え（uPre が無い）：今ある済みの物は前の塊の物とみなす
    const uRun = Object.keys(ul).length;
    if (uRun > 0 && b.uIdle > 0) { b.u = {}; b.uIdle = 0; }
    Object.keys(b.u).forEach(k => { if (!(k in ul)) { b.u[k] = 1; } });
    Object.keys(ul).forEach(k => { b.u[k] = 0; });
    if (uRun > 0 || (!(b.uIdle > 0) && Object.keys(b.u).length)) { rIds.forEach(k => { if (!(k in b.u) && b.uPre.indexOf(k) < 0) { b.u[k] = 1; } }); }
    if (uRun === 0) { b.uPre = rIds; if (!(b.uIdle > 0)) { b.uIdle = now; } else if (now - b.uIdle > 1800) { b.u = {}; } }
  }
  if (JSON.stringify(b) !== was) { try { fs.writeFileSync(bp, JSON.stringify(b)); } catch (e) { } }
  const cnt = m => { const ks = Object.keys(m); const dn = ks.filter(k => m[k]).length; return { done: dn, total: ks.length, left: ks.length - dn }; };
  const o = cnt(b.o), u = cnt(b.u);
  return { o: { done: o.done, total: o.total, run: o.left > 0 ? 1 : 0 }, u: { done: u.done, total: u.total, run: u.left } };
}
// ---- 裏方：下請けと雲 ----
function subsNow(now) {
  const by = new Map(), t0 = now - 86400;
  rd(P('ENDAT_SUBLOG', 'subagents.jsonl')).split(/\r?\n/).forEach(l => {
    let r; try { r = JSON.parse(l); } catch (e) { return; } if (!r || !r.id) { return; }
    const o = by.get(r.id) || { start: 0, end: 0 };
    if (r.ev === 'start') { if (r.at >= o.end) { o.end = 0; } o.start = r.at; }
    if (r.ev === 'stop') { o.end = r.at; if (!o.start) { o.start = r.at; } }
    by.set(r.id, o);
  });
  const run = [], dur = [];
  by.forEach(o => { if (o.end) { if (o.start >= t0 && o.end >= o.start) { dur.push((o.end - o.start) / 60); } } else if (now - o.start <= 30 * 60) { run.push(o.start); } });
  return { run, min: med(dur), n: dur.length };
}
// v213（本人の枠 八十四）：雲の一本の所要は、その流れ自身の過去の所要（直近の数回＝最大5本の中央値）だけから出す。
//   ＊探す幅は 直近24時間 → 7日 → 30日 の順に広げ、5本そろった幅で止める（30日でそろわなければ有る分だけ）。材料は ura-cloud.json の list（直近10本）と hist（ura.js が、
//     走っている流れの済んだ走りを gh run list --workflow で取って控えた物）。
//   ＊それでも記録が無い流れは、他の流れの値を借りない（前は24時間の全部の中央値を借りていた）。min＝0 で「見込み不明」（unknown）にする。
const FLOW_DAYS = [1, 7, 30], FLOW_N = 5;
function cloudNow(now) {
  const c = rj(P('ENDAT_CLOUD', 'ura-cloud.json'), null), t0 = now - 86400;
  const L = (c && Array.isArray(c.list)) ? c.list : [], HI = (c && c.hist && typeof c.hist === 'object') ? c.hist : {}, sec = s => (s ? Math.floor(Date.parse(s) / 1000) : 0);
  const done = {}, all = [];
  const add = (r, k0) => {
    if (!r || r.status !== 'completed') { return; }
    const a = sec(r.createdAt), m = (sec(r.updatedAt) - a) / 60, k = k0 || r.workflowName || r.name || ''; if (!(a > 0) || !(m >= 0)) { return; }
    const M = (done[k] = done[k] || {}), id = String(r.databaseId != null ? r.databaseId : (k + '@' + a));
    if (!M[id]) { M[id] = { at: a, min: m }; if (a >= t0) { all.push(m); } }
  };
  L.forEach(r => add(r));
  Object.keys(HI).forEach(k => { const h = HI[k], rs = Array.isArray(h) ? h : (h && Array.isArray(h.runs) ? h.runs : []); rs.forEach(r => add(r, k)); });
  const flow = k => {
    const arr = Object.keys(done[k] || {}).map(i => done[k][i]).sort((x, y) => y.at - x.at);
    // 直近の数回：24時間→7日→30日と広げ、5本そろった幅（そろわなければ30日）の新しい方から5本まで。一本も無ければ見込み不明
    for (const dd of FLOW_DAYS) { const w = arr.filter(x => x.at >= now - dd * 86400).slice(0, FLOW_N); if (w.length >= FLOW_N || (dd === FLOW_DAYS[FLOW_DAYS.length - 1] && w.length)) { return { min: med(w.map(x => x.min)), n: w.length, days: dd }; } }
    return { min: 0, n: 0, days: 0 };
  };
  const run = L.filter(r => r.status !== 'completed').map(r => { const k = r.workflowName || r.name || '', f = flow(k); return { at: sec(r.createdAt), min: f.min, n: f.n, days: f.days, name: k }; });
  return { run, min: med(all), n: all.length, seen: !!c };
}

// ---- 枠 810（2026-12-16・本人「中央値のような適当なやり方ではなく、残りを含めた終了予定を」）：順番待ちを一件ずつ見積もって足す。
//   ＊一件＝その件の字から決めた種類（パネル・声・異変・調べ・ほか）の、直近に済んだ15件のうち同じ種類の働いた分の平均（2件未満は直近10件の平均）。
//     働いた分＝frame-flow.tsv の frame-in／resume から別の仕事に移るまで（預けられていた間は数えない・liveEnd と同じ数え方）。
//   ＊合計の比：済んだ仕事を10件ずつの並びにして「実際の合計÷この見積もりの合計」の中央値を掛ける（重い件が混ざって合計が下に外れるのを、記録だけで直す）。3並び未満は掛けない。
//   ＊中央値でなく平均を使う訳：合計の当てには一件の期待値（平均）を足すのが正しい（中央値は重い件を落とし、合計が必ず下に外れる）。後から当てた比べは reports/w810.md。
//   ＊札に残した「残り」の一項目（頭が「N・」の行）は、済んだ「調べの残り」の仕事と同じ種類（一件の大きさが枠とまるで違う）。
//   ＊合図だけの行は数えない。今の刻は使わない（今の仕事の終わりに足すだけ）。
const QKIND = [['残り', /^[0-9]+・|^調べの残り|の残り[（(]/], ['パネル', /パネル|panel|釦|顔|くわしく|表の仕事|ゲージ|画面/], ['声', /声|読み上げ|m4a|voice/], ['異変', /異変|詰まり|見張り|知らせ|鈴|受領/], ['調べ', /調べ|突き止め|元を|なぜ/]];
function qKind(t) { for (const [k, re] of QKIND) { if (re.test(String(t || ''))) { return k; } } return 'ほか'; }
function doneJobs() {
  const ts = s2 => { const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(s2); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5], +m[6]) / 1000) : 0; };
  const ev = rd(P('ENDAT_FLOW', 'frame-flow.tsv')).split(/\r?\n/).slice(1).map(l => l.split('\t')).filter(c => c.length >= 3 && c[0]).map(c => ({ at: ts(c[0]), kind: c[1], f: c[2], job: c[7] || '' })).filter(e => e.at > 0).sort((a, b) => a.at - b.at);
  const jobs = {}; let cur = null, from = 0;
  const stop = t => { if (cur && jobs[cur]) { jobs[cur].w += t - from; } cur = null; };
  ev.forEach(e => {
    if (e.kind === 'frame-in' || e.kind === 'resume') { stop(e.at); cur = e.f; from = e.at; if (!jobs[e.f]) { jobs[e.f] = { w: 0, job: e.job, t0: e.at, end: 0 }; } if (e.job) { jobs[e.f].job = e.job; } }
    else if (e.kind === 'card-out') { if (cur === e.f) { stop(e.at); } if (jobs[e.f]) { jobs[e.f].end = e.at; } }
  });
  return Object.keys(jobs).map(k => jobs[k]).filter(j => j.end > 0 && j.w > 60).map(j => ({ min: j.w / 60, job: j.job, t0: j.t0, end: j.end })).sort((a, b) => a.end - b.end);
}
function queueEst(items) {
  const D = doneJobs(), avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
  const one = (prior, t) => { const rm = avg(prior.slice(-10).map(p => p.min)); const kk = prior.slice(-15).filter(p => qKind(p.job) === qKind(t)); return kk.length >= 2 ? avg(kk.map(p => p.min)) : rm; };
  const ratios = []; for (let i = 4; i + 10 <= D.length; i++) { const pr = D.slice(0, i), w = D.slice(i, i + 10), p = w.reduce((x, j) => x + one(pr, j.job), 0); if (p > 0) { ratios.push(w.reduce((x, j) => x + j.min, 0) / p); } }
  const k = ratios.length >= 3 ? med(ratios) : 1;
  if (D.length < 3) { return { min: 0, n: items.length, k: 1, done: D.length, kinds: {}, each: items.map(() => 0) }; }
  const kinds = {}, each = []; let sum = 0;   // 枠 1222：each＝一件ずつの分（共通の枠を早く空く台へ一件ずつ足すのに使う）
  items.forEach(x => { const t = String((x && x.head) || ''), m = one(D, t) * k; sum += m; each.push(m); const q = qKind(t); kinds[q] = (kinds[q] || 0) + 1; });
  return { min: sum, n: items.length, k: Math.round(k * 100) / 100, done: D.length, kinds, each };
}
// ---- 枠 1222（12-29 21:57 本人の声「11 件全部が終わる時刻を」）：全部の終わりを、残っている枠が全部終わる刻にする。
//   ＊数える物：foot.allList が在れば、kind が「今」でない行と、二代目に直に置いた紙（panelView.nidaime.chokuN）。同じ番号の枠は一度だけ（今の枠の番号も外す）。
//     知らせだけの行（番号の無い「合図」「おかしい動き」「前の止まり」・panel-core.js の isNotice と同じ）は数えない。allList が無い古い形は呼ばない（今まで通り waitList）。
//   ＊台ごとに一件ずつ足す：1台目＝今の仕事の終わり（今の仕事が無ければ今の刻）から、1台目の枠を queueEst の実測で。2台目＝今の刻から、2台目の枠と紙を紙一枚の分で
//     （紙一枚＝panelView.nidaime.kamiMin＝枝 nidaime の置いてから返るまでの直近の実測の中央値・panel-view.js の nidaimeView が数える。読めなければ 20 分）。
//     共通の枠（dai＝kyoutsuu）は早く空く台へ一件ずつ。台の無い行は 1台目。全部の終わり＝二台・裏方・掘り出しの遅い方。
//   ＊掘り出し：d.horiNokori＝{ n, min } が在れば n×min を今の刻から並んで走る物として遅い方に入れ、件名に「掘り出し」のある枠は足し算から外す。無ければ足し算で数え、src にそう書く。
//   ＊今の刻は 5 分刻み（fl）にして使う（state.json が毎分変わらないように）。
const NOTICE_RE = /おかしい動き|前の止まり|合図/;
function isNoticeHead(h) { h = String(h == null ? '' : h).replace(/^（橋）/, '').replace(/^[ 　]+/, ''); return !/^枠 ?[0-9]{2,4}/.test(h) && NOTICE_RE.test(h); }
function kamiOf(d) { const nv = (d && d.panelView && d.panelView.nidaime && typeof d.panelView.nidaime === 'object') ? d.panelView.nidaime : null; const c = nv ? nv.chokuN : null, km = nv ? Number(nv.kamiMin) : 0; return { choku: (typeof c === 'number' && isFinite(c) && c > 0) ? Math.floor(c) : 0, min: km > 0 ? km : 0, n: nv ? (Number(nv.kamiN) || 0) : 0 }; }
function fullByDai(d, F, omEnd, uEnd, fl, hasJob) {
  const noOf = t => { const m = /枠 ?([0-9]{2,4})/.exec(String(t || '')); return m ? m[1] : ''; };
  const seen = {}; (F.allList || []).forEach(x => { if (x && x.kind === '今') { const n = noOf(x.head); if (n) { seen[n] = 1; } } });
  const H = d.horiNokori, hori = (H && typeof H === 'object' && Number(H.n) >= 0 && Number(H.min) > 0) ? { n: Math.floor(Number(H.n)), min: Number(H.min) } : null;
  const g = { ichidai: [], nidaime: [], kyoutsuu: [] }; let horiOut = 0;
  (F.allList || []).forEach(x => {
    if (!x || !x.head || x.kind === '今' || isNoticeHead(x.head)) { return; }
    const n = noOf(x.head); if (n) { if (seen[n]) { return; } seen[n] = 1; }
    if (hori && /掘り出し/.test(String(x.head))) { horiOut++; return; }
    const dai = String(x.dai || ''); (g[dai] || g.ichidai).push(x);
  });
  const K = kamiOf(d), kMin = K.min > 0 ? K.min : 20;
  const Q1 = queueEst(g.ichidai), QK = queueEst(g.kyoutsuu);
  if (g.ichidai.length && !(Q1.min > 0)) { return { end: 0, src: '1台目の枠 ' + g.ichidai.length + '件の実測が足りない（済んだ仕事 ' + Q1.done + '件）ので全部の終わりは出さない', queue: { n: g.ichidai.length + g.nidaime.length + g.kyoutsuu.length + K.choku, min: 0, k: Q1.k, done: Q1.done, kinds: Q1.kinds } }; }
  const s1 = hasJob ? omEnd : fl, s2 = fl;
  let e1 = s1 + Math.round(Q1.min * 60), e2 = s2 + Math.round((g.nidaime.length + K.choku) * kMin * 60), k1 = 0, k2 = 0, m1 = Q1.min, m2 = (g.nidaime.length + K.choku) * kMin;
  g.kyoutsuu.forEach((x, i) => { const a = QK.each[i] > 0 ? QK.each[i] : (Q1.min > 0 && g.ichidai.length ? Q1.min / g.ichidai.length : kMin); if (e1 <= e2) { e1 += Math.round(a * 60); m1 += a; k1++; } else { e2 += Math.round(kMin * 60); m2 += kMin; k2++; } });
  const n1 = g.ichidai.length + k1, n2 = g.nidaime.length + K.choku + k2;
  if (!n1) { e1 = hasJob ? s1 : 0; } if (!n2) { e2 = 0; }   // 何も残っていない台は終わりを持たない（手すきの間に今の刻を出さない）
  const hEnd = (hori && hori.n > 0) ? fl + Math.round(hori.n * hori.min * 60) : 0;
  const end = Math.max(e1, e2, uEnd, hEnd);
  const kinds = Object.assign({}, Q1.kinds); Object.keys(QK.kinds || {}).forEach(k => { kinds[k] = (kinds[k] || 0) + QK.kinds[k]; });
  const who = end === e1 ? '1台目' : (end === e2 ? '2台目' : (end === hEnd ? '掘り出し' : '裏方'));
  const src = '1台目 ' + n1 + '件 計' + Math.round(m1) + '分（' + (hasJob ? '今の仕事の終わり ' + hm(s1) : '今 ' + hm(s1)) + ' から・枠は種類ごとの直近の平均' + (Q1.k !== 1 ? '×比 ' + Q1.k : '') + (k1 ? '・共通 ' + k1 + '件を含む' : '') + '）→ ' + hm(e1) +
    '・2台目 ' + n2 + '件 計' + Math.round(m2) + '分（今 ' + hm(s2) + ' から・枠 ' + g.nidaime.length + '件＋直に置いた紙 ' + K.choku + '枚' + (k2 ? '＋共通 ' + k2 + '件' : '') + '・一枚 ' + r1(kMin) + '分＝' + (K.min > 0 ? '枝 nidaime の置いてから返るまでの直近 ' + K.n + '枚の中央値' : '実測が読めないので仮に20分') + '）' + (n2 ? '→ ' + hm(e2) : '') +
    (hori ? '・掘り出し 残り' + hori.n + '本×' + r1(hori.min) + '分＝' + Math.round(hori.n * hori.min) + '分を並んで走る物として（' + hm(hEnd) + '・掘り出しの枠 ' + horiOut + '件は足し算から外した）' : '・掘り出しの残りの本数は読めない（掘り出しの枠も実測で数えた）') +
    (uEnd > 0 ? '・裏方 ' + hm(uEnd) : '') + '・全部の終わり＝遅い方（' + who + '）';
  return { end, src, queue: { n: n1 + n2, min: r1(m1 + m2), k: Q1.k, done: Q1.done, kinds, dai1: { n: n1, min: r1(m1), endSec: e1 }, dai2: { n: n2, min: r1(m2), endSec: e2, kami: K.choku, kamiMin: r1(kMin), kamiN: K.n }, kyoutsuu: { n: g.kyoutsuu.length, dai1: k1, dai2: k2 }, hori: hori ? { n: hori.n, min: hori.min, endSec: hEnd, out: horiOut } : null } };
}

// ---- 枠 782（2026-12-16）：段が済むたびに計り直す終わり（E）。reports/w782.md の後から当てた比べで、今の出し方（中央 22分・p90 44分の外れ）より当たった（中央 10分・p90 37分）。
//   ＊時計を止める：この枠の frame-in／resume から、別の枠の frame-in／resume までを「働いた分」とし、預けられていた間は数えない（割り込みは読めないので、出す刻は「この先割り込みが無ければ」の刻）。
//   ＊一段＝（手の見込みの一段＋この枠の正味の一段）÷2。まだ一段も済んでいなければ手の見込みの一段。雲の段は雲の走りの中央×1.13（落ちる率）。
//   ＊錨＝最後に済んだ段か戻った刻か見込みを書いた刻の遅い方（今の刻は使わない＝待っている間に刻がずるずる動かない）。
//   ＊跳ねを抑える：前に出した刻から 5 分未満か 15% 未満の動きなら前の刻のまま（戻った後・段が済んだ後は出し直す）。控えは endat-live.json。
// 枠 927（2026-12-20）：受けた時に控えた「手」と「雲の待ち」の分（frame-est.json・~/.claude/frame-measure.js の mix）と、もう待った分・待っている最中か（kumo-wait.log／kumo-wait.txt の見込みの刻）。
//   ＊作り値の試し（ENDAT_FLOW を差し替えた回）は、ENDAT_EST を渡した時だけ読む。控えが無ければ null＝前の数え方のまま。
function estOf(fno, anchor, t0) {
  try {
    if (process.env.ENDAT_FLOW && !process.env.ENDAT_EST) { return null; }
    const e = (rj(P('ENDAT_EST', 'frame-est.json'), {}) || {})[fno]; if (!e || !(e.hand > 0) || typeof e.kumo !== 'number' || e.pick === undefined) { return null; }
    const y = new Date(anchor * 1000 + 324e5).getUTCFullYear(), ws = [], mine = l => { const q = l.match(/枠[ ]*[0-9]+/g); return !q || q.some(x => x.replace(/[^0-9]/g, '') === String(fno)); };   // ほかの枠の待ちは数えない
    let a = 0;
    rd(P('ENDAT_KLOG', 'kumo-wait.log')).split(/\r?\n/).forEach(l => { const m = /^([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2}) (waiting|resumed|clear)/.exec(l); if (!m) { return; } let t = Math.floor(Date.UTC(y, +m[1] - 1, +m[2], +m[3] - 9, +m[4], +m[5]) / 1000); if (t < t0) { if (m[6] === 'waiting') { a = mine(l) ? t : 0; } else { a = 0; } return; } if (m[6] === 'waiting' && mine(l)) { if (!a) { a = t; } } else if (a) { ws.push({ a: Math.max(a, t0), b: t }); a = 0; } });
    let eta = 0; if (a) { const m = /^eta=([0-9]+)/m.exec(rd(P('ENDAT_KUMO', 'kumo-wait.txt'))); eta = m ? Number(m[1]) : 0; }
    return { hand: e.hand, kumo: e.kumo, ws: ws, open: a, eta: eta };
  } catch (e) { return null; }
}
function liveEnd(d, J, handTotalMin, cloudMin) {
  try {
    const fm = /枠[ ]*([0-9]+)/.exec(String(J.job || '')); if (!fm) { return 0; }
    const fno = fm[1], rows = rd(P('ENDAT_FLOW', 'frame-flow.tsv')).split(/\r?\n/).slice(1).map(l => l.split('\t')).filter(c => c.length >= 3 && c[0]);
    const ts = s => { const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(s); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5], +m[6]) / 1000) : 0; };
    const ev = rows.map(c => ({ at: ts(c[0]), kind: c[1], f: c[2] })).filter(e => e.at > 0);
    const mine = ev.filter(e => e.f === fno); if (!mine.length) { return 0; }
    const t0 = (mine.find(e => e.kind === 'frame-in') || mine[0]).at;
    let anchor = 0, lastOwn = 0; mine.forEach(e => { if (e.kind === 'step-done' || e.kind === 'resume' || e.kind === 'frame-in') { anchor = Math.max(anchor, e.at); } if (e.kind === 'resume' || e.kind === 'step-done') { lastOwn = Math.max(lastOwn, e.at); } });
    if (J.base && J.base.mkAt > anchor) { anchor = J.base.mkAt; }
    const X = estOf(fno, anchor, t0), seg = [];   // 枠 927
    let worked = 0, on = true, from = t0;   // 働いた分：自分の frame-in から錨まで、別の枠が frame-in／resume した間は止める
    ev.filter(e => e.at > t0 && e.at <= anchor && (e.kind === 'frame-in' || e.kind === 'resume' || e.kind === 'card-out')).forEach(e => {
      if (e.f === fno) { if (!on && (e.kind === 'resume')) { on = true; from = e.at; } }
      else if (on && (e.kind === 'frame-in' || e.kind === 'resume')) { worked += e.at - from; seg.push([from, e.at]); on = false; }
    });
    if (on) { worked += anchor - from; seg.push([from, anchor]); }
    let gone = 0; if (X) { seg.forEach(g => X.ws.concat(X.open ? [{ a: X.open, b: anchor }] : []).forEach(v => { gone += Math.max(0, Math.min(v.b, g[1]) - Math.max(v.a, g[0])); })); worked -= gone; handTotalMin = X.hand; }   // 手の分から雲の待ちを抜く
    const SR = (d.steps && Array.isArray(d.steps.rows)) ? d.steps.rows : [];
    const done = J.all - J.left, cloudLeft = SR.filter(x => x && String(x.k) === '雲').length, handLeft = Math.max(0, J.left - cloudLeft);
    const handStep = handTotalMin / Math.max(1, J.all), ownStep = done > 0 ? (worked / 60) / done : 0;
    const step = done > 0 ? 0.5 * handStep + 0.5 * ownStep : handStep;
    const kRest = X ? ((J.left > 1 || cloudLeft) ? Math.max(0, X.kumo - gone / 60, cloudLeft ? 9 : 0) : 0) : cloudLeft * (cloudMin > 0 ? cloudMin : 8) * 1.13;   // 枠 927：残りの雲の待ち＝見込み−もう待った分（札の段だけなら0・雲の段が残れば少なくとも一回 9分）
    const restMin = handLeft * step + kRest;
    let end = anchor + Math.round(restMin * 60);
    if (X && X.open && X.eta > 0) { end = Math.max(end, X.eta + Math.round(Math.min(handLeft, 1) * step * 60)); }   // 待っている最中は、その待ちの見込みの刻より前には終わらない
    const lp = P('ENDAT_LIVE', 'endat-live.json'), L = rj(lp, null);
    if (L && L.f === fno && L.shown > 0 && L.anchor === anchor) {
      const dif = Math.abs(end - L.shown), span = Math.max(60, L.shown - anchor);
      if (dif < 300 || dif < 0.15 * span) { end = L.shown; }
    }
    if (!L || L.f !== fno || L.shown !== end || L.anchor !== anchor) { try { fs.writeFileSync(lp, JSON.stringify({ f: fno, shown: end, anchor, worked, step: Math.round(step * 10) / 10, at: Math.floor(Date.now() / 1000) })); } catch (e) { } }
    return end;
  } catch (e) { return 0; }
}

// ---- 枠 983（棚 #101・2026-12-23）：ほかの枠の札を待つ段（「938 の札が出るのを待つ」など）がまだ済んでいない時、表の終わりを「待つ相手の終わり＋その段より後の段の分」より前にしない。
//   ＊相手の終わり＝相手が雲を待っている最中なら kumo-wait.txt の見込みの刻（eta）・でなければ受けた時の見込み（frame-est.json の at＋min）。相手の見込みが延びれば、こちらも一緒に延びる。
//   ＊相手の札が出ていれば（frame-flow.tsv で相手の最後の frame-in／resume より後に card-out）、待ちは外す。
//   ＊相手の見込みを過ぎてまだ札が無くても、刻は延ばさない（枠 四百二十九と同じ形）：相手の終わりは見込みの刻のまま、src に「相手の見込みを過ぎている」と書く。
//     （前の出し方は今から5分刻みで延ばし、表の終わりがいつも今より先になって、過ぎた・赤・詰まり番が出なくなった。取り下げた枠・束ねた枠を待つと永久に延びた。裏取りで不合格）
//   ＊相手の見込みが無ければ足さない（「見込み不明」と src に書く）。作り値：ENDAT_FEST（frame-est.json）・ENDAT_KUMO・ENDAT_FLOW・ENDAT_STEPS。
//     ENDAT_EST は estimates.json（ratioToday）と frame-est.json（estOf）の二つに使われているので借りない（揃えるのは estOf を変える事になり、この枠の外）。
//   ＊段の字の拾い方：数字の前に切れ目（字の頭か、数字・英字・小数点でない字）を求める（「v1516 の札待ち」を拾わない）。「待たず」「待たない」「待たなく」は拾わない。自分の番号は飛ばして同じ段の次を見る。
//   戻し方：endat.js.bak-20261223-w983-101（直す前）・endat.js.bak-20261223-w983-101b（裏取りの前）
const DEP_RE = /(?:^|[^0-9A-Za-zＡ-Ｚａ-ｚ０-９.])(?:枠[ 　]*)?([0-9]{2,4})[ 　]*の?[ 　]*札(?:が出る(?:の|まで)?を?|を)?[ 　]*待(?!た(?:ず|ない|なく))/g;
function depWait(d, J, now, stepMin) {
  try {
    const own = (/枠[ ]*([0-9]+)/.exec(String(J.job || '')) || [])[1] || '';
    let rows = (d.steps && Array.isArray(d.steps.rows)) ? d.steps.rows.filter(x => x && typeof x === 'object').map(x => ({ done: String(x.k) === 'x', t: String(x.t || '') })) : null;
    if (!rows) { rows = []; rd(P('ENDAT_STEPS', 'job-steps.txt')).split(/\r?\n/).forEach(l => { const z = /^\[( |x|雲|決|下)\][ 　]*(.*)$/.exec(l.trim());   /* 枠 1002：[下] */ if (z) { rows.push({ done: z[1] === 'x', t: z[2] }); } }); }
    let i = -1, n = '';
    rows.some((r, k) => { if (r.done) { return false; } for (const m of r.t.matchAll(DEP_RE)) { if (m[1] !== own) { i = k; n = m[1]; return true; } } return false; });
    if (i < 0) { return null; }
    const ts = s => { const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(s); return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 9, +m[5], +m[6]) / 1000) : 0; };
    let lastIn = 0, lastOut = 0;
    rd(P('ENDAT_FLOW', 'frame-flow.tsv')).split(/\r?\n/).slice(1).forEach(l => { const c = l.split(TAB); if (c.length < 3 || c[2] !== n) { return; } const t = ts(c[0]); if (c[1] === 'frame-in' || c[1] === 'resume') { lastIn = Math.max(lastIn, t); } else if (c[1] === 'card-out') { lastOut = Math.max(lastOut, t); } });
    if (lastOut > 0 && lastOut >= lastIn) { return null; }   // 相手の札はもう出た
    const after = rows.slice(i + 1).filter(r => !r.done).length;
    let end = 0, src = '';
    const kt = rd(P('ENDAT_KUMO', 'kumo-wait.txt')), kg = k => { const m = new RegExp('^' + k + '=(.*)$', 'm').exec(kt); return m ? m[1].trim() : ''; };
    const kn = (kg('subj').match(/枠[ ]*[0-9]+/g) || []).map(x => x.replace(/[^0-9]/g, ''));
    if (kg('state') === 'waiting' && kn.indexOf(n) >= 0 && Number(kg('eta')) > 0) { end = Number(kg('eta')); src = '雲の待ちの見込み'; }
    else { const e = (rj(P('ENDAT_FEST', 'frame-est.json'), {}) || {})[n]; if (e && Number(e.at) > 0 && Number(e.min) > 0) { end = Number(e.at) + Math.round(Number(e.min) * 60); src = '受けた時の見込み ' + e.min + '分'; } }
    if (!(end > 0)) { return { n, after, end: 0, ourEnd: 0, src: '見込み不明', late: false }; }
    const late = end < now;   // 過ぎても延ばさない（枠 四百二十九）
    return { n, after, end, ourEnd: end + Math.round(after * stepMin * 60), src, late };
  } catch (e) { return null; }
}

function compute(d, now) {
  d = d || {}; now = now || Number(process.env.ENDAT_NOW) || Math.floor(Date.now() / 1000);
  // 表
  const O = ordersToday(now), R = ratioToday(now, O.rows), J = curJob(d, now);
  const frameMin = O.frameMin > 0 ? O.frameMin : 30;   // 直近24時間の実測が無ければ30分（その旨を src に書く）
  let curEnd = 0, extra = 0, stepMin = 0, reb = false;
  if (J.base && J.mikomi > 0 && J.base.mkAt > 0 && J.base.mk > 0 && J.base.mkSteps > 0) {
    // v213（本人の枠 八十三）：今の仕事の終わり＝見込みを書いた刻（mikomiAt）＋見込みの分＋増えた段×一段の分。
    //   ＊見込みを書き替えたら、書き替えた刻から新しい見込みで数え直す（v212 と同じ・前の見込みの延びは捨てる）。
    //   ＊見込みと実測の比は掛けない（パネルの赤・brief・見込み超過の知らせと同じ刻にするため。比は src に参考で出す）。
    //   ＊見込みを書いていない間は終わりを出さない（枠 六十二の noEstimate）。
    const b = J.base; reb = !!b.rew;
    stepMin = b.mk / Math.max(1, b.mkLeft || J.left); extra = Math.max(0, J.all - b.mkSteps);
    curEnd = b.mkAt + Math.round((b.mk + extra * stepMin) * 60);
    if (!process.env.ENDAT_OLD) { const le = liveEnd(d, J, b.mk * (b.mkSteps > 0 ? J.all / Math.max(1, b.mkLeft || b.mkSteps) : 1), 0); if (le > 0) { curEnd = le; } }   // 枠 782：段が済むたびに計り直す（E）。ENDAT_OLD=1 で前の出し方
  }
  const DEP = curEnd > 0 ? depWait(d, J, now, stepMin) : null;   // 枠 983（棚 #101）：ほかの枠の札を待つ段の分を足す
  if (DEP && DEP.ourEnd > curEnd) { curEnd = DEP.ourEnd; }
  const F = d.foot || {}, wl = Array.isArray(F.waitList) ? F.waitList : [];
  const sig = wl.filter(x => /^橋（合図/.test(String((x && x.head) || ''))).length;
  const waitN = Math.max(0, (typeof F.wait === 'number' ? F.wait : wl.length) - sig);
  const wReal = wl.filter(x => !/^橋（合図/.test(String((x && x.head) || '')));
  for (let i = wReal.length; i < waitN; i++) { wReal.push({ at: 'ほか', head: String(i + 1) }); }   // 一覧に載らない分（waitMore）も一枠一区切り
  const SEG = bundle(d, J, wReal, now);   // v205：ゲージの区切り（束）
  // 枠 四百二十九：まだ始めていない順番待ちは見込みに入れない。表の終わり＝今の仕事の見込みの終わりだけ。過ぎても刻を5分ずつ延ばさない（パネルは「見込みを過ぎた N分」を出す）。
  const omEnd = curEnd, omOver = omEnd > 0 && omEnd < now;
  const fl = Math.ceil(now / 300) * 300;
  const omote = {
    endAt: omEnd ? hm(omEnd) : '', endSec: omEnd, over: omOver, startSec: J.base ? J.base.start : 0, mikomiAt: curEnd > 0 ? J.base.mkAt : 0, seg: SEG.o,
    // 枠 993 二：済んだ枠（段が 0・state.json の jobDone に名札の字）の間は、名札をその字に（'待機中' は空＝panel-core.js の jobTitle が「待機中」）。J.job（束・見込みの元）は替えない。戻し方：endat.js.bak-20261223-w993c
    cur: { job: (J.left === 0 && typeof d.jobDone === 'string' && d.jobDone) ? (d.jobDone === '待機中' ? '' : d.jobDone) : J.job, left: J.left, all: J.all, steps0: J.base ? J.base.steps0 : 0, addSteps: extra, mikomi: J.base ? J.base.mikomi0 : 0, mk: curEnd > 0 ? J.base.mk : 0, mikomiAt: curEnd > 0 ? J.base.mkAt : 0, stepMin: r1(stepMin), endAt: curEnd ? hm(curEnd) : '', endSec: curEnd },
    wait: Object.assign({ n: waitN, signals: sig, frameMin: r1(frameMin), frameN: O.frameN }, DEP ? { dep: { frame: DEP.n, endAt: hm(DEP.end), endSec: DEP.end, after: DEP.after, src: DEP.src, late: DEP.late } } : {}),
    ratio: { v: Math.round(R.r * 100) / 100, n: R.n },
    src: (J.base ? ('今の仕事 残り' + J.left + '段（始まり ' + hm(J.base.start) + (curEnd > 0 ? (reb ? '・見込みを ' + hm(J.base.mkAt) + ' に ' + J.base.mk + '分へ書き替え' : '・見込み ' + J.base.mk + '分（' + hm(J.base.mkAt) + ' に書いた）') : '・見込み 未記入（終わりは出さない）') + (extra ? '・段+' + extra + '×' + r1(stepMin) + '分' : '') + '）') : '今の仕事なし') +
      (DEP ? '・枠 ' + DEP.n + ' の札を待つ段' + (DEP.end > 0 ? '：相手の終わり ' + hm(DEP.end) + '（' + DEP.src + (DEP.late ? '・相手の見込みを過ぎている（刻は延ばさない）' : '') + '）＋後の ' + DEP.after + '段' : '：相手の見込み不明で足していない') : '') +
      '・順番待ち ' + waitN + '件はまだ始めていないので見込みに入れない（参考：一件 ' + r1(frameMin) + '分＝直近24時間の' + (O.frameN ? O.frameN + '枠の中央値' : '実測なし・仮に30分') + (sig ? '・合図' + sig + '件は数えない' : '') + '）・見込みと実測の比 ' + (Math.round(R.r * 100) / 100) + '（直近24時間 ' + R.n + '組・参考：今の仕事の終わりには掛けない）' + (omOver ? '・今の仕事の見込みを過ぎている（刻は延ばさない）' : '')
  };
  // 裏方
  const S = subsNow(now), C = cloudNow(now), sMin = S.min > 0 ? S.min : 15, ends = [];
  S.run.forEach(t => ends.push(t + Math.round(sMin * 60)));
  const cUnk = C.run.filter(x => !(x.min > 0));   // v213（枠 八十四）：その流れの記録が30日に一本も無い雲は「見込み不明」（他の流れの値を借りない）
  C.run.forEach(x => { if (x.min > 0) { ends.push(x.at + Math.round(x.min * 60)); } });
  let uEnd = (ends.length && !cUnk.length) ? Math.max.apply(null, ends) : 0, uOver = false;   // 見込み不明の雲が一本でも走っていれば、裏方の終わりの刻は出さない
  if (uEnd > 0 && uEnd < now) { uEnd = fl; uOver = true; }
  const cw = C.run.map(x => x.name + ' ' + (x.min > 0 ? r1(x.min) + '分＝直近' + (x.days === 1 ? '24時間' : x.days + '日') + ' ' + x.n + '本の中央値' : '見込み不明（この流れの記録が30日に無い）'));
  const ura = {
    endAt: uEnd ? hm(uEnd) : '', endSec: uEnd, over: uOver, unknown: cUnk.length, seg: SEG.u,
    sub: { n: S.run.length, min: r1(sMin), done: S.n }, cloud: { n: C.run.length, min: r1(C.min > 0 ? C.min : 0), done: C.n, unknown: cUnk.length, flows: C.run.map(x => ({ name: x.name, min: r1(x.min), n: x.n, days: x.days })) },
    src: '下請け ' + S.run.length + '本（1本 ' + r1(sMin) + '分＝直近24時間' + (S.n ? ' ' + S.n + '本の中央値' : 'の実測なし・仮に15分') + '）・雲 ' + C.run.length + '本' + (cw.length ? '（流れごと：' + cw.join('、') + '）' : '') + (cUnk.length ? '・見込み不明の雲があるので終わりの刻は出さない' : '') + (uOver ? '・見込みを過ぎて動いているので今から5分刻みで延ばした' : '')
  };
  // 全部（v205・本人の枠 五十六）：表と裏方を合わせる。終わり＝遅い方・区切り＝両方の区切りの和
  const QE = queueEst(wl.filter(x => !/^橋（合図/.test(String((x && x.head) || '')))), qBase = Math.max(omEnd, uEnd);   // 枠 810：順番待ちを足した全部の終わり（今の仕事の終わりが出ている時だけ）
  let fEnd = (qBase > 0 && QE.min > 0) ? qBase + Math.round(QE.min * 60) : (qBase > 0 && !QE.n ? qBase : 0);
  let fQueue = { n: QE.n, min: r1(QE.min), k: QE.k, done: QE.done, kinds: QE.kinds };
  let fSrc = QE.n ? ('順番待ち ' + QE.n + '件を一件ずつ足して 計' + Math.round(QE.min) + '分（種類ごとの直近の平均' + (QE.k !== 1 ? '×合計の当たりの比 ' + QE.k : '') + '・' + Object.keys(QE.kinds).map(k2 => k2 + QE.kinds[k2]).join('・') + '）') : '順番待ちなし';
  // 枠 1222：foot.allList が在れば台ごとに足す（今の仕事が在るのに見込みが無い間は、今まで通り出さない＝「終了予定 未記入」の赤を変えない）
  if (Array.isArray(F.allList)) { const jobOn = J.left > 0; if (!jobOn || omEnd > 0) { const FB = fullByDai(d, F, omEnd, uEnd, fl, jobOn && omEnd > 0); fEnd = FB.end; fQueue = FB.queue; fSrc = FB.src; } else { fEnd = 0; fSrc = '今の仕事の見込みが無いので全部の終わりは出さない'; } }
  const aEnd = Math.max(omEnd, uEnd), all = {
    fullEndAt: fEnd ? hm(fEnd) : '', fullEndSec: fEnd, queue: fQueue,
    fullSrc: fSrc,
    endAt: aEnd ? hm(aEnd) : '', endSec: aEnd, over: aEnd > 0 && ((aEnd === omEnd && omOver) || (aEnd === uEnd && uOver)), unknown: (!aEnd && cUnk.length) ? cUnk.length : 0,
    seg: { done: SEG.o.done + SEG.u.done, total: SEG.o.total + SEG.u.total, run: SEG.o.run + SEG.u.run },
    src: '表の仕事 ' + (omote.endAt || 'なし') + '・裏方 ' + (ura.endAt || (cUnk.length ? '見込み不明' : 'なし')) + ' の遅い方'
  };
  return { omote, ura, all };
}
module.exports = { compute, nums, med, liveEnd };
if (require.main === module) {
  let d = {}; try { d = JSON.parse(rd(process.argv[2])); } catch (e) { }
  process.stdout.write(JSON.stringify(compute(d), null, 1) + NL);
}
