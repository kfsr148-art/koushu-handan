// tsumari-ban.js — 詰まり番（2026-12-09・橋の枠 564）。今まで本人が言うまで止まっていた形を、一か所で1分ごとに見て、人を待たずに決まった手を打つ。
//   呼ぶ所：jam-watch.ps1（予定表で毎分・番の Mutex を放した後に切り離して起こす）。一本だけ走る（tsumari-ban.lock）。
//   見る形（同じ事を二か所で見ない。四）：
//     ① 鈴だけで枠なし（bridge-ledger.js --none が書く bell-noframe.json）。鈴の字は指示として読まない（作法44 五）ので急ぎにはしない。
//        2分たったら「橋をもう一度読み直す」合図を受信箱へ一度だけ（センコが書くのが遅れただけの時を拾う）。読まれないまま6分で next（窓が手待ちの時）、9分で鳴らす。
//     ② 急ぎ（受信箱の [ ] の急ぎの行・frames-in の【型：急ぎ】の枠）が3分受けられない：受信箱へ「急ぎを先に」の一行（turn-mark.js が次の道具の後に窓へ見せる）。
//        6分：窓が手待ちなら next、動いていれば Esc（働き手が走っている間は Esc しない）。9分で鳴らす。
//     ③ 空回り：段（step-now.json）が10分進まず、セッション％（usage-ticks.tsv）が 5 以上増えた。パネルに赤、受信箱へ「段を割り直すか止める」の一行。
//        働き手が走っている間（job-steps.txt の「働き:」に「走」）・窓が手待ちの間・雲待ちの間は見ない（12-09 04:16 の誤報の元）。さらに10分で +5 増えたら鳴らす。
//        ＊budget-watch.js の空回り（15分・+0.6）はここへ寄せて止めた。
//     ④ 受領3分超：台帳の橋の行が「頭：橋（合図」のまま／受信箱の橋（合図・止めの行が [ ] のまま3分。受信箱へ催促の一行、6分で next（窓が手待ちの時）、手待ちのまま9分で鳴らす。
//        動いている窓には next も Esc も送らない（作法44 五：窓が仕事中なら手番は切らず済んでから）。
//     ⑤ 見張り・写しの止まり：557 の番（jam-watch・名札）が受け持つ。ここは jam-revive.log の「番が起こし直した」行を読んで、パネルの行に載せるだけ。
//   出す物：tsumari-now.json（panel-view.js の redThree が読む・5分より古ければ読まない）／tsumari-log.tsv（打った手を全部一行：刻・形・何を見て・何をして）／
//     tsumari-draft.txt（同じ形が一日に三度出たら、元を直す枠の下書き）／tsumari-state.json（形ごとの進み）。
//   鳴らす（三）：手を打っても戻らない時だけ、push-plan.ps1 の Send-PushNtfy（558 の関門：30分の間引き・一日の上限）へ、頭「🪟 オヌシが〈どこで何をする〉」で一通。
//   WMI：この台本は WMI を引かない。キーを送る時だけ既存の send-text.ps1・send-esc.ps1・input-stall.ps1 を別の走りで30秒まで呼ぶ（番の道＝jam-watch の Mutex の外）。
//   再起動の帯（05:25〜06:15（枠 892：再起動が 05:30 に移ったので合わせた・前は 02:55〜04:45））・使用量の止まりの間は、キーを送らず鳴らさない（受信箱の一行とパネルの行は出す）。
//   作り値：TB_HOME（~/.claude の代わりの皿）／TB_NOW（今の刻・epoch 秒）／TB_NOSEND（キーも知らせも送らず、TB_HOME の tsumari-fake-send.tsv に一行）／TB_NOBAND（帯を見ない）
//          TB_BUSY_SEND（作り値の時、キーを送ったら busy.txt をこう書き替える：'idle'＝手待ちのまま／'take'＝受けた事にする…は試しの台本が受け持つ）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const REAL = path.join(os.homedir(), '.claude');
const HOME = process.env.TB_HOME || REAL;
const NOW = Number(process.env.TB_NOW) || Math.floor(Date.now() / 1000);
const NOSEND = !!process.env.TB_NOSEND;
const NL = String.fromCharCode(10), TAB = String.fromCharCode(9);
const P = f => path.join(HOME, f);
const rd = f => { try { return fs.readFileSync(P(f), 'utf8').replace(/^﻿/, ''); } catch (e) { return ''; } };
const rj = (f, d) => { try { return JSON.parse(rd(f)); } catch (e) { return d; } };
const pad = n => String(n).padStart(2, '0');
const stamp = t => { const d = new Date(t * 1000); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
const hm = t => stamp(t).slice(11, 16);
// 枠 897（2026-12-18）：見張り（watch-notify）が空きメモリを自分で測ると、重い時（起動直後・Defender のスキャン中）に
//   Microsoft.VisualBasic の読み込みで 100秒を越えて固まった（12-18 06:01〜06:08・14:10）。測りはここ（node の os.freemem()・読み込み無し）で毎分して
//   free-mem.txt に「刻<TAB>MB」の一行で控え、見張りはそれを読むだけにする。書けなくても詰まり番は止めない。
try { if (!process.env.TB_HOME) { fs.writeFileSync(P('free-mem.txt'), NOW + TAB + Math.round(os.freemem() / 1048576) + NL); } } catch (e) { }
const parseTs = s => { const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(String(s || '')); return m ? Math.floor(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() / 1000) : 0; };
const tail = (f, bytes) => { try { const fd = fs.openSync(P(f), 'r'), st = fs.fstatSync(fd), n = Math.min(bytes, st.size), b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, st.size - n); fs.closeSync(fd); return b.toString('utf8').replace(/^﻿/, ''); } catch (e) { return ''; } };
const TAG = '詰まり番';

// ---- 一本だけ走る ----
const LOCK = P('tsumari-ban.lock');
try {
  const o = fs.existsSync(LOCK) ? fs.readFileSync(LOCK, 'utf8').split(NL) : [];
  const op = Number(o[0]) || 0, oa = Number(o[1]) || 0;
  let alive = false; if (op && op !== process.pid) { try { process.kill(op, 0); alive = true; } catch (e) { } }
  if (!process.env.TB_HOME && alive && NOW - oa < 150) { process.exit(0); }
  fs.writeFileSync(LOCK, process.pid + NL + NOW + NL);
} catch (e) { }
const unlock = () => { try { if (fs.readFileSync(LOCK, 'utf8').split(NL)[0] === String(process.pid)) { fs.unlinkSync(LOCK); } } catch (e) { } };

// ---- 記録 ----
function logRow(form, seen, did) {
  const clean = s => String(s || '').replace(/[\t\r\n]+/g, ' ').slice(0, 300);
  try { fs.appendFileSync(P('tsumari-log.tsv'), stamp(NOW) + TAB + form + TAB + clean(seen) + TAB + clean(did) + NL); } catch (e) { }
}
function inboxAdd(text) {
  const line = '[ ] ' + stamp(NOW) + '  ' + text;
  try { fs.appendFileSync(P('inbox.txt'), line + NL); } catch (e) { }
  return line;
}
function inboxLines() { return tail('inbox.txt', 400000).split(/\r?\n/); }
function lineState(lines, line) {   // 入れた行が今 [ ]（まだ）か [x]（読まれた）か、無いか
  if (!line) { return 'none'; }
  const body = line.slice(4);
  for (const l of lines) { if (l.slice(4) === body) { return /^\[ \]/.test(l) ? 'open' : 'done'; } }
  return 'none';
}

