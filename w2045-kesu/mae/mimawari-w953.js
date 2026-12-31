// mimawari-w953.js — 待機中の見回り（2026-12-22・枠 953・棚 #97）。
//   本人の形（棚 #97）：窓が待機中の時だけ 1 時間ごとに様子の記録を読み、異変（パネルの red）に出るべき物が出ていない所（ずれ）を探して直す。05:30 の再起動の後も、会話が切れた後も続く。
//   枠 953 の足し：済んだのに残っている異変も見つける。台本だけで見つけられる物は台本で見て、Claude（窓）を起こすのはずれが見つかった時だけ。
//   比べて決めた事（枠 953 の 3）：
//     甲＝毎時 Claude を起こして記録を読ませる（/loop の形）：一回ごとに窓の手番が一つ要る（使用量を食う）。会話が切れると止まる。
//     乙＝台本が毎時読んで決まった形のずれを数え、ずれがあった時だけ受信箱へ一行（窓が起きて直す）：ずれの無い回の使用量は 0。予定表で回すので会話が切れても再起動の後も続く。
//     → 乙を取った。ずれの形は下の C1〜C4。形に無いずれは拾えない（その分は窓が起きた時に形を足す）。
//   走らせ方：予定表 ClaudeMimawari-w953 が 10 分おきに呼ぶ（run-hidden.vbs で包む）。毎回するのは「今の異変を控える」だけ（state.json を読むだけ・軽い）。
//     見回りそのもの（C1〜C4）は、前の見回りから 55 分たっている時（再起動の帯は見送る）。受信箱へ一行入れて起こすのは門が開いている時だけ（枠 983・案乙）。
//   門（全部）：再起動の帯（05:25〜06:15）でない／窓が待機（watch-state.txt の頭が done: か idle:・busy.txt の合図が閉じている）／
//     枠が待っていない（受信箱に [ ] の橋・急ぎ・枠の行が無い・全部の枠の段の台帳に、雲待ちと決め待ちを除いた残りが無い）。
//   ずれの形：
//     C1 起こし役の空回り：idle-wake.log に同じ字（数字を除く）の「起こす」が見回りの間に 10 回以上あるのに、その間の異変に空回り・起こしの字が無い
//     C2 再起動の見送り：reboot.log に今日（直近 24 時間）の定時の見送り・打ち止めがあり、同じ回が落ちていないのに、異変に再起動の字が無い
//     C3 済んだ枠の異変が残る：今の異変の字に「枠 N」があり、枠 N の段が全部済んでいる（job-steps/done/ にあり、開いた枠に無い）のに 30 分を越えて残る
//     C4 雲待ちが無いのに「雲待ちの番号が拾えない」が残る：kumo-wait.txt が無い（待ちが閉じた）のに 30 分を越えて残る（棚 #102 の形）
//   出す物：mimawari-w953.jsonl（一回一行・門・各形の数・ずれ・使った時間）／mimawari-w953-last.md（最後の見回りの読める字）／mimawari-w953.log（見送りと起こし）／
//     mimawari-w953-state.json（前の見回り・知らせたずれ・起こした刻）／mimawari-w953-redseen.json（10 分おきに控えた異変の字・6 時間）／
//     mimawari-red.json（今のずれのうち「出ていない」物：{at, items:[{k:'mimawari', hand:true, t}]}。panel-view.js の redThree が読めば異変に出る・読ませる直しは窓が決める）／
//     mimawari-w953-done-cache.json（job-steps/done の各ファイルから拾った済んだ枠の番号の控え：{files:{名前:{m,s,ids}}, complete}・枠 983）
//   起こし方：新しいずれ（同じずれは 24 時間に一度・一日に 3 回まで）がある時だけ、受信箱（inbox.txt）へ『[ ] 刻  見回り（枠 953）：…』を一行（idle-wake.js と同じ道）。
//   しない事：今ある台本・記録を書き替えない（受信箱へ一行足すのだけ）。知らせ（ntfy）は送らない。git はしない。秘密は書かない。
//   作り値（作法14）：MW_HOME（~/.claude の代わり）・MW_REPO（state.json のある所）・MW_NOW（epoch 秒）・MW_FORCE（55 分の間と門を飛ばす）・
//     MW_NOWAKE（受信箱へ書かず MW_HOME/mimawari-fake-wake.tsv へ）・MW_COUNT（全部の枠の数え JSON を渡す・job-sync を呼ばない）・MW_NOBAND（帯を見ない）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const T0 = Date.now(), CPU0 = process.cpuUsage();
const HOME = process.env.MW_HOME || path.join(os.homedir(), '.claude');
const REPO = process.env.MW_REPO || 'C:/Users/kokoa/Desktop/mahjong/koushu-handan';
const NOW = Number(process.env.MW_NOW) || Math.floor(Date.now() / 1000);
const FORCE = !!process.env.MW_FORCE;
const NL = '\n', TAB = '\t';
const P = f => path.join(HOME, f);
const rd = f => { try { return fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
const rj = (f, d) => { try { return JSON.parse(rd(f)); } catch (e) { return d; } };
const z2 = n => String(n).padStart(2, '0');
const stamp = t => { const d = new Date(t * 1000); return d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate()) + ' ' + z2(d.getHours()) + ':' + z2(d.getMinutes()) + ':' + z2(d.getSeconds()); };
const parseTs = s => { const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(String(s || '')); return m ? Math.floor(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() / 1000) : 0; };
const norm = t => String(t || '').replace(/[0-9]+/g, '#');
const one = s => String(s || '').replace(/[\r\n\t]+/g, ' ').trim();
const log = m => { try { fs.appendFileSync(P('mimawari-w953.log'), stamp(NOW) + '  ' + m + NL); } catch (e) { } };
const tailOf = (f, bytes) => { try { const fd = fs.openSync(f, 'r'), st = fs.fstatSync(fd), n = Math.min(bytes, st.size), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, st.size - n); fs.closeSync(fd); return b.toString('utf8'); } catch (e) { return ''; } };
const DUE = 3300, KEEP_SEEN = 6 * 3600, SPIN_MIN = 10, STALE = 1800, WAKE_MAX = 3;

