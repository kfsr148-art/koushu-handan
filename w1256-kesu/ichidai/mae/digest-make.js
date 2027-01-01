// digest-make.js — センコ用の一枚 senko/digest.md を作る（2026-11-23・枠 百八十・本人の決め）。
//   ＊頭に状態の一行（状態・件名・見込み・セッション%・週%・Fable%）、その下に「読み印（senko-read-at.txt）より後の札の本文だけを新しい順に」。読み印が進めば古い札は消える。
//   ＊今の写し（status.md・notices.json・brief.txt）は触らない。これは足すだけの一枚。
//   ＊git-push.ps1 が koushu-state へ state.json・notices.json を押す前に呼ぶ（押しのたびに書き直す）。置き場 <repo>/senko-digest.md → koushu-state の senko/digest.md へ写される。
//   使い方：node digest-make.js [<repo の道>]   （repo 既定 C:/Users/user/Desktop/mahjong/koushu-handan）。材料は repo の state.json・notices.json・usage.json と ~/.claude/senko-read-at.txt。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const REPO = (process.argv[2] || 'C:/Users/user/Desktop/mahjong/koushu-handan').replace(/\\/g, '/');
const HOME = process.env.DIGEST_HOME || path.join(os.homedir(), '.claude');
const rdj = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { return null; } };
const p2 = n => String(n).padStart(2, '0');
// 枠 百八十二：受け取りの一行。橋の受領の記録（台帳 orders-open.tsv の受け口『橋（文書の枠を読む）』の行）から毎回計算する（手で書かない）。
//   受け取り済み＝項目が『（橋）枠 …』に替わっている行（窓が bridge-ledger.js で替えた＝受領の行を橋に書いた）。まだ＝『（枠）全文は orders-full.jsonl …』のまま未了の鈴の行。
function recvLine() {
  try {
    const raw = fs.readFileSync(path.join(HOME, 'orders-open.tsv'), 'utf8').split(/\r?\n/).filter(Boolean);
    const rows = raw.slice(-400).map(l => l.split(String.fromCharCode(9))).filter(c => c.length >= 4 && /橋（文書の枠を読む）/.test(c[1]));
    // 2026-11-23 棚 #14（枠 百九十三）：鈴の字（senko-bells.tsv・senko-peek.js が控える）から枠の番号を拾い、まだ受け取っていない枠を番号で出す。番号が無ければ今までどおり時刻だけ。
    const bells = []; try { fs.readFileSync(path.join(HOME, 'senko-bells.tsv'), 'utf8').split(String.fromCharCode(10)).filter(Boolean).slice(-100).forEach(l => { const c = l.split(String.fromCharCode(9)); const t = Date.parse((c[0] || '').replace(' ', 'T')); const m = /枠[ 　]*([0-9一二三四五六七八九十百]+)/.exec(c[1] || ''); if (t && m) { bells.push({ t: t, no: '枠 ' + m[1] }); } }); } catch (e) { }
    const noOf = at => { const t = Date.parse(String(at).replace(' ', 'T')); let best = null; bells.forEach(b => { const d = Math.abs(b.t - t); if (d <= 120000 && (!best || d < best.d)) { best = { d: d, no: b.no }; } }); return best ? best.no : ''; };
    let last = null; const wait = [];
    // 枠 969：「まだ受け取っていない」は uketori.js の決め（受領を先に書いてから読んだ鈴＝★1・閉じた鈴・frame-in 済みは受けた側）。読めない時は今まで通り台帳の状態で
    let ukRecv = () => false; try { const UK = require(path.join(__dirname, 'uketori.js')), UL = UK.load(HOME); ukRecv = at => UK.received(at, UL).ok; } catch (e) { }
    rows.forEach(c => {
      // 枠 745（2026-12-15）：737 から台帳の行が「（橋）【Codeタブへ】枠 N：…」になり、ここに当たらず受領が 736 で止まった（w744 の 1）。
      //   「（橋）」の後ろに任意の【…】を許す。一行に二枠（「・」でつないだ頭）が入る行は全部の番号を拾う。
      let m = /^（橋）(?:（橋）)?(?:橋の)?(?:【[^】]*】)?(枠 [^（：]+)/.exec(c[2] || '');
      if (m) { const all = [], re = /(?:^（橋）(?:（橋）)?(?:橋の)?|・)(?:【[^】]*】)?枠 ([0-9]+)/g; let k; while ((k = re.exec(c[2] || ''))) { all.push(k[1]); } if (all.length > 1) { m = [null, '枠 ' + all.join('・')]; } }
      if (!m && /^（橋）橋（合図/.test(c[2] || '') && !/^未了/.test(c[3] || '')) { const bn0 = noOf(c[0]); if (bn0) { m = [null, bn0]; } }   /* 枠 三百十七（2026-11-26）：窓が枠の頭でなく鈴の題（橋（合図 …））のまま受けた行も、鈴の番号で『受け取り済み』に数える（枠 三百十六が「最後に受け取った枠 三百十五」のまま出た元） */   /* 枠 二百六十三：『橋の枠 N：…』の題も受け取り済みに数える（前は『枠 N』の頭だけで、枠 239 のまま止まって見えた） */
      if (m) { if (!last || c[0] > last.at) { last = { at: c[0], name: m[1].trim() }; } return; }
      if (/^（枠）全文は orders-full\.jsonl/.test(c[2] || '') && !/^(済|未了：(引き継ぎ先|一件目と同じ)|該当せず)/.test(c[3] || '') && !/^済/.test(c[3] || '') && !ukRecv(c[0])) { const hm = /頭：橋（合図 ([0-9:]+)）/.exec(c[2]); const bn = noOf(c[0]); wait.push(bn ? bn + '（鈴 ' + c[0].slice(11) + '）' : '合図 ' + (hm ? hm[1] : c[0].slice(11, 16)) + '（鈴 ' + c[0].slice(11) + '）'); }
    });
    // 枠 1037 足し 2（2026-12-24）：鈴を返した時（kurabe-ng.json の ok:false）は、返した鈴の枠の番号と足りない枠の番号を受領の行に出す
    let back = ''; try { const kj = JSON.parse(fs.readFileSync(path.join(HOME, 'kurabe-ng.json'), 'utf8').replace(/^\uFEFF/, '')); if (kj && kj.ok === false) { const bm = /枠[ 　]*([0-9]+)/.exec(String(kj.bell || '')); back = '／返した鈴：' + (bm ? '枠 ' + bm[1] : '番号なし') + '（' + String(kj.at || '').slice(5, 16) + '）・足りない枠：' + (kj.missing && kj.missing.length ? kj.missing.map(n => '枠 ' + n).join('・') : 'なし（' + String(kj.why || '訳なし') + '）'); } } catch (e) { }
    return '受領：最後に受け取った枠 ' + (last ? last.name + '（' + last.at.slice(5) + '）' : '—') + '／まだ受け取っていない枠：' + (wait.length ? wait.join('、') : 'なし') + back;
  } catch (e) { return '受領：（読めない）'; }
}
// 枠 三百三十七（2026-11-26）：VAIOの写し（vaio-look.js が書く senko/vaio-snap.md）の頭の一行。刻・番地・窓の状態・今の段・落ちた走りの有無・空きメモリ。中身は番地に置き、短く収める。
const snapAge = s => { const t = Date.parse(String(s || '').replace(' ', 'T')); if (!t) { return ''; } const mn = Math.floor((Date.now() - t) / 60000); return mn > 5 ? '【古い：' + mn + '分前の写し】' : ''; };   // 枠 530：5分より古い写しに印
function vaioLine() {
  // 枠 四百八十八（2026-12-03）：5分おきの撮りため（snap-ring.js が koushu-state の senko/snap-ring/ に置く）の一番新しい写しを先に読む。無い時だけ vaio-snap.md の meta へ落ちる。
  try {
    const RD = (process.env.DIGEST_RING || 'C:/Users/user/Desktop/mahjong/koushu-state/senko/snap-ring');
    const fn = fs.readdirSync(RD).filter(f => /^[0-9]{8}-[0-9]{6}\.md$/.test(f)).sort().pop();
    if (fn) {
      const t = fs.readFileSync(path.join(RD, fn), 'utf8');
      const at = /書いた刻：([0-9-]+ [0-9:]+)/.exec(t);
      const js = t.indexOf('段の台帳'); let step = '';
      if (js >= 0) { step = (t.slice(js).split(/\r?\n/).find(l => l.length > 4 && l.charAt(0) === '[' && l.charAt(1) !== 'x' && l.charAt(2) === ']') || '').slice(4, 44); }
      const memo = /空きメモリ ([0-9]+)MB/.exec(t);
      return 'VAIOの写し：書いた刻 ' + (at ? at[1] : '—') + snapAge(at ? at[1] : '') + '／番地 senko/snap-ring/' + fn + '／今の段 ' + (step || '—') + '／落ちた走り ' + (/落ちた走り無し/.test(t) ? '無し' : 'あり') + '／空きメモリ ' + (memo ? memo[1] + 'MB' : '—');
    }
  } catch (e) { }
  try {
    const m = JSON.parse(fs.readFileSync(path.join(HOME, 'vaio-snap-meta.json'), 'utf8').replace(/^﻿/, ''));
    return 'VAIOの写し：書いた刻 ' + m.atStr + snapAge(m.atStr) + '／番地 senko/vaio-snap.md／窓 ' + (m.win || '—') + '／今の段 ' + (m.step || '—') + '／落ちた走り ' + (m.failed ? 'あり' : '無し') + '／空きメモリ ' + (m.freeMB === null || m.freeMB === undefined ? '—' : m.freeMB + 'MB');
  } catch (e) { return 'VAIOの写し：まだ無い（様子を写す・まとめて写す・snap-ask で作る）／番地 senko/vaio-snap.md'; }
}
// 枠 三百八十五（2026-11-27）：頭の三行（消えた段・雲の落ちた走り・一番古い待ち）。今ある行と写しの仕組みは変えない。
const cut = (s, n) => { s = String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ').trim(); return s.length > n ? s.slice(0, n) + '…' : s; };
function readSteps(txt) {
  const o = { job: '', frames: [], rows: [] };
  String(txt || '').replace(/^﻿/, '').split(/\r?\n/).forEach(l => {
    const z = l.trim(); let m;
    if ((m = /^仕事:[ 　]*(.*)$/.exec(z))) { o.job = m[1].trim(); }
    else if ((m = /^枠:[ 　]*(.*)$/.exec(z))) { o.frames = m[1].split(/[・,、]/).map(x => x.trim()).filter(Boolean); }
    else if ((m = /^\[( |x|X|雲|決|下)\][ 　]*(.*)$/.exec(z))) { o.rows.push({ k: m[1] === 'X' ? 'x' : m[1], t: m[2] }); }
  });
  return o;
}
// 枠 728：全部の枠（job-steps/ の全部）の残りは job-sync.js count --all（JSON 一行）で取る。呼びがこけた・JSON が読めない時は「残りあり」（open=1）に倒す
let countAllMemo = null;
function countAll() {
  if (countAllMemo) { return countAllMemo; }
  try {
    const env = Object.assign({}, process.env); if (process.env.DIGEST_HOME && !process.env.JS_ROOT) { env.JS_ROOT = HOME; }
    const r = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'job-sync.js'), 'count', '--all'], { encoding: 'utf8', timeout: 20000, killSignal: 'SIGKILL', windowsHide: true, env: env });
    const j = r.status === 0 ? JSON.parse(String(r.stdout || '').trim().split(/\r?\n/).pop()) : null;
    countAllMemo = (j && typeof j.open === 'number') ? { ok: true, open: j.open, kime: Number(j.kime) || 0, kumo: Number(j.kumo) || 0, frames: Array.isArray(j.frames) ? j.frames : [] } : { ok: false, open: 1, kime: 0, kumo: 0, frames: [] };
  } catch (e) { countAllMemo = { ok: false, open: 1, kime: 0, kumo: 0, frames: [] }; }
  return countAllMemo;
}
function allDone() { const a = countAll(); return a.ok && a.open + a.kime + a.kumo === 0; }
// ① 消えた段：段の台帳が別の仕事（名も枠も違う）に替わった時、前の仕事の済んでいない段で、今の台帳にも預け（job-stack.json＝順番待ち）にも無い物。
//   前の姿は digest-steps-state.json に控える（まとめを作る刻ごと。そのあいだの動きは job-sync.log で確かめる）。出すのは24時間・戻ってきた段は落とす。
const stepKey = s => String(s == null ? '' : s).replace(/〔手：[^〕]*〕/g, '').trim();
function lostLine(now) {
  try {
    const SF = path.join(HOME, 'digest-steps-state.json');
    const prev = rdj(SF) || {};
    let txt = null; try { txt = fs.readFileSync(path.join(HOME, 'job-steps.txt'), 'utf8'); } catch (e) { txt = null; }
    const cur = txt === null ? null : readSteps(txt);
    let stack = [], stackOk = true;
    try { stack = JSON.parse(fs.readFileSync(path.join(HOME, 'job-stack.json'), 'utf8').replace(/^﻿/, '')) || []; } catch (e) { stackOk = e.code === 'ENOENT'; }
    let lost = (Array.isArray(prev.lost) ? prev.lost : []).filter(x => now - x.at < 24 * 3600);
    if (cur && cur.job && stackOk) {
      /* 枠 1002 6 回目：段の字は〔手：…〕（渡し・終わった）を外して比べる。写しと台帳で印の段目が違っても同じ段 */
      const held = []; cur.rows.forEach(r => held.push(stepKey(r.t))); stack.forEach(j => readSteps(j && j.steps).rows.forEach(r => held.push(stepKey(r.t))));
      // 枠 728：一枠1台帳。写しが別の枠に替わっても、枠ごとの台帳（job-steps/<名>.txt）に残る段は消えていない（count --all は数だけなので段の字は台帳から読む）
      const frameJobs = [];
      try { fs.readdirSync(path.join(HOME, 'job-steps')).filter(f => /\.txt$/.test(f)).forEach(f => { let t = ''; try { t = fs.readFileSync(path.join(HOME, 'job-steps', f), 'utf8'); } catch (e) { } const o = readSteps(t); if (o.job) { frameJobs.push(o.job); } o.rows.forEach(r => held.push(stepKey(r.t))); }); } catch (e) { }
      countAll().frames.forEach(f => { if (f && f.name) { frameJobs.push(String(f.name)); } });
      const p = prev.snap;
      if (p && p.job && p.job !== cur.job && !(p.frames || []).some(x => cur.frames.indexOf(x) >= 0)) {
        const prows = p.rows || [];
        let left = prows.filter(r => r.k !== 'x');
        // 控えた後に job-sync で済にした分は消えた段に数えない
        let log = []; try { log = fs.readFileSync(path.join(HOME, 'job-sync.log'), 'utf8').split(/\r?\n/).slice(-300); } catch (e) { }
        let lastDone = null;
        log.forEach(l => {
          const c = l.split('\t'); if (c.length < 4) { return; }
          const t = Math.floor(Date.parse(String(c[0]).replace(' ', 'T')) / 1000); if (!t || t < p.at - 2) { return; }
          const head = '仕事「' + p.job + '」段 '; if (c[3].indexOf(head) !== 0) { return; }
          const m = /^([0-9]+)\/([0-9]+)/.exec(c[3].slice(head.length)); if (m) { lastDone = { d: Number(m[1]), t: Number(m[2]) }; }
        });
        if (lastDone) {
          if (lastDone.d >= lastDone.t) { left = []; }
          else if (lastDone.t === prows.length) { left = left.slice(Math.max(0, lastDone.d - (prows.length - left.length))); }
        }
        left.forEach(r => { const sk = stepKey(r.t); if (held.indexOf(sk) < 0 && !lost.some(x => x.job === p.job && stepKey(x.step) === sk)) { lost.push({ at: now, job: p.job, step: sk }); } });
      }
      // 戻ってきた段（今の仕事か預けに同じ仕事がまた現れた）は落とす
      const backJobs = [cur.job].concat(stack.map(j => j && j.job)).concat(frameJobs);
      lost = lost.filter(x => !(backJobs.indexOf(x.job) >= 0 && held.indexOf(stepKey(x.step)) >= 0)).slice(-20);
      try { const tmp = SF + '.' + process.pid + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ snap: { at: now, job: cur.job, frames: cur.frames, rows: cur.rows }, lost: lost })); fs.renameSync(tmp, SF); } catch (e) { }
    }
    if (!lost.length) { return '消えた段：無し'; }
    return '消えた段：' + lost.slice(-3).map(x => '『' + cut(x.step, 40) + '』（' + cut(x.job, 24) + '）').join('、') + (lost.length > 3 ? ' ほか' + (lost.length - 3) + '件' : '');
  } catch (e) { return '消えた段：（読めない）'; }
}
// ② 雲の落ちた走り：gh は押しを待たせないよう、まとめは控え（digest-fail-cache.json）を読むだけ。5分より古ければ切り離して取り直す。
const FAIL_REPOS = ['koushu-handan', 'koushu-state'];
function refreshFails(now) {
  const old = rdj(path.join(HOME, 'digest-fail-cache.json')) || {};
  const out = { repos: old.repos || {} };
  FAIL_REPOS.forEach(n => {
    try {
      const r = require('child_process').spawnSync('gh', ['run', 'list', '--repo', 'kfsr148-art/' + n, '--status', 'failure', '--limit', '1', '--json', 'displayTitle,workflowName,createdAt'], { encoding: 'utf8', timeout: 20000, windowsHide: true });
      if (r.status !== 0) { return; }
      const a = JSON.parse(String(r.stdout || ''));
      out.repos[n] = { at: now, item: a[0] ? { title: a[0].displayTitle, wf: a[0].workflowName, created: a[0].createdAt } : null };
      // 枠 738：落ちの後に同じ workflow の走りが通っていれば、落ちは済んだ物として外す（後の成功の刻を控える）
      if (a[0]) { try { const r2 = require("child_process").spawnSync("gh", ["run", "list", "--repo", "kfsr148-art/" + n, "--workflow", a[0].workflowName, "--limit", "20", "--json", "createdAt,conclusion"], { encoding: "utf8", timeout: 20000, windowsHide: true }); if (r2.status === 0) { const s2 = JSON.parse(String(r2.stdout || "")); const ok2 = s2.filter(x => x && x.conclusion === "success").sort((x, y) => Date.parse(y.createdAt) - Date.parse(x.createdAt)); s2.length = 0; if (ok2[0]) { s2.push(ok2[0]); }   /* 枠 749：--status success の絞りは新しい成功（04:48 の 840d51a0a）を返さなかったので、絞らず 20 本から success を選ぶ */
          if (s2[0] && Date.parse(s2[0].createdAt) > Date.parse(a[0].createdAt)) { out.repos[n].item.fixedAt = s2[0].createdAt; } } } catch (e) { } }
    } catch (e) { }
  });
  const f = path.join(HOME, 'digest-fail-cache.json'), tmp = f + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(out)); fs.renameSync(tmp, f);
}
function failLine(now) {
  try {
    const c = rdj(path.join(HOME, 'digest-fail-cache.json')) || {}; const repos = c.repos || {};
    const stale = FAIL_REPOS.some(n => !repos[n] || now - repos[n].at >= 300);
    if (stale && !process.env.DIGEST_NOGH) {
      const tf = path.join(HOME, 'digest-fail-try.txt'); let tried = 0; try { tried = Number(fs.readFileSync(tf, 'utf8')) || 0; } catch (e) { }
      if (now - tried >= 120) { fs.writeFileSync(tf, String(now)); require('child_process').spawn(process.execPath, [__filename, '--refresh-fails'], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); }
    }
    const bad = [], unread = [];
    FAIL_REPOS.forEach(n => {
      const e = repos[n];
      if (!e || now - e.at > 1800) { unread.push(n); return; }
      const it = e.item, t = it ? Date.parse(it.created) : 0;
      if (!it || !t || now - t / 1000 > 24 * 3600 || it.fixedAt) { return; }   // 枠 738：後に通った落ちは出さない
      const d = new Date(t);
      bad.push(n + '『' + cut(it.title, 40) + '』（' + cut(it.wf, 20) + '・' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + '）');
    });
    const tail = unread.length ? '（' + unread.join('・') + ' は読めていない）' : '';
    if (bad.length) { return '雲の落ちた走り：' + bad.join('／') + tail; }
    return '雲の落ちた走り：' + (unread.length === FAIL_REPOS.length ? '（読めていない）' : '無し' + tail);
  } catch (e) { return '雲の落ちた走り：（読めない）'; }
}
// ③ 一番古い待ち：数え方は oldest-wait.js のまま（未了・受けてから24時間以内）。
function oldestLine(now) {
  try {
    const ow = require(HOME + '/oldest-wait.js').compute(now * 1000);
    if (ow.unknown) { return '一番古い待ち：言い切れない（窓が作業中で、受け持つ枠が控えに無い）'; }
    return ow.n > 0 ? '一番古い待ち：' + ow.label + '（' + ow.minutes + '分待ち）' : '一番古い待ち：無し';
  } catch (e) { return '一番古い待ち：（読めない）'; }
}
// 枠 548（棚 #40 案A・2026-12-08）：知らせのまとめの一行。notice-daily-state.json の day（最後にまとめを出した日）と notice-weekly.txt の一行（7日以内に書かれた物だけ）。両方無ければ出さない。
function noticeLine(now) {
  let day = '', wk = '';
  try { const s = rdj(path.join(HOME, 'notice-daily-state.json')); const m = /^[0-9]{4}-([0-9]{2})-([0-9]{2})/.exec(String((s && s.day) || '')); if (m) { day = m[1] + '-' + m[2]; } } catch (e) { }
  try { const f = path.join(HOME, 'notice-weekly.txt'); if (now * 1000 - fs.statSync(f).mtimeMs <= 7 * 86400000) { const l = fs.readFileSync(f, 'utf8').replace(/^﻿/, '').split(/\r?\n/).filter(Boolean).pop() || ''; const i = l.indexOf(String.fromCharCode(9)); wk = cut(i >= 0 ? l.slice(i + 1) : l, 300); } } catch (e) { }
  if (!day && !wk) { return ''; }
  return '知らせ：最後のまとめ ' + (day || '—') + (wk ? '／週の見直し：' + wk : '');
}
// 枠 657（2026-12-11）：一番上（写した刻の行のすぐ下）に「## むだ帳の学んだ事」。枝 senko の senko/muda-*.md（名の新しい順）の
//   「学んだ事」の節の行をそのまま写す（合わせて10行まで）。取りは --refresh-muda（git fetch --depth 1 origin senko・20秒まで）で控え muda-cache.json へ。
//   控えが2分より古ければ裏で取り直し、控えが無い時だけその場で取る。無い・読めない時は「むだ帳：読めなかった」と一行出す（黙って抜かない）。
const MUDA_STATE = process.env.DIGEST_STATE_REPO || 'C:/Users/user/Desktop/mahjong/koushu-state';
const MUDA_CACHE = path.join(os.homedir(), '.claude', 'muda-cache.json');
function refreshMuda() {
  const cpm = require('child_process');
  /* 枠 879（2026-12-17）：koushu-state の .git/shallow.lock が 11:53 から残り（落ちた git の残り）、同じ物を使う浅い取り（--depth）が全部こけて「読めなかった」が出続けた。
     むだ帳の取りは自分だけの入れ物（~/.claude/muda-repo）に移し、ほかの git と錠を分け合わない。番地は koushu-state の origin を借りる。 */
  const MUDA_REPO = path.join(os.homedir(), '.claude', 'muda-repo');
  const run = a => cpm.spawnSync('git', ['-C', MUDA_REPO].concat(a), { encoding: 'utf8', timeout: 20000, windowsHide: true });
  if (!fs.existsSync(path.join(MUDA_REPO, '.git'))) { fs.mkdirSync(MUDA_REPO, { recursive: true }); cpm.spawnSync('git', ['init', '-q', MUDA_REPO], { timeout: 20000, windowsHide: true }); }
  const url = String((cpm.spawnSync('git', ['-C', MUDA_STATE, 'remote', 'get-url', 'origin'], { encoding: 'utf8', timeout: 10000, windowsHide: true }).stdout) || '').trim();
  const f = url ? run(['fetch', '-q', '--depth', '1', url, 'senko']) : { status: 1 };
  if (f.status !== 0) { fs.writeFileSync(MUDA_CACHE, JSON.stringify({ at: Date.now(), ok: false })); return; }
  const ls = run(['ls-tree', '--name-only', 'FETCH_HEAD', 'senko/']);
  const names = String(ls.stdout || '').split(/\r?\n/).filter(n => /^senko\/muda-[^/]*\.md$/.test(n)).sort().reverse();
  const lines = [];
  for (const n of names) {
    const t = run(['show', 'FETCH_HEAD:' + n]); if (t.status !== 0) continue;
    let on = false;
    for (const l of String(t.stdout || '').split(/\r?\n/)) {
      if (/^#*[ ]*学んだ事[：:]?[ ]*$/.test(l.trim())) { on = true; continue; }
      if (!on) continue;
      if (/^#/.test(l) || /[：:]$/.test(l.trim()) && !/^[-*・]/.test(l.trim())) break;   // 次の節で終わる
      if (!l.trim()) { if (lines.length) continue; else continue; }
      lines.push(l.trim());
    }
  }
  fs.writeFileSync(MUDA_CACHE, JSON.stringify({ at: Date.now(), ok: true, files: names.length, lines }));
}
function mudaSection() {
  let c = null; try { c = JSON.parse(fs.readFileSync(MUDA_CACHE, 'utf8')); } catch (e) { }
  if (!c) { try { refreshMuda(); c = JSON.parse(fs.readFileSync(MUDA_CACHE, 'utf8')); } catch (e) { c = null; } }
  else if (Date.now() - (c.at || 0) > 120000) { try { require('child_process').spawn(process.execPath, [__filename, '--refresh-muda'], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); } catch (e) { } }
  const L = ['## むだ帳の学んだ事'];
  if (!c || !c.ok || !c.files || !(c.lines || []).length) L.push('むだ帳：読めなかった'); else c.lines.forEach(l => L.push(l));
  L.push('');
  return L;
}
function build(now) {
  const st = rdj(REPO + '/state.json') || {}, nt = rdj(REPO + '/notices.json'), us = rdj(REPO + '/usage.json');
  const rows = Array.isArray(nt) ? nt : ((nt && nt.rows) || []);
  let readAt = 0; try { const t = fs.readFileSync(path.join(HOME, 'senko-read-at.txt'), 'utf8').replace(/^\uFEFF/, '').trim(); const m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})[ T]([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(t); if (m) { readAt = Math.floor(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() / 1000); } } catch (e) { }
  const rl = st.rl || {};
  let sess = (typeof rl.s === 'number') ? rl.s : null, week = (typeof rl.w === 'number') ? rl.w : null, fable = null;
  try { ((us && us.body && us.body.limits) || []).forEach(L => { if (typeof L.percent !== 'number') { return; } if (L.kind === 'session' && sess === null) { sess = L.percent; } else if (L.kind === 'weekly_all' && week === null) { week = L.percent; } else if (L.kind === 'weekly_scoped') { fable = L.percent; } }); } catch (e) { }
  const pc = v => (v === null || v === undefined) ? '—' : (Math.round(v) + '%');
  const one = s => String(s == null ? '' : s).split(String.fromCharCode(10)).join(' ').trim();
  /* 枠 二百六十九：件名の元は state.json の subj（控えの件名）。札が済んで段が全部済んでいる間は『待ち』、次の枠が来る（段が立つ）までその件名に戻る */
  /* 枠 二百七十七・二百七十九：待ちは件数でなく『一番古い待ちが経った時間』で見る。60分を過ぎたら状態の一行に『待ち：枠 N が M分』 */
  let waitTxt = ''; try { const ow = require(HOME + '/oldest-wait.js').compute(now * 1000); try { fs.writeFileSync(path.join(HOME, 'wait-oldest.json'), JSON.stringify(ow)); } catch (e) { } if (ow.n > 0 && ow.minutes >= 60) { waitTxt = '｜待ち：' + ow.label + ' が ' + ow.minutes + '分（一番古い待ち）'; } } catch (e) { }
  let subjShow = one(st.subj);
  try { const js = fs.readFileSync(path.join(HOME, 'job-steps.txt'), 'utf8').split(/\r?\n/).filter(l => /^\[( |x|X|雲|決|下)\]/.test(l)); if (js.length && js.every(l => /^\[[xX]\]/.test(l)) && allDone()) { subjShow = '待ち（次の枠を待っている・前の仕事の札は済み）'; } } catch (e) { }   /* 枠 728：写しが全部済みでも、全部の枠（count --all）に [ ]・[決]・[雲] が残る間は『待ち』にしない（数えられない時も残りありと見る） */
  /* 枠 四百八十八：答え済みの問い（yoshi-open.tsv に無い印）を件名から外す・雲待ち（kumo-wait.txt が waiting）の間は、その待ちの題と終了予定（eta）を件名と見込みに出す */
  let mikomiShow = (one(st.stat) === '待機中' || /^待ち（次の枠を待っている/.test(subjShow)) ? '' : one(st.mikomi);   /* 枠 926：仕事が無い時は前の仕事の見込みを出さない */
  try { let open = ''; try { open = fs.readFileSync(path.join(HOME, 'yoshi-open.tsv'), 'utf8'); } catch (e) { } subjShow = subjShow.replace(/[・（(]?問い (y[0-9]{4}-[0-9]{4}) の答え待ち[）)]?/g, (all, mk) => open.indexOf(mk) >= 0 ? all : '').trim(); } catch (e) { }
  try { const kw = {}; fs.readFileSync(path.join(HOME, 'kumo-wait.txt'), 'utf8').replace(/^﻿/, '').split(/\r?\n/).forEach(l => { const i = l.indexOf('='); if (i > 0) { kw[l.slice(0, i)] = l.slice(i + 1); } }); if (kw.state === 'waiting' && kw.subj) { subjShow = kw.subj; mikomiShow = '雲待ち・終了予定 ' + (/^[0-9]+$/.test(kw.eta || '') ? (function (e) { const t = new Date(+e * 1000); return p2(t.getHours()) + ':' + p2(t.getMinutes()); })(kw.eta) : (kw.eta || '未定')); } } catch (e) { }
  // 2026-12-03 枠 491：件名の枠の番号は算用数字で出す
  try { const kn = s => { const dg = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 }, un = { '十': 10, '百': 100, '千': 1000 }; let t = 0, c = 0; for (const ch of s) { if (dg[ch]) c = dg[ch]; else if (un[ch]) { t += (c || 1) * un[ch]; c = 0; } } return String(t + c); }; subjShow = String(subjShow || '').replace(/枠[ 　]?([一二三四五六七八九十百千]+(?:・[一二三四五六七八九十百千]+)*)/g, (a, g) => '枠 ' + g.split('・').map(kn).join('・')); } catch (e) { }
  const head = '状態：' + (one(st.stat) || '—') + '｜件名：' + (subjShow || '—') + '｜見込み：' + (mikomiShow || '—') + '｜セッション ' + pc(sess) + '｜週 ' + pc(week) + '｜Fable ' + pc(fable);
  // 枠 百八十六：棚へ回した枠（shelf-turned.txt の最後の行・6時間のあいだ）を状態の一行へ
  let turned = '';
  try {
    const ls = fs.readFileSync(path.join(HOME, 'shelf-turned.txt'), 'utf8').split(String.fromCharCode(10)).map(x => x.split(String.fromCharCode(13)).join('')).filter(Boolean);
    const c = ls[ls.length - 1].split(String.fromCharCode(9)), m = /^([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(c[0] || '');
    if (m && now - Math.floor(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() / 1000) < 6 * 3600) { turned = '｜棚へ回した：' + c[1] + '（見積もり ' + c[2] + '%・今の週 ' + c[3] + '%）'; }
  } catch (e) { }
  const d = new Date(now * 1000), stamp = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
  /* 枠 二百七十：パネルの『まとめて写す N件』と同じ数え方（panel-core.js の todoList＝札＋押し通知・読み印より後・数える所を一か所に）。core が読めない時だけ昔の数え方 */
  let todo = null;
  try { const core = require(REPO + '/panel-core.js'); const sj = rdj(REPO + '/ntfy-sent.json'); const sent = Array.isArray(sj) ? sj : ((sj && sj.items) || []); todo = core.todoList({ rows: rows, ntfySent: sent, readAt: readAt }); } catch (e) { todo = null; }
  const fresh = todo ? todo.filter(m => m.kind === 'card').map(m => m.card).sort((a, b) => b.time - a.time).slice(0, 60) : rows.filter(r => r && typeof r.time === 'number' && r.time > readAt && !/^写せます（[0-9]+件）$/.test(String(r.message || '').trim())).sort((a, b) => b.time - a.time).slice(0, 60);
  const ntfyOnly = todo ? todo.filter(m => m.kind === 'ntfy') : [];
  const nAll = todo ? todo.length : fresh.length;
  let kurabeNg = ''; try { kurabeNg = require(path.join(__dirname, 'kurabe-check.js')).ngLine(HOME); } catch (e) { }   // 枠 970：比べ表が足りずに返した鈴は、写した刻のすぐ下（一番上）に出す
  const L = ['# 写した刻 ' + stamp + '（中身が同じ間は15分に一度だけ打ち直す・20分を過ぎていたら古い写し）', ''].concat(kurabeNg ? ['## ' + kurabeNg, ''] : [],mudaSection(), ['# 窓の状態と、読み印より後の札（センコ用の一枚）', '', (function () { try { const g = require(path.join(os.homedir(), '.claude', 'genjou-make.js')); try { g.write(REPO); } catch (e1) {} return g.headLine() + '（枠 568・senko/genjou.md）'; } catch (e) { return ''; } })(), '', head + turned + waitTxt].concat(noticeLine(now) || []).concat([recvLine(), vaioLine(), lostLine(now), failLine(now), oldestLine(now), '', '書いた刻：' + stamp + '／読み印：' + (readAt ? new Date(readAt * 1000).toLocaleString('sv-SE') : '無し') + '／札 ' + nAll + '件（パネルの『まとめて写す』の残りと同じ数・読み印より後・新しい順）' + (ntfyOnly.length ? '（うち札にならない押し通知 ' + ntfyOnly.length + '件）' : ''), '']));
  fresh.forEach(r => { const t = new Date(r.time * 1000); L.push('## ' + String(r.title || '(題なし)') + '｜' + p2(t.getMonth() + 1) + '-' + p2(t.getDate()) + ' ' + p2(t.getHours()) + ':' + p2(t.getMinutes())); L.push(''); L.push(String(r.message || '').trim().slice(0, 6000)); L.push(''); });
  ntfyOnly.forEach(m => { const t = new Date(m.t * 1000); L.push('## （押し通知）' + String(m.ntfy && m.ntfy.title || '(題なし)') + '｜' + p2(t.getMonth() + 1) + '-' + p2(t.getDate()) + ' ' + p2(t.getHours()) + ':' + p2(t.getMinutes())); L.push(''); });
  if (!nAll) { L.push('（読み印より後の札はありません）', ''); }
  return L.join('\n');
}
// 枠 569 二：digest の中身の比べ（刻の行を除く）と、前に書いた刻（「# 写した刻」の行）。正規表現の数字は [0-9] で書く（作法34）
const DIGEST_ALIVE_SEC = 840;
function digestNorm(t) { return String(t || '').split(String.fromCharCode(10)).filter(l => !/^# 写した刻 /.test(l)).map(l => l.replace(/^書いた刻：[0-9: -]+／/, () => '書いた刻：#／').replace(/^VAIOの写し：書いた刻 [0-9: -]+／番地 [^／]*／/, () => 'VAIOの写し：#／').replace(/空きメモリ [0-9]+MB/, () => '空きメモリ #MB')).join(String.fromCharCode(10)); }
function digestStampSec(t) { const m = /^# 写した刻 ([0-9]{4})-([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2}):([0-9]{2})/.exec(String(t || '')); return m ? Math.floor(new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() / 1000) : 0; }
if (require.main === module && process.argv.indexOf('--refresh-muda') >= 0) {
  try { refreshMuda(); } catch (e) { process.exit(1); }
} else if (require.main === module && process.argv.indexOf('--refresh-fails') >= 0) {
  try { refreshFails(Math.floor(Date.now() / 1000)); } catch (e) { process.exit(1); }
} else if (require.main === module) {
  const KAN570 = (t) => { try { return require(require('path').join(require('os').homedir(), '.claude', 'kansuji.js')).toArabic(String(t)).text; } catch (e) { return t; } };   // 枠 570・571：数は算用数字に
  // 枠 569 二（2026-12-09）：刻の行（「# 写した刻」「書いた刻：」「VAIOの写し」の刻・番地・空きメモリ）を除いた中身が前と同じなら書かない（押しに載らない）。前に書いてから840秒（state.json の15分の打ち直しより少し短く）たった時だけ打ち直す
  try { const DF = REPO + '/senko-digest.md', nowS = Math.floor(Date.now() / 1000), txt = KAN570(build(nowS)); let old = ''; try { old = fs.readFileSync(DF, 'utf8'); } catch (e) { } if (!(old && digestNorm(old) === digestNorm(txt) && nowS - digestStampSec(old) < DIGEST_ALIVE_SEC)) { fs.writeFileSync(DF, txt); } } catch (e) { process.exit(1); }
}
module.exports = { digestNorm, digestStampSec, DIGEST_ALIVE_SEC, build, noticeLine, recvLine, lostLine, failLine, oldestLine, refreshFails };