// ---- 窓の様子 ----
const busy = rj('busy.txt', {});
const EV = String(busy.ev || '');
const running = ['UserPromptSubmit', 'PreToolUse', 'PostToolUse'].indexOf(EV) >= 0;
const idle = !running;
const steps = rd('job-steps.txt').split(/\r?\n/);
// 枠 728：全部の枠（job-steps/ の全部）を job-sync.js count --all で見る。呼びがこけた・JSON が読めない時は「残りあり」に倒す
function countAll() {
  try {
    const env = Object.assign({}, process.env); if (process.env.TB_HOME && !process.env.JS_ROOT) { env.JS_ROOT = HOME; }
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'job-sync.js'), 'count', '--all'], { encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL', windowsHide: true, env: env });
    if (r.status !== 0) { return { ok: false, open: 1, kime: 0, kumo: 0, frames: [] }; }
    const j = JSON.parse(String(r.stdout || '').trim().split(/\r?\n/).pop());
    if (!j || typeof j.open !== 'number') { return { ok: false, open: 1, kime: 0, kumo: 0, frames: [] }; }
    return { ok: true, open: j.open, kime: Number(j.kime) || 0, kumo: Number(j.kumo) || 0, frames: Array.isArray(j.frames) ? j.frames : [] };
  } catch (e) { return { ok: false, open: 1, kime: 0, kumo: 0, frames: [] }; }
}
const ALL = countAll();
//   働き手が走っている＝写しの「働き:」に「走」か、全部の枠のうち担当が働き手（hataraki-N）で取りかかり中・残り（[ ]・[雲]）のある枠がある。数えられない時は走っている側（Esc を送らない・空回りを見ない）
const workersRun = steps.some(l => /^働き[:：]/.test(l) && l.split('｜').some(x => x.trim() === '走'))
  || !ALL.ok || ALL.frames.some(f => /^hataraki/.test(String(f.owner || '')) && String(f.state || '') === '取りかかり' && (Number(f.open) || 0) + (Number(f.kumo) || 0) > 0);
const kumoWait = /^state=waiting/m.test(rd('kumo-wait.txt'));
function band() {
  if (process.env.TB_NOBAND) { return false; }
  const d = new Date(NOW * 1000), m = d.getHours() * 60 + d.getMinutes();
  void m; return false;   // 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した（前は 05:25〜06:15）
}
let usageStopMemo = null;
function usageStop() {
  if (usageStopMemo !== null) { return usageStopMemo; }
  if (NOSEND) { usageStopMemo = ''; return ''; }
  try { const r = cp.spawnSync(process.execPath, [path.join(REAL, 'reboot-hold.js'), '--usage-only'], { encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL', windowsHide: true }); usageStopMemo = String(r.stdout || '').trim(); } catch (e) { usageStopMemo = ''; }
  return usageStopMemo;
}
function fakeSend(kind, what) { try { fs.appendFileSync(P('tsumari-fake-send.tsv'), stamp(NOW) + TAB + kind + TAB + String(what).replace(/[\t\r\n]+/g, ' ') + NL); } catch (e) { } }
function ps(file, args) {
  const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(REAL, file)].concat(args || []), { encoding: 'utf8', timeout: 30000, killSignal: 'SIGKILL', windowsHide: true });
  if (r.error) { return 'error:' + String(r.error.code || r.error.message).slice(0, 40); }
  return String(r.stdout || '').trim();
}
// キーを送る。返り値：空＝送れた／字＝送らなかった訳
function sendKey(kind) {
  if (band()) { return '再起動の帯'; }
  const us = usageStop(); if (us) { return '使用量の止まり'; }
  if (NOSEND) { fakeSend(kind, 'busy.ev=' + EV); return ''; }
  if (kind === 'next') {
    const io = ps('input-stall.ps1', ['-Mode', 'read']);
    if (/^input-b64=/.test(io)) { return '入力欄に字がある（送らない）'; }
    const r = ps('send-text.ps1', ['-Text', 'next']);
    return /no-|none|fail|error/.test(r) ? ('送れなかった（' + r.slice(0, 30) + '）') : '';
  }
  if (kind === 'esc') {
    const r = ps('send-esc.ps1', []);
    return /no-|none|fail|error/.test(r) ? ('送れなかった（' + r.slice(0, 30) + '）') : '';
  }
  return '知らない手';
}
// 鳴らす（558 の関門＝Send-PushNtfy）。頭は「🪟 オヌシが〈どこで何をする〉」
function ring(act, why, body) {
  const title = '🪟 オヌシが' + act + '（' + TAG + '：' + why + '）';
  if (band()) { return '再起動の帯なので鳴らさない'; }
  if (NOSEND) { fakeSend('ntfy', title); return 'fake'; }
  const r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ". '" + path.join(REAL, 'push-plan.ps1').replace(/\\/g, '/') + "'; Send-PushNtfy -Title $env:TB_T -Body $env:TB_B -From 'tsumari-ban' -Priority '4'"], { encoding: 'utf8', timeout: 60000, killSignal: 'SIGKILL', windowsHide: true, env: Object.assign({}, process.env, { TB_T: title, TB_B: 'オヌシが' + act + NL + String(body || '') }) });
  return String(r.stdout || '').trim().slice(0, 20) || (r.error ? 'error' : '');
}