// ---- 毎回：今の異変（state.json の panelView.red）を控える ----
function nowRed() {
  const sj = rj(path.join(REPO, 'state.json'), null), pv = sj && sj.panelView;
  if (!pv || !Array.isArray(pv.red)) { return { ok: false, red: [], at: 0 }; }
  return { ok: true, red: pv.red.map(x => ({ k: String((x && x.k) || ''), t: one(typeof x === 'string' ? x : (x && x.t)) })), at: Number(pv.at) || 0 };
}
function sampleRed() {
  const f = P('mimawari-w953-redseen.json'), S = rj(f, {}), r = nowRed();
  const H = rj(P('ihen-hold.json'), {});   // 異変の十分の待ち（panel-view.js の holdRed）が控えた始まりの刻。同じ鍵の形（種類|数字を # にした字）なので、初めて見た異変の始まりに使う
  if (r.ok) { r.red.forEach(x => { const k = x.k + '|' + norm(x.t); const h = S[k] || { first: Math.min(NOW, Number(H[k] && H[k].at) || NOW), k: x.k }; h.last = NOW; h.t = x.t; S[k] = h; }); }
  Object.keys(S).forEach(k => { if (NOW - S[k].last > KEEP_SEEN) { delete S[k]; } });
  try { fs.writeFileSync(f, JSON.stringify(S)); } catch (e) { }
  return { S, r };
}
// 見回りの間（from〜今）に、字が re に当たる異変が出ていたか
const seenIn = (S, re, from) => Object.keys(S).map(k => S[k]).filter(h => h.last >= from - 600 && re.test(h.t));

