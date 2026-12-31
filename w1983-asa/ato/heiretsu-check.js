// heiretsu-check.js — 枠 967（2026-12-22・本人「同時に回してくれないと、いつまで経っても終わらない」）
//   待っている枠が、触る書き物の重ならない組で二つ以上あり、下請けが一本も走っていない（窓だけで一本ずつ回している）時は、異変（ochita.js・種類 heiretsu）に出す。
//   並べられる時に並んでいれば、または待ちの組が一つ以下なら ok（異変を消す）。
//   組分けの表：frame-groups.json（窓が枠を受けた時・組を変えた時に書く）＝{at, groups:[{id, frames:["952",…], files:[…], why:"…"}]}
//   待ち：orders-open.tsv の未了の行の頭に「枠 N」（N…M も）がある物。済んだ枠は数えない。
//   走っている下請け：subagents.jsonl の start（45 分以内）で stop の無い id（turn-mark.js の門と同じ見方）。
//   使い方：node heiretsu-check.js [--dry]（turn-mark.js の Stop で呼ぶ・誤りで止めない）。作り値：HEIRETSU_HOME・HEIRETSU_NOW。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const HOME = process.env.HEIRETSU_HOME || __dirname;
const now = Number(process.env.HEIRETSU_NOW) || Math.floor(Date.now() / 1000);
const rd = f => { try { return fs.readFileSync(path.join(HOME, f), 'utf8').replace(/^\uFEFF/, ''); } catch (e) { return ''; } };
function waitingNos() {
  const set = new Set();
  rd('orders-open.tsv').split(/\r?\n/).map(l => l.split('\t')).filter(c => c.length >= 4 && /^未了/.test(String(c[3]).trim())).forEach(c => {
    const m = /枠[ 　]*([0-9]+)(?:[ 　]*[〜~][ 　]*([0-9]+))?((?:[ 　]*[・,、][ 　]*[0-9]+)*)/.exec(c[2] || ''); if (!m) { return; }
    const a = +m[1], b = m[2] ? +m[2] : a; for (let n = a; n <= b && n - a < 30; n++) { set.add(String(n)); }
    (m[3] || '').split(/[・,、]/).map(x => x.trim()).filter(Boolean).forEach(x => set.add(x));
  });
  return set;
}
// 棚 127（枠 983・2026-12-23）：段の台帳（job-steps/*.txt と job-steps.txt）で、今すぐ手を付けられる段が無い枠は「待ち」に数えない。
//   見方は job-sync.js count --all と同じ：[ ] と刻の来た [刻] が残り。[決]（本人の決め）・[雲]・刻の来ない [刻] だけ＝止め／刻待ち。
//   段の印だけで決め、字では決めない（裏取り 1 回目：「本人の一行を札の頭に出す」のような窓の手の段を外していた）。[ ] が一つでもあれば回せる。段が全部 [x]（やらない含む）＝残り無し。
//   台帳の無い枠（まだ段に割っていない）は今まで通り待ちに数える（見張りを弱めない）。
// 棚 127 裏取り 1 回目の直し（枠 983・2026-12-23）：[下] を待ちから外す（下請け待ち）のは手が生きている時だけ。
//   生きている＝段の字の最後の〔手：<鍵>・渡し MM-DD HH:mm〕が 60 分以内で、ura-ended.json にその鍵の終わり（at が渡しの 1 分前より後）が無い。
//   見方は job-sync.js:203-214 handStale と同じ（HAND_MARK_G・markMs・HAND_LONG_MIN を写した・job-sync.js は読むだけ）。印が無い・60 分を超えた・終わりがある [下] は今まで通り待ちに数える。
const HAND_MARK_G = /〔手：([^〕]*?)・渡し ([0-9]{2})-([0-9]{2}) ([0-9]{2}):([0-9]{2})〕/g, HAND_LONG_MIN = 60;
function lastMatch(re, s) { re.lastIndex = 0; let m, last = null; while ((m = re.exec(String(s || '')))) { last = m; } re.lastIndex = 0; return last; }
function markMs(m, nowMs, y) { let t = Date.parse(y + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':00+09:00'); if (t > nowMs + 60000) { t = Date.parse((y - 1) + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':00+09:00'); } return t; }
let ENDED = null;
function handAlive(r) {
  const h = lastMatch(HAND_MARK_G, r.t); if (!h) { return false; }
  if (ENDED === null) { try { ENDED = JSON.parse(rd('ura-ended.json') || '{}') || {}; } catch (e) { ENDED = {}; } }
  const nowMs = now * 1000, y = new Date(nowMs + 9 * 3600000).getUTCFullYear(), at = markMs(h, nowMs, y), en = ENDED[h[1]];
  if (en && Number(en.at) * 1000 >= at - 60000) { return false; }
  return Math.floor((nowMs - at) / 60000) < HAND_LONG_MIN;
}
function heldMap() {
  const H = {}, nowMs = now * 1000;
  const one = t => {
    const job = (/^仕事[:：](.*)$/m.exec(t) || [])[1] || ''; const m = /枠[ 　]*([0-9]+)((?:[ 　]*[・,、][ 　]*[0-9]+)*)/.exec(job); if (!m) { return; }
    const nos = [m[1]].concat((m[2] || '').split(/[・,、]/).map(x => x.trim()).filter(Boolean));
    const rows = []; t.split(/\r?\n/).forEach(l => { const r = /^\[( |x|X|雲|決|刻|下)\][ 　]*(.*)$/.exec(l.trim()); if (r) { rows.push({ k: r[1] === 'X' ? 'x' : r[1], t: r[2] }); } });
    if (!rows.length) { return; }
    const due = r => { const d = /^([0-9]{4}-[0-9]{2}-[0-9]{2})[ T]([0-9]{2}:[0-9]{2})/.exec(r.t); return !d || Date.parse(d[1] + 'T' + d[2] + ':00+09:00') <= nowMs; };
    const open = rows.filter(r => r.k === ' ' || (r.k === '刻' && due(r)) || (r.k === '下' && !handAlive(r)));   // 裏取り 1 回目（棚 127・枠 983）：手の死んだ [下] は待ちに数える
    let why = '';
    if (open.length) { why = ''; }
    else if (rows.some(r => r.k === '決')) { why = '本人の決め'; }
    else if (rows.some(r => r.k === '刻')) { why = '刻待ち'; }
    else if (rows.some(r => r.k === '雲')) { why = '雲待ち'; }
    else if (rows.some(r => r.k === '下')) { why = '下請け待ち'; }   // 枠 1002 の裏取り 3 回目（棚 127 に足す）：[下]（下請けに渡した段）は [雲] と同じく待ち。前は印を読まず、[下] だけの枠は rows が空＝台帳の無い枠として起こせる待ちに数えていた
    else { why = '残り無し'; }
    nos.forEach(n => { if (!(n in H) || !why) { H[n] = why; } });   // 同じ枠の台帳が二つあれば、手を付けられる方を取る
  };
  let names = []; try { names = fs.readdirSync(path.join(HOME, 'job-steps')).filter(n => /\.txt$/.test(n)).sort(); } catch (e) { }
  names.forEach(n => one(rd(path.join('job-steps', n))));
  one(rd('job-steps.txt'));
  return H;
}
function running() {
  const st = {}, sp = {}, lim = now - 2700;
  rd('subagents.jsonl').split('\n').forEach(l => { try { const r = JSON.parse(l); if (r.ev === 'start' && r.at >= lim) { st[r.id] = 1; } if (r.ev === 'stop') { sp[r.id] = 1; } } catch (e) { } });
  return Object.keys(st).filter(k => !sp[k]).length;
}
// 枠 1001（2026-12-23・本人「少しでも早く使うようにしてほしい」「なんで回す数を、ずっとキープしないのか」）：毎分の番（inbox-watch.ps1 の Run-IdleWake）からも --tick で呼ぶ。
//   本数＝runCount()：turn-mark.js:203・tsumari-ban.js ⑫ と同じ数え方（id ごとに最後の start／stop を取り、最後が start で 45 分以内。fork・shireitou・web-fetch・claude-code-guide・statusline-setup は数えない）。
//   起こせる待ち＝wakeable()：列（sub-queue.tsv）の行の数 ＋ 待ちの枠のうち今すぐ手を付けられる物（heldMap で外れない物）で、走っている下請けの「担当の枠」に無い物の数。
//   異変（--tick）：起こせる待ちが一つでもあり、その形が続いて 5 分・最後に下請けを起こしてからも 5 分 → ochita.js add heiretsu tick（走りの番号 tick）。
//     二重の赤にしない：本数 0 本の形は tsumari-ban.js ⑫（tebura）が受け持つ。0 本で ⑫ がもう赤なら tick の赤を消す。⑫ が数えない列の行だけがある時は --tick が自分で出す。
//     Stop の見方（check()）の赤は走りの番号 window。ok も自分の番号だけを消す（互いの赤を消さない）。
//   記録：毎分 heiretsu-log.tsv へ「刻<TAB>本数<TAB>起こせる待ち」を一行。--every10 で 10 分おきの本数（その 10 分の最大・最小・平均）を出す。
//   戻し方：heiretsu-check.js.bak-20261223-w1001（裏取り 1 回目の直しの前は .bak-20261223-w1001c）。
const SKIP_TY = /^(fork|shireitou|web-fetch|claude-code-guide|statusline-setup)$/;
function runCount() {
  const la = {}, tyOf = {}, askOf = {}, lim = now - 2700; let lastStart = 0;
  rd('subagents.jsonl').split('\n').forEach(l => { try { const r = JSON.parse(l); if (r.ev !== 'start' && r.ev !== 'stop') { return; } if (r.ev === 'start' && r.type) { tyOf[r.id] = r.type; } if (r.ev === 'start') { askOf[r.id] = { works: Array.isArray(r.works) ? r.works : null, desc: String(r.desc || ''), tp: String(r.tp || '') }; } if (r.ev === 'start' && r.at <= now && !SKIP_TY.test(String(r.type || 'general-purpose'))) { lastStart = Math.max(lastStart, Number(r.at) || 0); } const p = la[r.id]; if (!p || r.at > p.at || (r.at === p.at && r.ev === 'stop')) { la[r.id] = { ev: r.ev, at: r.at }; } } catch (e) { } });
  const live = Object.keys(la).filter(k => la[k].ev === 'start' && la[k].at >= lim && la[k].at <= now && !SKIP_TY.test(String(tyOf[k] || 'general-purpose')));
  // 裏取り 1 回目の直し 2・2 回目の直し 2：走っている下請けが受け持つ枠を控え、起こせる待ちから外す。元は start の行の works 欄（例 [983,88,89]）。
  //   works が無い時だけ desc の頭の枠番号（「1004: …」「1001 build…」）を見る。ask の字（括弧の中の「984 の…」など）は拾わない。
  //   裏取り 3 回目の窓の決め：desc に「#N」（Assess shelf #N・Build #N …）がある物は 983（棚）の手として数える。どれでも拾えない物は枠に付けず、unknown（担当不明）に数える（当て推量で付けると待ちの枠の見分けがずれる）。
  //   裏取り 4 回目の窓の決め（案 a）：works が空の配列の時も下の道へ落とす。works も desc の頭も #N も無い物は、start の行の tp を読み直す（手の記録と meta には後から担当が書かれる）。
  //     見る物は二つ：その手の .meta.json の description（頭の枠番号か #N）と、記録の頭（5 回目で 64KB・type が user の最初の行）の「担当の枠：N」（括弧（…）の中は外す）。ura-sub.js の readAsk と同じ道（ura-sub.js は触らない）。それでも無ければ unknown。
  const fromDesc = (d, set) => { const m = /^[ 　]*([0-9]{3,4})(?![0-9])/.exec(d || ''); if (m) { set.add(m[1]); return true; } if (/#[ ]*[0-9]+/.test(d || '')) { set.add('983'); return true; } return false; };
  const fromTp = (tp, set) => { if (!tp) { return false; } let hit = false;
    try { const md = String(JSON.parse(fs.readFileSync(tp.replace(/[.]jsonl$/, '.meta.json'), 'utf8').replace(/^\uFEFF/, '')).description || ''); if (fromDesc(md, set)) { hit = true; } } catch (e) { }
    //   裏取り 5 回目の直し：読むのは "type":"user" の最初の行だけ（1 行目は親を写した attachment のことがある）。頭 64KB（ura-sub.js readAsk と同じ量）。
    //     括弧は先に外す（閉じていない括弧も・中に「。」があっても）。そのあと「。」で切る。誤りの時も fd は閉じる。
    let txt = ''; let fd = -1; try { fd = fs.openSync(tp, 'r'); const b = Buffer.alloc(65536), n = fs.readSync(fd, b, 0, b.length, 0); txt = b.slice(0, n).toString('utf8'); } catch (e) { txt = ''; } finally { if (fd >= 0) { try { fs.closeSync(fd); } catch (e) { } } }
    const ul = txt.split('\n').find(l => /^\{[^{]*"type":"user"/.test(l)) || '';   // 外側の type が user の行（入れ子の type は見ない）
    const m = /担当の枠[：:]([^\\\n]*)/.exec(ul); if (m) { (m[1].replace(/（[^）]*(?:）|$)|\([^)]*(?:\)|$)/g, '').split('。')[0].match(/[0-9]{3,4}/g) || []).forEach(x => { set.add(x); hit = true; }); }
    return hit; };
  const busy = new Set(); let unknown = 0; live.forEach(k => { const o = askOf[k] || {}; let hit = false; if (o.works && o.works.length) { o.works.forEach(x => { if (/^[0-9]+$/.test(String(x))) { busy.add(String(x)); hit = true; } }); } if (!hit && fromDesc(o.desc, busy)) { hit = true; } if (fromTp(o.tp, busy)) { hit = true; } if (!hit) { unknown++; } });   // 裏取り 5 回目の直し：works・desc が当たっても tp の「担当の枠」を足す（ura-sub.js の works() は「983（棚 #97）・1001」から [983,97] を出し 1001 を落とす）
  return { run: live.length, lastStart, busy, unknown };
}
function queueRows() { return rd('sub-queue.tsv').split(/\r?\n/).filter(l => l.trim() && !/^#/.test(l.trim())).length; }
function wakeable() {
  const wait = waitingNos(), H = heldMap(), rc = runCount(), open = []; wait.forEach(n => { if (!H[n] && !rc.busy.has(n)) { open.push(n); } });
  const q = queueRows();
  return { run: rc.run, lastStart: rc.lastStart, frames: open, queue: q, n: q + open.length, unknown: rc.unknown };
}
function inBand() { const d = new Date(now * 1000), m = d.getHours() * 60 + d.getMinutes(); void m; return false; }   // 紙 1983：朝の再起動は無い（枠 1227）ので刻の帯を外した（前は 05:25〜06:15）
function tick(dry) {   // dry＝heiretsu-log.tsv・heiretsu-state.json を書かない（裏取り 2 回目の小さな直し）
  const w = wakeable(), z2 = n => String(n).padStart(2, '0'), d = new Date(now * 1000);
  const ts = d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate()) + ' ' + z2(d.getHours()) + ':' + z2(d.getMinutes()) + ':' + z2(d.getSeconds());
  if (!dry) try { fs.appendFileSync(path.join(HOME, 'heiretsu-log.tsv'), [ts, w.run, w.n].join('\t') + '\n'); } catch (e) { }
  let S = {}; try { S = JSON.parse(rd('heiretsu-state.json') || '{}') || {}; } catch (e) { S = {}; }
  const short = w.n > 0 && !inBand();   // 裏取り 1 回目の直し 2：起こせる待ちは走っている下請けの受け持ちを外した残り＝まだ誰も手を付けていない物。一つでも残れば足りない（本数の上限では見ない）
  if (!short) { S.since = 0; } else if (!(Number(S.since) > 0)) { S.since = now; }
  if (!dry) try { fs.writeFileSync(path.join(HOME, 'heiretsu-state.json'), JSON.stringify(S)); } catch (e) { }
  const from = Math.max(Number(S.since) || 0, w.lastStart), mins = Math.floor((now - from) / 60);
  let act = 'ok';
  if (w.run === 0) {   // 0 本は ⑫ の受け持ち。⑫ がもう赤なら黙る。⑫ が数えない列（sub-queue.tsv）の行だけがある時は自分で出す（裏取り 1 回目の直し 2）
    let tn = {}; try { tn = JSON.parse(rd('tsumari-now.json') || '{}') || {}; } catch (e) { tn = {}; }
    if ((tn.items || []).some(x => x && x.k === 'tebura')) { act = 'ok'; } else if (w.queue > 0 && short && now - from >= 300) { act = 'add'; } else if (w.queue > 0) { act = 'ok'; } else { act = 'none'; }
  } else if (short && now - from >= 300) { act = 'add'; }
  const what = '起こせる待ち ' + w.n + '（列 ' + w.queue + '・枠 ' + (w.frames.join('・').slice(0, 40) || '0') + '）・走っている下請け ' + w.run + (w.unknown ? '（担当不明 ' + w.unknown + ' 本）' : '') + '・最後に起こして ' + (w.lastStart ? Math.floor((now - w.lastStart) / 60) + '分' : '不明');
  return { run: w.run, unknown: w.unknown, n: w.n, queue: w.queue, frames: w.frames, short, mins, act, line: what };
}
function every10() {
  const B = {}; rd('heiretsu-log.tsv').split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (c.length < 3 || !/^[0-9]{4}-/.test(c[0])) { return; } const k = c[0].slice(0, 15) + '0'; (B[k] = B[k] || []).push(+c[1]); });
  return Object.keys(B).sort().map(k => { const a = B[k]; return [k, Math.max.apply(null, a), Math.min.apply(null, a), (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1), a.length].join('\t'); });
}
function check() {
  let g = {}; try { g = JSON.parse(rd('frame-groups.json') || '{}'); } catch (e) { }
  const wait = waitingNos(), H = heldMap(), held = [];
  wait.forEach(n => { if (H[n]) { held.push(n + ':' + H[n]); } });
  const groups = (g.groups || []).map(x => ({ id: x.id, left: (x.frames || []).map(String).filter(n => wait.has(n) && !H[n]) })).filter(x => x.left.length);
  // 棚 127 案 A の 2（枠 983・2026-12-23）：Stop の見方の本数も runCount().run（--tick・turn-mark.js の門と同じ数え方・fork 等を外す）。前の running() は start の後に stop が一度でもあれば外すだけで、数が --tick と食い違った（15:16 の本物で 5 本と 7 本）。running() は戻し用に残す（呼ばない）
  const run = runCount().run, bad = groups.length >= 2 && run === 0;
  return { groups: groups.length, run, bad, held, line: '待ちの組 ' + groups.length + '（' + groups.map(x => x.id + ':' + x.left.join('・')).join('／').slice(0, 90) + '）・走っている下請け ' + run + (held.length ? '・外した枠 ' + held.join('／').slice(0, 60) : '') };
}
module.exports = { check, wakeable, runCount, tick, every10 };
if (require.main === module) {
  const env = Object.assign({}, process.env); if (process.env.HEIRETSU_HOME && !env.OCHITA_HOME) { env.OCHITA_HOME = process.env.HEIRETSU_HOME; }
  if (process.argv.includes('--every10')) { process.stdout.write('10分の頭\t最大\t最小\t平均\t行数\n' + every10().join('\n') + '\n'); process.exit(0); }
  if (process.argv.includes('--tick')) {   // 枠 1001：毎分の番から
    const t = tick(process.argv.includes('--dry')); process.stdout.write(JSON.stringify(t) + '\n');
    if (process.argv.includes('--dry')) { process.exit(0); }
    try {
      if (t.act === 'add') { cp.execFileSync(process.execPath, [path.join(__dirname, 'ochita.js'), 'add', 'heiretsu', 'tick', '起こせる待ちがあるのに 5 分起こしていない（' + t.mins + '分）', t.line], { env, timeout: 10000, stdio: 'ignore' }); }
      else if (t.act === 'ok') { cp.execFileSync(process.execPath, [path.join(__dirname, 'ochita.js'), 'ok', 'heiretsu', 'tick'], { env, timeout: 10000, stdio: 'ignore' }); }
    } catch (e) { }
    process.exit(0);
  }
  const r = check(); process.stdout.write(JSON.stringify(r) + '\n');
  if (process.argv.includes('--dry')) { process.exit(0); }
  try {
    if (r.bad) { cp.execFileSync(process.execPath, [path.join(__dirname, 'ochita.js'), 'add', 'heiretsu', 'window', '枠が一本ずつ（並べられるのに下請けが走っていない）', r.line], { env, timeout: 10000, stdio: 'ignore' }); }
    else { cp.execFileSync(process.execPath, [path.join(__dirname, 'ochita.js'), 'ok', 'heiretsu', 'window'], {   // 裏取り 1 回目の直し 1：Stop の見方は自分の赤（走りの番号 window）だけを消す。--tick の赤（tick）は消さない
      env, timeout: 10000, stdio: 'ignore' }); }
  } catch (e) { }
}