// ---- 形を見つける ----
const found = [];   // { key, f, t0, data }
const ib = inboxLines();
const isMine = l => l.indexOf(TAG) >= 0;
// ① 鈴だけで枠なし
const BN = rj('bell-noframe.json', null);
if (BN && Number(BN.at) > 0 && NOW - Number(BN.at) >= 0 && NOW - Number(BN.at) < 21600) {
  found.push({ key: '1|' + String(BN.mark || BN.at), f: '①', t0: Number(BN.at), data: { hm: String(BN.hm || ''), mark: String(BN.mark || '') } });
}
// 受けていない枠（②④の元）：台帳の橋の行が「頭：橋（合図」のまま・受信箱の橋（合図|急ぎ|止め の行が [ ] のまま
const ledger = tail('orders-open.tsv', 120000).split(/\r?\n/).map(l => l.split(TAB)).filter(c => c.length >= 4 && /^20[0-9]{2}-/.test(c[0]));
const framesTail = tail('frames-in.jsonl', 400000).split(/\r?\n/);
const frameText = {};
framesTail.forEach(l => { try { const j = JSON.parse(l); if (j && j.at && j.in && typeof j.in.prompt === 'string' && !/^<agent-message/.test(j.in.prompt)) { frameText[j.at] = j.in.prompt.slice(0, 400); } } catch (e) { } });
const taken = rd('job-steps.txt') + NL + rd('work-note.txt').slice(0, 4000) + NL + rd('job-stack.json') + NL + ALL.frames.map(f => String(f.in || '')).join(NL);   // 枠 728：全部の枠の印も着手の印に数える
const pend = {};   // 枠の印 → { t0, urgent, why }
// 枠 969：受けたかの決めは uketori.js 一つ（台帳・受信箱・frames-in をここで別に数えない）。--merge でまとめた枠・受領を先に書いた枠・閉じた鈴の受信箱の行・
//   元の枠の札が出た見張りの知らせ（おかしい動き）は受けた側に入る。uketori.js が読めない時だけ、下の今までの数え方に落ちる（UKETORI_OK が偽）。
// 枠 987（12-23）：証の揃った止まり（tomari の --proof）を毎分自動で済にする。証の無い止まりは触らない。
try { if (!process.env.TB_NOSEND) { require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'tomari.js'), 'sweep'], { timeout: 15000, stdio: 'ignore', windowsHide: true }); } } catch (e) { }
let UKETORI_OK = false, UK_TOP = null, UK_DROP = [];
try { const UK = require(path.join(__dirname, 'uketori.js')), UL = UK.load(HOME, NOW); UK.pending(null, null, UL).forEach(p => { pend[p.mark] = { t0: p.t0, urgent: !!p.urgent, why: p.why, need: p.need }; }); UK_TOP = UK.top(null, null, UL); UK_DROP = UK.dropped(null, null, UL); UKETORI_OK = true; } catch (e) { UKETORI_OK = false; }
if (!UKETORI_OK) ledger.forEach(c => {
  const t = parseTs(c[0]); if (!t || NOW - t > 21600) { return; }
  if (/^未了/.test(c[3]) && /頭：橋（合図/.test(c[2])) { pend[c[0]] = { t0: t, urgent: /【型：急ぎ】/.test(frameText[c[0]] || ''), why: '台帳の行が「頭：橋（合図」のまま' }; }
});
// 手で貼った【型：急ぎ】の枠：台帳に行が無いか、行が「未了：受領」のままで、段の台帳・控え・預けのどこにも枠の印が無い
if (!UKETORI_OK) Object.keys(frameText).forEach(at => {
  const t = parseTs(at); if (!t || NOW - t > 21600 || !/【型：急ぎ】/.test(frameText[at].slice(0, 120))) { return; }
  const row = ledger.find(c => c[0] === at);   // 台帳に行が無い物は枠ではない（frame-work が枠と見なかった）ので数えない
  if (row && /^未了：受領/.test(row[3]) && taken.indexOf(at) < 0) { pend[at] = { t0: t, urgent: true, why: '台帳の行が「未了：受領」のまま着手の印が無い' }; }
});
if (!UKETORI_OK) ib.forEach(l => {
  if (!/^\[ \] /.test(l) || isMine(l)) { return; }
  const bodyL = l.replace(/^\[ \] [0-9-]+ [0-9:]+[ ]+/, '');
  if (!/^(橋（合図|急ぎ|【型：急ぎ】|止め)/.test(bodyL)) { return; }   // 頭が合図・急ぎ・止めの行だけ（「手伝いが済んだ：…急ぎ…」の類は数えない）
  const t = parseTs(l.slice(4)); if (!t || NOW - t > 21600) { return; }
  const m = /枠の印: ([0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2})/.exec(l);
  const k = m ? m[1] : l.slice(4, 23);
  const urgent = /^(急ぎ|【型：急ぎ】)/.test(bodyL) || /【型：急ぎ】/.test(frameText[k] || '');
  if (!pend[k]) { pend[k] = { t0: t, urgent: urgent, why: '受信箱の行が [ ] のまま：' + l.slice(25, 60) }; } else if (urgent) { pend[k].urgent = true; }
});
// 枠 821（2026-12-17）：橋の合図の受領待ち（②④）は、その合図より後の合図の枠を窓が橋から受けていれば、橋は全文で読まれた＝片付いたと見て数えない（00:08:47 の急ぎが、816・817 を 00:12 に受けた後も 21 分と出続けた元）。手で貼った急ぎ（着手の印の無い物）は外さない。
const lastBridgeRead = ledger.reduce((m, c) => { const t = parseTs(c[0]); return (t && /^（橋）枠/.test(String(c[2] || '')) && !/^該当せず/.test(String(c[3] || ''))) ? Math.max(m, t) : m; }, 0);
if (!UKETORI_OK) Object.keys(pend).forEach(k => { const p = pend[k]; if (lastBridgeRead > p.t0 && !/着手の印/.test(p.why)) { delete pend[k]; } });
// 枠 821（2026-12-17）：見張りが自分で立てた直しの枠（【型：急ぎ】おかしい動き…枠 N が…）は、その枠 N が今の仕事でなくなれば元の困りが消えた＝片付いたと見て数えない（00:08:47 の 811 の見込み過ぎの急ぎが、811 を閉じた後も出続けた元）
const curJob = (/^仕事:[ ]*(.*)$/m.exec(rd('job-steps.txt')) || [])[1] || '';
if (!UKETORI_OK) Object.keys(pend).forEach(k => { const ft = String(frameText[k] || ''); const m = /^【型：急ぎ】おかしい動き[^\n]*?枠 ?([0-9]{3,4})/.exec(ft); if (m && curJob.indexOf('枠 ' + m[1]) < 0 && curJob.indexOf('枠' + m[1]) < 0) { delete pend[k]; } });
Object.keys(pend).forEach(k => { const p = pend[k]; if (NOW - p.t0 >= 180) { found.push({ key: (p.urgent ? '2|' : '4|') + k, f: p.urgent ? '②' : '④', t0: p.t0, data: { mark: k, why: p.why } }); } });
// ③ 空回り
const SN = rj('step-now.json', null);
let spinInfo = null;
if (SN && Number(SN.at) > 0 && NOW - Number(SN.at) >= 600 && running && !workersRun && !kumoWait) {
  const ticks = tail('usage-ticks.tsv', 60000).split(/\r?\n/).map(l => l.split(TAB)).filter(c => c[1] === 's' && Number(c[0]) > 0).map(c => ({ at: Number(c[0]), v: Number(c[3]), sid: c[4] || '' }));
  const sa = Number(SN.at);
  const before = ticks.filter(x => x.at <= sa), after = ticks.filter(x => x.at > sa);
  const base = before.length ? before[before.length - 1] : after[0];
  const last = ticks.length ? ticks[ticks.length - 1] : null;
  if (base && last && last.at > base.at && NOW - last.at < 900 && last.v >= base.v) {
    const inc = Math.round((last.v - base.v) * 10) / 10;
    const stepList = steps.filter(l => /^\[( |x|X|決|雲|下)\]/.test(l));
    const idx = stepList.findIndex(l => /^\[ \]/.test(l));
    spinInfo = { inc: inc, n: idx >= 0 ? idx + 1 : stepList.length, t: String(SN.t || '').split('|').pop().slice(0, 30), min: Math.floor((NOW - sa) / 60) };
    if (inc >= 5) { found.push({ key: '3|' + sa, f: '③', t0: NOW, data: spinInfo }); }
  }
}
// ⑥⑦ 枠 785（2026-12-16・本人「おかしい動きを本人が気づく前に察知して、ひとりでに直す仕組み」）：
//   ⑥ 落ち続け：同じ枠の雲の走りが2回以上落ちた（kumo-wait.log の「走りが終わった：failure」を、その直前に登録した待ちの件名の「枠 N」に結ぶ）のに、その枠の札が出ていない（frame-flow.tsv に card-out が無い）。
//   ⑦ 見込みの大幅超え：今の仕事の終わりの見込み（state の eta.omote.cur.endSec、無ければ mikomiAt＋見込み分）を、30分か見込み分の大きい方より長く過ぎた。
//   どちらも、直しの枠を一つだけ立てる（frames-in.jsonl へ一行＝見張りの frame-work が台帳に開く・受信箱へ【型：急ぎ】の一行）。同じ枠には一度だけ。
//   直しの枠は「/imozuru で元を調べて継ぎ当てでなく元から直す（作法54 三）」。検査を弱める・声を消す・本体の判定を変える事はしない、と枠の字に書く。
const FAILS = {};   // 枠の番号 → [落ちた刻…]
(function () {
  const yr = new Date(NOW * 1000).getFullYear(); let cur = '';
  tail('kumo-wait.log', 600000).split(/\r?\n/).forEach(l => {
    const m = /^([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2}) +(.*)$/.exec(l); if (!m) { return; }
    const t = Math.floor(new Date(yr, +m[1] - 1, +m[2], +m[3], +m[4], +m[5]).getTime() / 1000); if (t > NOW || NOW - t > 86400) { return; }
    const w = /^waiting +.*?枠[ ]*([0-9]+)/.exec(m[6]); if (w) { cur = w[1]; return; }
    if (/^走りが終わった：failure/.test(m[6]) && cur) { (FAILS[cur] = FAILS[cur] || []).push(t); }
  });
})();
const FLOW = tail('frame-flow.tsv', 400000).split(/\r?\n/).map(l => l.split(TAB)).filter(c => c.length >= 3);
Object.keys(FAILS).forEach(fno => {
  const tin = FLOW.filter(c => c[2] === fno && c[1] === 'frame-in').map(c => parseTs(c[0])).sort((a, b) => a - b)[0] || 0;
  const card = FLOW.some(c => c[2] === fno && c[1] === 'card-out' && parseTs(c[0]) > tin);
  const fl = FAILS[fno].filter(t => t >= tin);
  if (!card && fl.length >= 2) { found.push({ key: '6|' + fno, f: '⑥', t0: fl[1], data: { fno, n: fl.length, at: fl.map(hm) } }); }
});
(function () {
  const ST = rj('state.json', null) || rj('../Desktop/mahjong/koushu-handan/state.json', null); if (!ST) { return; }
  const job = String((ST.steps && ST.steps.job) || ST.subj || ''), fm = /枠[ ]*([0-9]+)/.exec(job); if (!fm || !running && !kumoWait) { return; }
  const mk = Number((String(ST.mikomi || '').match(/([0-9]+)/) || [])[1]) || 0;
  const end = (ST.eta && ST.eta.omote && ST.eta.omote.cur && Number(ST.eta.omote.cur.endSec) > 0) ? Number(ST.eta.omote.cur.endSec) : ((Number(ST.mikomiAt) > 0 && mk > 0) ? Number(ST.mikomiAt) + mk * 60 : 0);
  const lastStep = FLOW.filter(c => c[2] === fm[1] && /^(frame-in|step-done|resume)$/.test(c[1])).map(c => parseTs(c[0])).sort((a, b) => b - a)[0] || 0;   // 同じ段に2時間（調べの D・773 なら 15:19 に当たった）
  // 枠 587 の直し（2026-12-17 06:03 の空鳴り）：段が全部済んだ台帳（rows が全部 x）か、最後の段の動きの後に card-out がある枠は居続けでない。済んだ台帳が job-steps.txt に残ったまま別の仕事（枠 529）で窓が動き、02:41 の resume から 202分と数えていた
  const rows = (ST.steps && Array.isArray(ST.steps.rows)) ? ST.steps.rows : [];
  const allDone = rows.length > 0 && rows.every(r => String(r.k || '').trim() === 'x');
  const cardAfter = FLOW.some(c => c[2] === fm[1] && c[1] === 'card-out' && parseTs(c[0]) >= lastStep);
  if (allDone || (lastStep > 0 && cardAfter)) { return; }
  // 枠 941 の詰まり番（2026-12-22 01:26 の空鳴り）：今の段（台帳で最初の済んでいない段）が [雲] で、雲待ち（kumo-wait.txt が waiting）が立っている間は居続けでない。
  //   その待ちは kumo-wait.ps1 が終了予定・ready・failed で見張る（作法38 ②）。10 分の段の知らせ（作法53 三）も [雲]・[決] を数えない。
  const curRow = rows.find(r => String(r.k || '').trim() !== 'x');
  if (curRow && String(curRow.k || '').trim() === '雲' && kumoWait) { return; }
  if (lastStep > 0 && NOW - lastStep >= 7200) { found.push({ key: '7|' + fm[1], f: '⑦', t0: lastStep + 7200, data: { fno: fm[1], stuck: Math.floor((NOW - lastStep) / 60), mk } }); return; }
  // 枠 889：着手の直後は state.json が前の仕事の終わり（eta・mikomi）のまま新しい枠の名を載せる。この枠の frame-in より前の終わりは数えない（20:18 に 889 を「221分過ぎ」と鳴らした）
  const tinF = FLOW.filter(c => c[2] === fm[1] && c[1] === 'frame-in').map(c => parseTs(c[0])).sort((a, b) => b - a)[0] || 0;
  if (tinF > 0 && end > 0 && end <= tinF) { return; }
  if (end > 0 && NOW - end >= Math.max(1800, mk * 60)) { found.push({ key: '7|' + fm[1], f: '⑦', t0: end + Math.max(1800, mk * 60), data: { fno: fm[1], over: Math.floor((NOW - end) / 60), mk } }); }
})();
// 枠 785 の残り 1：詰まり番が立てた直しの枠（frames-in.jsonl の session_id tsumari-ban の刻）を受けた枠の番号か
const FIXMARKS = (function () { const o = []; tail('frames-in.jsonl', 2000000).split(/\r?\n/).forEach(l => { if (l.indexOf('tsumari-ban') < 0) { return; } try { const j = JSON.parse(l); if (j && j.in && j.in.session_id === 'tsumari-ban' && j.at) { o.push(String(j.at)); } } catch (e) { } }); return o; })();
function isFixFrame(fno) { return FLOW.some(c => c[1] === 'frame-in' && c[2] === String(fno) && FIXMARKS.some(m => String(c[3] || '').indexOf(m) >= 0)); }
function fixFrame(fno, why) {   // 直しの枠を立てる（枠の印＝今の刻）
  // 枠 815・817（2026-12-17）：⑥⑦ が当たった時も止まった訳を tomari.jsonl に控え、前の止まり（同じ枠）を直しの枠の字に添える（/imozuru へ前の訳が渡る・CLAUDE.md 58）
  let brief = ''; try { if (!process.env.TB_NOSEND) { const cpT = require('child_process'), TJ = path.join(__dirname, 'tomari.js'); brief = String(cpT.execFileSync(process.execPath, [TJ, 'brief', '枠 ' + fno], { encoding: 'utf8', timeout: 20000 }) || '').trim(); cpT.execFileSync(process.execPath, [TJ, 'add', '--key', '枠 ' + fno, '--step', '詰まり番', '--what', String(why).slice(0, 180), '--kind', '不明', '--next', '直しの枠で /imozuru に訳ごと渡して元を調べる'], { encoding: 'utf8', timeout: 20000 }); } } catch (e) { brief = ''; }
  const at = stamp(NOW), text = (brief && !/^前の止まり：無し/.test(brief) ? '【前の止まりの訳（tomari.js brief）】' + NL + brief + NL : '') + '【型：急ぎ】おかしい動きを見張りが拾った（詰まり番 ' + hm(NOW) + '）：' + why + NL +
    '枠 ' + fno + ' が同じ所で止まっている。枠 ' + fno + ' が今の仕事なら、まず node ~/.claude/job-sync.js park --why "雲の落ちが続く" --fix "' + at + '" で脇へ置き（直しの枠の札が出るか 30→60→120 分で戻る・枠 794）、この直しの枠を先に。/imozuru で、なぜそうなるか（元・触る所・ほかに響く所）を記録から調べ、直す案を二つ以上比べて、継ぎ当てでなく元から直す（作法54 三）。' + NL +
    'やらない事：検査を弱めて通す事・声を消して数を合わせる事・本体の判定を変える事・毎日 05:30 の再起動を変える事。' + NL +
    '済みの条件：同じ落ち（または超え）が、直した後にもう起きない訳と、元と直した所を札に出す。' + NL + '以上';
  try { fs.appendFileSync(P('frames-in.jsonl'), JSON.stringify({ at, in: { session_id: 'tsumari-ban', hook_event_name: 'UserPromptSubmit', prompt: text } }) + NL); } catch (e) { }
  inboxAdd('【型：急ぎ】おかしい動き（' + TAG + '・枠の印: ' + at + '）：' + why + '。直しの枠を立てた（frames-in の ' + at + '）。今の段の切れ目で受け、/imozuru で元を調べて元から直せ。');
  return at;
}
// ⑤ 番が起こし直した記録（jam-revive.log）：直近30分
const revives = tail('jam-revive.log', 20000).split(/\r?\n/).filter(l => { const t = parseTs(l); return t && NOW - t >= 0 && NOW - t < 1800 && /起こし|落として/.test(l); });