// ---- 門 ----
// 枠 983：一回の長さ（12-23 の本物の回で 104.7 秒・166.9 秒）の内訳を jsonl の tm 欄へ（countAll の数と合計・boot の powershell・門）
//   枠 983（裏取り 2 回目）：12-23 の jsonl:5 は 10630ms のうち 8580ms が tm の外だったので、測る所を広げた（sample・c1・c2・c3c4・write）。
//   rest＝ms から tm の合計（countN を除く）を引いた残り。node0＝この台本の一行目に着くまでの node の立ち上がり（ms の外）。
const TM = { node0: Math.round(process.uptime() * 1000), gate: 0, count: 0, countN: 0, countInGate: 0, sample: 0, c1: 0, c2: 0, c3c4: 0, write: 0, clear: 0, boot: 0, rest: 0, doneRead: 0, doneSkip: 0, c3Unsure: 0 };
const DONE_READ_MAX = 40;
const tmr = (k, fn) => { const t0 = Date.now(); try { return fn(); } finally { TM[k] += Date.now() - t0; } };
function countAll() {
  const t0 = Date.now(); try { return countAll0(); } finally { TM.count += Date.now() - t0; TM.countN++; }
}
function countAll0() {
  if (process.env.MW_COUNT) { try { return JSON.parse(process.env.MW_COUNT); } catch (e) { return null; } }
  try {
    const env = Object.assign({}, process.env); if (process.env.MW_HOME && !process.env.JS_ROOT) { env.JS_ROOT = HOME; }
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'job-sync.js'), 'count', '--all'], { encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL', windowsHide: true, env: env });
    return r.status === 0 ? JSON.parse(String(r.stdout || '').trim().split(/\r?\n/).pop()) : null;
  } catch (e) { return null; }
}
function gate() {
  const t0 = Date.now(), c0 = TM.count; try { return gate0(); } finally { TM.gate += Date.now() - t0; TM.countInGate += TM.count - c0; }
}
function gate0() {
  // 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した（前は 05:25〜06:15 に見回りを見送った）
  const ws = (rd(P('watch-state.txt')).split(/\r?\n/)[0] || '').trim();
  if (!/^(done|idle):/.test(ws)) { return '窓が待機でない（watch-state：' + (ws.slice(0, 30) || '無い') + '）'; }
  const b = rj(P('busy.txt'), {});
  if (['UserPromptSubmit', 'PreToolUse', 'PostToolUse'].indexOf(String(b.ev || '')) >= 0 && NOW - (Number(b.evAt) || 0) < 1800) { return '手番が開いている（' + b.ev + '）'; }
  const ib = tailOf(P('inbox.txt'), 400000).split(/\r?\n/).filter(l => /^\[ \] /.test(l) && /橋（合図|急ぎ|【|枠[ ]*[0-9]/.test(l) && !/見回り（枠 953）/.test(l));
  if (ib.length) { return '枠が待っている（受信箱の [ ] ' + ib.length + ' 行）'; }
  const c = countAll();
  if (!c || typeof c.open !== 'number') { return '全部の枠が数えられない（待っていると見る）'; }
  const work = (c.frames || []).filter(f => (Number(f.open) || 0) - (Number(f.kumo) || 0) - (Number(f.kime) || 0) > 0);
  if (work.length) { return '枠が待っている（段の残りがある枠 ' + work.length + ' 本：' + String(work[0].name || '').slice(0, 24) + '）'; }
  return '';
}