// ---- 進める ----
const S = rj('tsumari-state.json', {}); S.inc = S.inc || {}; S.done = S.done || {}; S.daily = S.daily || {}; S.drafted = S.drafted || {}; S.revSeen = S.revSeen || [];
const day = stamp(NOW).slice(0, 10);
const items = [];
Object.keys(S.done).forEach(k => { if (NOW - S.done[k] > 21600) { delete S.done[k]; } });
for (let i = found.length - 1; i >= 0; i--) { if (S.done[found[i].key]) { found.splice(i, 1); } }   // 一度解けた①は同じ鈴で二度入れない
const liveKeys = new Set(found.map(x => x.key));
// 解けた形を畳む
Object.keys(S.inc).forEach(k => {
  if (liveKeys.has(k)) { return; }
  const x = S.inc[k];
  // ①は入れた合図の行が読まれた時も解けた
  logRow(x.f, '解けた：' + (x.f === '③' ? '段が動いた' : k.slice(2)), '手なしで解けた（最初に見てから ' + (NOW - x.seen) + '秒・元の刻から ' + (NOW - x.t0) + '秒・打った手 ' + (x.acts || []).join('→') + '）');
  delete S.inc[k];
});
function newIncident(fd) {
  const x = { f: fd.f, t0: fd.t0, seen: NOW, acts: [] };
  S.daily[day] = S.daily[day] || {};
  S.daily[day][fd.f] = (S.daily[day][fd.f] || 0) + 1;
  if (S.daily[day][fd.f] >= 3 && !S.drafted[day + fd.f]) { S.drafted[day + fd.f] = NOW; draft(fd.f, S.daily[day][fd.f]); }
  return x;
}
const NAMES = { '①': '鈴だけで枠なし', '②': '急ぎが割り込めない', '③': '空回り', '④': '受領3分超', '⑤': '見張り・写しの止まり', '⑥': '落ち続け', '⑦': '居続け（同じ段に2時間・見込みの大幅超え）' };
const FIX = {
  '①': 'センコが枠を書く前に鈴を鳴らしている。鈴を鳴らすのを橋の update の ack の後に限る（senko 側）か、Check-SenkoBell が鈴から60秒待って台帳に立てる',
  '②': '急ぎの合図が窓の手番に割り込めていない。turn-mark.js の「手番の最中に入った枠の合図」を急ぎだけ道具の前（PreToolUse）にも出し、段の切れ目で必ず受ける決めを stop-steps.js に足す',
  '③': '一つの段が長すぎる。frame-in の --split で段を細かく割る決めを、見込み20分超から10分超へ下げる（作法53）',
  '④': '合図から受領までが遅い。rewake.js の BELL_GAP（180秒）を短くするか、窓が仕事中でも橋の読みだけは段の切れ目で先に回す決めを入れる',
  '⑤': '見張りの止まりが多い。jam-revive.log の元（WMI・足跡の黙り）を突き止める',
  '⑥': '同じ枠の雲の落ちが続いた。直しの枠が受けられて元から直ったかを、その枠の札で確かめる',
  '⑦': '同じ段に居続けた。段の割り方と見込みの出し方（endat.js の liveEnd）を見直す'
};
function draft(f, n) {
  const body = '----- ' + stamp(NOW) + ' 下書き（詰まり番が書いた・まだ枠ではない） -----' + NL +
    '枠 下書き：詰まり番の「' + f + ' ' + NAMES[f] + '」が今日 ' + n + '度出た。元を直す。' + NL +
    '一、今日の記録：tsumari-log.tsv の ' + day + ' の「' + f + '」の行。' + NL +
    '二、直しの当て：' + FIX[f] + '。' + NL +
    '三、済みの条件：同じ形が次の一日で一度も出ない（tsumari-log.tsv で数える）。' + NL + NL;
  try { fs.appendFileSync(P('tsumari-draft.txt'), body); } catch (e) { }
  logRow(f, '今日 ' + n + '度目', '元を直す枠の下書きを tsumari-draft.txt に書いた');
}
const act = (x, k, f, seen, did) => { x.acts.push(k); logRow(f, seen, did); };

found.forEach(fd => {
  let x = S.inc[fd.key];
  if (!x) { x = newIncident(fd); S.inc[fd.key] = x; }
  const age = NOW - fd.t0, d = fd.data;
  if (fd.f === '①') {
    // 2分待ってから一度だけ読み直しの合図
    const seen = '鈴 ' + (d.hm || '?') + ' の後に橋に枠が無い（bell-noframe.json・枠の印 ' + d.mark + '）';
    if (!x.line && age >= 120) {
      x.line = inboxAdd('橋（合図 ' + (d.hm || hm(fd.t0)) + ' の読み直し・' + TAG + '）：鈴 ' + (d.hm || '?') + ' で橋に受領の無い枠が無かった（bridge-ledger --none）。センコが書くのが遅れただけかもしれないので、橋の文書をもう一度全文で読み、受領の無い枠があれば受けよ（枠の印は ' + d.mark + '）。やはり無ければ何も書かない。窓が仕事中なら段の切れ目で。');
      x.lineAt = NOW; act(x, '合図', '①', seen, '橋の読み直しの合図を受信箱へ一度だけ入れた');
    }
    const ls = (x.line && x.lineAt < NOW) ? lineState(ib, x.line) : 'open';
    if (x.line && x.lineAt < NOW && ls !== 'open') { delete S.inc[fd.key]; S.done[fd.key] = NOW; logRow('①', '解けた：読み直しの合図が読まれた（' + ls + '）', '手なしで解けた（合図から ' + (NOW - x.lineAt) + '秒・打った手 ' + x.acts.join('→') + '）'); x.closed = true; }
    else if (x.line && !x.next && NOW - x.lineAt >= 360 && idle) { const w = sendKey('next'); x.next = NOW; act(x, 'next', '①', '読み直しの合図が6分読まれない・窓は手待ち', w ? 'next を送らなかった：' + w : 'next を送った'); }
    else if (x.line && !x.rang && NOW - x.lineAt >= 540 && idle && x.next && NOW - x.next >= 180) { x.rang = NOW; const r = ring('Codeタブで「橋」と打つ', '鈴 ' + (d.hm || '?') + ' の読み直しが9分読まれない', seen); act(x, '鳴らした', '①', '合図と next の後も9分読まれない', '558 の関門へ一通：' + r); }
    // 枠 843（2026-12-17）：パネルの異変に出すのは印が立って10分たってから（trouble.md の T1 の確かめと同じ物差し）。それまでは読み直しの合図（2分）だけで、窓が受ければ黙って解ける
    if (!x.closed && age >= 600) { items.push({ hand: !!x.rang, k: 'bellnoframe', t: '鈴だけで枠なし（' + (d.hm || '刻不明') + ' の鈴・橋に新しい枠が無い）' + (x.line ? '→読み直しの合図を入れた ' + hm(x.lineAt) : '') + (x.next ? '・next ' + hm(x.next) : '') + (x.rang ? '・鳴らした ' + hm(x.rang) : '') }); }
    return;
  }
  if (fd.f === '②' || fd.f === '④') {
    const urgent = fd.f === '②', mk = d.mark, seen = (urgent ? '急ぎ ' : '枠 ') + mk + ' の受領が ' + Math.floor(age / 60) + '分無い（' + d.why + '）';
    if (!x.line && age >= 180) {
      x.line = inboxAdd(urgent
        ? '急ぎを先に（' + TAG + '・枠の印 ' + mk + '）：急ぎの枠が3分受けられていない。今の段の切れ目を待たず、橋の文書（または受信箱のその行）を読んで急ぎを先に受けよ。今の仕事は frame-in で預ける。'
        : '受領の催促（' + TAG + '・枠の印 ' + mk + '）：3分たっても受領が無い（' + d.why + '）。橋の文書を全文で読んで受けよ。窓が仕事中なら段の切れ目で。');
      x.lineAt = NOW; act(x, '合図', fd.f, seen, urgent ? '受信箱へ「急ぎを先に」の一行' : '受信箱へ受領の催促の一行');
    }
    if (x.line && !x.k2 && age >= 360) {
      if (idle) { const w = sendKey('next'); x.k2 = NOW; x.k2kind = 'next'; act(x, 'next', fd.f, seen + '・窓は手待ち', w ? 'next を送らなかった：' + w : 'next を送った'); }
      // 枠 969（★3）：動いている窓には Esc を送らない（16:10:49 の Esc が窓の下請けを切り、窓は本人の止めと読んで止まった・w967-esc.md）。受信箱の一行は次の道具の後に窓へ見える
      else if (false && urgent && !workersRun) { const w = sendKey('esc'); x.k2 = NOW; x.k2kind = 'esc'; act(x, 'Esc', fd.f, seen + '・窓は動いている（' + EV + '）', w ? 'Esc を送らなかった：' + w : '動いている窓を止めた（Esc 一打。受信箱の急ぎは待ち手が起こして渡す）'); }
      else if (!x.held) { x.held = NOW; act(x, '止めない', fd.f, seen + '・窓は動いている（' + EV + '）' + (workersRun ? '・働き手が走っている' : ''), urgent ? '動いている窓には Esc を送らない（枠 969・受信箱の行は次の道具の後に窓へ見える）' : '動いている窓には next も Esc も送らない（段の切れ目で受ける）'); }
    }
    if (x.k2 && x.k2kind === 'esc' && !x.k3 && idle && NOW - x.k2 >= 60) { const w = sendKey('next'); x.k3 = NOW; act(x, 'next', fd.f, 'Esc の後も受けていない・窓は手待ち', w ? 'next を送らなかった：' + w : 'next を送った'); }
    const canRing = urgent ? (age >= 540) : (age >= 540 && idle && x.k2 && NOW - x.k2 >= 180);
    if (!x.rang && canRing) {
      x.rang = NOW;
      const r = ring('Codeタブで「next」と打つ',   /* 枠 969：Esc を勧めない（動いている窓は止めない） */ (urgent ? '急ぎ ' : '枠 ') + hm(fd.t0) + ' の受領が' + Math.floor(age / 60) + '分無い', seen + NL + '打った手：' + x.acts.join('→'));
      act(x, '鳴らした', fd.f, seen, '558 の関門へ一通：' + r);
    }
    // 枠 805（12-16）：窓が手番の最中は、鈴を段の切れ目で読むのが当たり前の待ち。異変（パネル）に出すのは、窓が手待ちで 3 分受けない時か、手番の最中でも急ぎ 10 分・ふつう 20 分を越えた時だけ（一つの段は 10 分まで・作法53）。窓への催促（受信箱の一行・next）は今までどおり
    if (!(idle && age >= 180) && age < (urgent ? 600 : 1200)) { return; }
    if (UKETORI_OK) { x.show = true; return; }   // 枠 969：②④の行は一つずつ出さず、下で uketori.top の「止まっている元」一行にまとめる
    items.push({ hand: (x.acts || []).some(a => /鳴らした/.test(String(a))), k: urgent ? 'tsumari2' : 'tsumari4', t: (urgent ? '急ぎが割り込めない：' : '受領が無い：') + hm(fd.t0) + ' の枠を' + Math.floor(age / 60) + '分' + (x.acts.length ? '→' + x.acts.join('→') : '') });
    return;
  }
  if ((fd.f === '⑥' || fd.f === '⑦') && isFixFrame(d.fno)) {   // 枠 785 の残り 1（12-16）：直しの枠そのものが ⑥⑦ に当たった時は二本目を立てず、本人への一行をパネルに出して止める（直しが直しを呼ぶ輪を作らない）
    if (!x.held) { x.held = NOW; act(x, '止めた', fd.f, '直しの枠（枠 ' + d.fno + '）自身', '二本目の直しの枠は立てない'); }
    items.push({ hand: true, k: fd.f === '⑥' ? 'ochi' : 'koe', t: '直しの枠（枠 ' + d.fno + '）も' + (fd.f === '⑥' ? '雲で ' + (d.n || 0) + ' 回落ちた' : '居続けた') + '：二本目は立てず止めた→本人に一行（どう直すか決めて）' });
    return;
  }
  if (fd.f === '⑥' || fd.f === '⑦') {   // 枠 785：直しの枠を一つだけ立てる（同じ枠には一度）
    const why = fd.f === '⑥' ? ('枠 ' + d.fno + ' の雲の走りが ' + d.n + ' 回落ちた（' + d.at.join('・') + '）のに札が出ていない') : ('枠 ' + d.fno + (d.stuck ? ' が同じ段に ' + d.stuck + '分居続けている' : ' が終わりの見込みを ' + d.over + '分過ぎている（見込み ' + d.mk + '分）'));
    if (!x.frame) { x.frame = fixFrame(d.fno, why); x.lineAt = NOW; act(x, '直しの枠', fd.f, why, '直しの枠を立てた（枠の印 ' + x.frame + '）'); }
    // 枠 789（2026-12-16）：直しの枠が受けられた（frame-flow に同じ枠の印の frame-in）後は「札が出ていない」の警告でなく「直している」と出す。前は直している間 1 時間半、同じ警告がパネルの箱に出続けた
    const taken = x.frame && FLOW.some(c => c[1] === 'frame-in' && String(c[3] || '').indexOf(x.frame) >= 0);
    items.push({ hand: false, k: fd.f === '⑥' ? 'ochi' : 'koe', t: taken ? ((fd.f === '⑥' ? '落ち続け：' : '居続け：') + '枠 ' + d.fno + ' は直しの枠（' + hm(parseTs(x.frame)) + '）を受けて直している（雲の落ち ' + (d.n || 0) + ' 回）') : ((fd.f === '⑥' ? '落ち続け：' : '居続け：') + why + '→直しの枠 ' + hm(parseTs(x.frame))) });
    return;
  }
  if (fd.f === '③') {
    const seen = '段 ' + d.n + '「' + d.t + '」が' + d.min + '分進まず、セッション +' + d.inc + '%';
    if (!x.line) { x.base = d.inc; x.line = inboxAdd('空回り（' + TAG + '）：段 ' + d.n + '「' + d.t + '」が' + d.min + '分進まず、使う量 +' + d.inc + '%。段を割り直す（job-sync.js split）か、止めてここまでを札に書け。'); x.lineAt = NOW; act(x, '合図', '③', seen, '受信箱へ「段を割り直すか止める」の一行'); }
    else if (!x.rang && NOW - x.lineAt >= 600 && d.inc - x.base >= 5) { x.rang = NOW; const r = ring('Codeタブで今の段を割り直すか止めるよう言う', '段 ' + d.n + ' が' + d.min + '分進まず +' + d.inc + '%', seen); act(x, '鳴らした', '③', seen + '（合図の後も +' + Math.round((d.inc - x.base) * 10) / 10 + '）', '558 の関門へ一通：' + r); }
    items.push({ hand: !!x.rang, k: 'spin', t: '空回り：段 ' + d.n + ' が' + d.min + '分進まず使う量 +' + d.inc + '%' });
  }
});
// 枠 969：止まっている元は一つだけ、異変の一番上に「何で・いつから・何が足りないか」（uketori.top）。出すのは②④が出す時の決め（枠 805）に当たった時だけ
if (UKETORI_OK && UK_TOP && Object.keys(S.inc).some(k => /^[24]\|/.test(k) && S.inc[k].show)) { items.unshift({ hand: true, k: 'tomarimoto', t: UK_TOP.line }); }
// 枠 969 の足し：frame-in（job-sync）が時間で切れて登録が落ちた印（uketori.dropped）は異変に出す
if (UKETORI_OK && UK_DROP.length) { const dp = UK_DROP[0]; items.push({ hand: true, k: 'framein-drop', t: 'frame-in の登録が落ちた：枠の印 ' + String(dp.mark).slice(5, 16) + '（' + hm(dp.at) + ' に打った・job-sync.log に無い）→もう一度 frame-in' + (UK_DROP.length > 1 ? '（ほか ' + (UK_DROP.length - 1) + '件）' : '') }); }
// 枠 875（2026-12-17・本人「本人がする事が無い異変は、出す意味がない」）：行ごとに hand（本人の手が要るか）を付ける。パネルの異変は hand の物だけ、ほかは様子の側（panel-view.js が red と calm に分ける）
//   本人を鳴らした後（rang・acts に鳴らした）・本人に一行と書く物・本人に上げる脇＝hand。番の起こし直し（済んだ記録）・直しの枠が動いている物・まだ窓が自分で直せる間＝hand でない
// ⑤ 載せるだけ
revives.forEach(l => {
  const t = parseTs(l), txt = l.split(TAB).slice(1).join(' ').slice(0, 50);
  if (S.revSeen.indexOf(l.slice(0, 19)) < 0) { S.revSeen.push(l.slice(0, 19)); logRow('⑤', 'jam-revive.log：' + txt, 'パネルの行に載せた（直すのは 557 の番）'); S.daily[day] = S.daily[day] || {}; S.daily[day]['⑤'] = (S.daily[day]['⑤'] || 0) + 1; if (S.daily[day]['⑤'] >= 3 && !S.drafted[day + '⑤']) { S.drafted[day + '⑤'] = NOW; draft('⑤', S.daily[day]['⑤']); } }
});
// 枠 821（2026-12-17）：番の起こし直しの後に窓が道具を使った（busy.txt の toolAt が起こし直しより後）なら、起こし直しは効いた＝片付いたと見てパネルに出さない（記録 tsumari-log は今どおり）
const actAt = Number(busy.toolAt) || 0;
const revivesOpen = revives.filter(l => { const t = parseTs(l); return !(actAt > t); });
if (revivesOpen.length) { const last = revivesOpen[revivesOpen.length - 1]; items.push({ hand: false, k: 'ban', t: '番が起こし直した：' + revivesOpen.length + '回（30分・最後 ' + last.slice(11, 16) + ' ' + last.split(TAB).slice(1).join(' ').slice(0, 30) + '）' }); }
S.revSeen = S.revSeen.slice(-50);
Object.keys(S.daily).forEach(k => { if (k < stamp(NOW - 8 * 86400).slice(0, 10)) { delete S.daily[k]; } });
Object.keys(S.drafted).forEach(k => { if (k.slice(0, 10) < stamp(NOW - 8 * 86400).slice(0, 10)) { delete S.drafted[k]; } });
// ⑧ 枠 794（2026-12-16）：預けの飢えと脇の物の催促。預けの一番古い物が 120 分を越えて待ち、最後に預けから戻してから新しい枠を取った／脇の物の戻す刻が来た → 受信箱へ一行（同じ物には 60 分に一度）。脇の物は 4 回目か 6 時間で本人への一行を箱に
(function () {
  let JO = null; try { JO = require(path.join(__dirname, 'job-order.js')); } catch (e) { return; }
  const st = rj('job-stack.json', []); if (!Array.isArray(st) || !st.length) { return; }
  S.nag = S.nag || {}; const ad = JO.advise(st, NOW, FLOW);
  const nag = (k, line) => { if (NOW - (S.nag[k] || 0) < JO.NAG_MIN * 60) { return false; } S.nag[k] = NOW; inboxAdd(line); logRow('⑧', line.slice(0, 80), '受信箱へ一行'); return true; };
  // 枠 805：急ぎで預けた物（interruptedBy）は急ぎの札の後の resume が一番先に戻すので、急ぎを作っている間に「残りを拾え」と催促しない（当たり前の待ち）。催促は待ちの長い順の分だけ
  // 枠 889：窓が手待ち（雲待ちでない）の間は、新しい枠を取っていなくても戻せる預けを拾わせる（16:23〜20:11 に 701 を残したまま待機に入り、誰も起こさなかった）
  if (ad.pick >= 0 && (ad.first || (idle && !kumoWait)) && !st[ad.pick].interruptedBy && !ad.job.match(/^$/)) { nag('8a|' + (st[ad.pick].frames || [ad.job])[0], '残りを拾え（' + TAG + '・枠 794）：' + ad.line + '。今の段の切れ目で、新しい枠より先に預けを戻す（急ぎは今まで通り先）。'); items.push({ k: 'uejini', t: '待ちの長い預け：' + ad.job.slice(0, 30) + '（' + ad.age + '分）' }); }
  // 枠 993：脇の枠を別の枠の中で直す手が動いている間は、赤（hand）にも催促にも数えない（行は様子の側に「直す手が動いている」で残す）。手が止まれば次の回からまた数える
  const SUBS = tail('subagents.jsonl', 400000), HROWS = rd('job-steps.txt').split(/\r?\n/).map(l => (/^働き:[ 　]*(.*)$/.exec(l) || [])[1]).filter(Boolean);
  st.forEach(x => { if (!x.parked) { return; } const pb = JO.parkBack(x, NOW, FLOW), j = String(x.job || '').slice(0, 30), pin = JO.ts(x.parked.at);
    const owner = (x.parked.n || 1) >= JO.OWNER_TRIES || (pin && NOW - pin >= JO.OWNER_HOURS * 3600);
    const on = pb.parked ? null : JO.handOn(x, NOW, SUBS, HROWS, fs, rj('ura-ended.json', {}));
    if (on) { items.push({ hand: false, k: 'waki', t: '脇：' + j + '（' + (pb.fixed ? '直った' : '戻す刻が来た') + '・' + (x.parked.n || 1) + ' 回目）→直す手が動いている（' + on.by + '）' }); return; }
    items.push({ hand: !!owner, k: 'waki', t: '脇：' + j + '（' + (pb.parked ? '戻す刻 ' + String(pb.until).slice(11, 16) : (pb.fixed ? '直った' : '戻す刻が来た')) + '・' + (x.parked.n || 1) + ' 回目）' + (owner ? '→本人に一行：' + (x.parked.why || '') : '') });
    if (!pb.parked) { nag('8b|' + (x.frames || [j])[0], '脇の仕事を戻して一度試せ（' + TAG + '・枠 794）：' + j + '（' + (pb.fixed ? '直しの札が出た' : '戻す刻が来た') + '）＝ node ~/.claude/job-sync.js resume --swap --job "' + ((x.frames || [])[0] || '') + '"。まだ落ちるなら park でまた脇へ（次は倍の刻）。'); } });
})();
// ⑩ 枠 889（2026-12-17）：main の雲の検査（check.yml）が落ちたまま、雲待ちも立たずに窓が手待ち → 受信箱へ一行（走り一つに一度）。
//   v355（枠 875）は押した後に雲待ちを立てずに札を出し、16:23 の落ちを誰も見ずに 20:11 まで残った。手待ちの間だけ・5 分に一度だけ gh を呼ぶ（作り値は TB_GH_RUNS）
(function () {
  if (!idle || kumoWait) { return; }
  S.ci = S.ci || {}; if (!process.env.TB_GH_RUNS && NOW - (Number(S.ci.at) || 0) < 300) { return; } S.ci.at = NOW;
  let runs = [];
  try {
    if (process.env.TB_GH_RUNS) { runs = JSON.parse(process.env.TB_GH_RUNS); }
    else { const r = cp.spawnSync('gh', ['run', 'list', '--repo', 'kfsr148-art/koushu-handan', '--workflow', 'check.yml', '--branch', 'main', '--limit', '3', '--json', 'databaseId,status,conclusion,displayTitle,createdAt'], { encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL', windowsHide: true }); if (r.status !== 0) { return; } runs = JSON.parse(String(r.stdout || '[]')); }
  } catch (e) { return; }
  if (!Array.isArray(runs) || !runs.length) { return; }
  runs.sort((p, q) => String(q.createdAt || '').localeCompare(String(p.createdAt || '')));
  const top = runs[0]; if (!top || top.status !== 'completed' || top.conclusion !== 'failure') { return; }
  const id = String(top.databaseId || ''); if (!id || S.ci.told === id) { return; }
  S.ci.told = id;
  const line = '雲の検査が落ちたまま（' + TAG + '・枠 889）：' + String(top.displayTitle || '').replace(/[\r\n]/g, ' ').slice(0, 50) + '（走り ' + id + '）。gh run view ' + id + ' --log-failed で元を見て前へ直し、その枠の札に一行足す（作法52 一）。';
  inboxAdd(line); logRow('⑩', line.slice(0, 80), '受信箱へ一行');
  items.push({ k: 'cifail', hand: false, t: '雲の検査が落ちたまま：' + String(top.displayTitle || '').slice(0, 30) });
})();
// ⑪ 枠 891（2026-12-17・本人「黒い窓は止まっているのに、返事パネルは作業中になっている。なんとかしろ」）：
//   イ 窓の合図は手待ち（Stop の後）なのに state.json が「作業中」のまま 10 分 → 異変（本人に見える赤）と受信箱へ一行（同じ Stop に一度）。21:09 の後、終わらない裏の命令が作業中に数えられ続けた
//   ロ 写し（vaio-look）が窓の画面を 2 回続けて読めない → 異変。止まった後は題の頭に印が付き、題の頭で窓を探す台本が見つけられなかった（notfound）
(function () {
  const IDLE_EV = ['Stop', 'idle_prompt', 'StopFailure', 'Interrupted', 'EndTurn'];
  const ST = rj('state.json', null) || rj('../Desktop/mahjong/koushu-handan/state.json', null);
  const stopAt = Number(busy.stopAt) || 0;
  if (ST && String(ST.stat || '') === '作業中' && IDLE_EV.indexOf(EV) >= 0 && stopAt > 0 && NOW - stopAt >= 600 && !kumoWait) {
    const mins = Math.floor((NOW - stopAt) / 60);
    items.push({ k: 'statmis', hand: true, t: '窓は止まっているのにパネルが作業中（止まって ' + mins + '分）' });
    S.statmis = S.statmis || {};
    if (S.statmis.stopAt !== stopAt) { S.statmis.stopAt = stopAt; const line = '窓は止まっているのにパネルが作業中（' + TAG + '・枠 891）：止まって ' + mins + '分。state.json の作業中の訳（裏の仕事の数・合図）を見て直す。'; inboxAdd(line); logRow('⑪', line.slice(0, 80), '受信箱へ一行'); }
  }
  const VM = rj('vaio-snap-meta.json', null);
  if (VM && Number(VM.screenBad) >= 2 && NOW - (Number(VM.at) || 0) < 1800) {
    items.push({ k: 'screenbad', hand: true, t: '窓の画面が読めない（' + VM.screenBad + '回続けて' + (VM.screenWhy ? '・' + String(VM.screenWhy).slice(0, 30) : '') + '）' });
  }
})();
// ⑫ 枠 1000（2026-12-23・本人「直して」）：起こせる待ちがあるのに、手元の下請けが 0 本のまま 5 分 → 異変（hand）。窓が手番中でも手待ちでも出す。
//   起こせる待ち＝イ 段の台帳（job-sync.js count --all）に今すぐ手を付けられる段（[ ]・刻の来た [刻]）がある（数えられた時だけ）／
//     ロ 台帳（orders-open.tsv）の未了の行の頭に「枠 N」があり（鈴の行「頭：橋（合図」は②④が見る）、その枠の段の台帳がまだ無い（段に割っていない）。
//   本数は turn-mark.js の上限の数え方（枠 950）と同じ：subagents.jsonl（URA_LOG）を id ごとに start・stop の刻の順に組み、最後が start で 45 分以内の物。fork・shireitou・web-fetch・claude-code-guide・statusline-setup は数えない。
//   再起動の帯（05:25〜06:15・枠 985 で下請けを出さない間）と使用量の止まりの間は見ない。受信箱・知らせには書かない（パネルの異変と tsumari-log の一行だけ）。戻し方：この塊を消す（tsumari-ban.js.bak-20261223-w1000）。
(function () {
  let nR = 0;
  try { const la = {}, tyOf = {}, lim = NOW - 2700; (process.env.URA_LOG ? fs.readFileSync(process.env.URA_LOG, 'utf8') : tail('subagents.jsonl', 400000)).split('\n').forEach(l => { try { const r = JSON.parse(l); if (r.ev !== 'start' && r.ev !== 'stop') { return; } if (r.ev === 'start' && r.type) { tyOf[r.id] = r.type; } const p = la[r.id]; if (!p || r.at > p.at || (r.at === p.at && r.ev === 'stop')) { la[r.id] = { ev: r.ev, at: r.at }; } } catch (e) { } }); nR = Object.keys(la).filter(k => la[k].ev === 'start' && la[k].at >= lim && la[k].at <= NOW && !/^(fork|shireitou|web-fetch|claude-code-guide|statusline-setup)$/.test(String(tyOf[k] || 'general-purpose'))).length; } catch (e) { nR = 0; }
  const stepNos = new Set(); (ALL.frames || []).filter(f => String(f.state || '') !== '済').forEach(f => { (String(f.name || '').match(/枠[ 　]*([0-9]{3,4})/g) || []).forEach(x => stepNos.add(x.replace(/[^0-9]/g, ''))); });
  const ledNos = []; ledger.forEach(c => { if (!/^未了/.test(String(c[3]).trim()) || /頭：橋（合図/.test(c[2])) { return; } const m = /枠[ 　]*([0-9]{3,4})/.exec(String(c[2] || '')); if (m && !stepNos.has(m[1]) && ledNos.indexOf(m[1]) < 0) { ledNos.push(m[1]); } });
  const stepOpen = ALL.ok ? Number(ALL.open) || 0 : 0;
  const waits = stepOpen > 0 || ledNos.length > 0;
  S.zero = S.zero || {};
  if (!waits || nR > 0 || band() || usageStop()) { S.zero = {}; return; }
  if (!(Number(S.zero.since) > 0)) { S.zero.since = NOW; }
  const mins = Math.floor((NOW - S.zero.since) / 60); if (NOW - S.zero.since < 300) { return; }
  const what = (stepOpen > 0 ? '手を付けられる段 ' + stepOpen : '') + (stepOpen > 0 && ledNos.length ? '・' : '') + (ledNos.length ? '段に割っていない枠 ' + ledNos.slice(0, 5).join('・') : '');
  items.push({ hand: true, k: 'tebura', t: '手元の下請けが 0 本のまま ' + mins + '分（起こせる待ち：' + what + '・窓は' + (running ? '手番中' : '手待ち') + '）→重ならない段を下請けへ' });
  if (S.zero.logged !== S.zero.since) { S.zero.logged = S.zero.since; logRow('⑫', '下請け 0 本 ' + mins + '分・' + what, 'パネルの異変に出した'); }
})();
// ⑨ 枠 818（2026-12-17・本人「許しがどうこうで仕事が止まる…こういう止まり方をする仕組みそのものを直せ」）：
//   窓の命令が権限の見張りに断られたら（窓の記録 *.jsonl の tool_result に断りの字）、その場で止まりの控え（tomari.js・分け「権限」）に書き、
//   本人へ一通鳴らす（ring）。パネルは tomari の「本人へ上げる」を異変に出す（panel-view.js）。札の「返事不要」に埋もれさせない。断られた命令はやり直さない（作法50）。
try {
  const PROJ = process.env.TB_PROJ || path.join(os.homedir(), '.claude', 'projects', 'C--Users-kokoa-Desktop-mahjong-koushu-handan');
  const fl = fs.readdirSync(PROJ).filter(x => /\.jsonl$/.test(x)).map(x => ({ x, t: fs.statSync(path.join(PROJ, x)).mtimeMs })).sort((p, q) => q.t - p.t).slice(0, 2);
  S.denySeen = Array.isArray(S.denySeen) ? S.denySeen.slice(-200) : [];
  const first = !S.denyInit; S.denyInit = 1;
  fl.forEach(o => {
    const fp = path.join(PROJ, o.x), size = fs.statSync(fp).size, fd = fs.openSync(fp, 'r'), n = Math.min(size, 400000), buf = Buffer.alloc(n);
    fs.readSync(fd, buf, 0, n, size - n); fs.closeSync(fd);
    const uses = {};
    buf.toString('utf8').split(NL).forEach(l => {
      if (l.indexOf('tool_') < 0) { return; } let j; try { j = JSON.parse(l); } catch (e) { return; }
      const c = (j.message && Array.isArray(j.message.content)) ? j.message.content : [];
      c.forEach(x => {
        if (x.type === 'tool_use') { uses[x.id] = x.name + ' ' + String((x.input && (x.input.command || x.input.description || x.input.file_path)) || '').slice(0, 80); }
        if (x.type !== 'tool_result' || S.denySeen.indexOf(x.tool_use_id) >= 0) { return; }
        const t = JSON.stringify(x.content || ''); if (!/auto mode classifier|Permission for this action was denied/.test(t)) { return; }
        S.denySeen.push(x.tool_use_id); if (first) { return; }   // 入れた時点の古い断りは見た扱い（鳴らし直さない）
        const why = ((/Reason: \[?([^\].\\]{0,60})/.exec(t)) || [])[1] || '', job = (((/^仕事: (.*)$/m.exec(rd('job-steps.txt')) || [])[1]) || '今の仕事').slice(0, 40);
        try { if (!process.env.TB_NOSEND) { cp.execFileSync(process.execPath, [path.join(__dirname, 'tomari.js'), 'add', '--key', job, '--step', '命令', '--what', '断られた：' + (uses[x.tool_use_id] || '?'), '--got', why, '--kind', '権限', '--next', 'やり直さない。本人の一言を待つ間ほかの仕事を進める'], { encoding: 'utf8', timeout: 20000 }); } } catch (e) { }
        const r = ring('Codeタブで、断られた事をしてよいか一言', '本人の一言が要る：' + job.slice(0, 24), '窓の命令が権限の見張りに断られた：' + (uses[x.tool_use_id] || '?') + NL + '訳：' + why + NL + '窓はやり直さず、ほかの仕事を進めている。');
        found.push({ key: '9|' + x.tool_use_id, f: '⑨', t0: NOW, data: { mark: job, why: '断られた：' + why + '・' + r } });
      });
    });
  });
} catch (e) { }
try { fs.writeFileSync(P('tsumari-state.json'), JSON.stringify(S)); } catch (e) { }
try { fs.writeFileSync(P('tsumari-now.json'), JSON.stringify({ at: NOW, items: items, win: running ? 'run' : 'idle', workers: workersRun })); } catch (e) { }
// 枠 568 二：トラブル帳の再発の確かめ（誤りで詰まり番を止めない）
try { require(path.join(REAL, 'trouble-check.js')); } catch (e) { }
// 枠 572・573：使用量の台帳（usage-band.json が10分より古い時だけ tick・誤りで詰まり番を止めない）
try { const ub = path.join(REAL, 'usage-band.json'); let age = 1e12; try { age = Date.now() - fs.statSync(ub).mtimeMs; } catch (e2) {} if (!process.env.TB_HOME && age > 10 * 60 * 1000) { require('child_process').execFileSync(process.execPath, [path.join(REAL, 'usage-ledger.js'), 'tick'], { timeout: 30000, stdio: 'ignore', killSignal: 'SIGKILL' }); } } catch (e) { }
// 枠 569 四：札の「残りは N の後」を拾う（毎分・誤りで詰まり番を止めない）
try { if (process.env.TB_HOME) process.env.LW_HOME = process.env.LW_HOME || process.env.TB_HOME; require(path.join(REAL, 'later-wait.js')).check(); } catch (e) { }
unlock();
if (process.env.TB_HOME) { process.stdout.write(JSON.stringify({ items: items, inc: Object.keys(S.inc) }) + NL); }