// ---- ずれの形 ----
function c1Spin(S, from) {
  const g = {};
  rd(P('idle-wake.log')).split(/\r?\n/).forEach(l => {
    const at = parseTs(l); if (!at || at < from || at > NOW + 60) { return; }
    const t = one(l.slice(19)); if (!/起こす/.test(t) || /起こさない/.test(t)) { return; }
    // 枠 983：「列の次を起こす：受信箱へ一行（3→2 本…）」は列が進んでいる印なので、数字を伏せずに数える（同じ数のままの繰り返しだけを空回りに数える）
    const k = /列の次/.test(t) ? t : norm(t); const x = g[k] || (g[k] = { n: 0, first: at, last: at, t: t }); x.n++; x.last = at;
  });
  const top = Object.keys(g).map(k => g[k]).sort((a, b) => b.n - a.n)[0];
  if (!top || top.n < SPIN_MIN) { return { n: top ? top.n : 0, hit: null }; }
  const red = seenIn(S, /空回り|起こしても進まない|起こし役|起こし/, top.first);
  const r = { n: top.n, from: stamp(top.first).slice(5, 16), to: stamp(top.last).slice(11, 16), t: top.t.slice(0, 60), inRed: red.length };
  if (!red.length) { r.hit = { key: 'C1|' + norm(top.t).slice(0, 40) + '|' + stamp(top.first).slice(0, 10), kind: '出ていない', t: '起こし役の空回り：' + r.from + '〜' + r.to + ' に同じ起こしが ' + top.n + ' 回（' + r.t + '）が異変に出ていない' }; }
  return r;
}
// 枠 968（2026-12-22）：見送った回より後に再起動が通った（reboot.log に shutdown /r の行がある）なら、その見送りはもう異変にしない。
//   前は 24 時間たつまで「落ちていない」と数え、翌朝の再起動が通っても異変が残った。
function rebootSlots() {
  const slots = {}; let lastDown = 0;
  rd(P('reboot.log')).split(/\r?\n/).forEach(l => {
    const at = parseTs(l); if (!at || at > NOW + 60) { return; }
    if (/shutdown \/r/.test(l) && at > lastDown) { lastDown = at; }
    if (NOW - at > 86400) { return; }
    const m = /枠 ([0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2})/.exec(l); if (!m) { return; }
    const s = slots[m[1]] || (slots[m[1]] = { skip: 0, stop: false, down: false, first: at, why: '' });
    if (/見送り [0-9]+\//.test(l)) { s.skip++; s.why = s.why || one(l.slice(19)).slice(0, 80); }
    if (/打ち止め/.test(l)) { s.stop = true; }
    if (/落とす|落とし済み|shutdown/.test(l)) { s.down = true; }
  });
  const bad = Object.keys(slots).filter(k => (slots[k].skip || slots[k].stop) && !slots[k].down && !(lastDown > slots[k].first));
  return { slots, bad, lastDown };
}
// 毎回（10 分おき）：見送りの異変（mimawari-red.json の「定時の再起動の見送り」）が出ているのに、もう見送りが残っていなければ消す
function clearRebootRed() {
  const f = P('mimawari-red.json'), M = rj(f, null);
  if (!M || !Array.isArray(M.items) || !M.items.some(x => /定時の再起動の見送り/.test(String((x && x.t) || '')))) { return; }
  const rs = rebootSlots(); if (rs.bad.length) { return; }
  M.items = M.items.filter(x => !/定時の再起動の見送り/.test(String((x && x.t) || '')));
  try { fs.writeFileSync(f, JSON.stringify(M)); log('見送りの異変を消した（再起動が通った・' + (rs.lastDown ? stamp(rs.lastDown).slice(5, 16) : '見送りが24時間より前') + '）'); } catch (e) { }
}
function c2Reboot(S) {
  const { slots, bad } = rebootSlots();
  if (!bad.length) { return { slots: Object.keys(slots).length, hit: null }; }
  const k = bad[bad.length - 1], s = slots[k], red = seenIn(S, /再起動/, s.first);
  const r = { slot: k, skip: s.skip, stop: s.stop, inRed: red.length };
  if (!red.length) { r.hit = { key: 'C2|' + k, kind: '出ていない', t: '定時の再起動の見送り：' + k + ' 時の回を ' + s.skip + ' 回見送り' + (s.stop ? '・打ち止めで落ちていない' : '') + '（' + s.why.slice(0, 40) + '）が異変に出ていない' }; }
  return r;
}
function doneFrames() {
  // 枠 983（裏取り 3 回目）：12-23 17:41 の本物の回は c3c4 が 310134ms（予定表の打ち切り 5 分を越えた）。job-steps/done の 461 本を毎回全部読んでいた。
  //   手元で測ると stat は 40 本で 4ms、読むのは一本 7KB で 2474ms（開くたびに待つ）。読んだ答え（枠の番号）を名前・mtime・大きさで控え、変わった物だけ読み直す。
  //   見張る物（済んだ枠の番号の集め方）は変えない。控え：mimawari-w953-done-cache.json
  //   枠 983（裏取り 4 回目）：読み直しは新しい物（mtime の新しい順）から。控えが出来上がるまでの間も、新しく済んだ枠（C3 で問う枠はたいてい直近の枠）を先に拾う。
  //   控えの形：{ files: { 名前: { m, s, ids } }, complete: 全部読めたか }。complete でない間は、C3 で問う異変が無い回も読み進める（doneCacheComplete）。
  const d = {}, cf = P('mimawari-w953-done-cache.json'), J0 = rj(cf, {}), C0 = (J0 && J0.files) || {}, C1 = {}; let reread = 0, skip = 0;
  const save = done => { try { fs.writeFileSync(cf, JSON.stringify({ files: done ? C1 : Object.assign({}, C0, C1), complete: !!done && skip === 0 })); } catch (e) { } };
  try {
    const L = []; fs.readdirSync(P('job-steps/done')).forEach(f => { try { const s = fs.statSync(P('job-steps/done/' + f)); L.push({ f: f, s: s }); } catch (e) { } });
    L.sort((a, b) => b.s.mtimeMs - a.s.mtimeMs || (a.f < b.f ? 1 : -1));
    L.forEach(({ f, s }) => {
      const c = C0[f]; let ids;
      if (c && c.m === s.mtimeMs && c.s === s.size) { ids = c.ids || []; }
      else if (reread >= DONE_READ_MAX) { skip++; return; }   // 一回に読み直すのは DONE_READ_MAX 本まで（初めの控え作りで打ち切り 5 分に掛からないように・残りは次の回）。読まなかった物は「済み」に数えない（C3 が出ないだけで、誤って出る事は無い）
      else { ids = []; const t = rd(P('job-steps/done/' + f)); let m; const re = /^(?:仕事:[^0-9]*|\[x\] )([0-9]{3,4})/mg; while ((m = re.exec(t))) { ids.push(m[1]); } reread++; if (reread % 20 === 0) { C1[f] = { m: s.mtimeMs, s: s.size, ids: ids }; save(false); } }   // 途中で打ち切られても読んだ分は残す
      C1[f] = { m: s.mtimeMs, s: s.size, ids: ids }; ids.forEach(x => { d[x] = 1; });
    });
  } catch (e) { }
  if (reread || skip || !J0.complete || Object.keys(C0).length !== Object.keys(C1).length) { save(true); }
  TM.doneRead = reread; TM.doneSkip = skip;
  return { d: d, complete: skip === 0 };
}
const doneCacheComplete = () => !!rj(P('mimawari-w953-done-cache.json'), {}).complete;
function c3c4Stale(S, r, cnt) {
  // 枠 983：済んだ枠の番号は、30 分を越えて残る「枠 N」の異変がある時だけ集める（無ければ読まない）。
  //   全部の枠が数えられない（cnt が null）回は、開いた枠が分からないので C3 を見送る（C4 は見る）。
  const out = [], open = {};
  const needC3 = !!cnt && (r.red || []).some(x => { const h = S[x.k + '|' + norm(x.t)]; return h && NOW - h.first >= STALE && /枠[ ]*[0-9]{3,4}/.test(x.t) && !/雲待ちの番号が拾えない/.test(x.t); });
  //   控えが未完の間は、C3 で問う異変が無い回も読み進めて、控えを早く仕上げる（次に問う回に抜けが残らないように）。
  const df = (needC3 || !doneCacheComplete()) ? doneFrames() : { d: {}, complete: true }, done = needC3 ? df.d : {};
  ((cnt && cnt.frames) || []).forEach(f => { const m = /枠[ ]*([0-9]{3,4})/.exec(String(f.name || '')); if (m && (Number(f.open) || 0) > 0) { open[m[1]] = 1; } });
  const kumo = fs.existsSync(P('kumo-wait.txt')) && /state=(waiting|ack)/.test(rd(P('kumo-wait.txt')));
  (r.red || []).forEach(x => {
    const h = S[x.k + '|' + norm(x.t)], age = h ? NOW - h.first : 0;
    if (age < STALE) { return; }
    if (/雲待ちの番号が拾えない/.test(x.t) && !kumo) { out.push({ key: 'C4|' + norm(x.t).slice(0, 50), kind: '残っている', t: '雲待ちが閉じているのに残る異変（' + Math.round(age / 60) + '分）：' + x.t.slice(0, 60) }); return; }
    const m = /枠[ ]*([0-9]{3,4})/.exec(x.t);
    if (needC3 && m && !done[m[1]] && !df.complete) { TM.c3Unsure++; }   // 控えが未完で済みかが分からなかった数（次の回で見直す・jsonl の tm に出る）
    if (needC3 && m && done[m[1]] && !open[m[1]]) { out.push({ key: 'C3|' + norm(x.t).slice(0, 50), kind: '残っている', t: '済んだ枠 ' + m[1] + ' の異変が残る（' + Math.round(age / 60) + '分）：' + x.t.slice(0, 60) }); }
  });
  return out;
}

// ---- 起こし（受信箱へ一行・作り値なら受け箱へ） ----
function wakeLine(items, rep, wakes) {
  const line = '[ ] ' + stamp(NOW) + '  見回り（枠 953）：異変のずれ ' + items.length + ' 件（' + items[0].t.slice(0, 70) + '）。詳しくは ~/.claude/mimawari-w953-last.md。直すのは「異変に出るべき物が出ていない」「済んだのに残る」所だけ（頼まれていない所は変えない）';
  let woke = '';
  try {
    if (process.env.MW_NOWAKE) { fs.appendFileSync(P('mimawari-fake-wake.tsv'), stamp(NOW) + TAB + line + NL); woke = '作り値の受け箱へ'; }
    else { fs.appendFileSync(P('inbox.txt'), line + NL); woke = '受信箱へ一行'; }
    items.forEach(f => { rep[f.key] = NOW; }); wakes.push(NOW);
  } catch (e) { woke = '書けなかった：' + String(e.message).slice(0, 40); }
  return woke;
}

// ---- 本体 ----
function main() {
  const { S, r } = tmr('sample', () => { const x = sampleRed(); clearRebootRed(); return x; });
  const st =rj(P('mimawari-w953-state.json'), {}), last = Number(st.lastCheck) || 0;
  // 枠 983：門が閉じていて起こさなかったずれ（st.pending）は 24 時間で捨てる
  const pend = st.pending || {}; Object.keys(pend).forEach(k => { if (NOW - (Number(pend[k].at) || 0) > 86400) { delete pend[k]; } });
  const lastOpen = Number(st.lastOpen) || 0;   // 前に門が開いて見た回（FORCE を含む）
  let why;
  if (!FORCE && NOW - last < DUE) {
    // 枠 983：55 分の間でも、控えたずれがあるか、前の見回りの後に門が開いて見た回がまだ無ければ、10 分おきに門を見る。
    //   開いていれば、その回に C1〜C4 を見直して起こす（55 分を待たない・jsonl にも一行）。
    if (!Object.keys(pend).length && lastOpen >= last) { return; }
    why = gate(); if (why) { return; }
  } else { why = FORCE ? '' : gate(); }
  // 枠 983（棚 #97・案乙）：見つける所（C1〜C4・mimawari-red.json・jsonl）は門の外でも 55 分ごとに回す（台本だけ・Claude 0）。
  //   見送るのは再起動の帯だけ。受信箱へ一行入れて窓を起こすのは、今の門が開いた時だけ（本人の「待機中だけ」は起こす所に掛ける）。
  if (why && /^再起動の帯/.test(why)) { if (st.lastSkip !== why.replace(/[0-9]+/g, '#')) { log('見送り：' + why); st.lastSkip = why.replace(/[0-9]+/g, '#'); try { fs.writeFileSync(P('mimawari-w953-state.json'), JSON.stringify(st)); } catch (e) { } } return; }
  // 枠 983：C1 の見る間は「前に門が開いて見た回」から（門の外の回で lastCheck が進んでも縮めない・上限 3 時間）
  const from = Math.max(NOW - 3 * 3600, lastOpen ? lastOpen - 300 : NOW - 3 * 3600);
  const cnt = countAll();
  const c1 = tmr('c1', () => c1Spin(S, from)), c2 = tmr('c2', () => c2Reboot(S)), stale = tmr('c3c4', () => r.ok ? c3c4Stale(S, r, cnt) : []);
  const found = [c1.hit, c2.hit].filter(Boolean).concat(stale);
  const rep = st.reported || {}; Object.keys(rep).forEach(k => { if (NOW - rep[k] > 86400) { delete rep[k]; } });
  const fk = {}; found.forEach(f => { fk[f.key] = 1; });
  const fresh = found.concat(Object.keys(pend).filter(k => !fk[k]).map(k => pend[k])).filter(f => !rep[f.key]);
  const wakes = (st.wakes || []).filter(t => NOW - t < 86400);
  let woke = '';
  if (fresh.length && why) { woke = '門が閉じていて起こさない（' + why.slice(0, 60) + '）'; fresh.forEach(f => { pend[f.key] = { key: f.key, kind: f.kind, t: f.t, at: (pend[f.key] && pend[f.key].at) || NOW }; }); }
  else if (fresh.length && wakes.length < WAKE_MAX) { woke = wakeLine(fresh, rep, wakes); if (/^(受信箱|作り値)/.test(woke)) { fresh.forEach(f => { delete pend[f.key]; }); } }
  else if (fresh.length) { woke = '一日の起こしの上限（' + WAKE_MAX + '回）で起こさない'; }
  const miss = found.filter(f => f.kind === '出ていない');
  tmr('write', () => { try { fs.writeFileSync(P('mimawari-red.json'), JSON.stringify({ at: NOW, items: miss.map(f => ({ k: 'mimawari', hand: true, t: '見回り：' + f.t.slice(0, 80) })) })); } catch (e) { } });
  // 再起動・会話の切れ目の証（この回がその後に走ったか）
  //   枠 983：/clear を打つ所は inbox-watch.ps1 に三つ（12-23 夕方の行で :2142 重さ・:2908 綴りの太り・:3020 一枠済んだ後。別の手が触っていて行はずれる）。clearAt を書くのは一枠済んだ後の道だけ（clear-done.txt・消えない）。
  //   三つとも inbox-watch.log に「/clear を打った」と書くが、記録は詰められて消える（12-23 16 時の時点で頭が 09:55）。両方を見て新しい方を取る。
  const tc = Date.now();
  const ca = /clearAt=([0-9]+)/.exec(rd(P('clear-done.txt'))), caAt = ca ? Number(ca[1]) : 0;
  const lgAt = parseTs((tailOf(P('inbox-watch.log'), 300000).split(/\r?\n/).filter(l => /\/clear を打った/.test(l)).pop() || '').replace(/^\uFEFF/, '').slice(0, 19));
  const lastClear = Math.max(caAt, lgAt) ? stamp(Math.max(caAt, lgAt)) + (caAt >= lgAt ? '' : '（inbox-watch.log）') : '';
  TM.clear = Date.now() - tc;
  const tb = Date.now();
  let boot = ''; if (!process.env.MW_HOME) { try { boot = String(cp.spawnSync('powershell.exe', ['-NoProfile', '-Command', '(Get-CimInstance Win32_OperatingSystem).LastBootUpTime.ToString("yyyy-MM-dd HH:mm:ss")'], { encoding: 'utf8', timeout: 20000, windowsHide: true }).stdout || '').trim(); } catch (e) { } }
  TM.boot = Date.now() - tb;
  TM.rest = (Date.now() - T0) - ['gate', 'count', 'sample', 'c1', 'c2', 'c3c4', 'write', 'clear', 'boot'].reduce((a, k) => a + TM[k], 0) + TM.countInGate;   // gate の中の count（countInGate）は gate と count の両方に入るので一度足し戻す
  const cpu = process.cpuUsage(CPU0);
  const rec = { at: NOW, atStr: stamp(NOW), force: FORCE, gate: why, boot: boot, lastClear: lastClear, from: stamp(from), redOk: r.ok, redNow: r.red.length, c1: { n: c1.n, from: c1.from, inRed: c1.inRed }, c2: { slot: c2.slot || '', skip: c2.skip || 0, inRed: c2.inRed }, stale: stale.length, found: found.map(f => f.kind + '：' + f.t.slice(0, 90)), fresh: fresh.length, woke: woke, ms: Date.now() - T0, tm: TM, cpuMs: Math.round((cpu.user + cpu.system) / 1000), claude: woke === '受信箱へ一行' ? '窓を起こした（使用量は窓の一手番分）' : '0（台本だけ・Claude を起こしていない）' };
  // 枠 983（裏取り 3 回目）：jsonl へ足せなかった回は log に書き、lastCheck・lastOpen を進めない（次の 10 分おきの回で見直す）
  let jlOk = true; try { fs.appendFileSync(P('mimawari-w953.jsonl'), JSON.stringify(rec) + NL); } catch (e) { jlOk = false; log('jsonl へ足せなかった：' + String(e && e.message || e).slice(0, 80) + '（lastCheck は進めない）'); }
  const md = ['# 見回り（枠 953）の最後の回', '', '刻：' + rec.atStr + '（見た間：' + rec.from + '〜）' + (FORCE ? '・作り値で門を飛ばした' : (why ? '・門は閉じている（' + why + '）：見つけるだけで起こさない' : '・門は開いている')),'前の起動：' + (boot || '（測らない）') + '／前の会話の切れ目（/clear）：' + (lastClear || '記録に無い'), '',
    '## ずれ（' + found.length + ' 件・新しい物 ' + fresh.length + ' 件）', ''].concat(found.length ? found.map(f => '- ' + f.kind + '：' + f.t) : ['- 無し']).concat(['',
    '## 各形', '', '- C1 起こし役の空回り：同じ起こしの最多 ' + c1.n + ' 回' + (c1.from ? '（' + c1.from + '〜・その間の異変に起こしの字 ' + c1.inRed + ' 件）' : ''),
    '- C2 再起動の見送り：' + (c2.slot ? c2.slot + ' 時の回・見送り ' + c2.skip + ' 回・異変に再起動の字 ' + c2.inRed + ' 件' : '見送り無し'),
    '- C3・C4 済んだのに残る異変：' + stale.length + ' 件（今の異変 ' + r.red.length + ' 件' + (r.ok ? '' : '・state.json が読めない') + '）', '',
    '起こし：' + (woke || '起こしていない（新しいずれが無い）'), '使った分：' + rec.ms + 'ms・CPU ' + rec.cpuMs + 'ms・Claude ' + rec.claude, '']).join(NL);
  try { fs.writeFileSync(P('mimawari-w953-last.md'), md); } catch (e) { }
  if (jlOk) { if (!why) { st.lastOpen = NOW; } st.lastCheck = NOW; }
  st.reported = rep; st.wakes = wakes; st.pending = pend; delete st.lastSkip;
  try { fs.writeFileSync(P('mimawari-w953-state.json'), JSON.stringify(st)); } catch (e) { }
  if (woke) { log('ずれ ' + fresh.length + ' 件：' + woke + '（' + fresh.map(f => f.key).join(' / ').slice(0, 120) + '）'); }
}
// 枠 983（裏取り 3 回目）：例外は黙らせない。log に書き、mimawari-red.json に一行出し（パネルの異変に 3 時間出る）、終了の番号を 1 にする
try { main(); } catch (e) {
  const m = String(e && e.message || e).slice(0, 100);
  log('例外：' + m);
  // 枠 983（裏取り 4 回目）：前の回のずれは上書きせずに残し、例外の一行だけ足す（前の例外の行は差し替える）。
  //   at は今にするので、前の回のずれも今から 3 時間出る（パネルは at 一つで出す長さを決める）。
  try {
    const M0 = rj(P('mimawari-red.json'), {}), keep = (Array.isArray(M0.items) ? M0.items : []).filter(x => x && !/が例外で止まった/.test(String(x.t || '')));
    fs.writeFileSync(P('mimawari-red.json'), JSON.stringify({ at: NOW, items: keep.concat([{ k: 'mimawari', hand: true, t: '見回り：台本 mimawari-w953.js が例外で止まった（' + m.slice(0, 60) + '）' }]) }));
  } catch (e2) { }
  process.exitCode = 1;
}
