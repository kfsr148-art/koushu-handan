// 枠 761：今日（2026-12-15）の実測を作り値に、割り振りの案ごとの所要を出す小さな計算。
// 読むだけ。書くのは標準出力だけ（node sim.js > out.md）。--json で中身を JSON にも出す。
// 元：~/.claude/frame-flow.tsv・~/.claude/job-steps/done/20261215-*.txt・~/.claude/shirei-ledger.tsv
//     w761-stage/runs.json（gh run list check.yml）・w761-stage/jobs.tsv（各走りのジョブ）・w761-stage/gitlog.txt
'use strict';
const fs = require('fs');
const path = require('path');
const HOME = process.env.USERPROFILE || process.env.HOME;
const C = path.join(HOME, '.claude');
const STAGE = __dirname;
const LO = 728, HI = 760;
const SPAWN = +(process.env.W761_SPAWN || 1.0);   // 働き手を一本起こす手間（分・見当）
const MERGE = 0.5;   // 窓が一組を取り込む手間（分・見当）

const rd = f => fs.readFileSync(f, 'utf8').replace(/\r/g, '');
const tms = s => new Date(s.replace(' ', 'T') + '+09:00').getTime();
const min = ms => ms / 60000;
const r1 = x => Math.round(x * 10) / 10;
const median = a => { if (!a.length) return NaN; const b = [...a].sort((x, y) => x - y); const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

// ---- 1. frame-flow の出来事 ----
const flow = rd(path.join(C, 'frame-flow.tsv')).split('\n').slice(1).filter(Boolean).map(l => {
  const c = l.split('\t');
  return { t: tms(c[0]), ev: c[1], no: +c[2], mark: c[3], start: c[4], step: c[5], who: c[6], job: c[7] || '' };
}).filter(e => e.no >= LO && e.no <= HI && e.t >= tms('2026-12-15 00:00:00')).sort((a, b) => a.t - b.t);

// ---- 2. 段の字（done の [x] 行）----
const doneDir = path.join(C, 'job-steps', 'done');
const stepsOf = {}, workersOf = {}, splitOf = {};
for (const f of fs.readdirSync(doneDir).filter(f => f.startsWith('20261215-'))) {
  const txt = rd(path.join(doneDir, f));
  const m = txt.match(/^仕事:\s*(?:【[^】]*】)?\s*枠\s*([0-9]+)/m);
  if (!m) continue;
  const no = +m[1];
  if (no < LO || no > HI) continue;
  stepsOf[no] = txt.split('\n').filter(l => /^\[(x| |決|雲|刻)\]/.test(l)).map(l => l.replace(/^\[[^\]]*\]\s*/, ''));
  workersOf[no] = txt.split('\n').filter(l => l.startsWith('働き:')).map(l => l.slice(3).trim().split('｜'));
  const s = txt.match(/^割り:\s*(.*)$/m); if (s) splitOf[no] = s[1];
}

// 段の字から触る書き物の組を当てる
function tag(text) {
  if (/司令塔/.test(text)) return '窓:頭';
  if (/(^|[ 　])札($|[ 　（(])|札を/.test(text)) return '窓:尾';
  if (/作法[0-9]+ に|CLAUDE\.md/.test(text)) return '窓:尾';
  if (/雲|check\.yml|job\.yml|走り|公開|deploy|配信/.test(text)) return '雲';
  if (/声|voice|m4a/.test(text)) return '声';
  if (/本体|koushu-handan\.html|v1[0-9]{3}|parts\/koushu/.test(text)) return '本体';
  if (/パネル|panel/.test(text)) return 'パネル';
  if (/調べ|imozuru|読む|読み|表|reports\/|元|訳|突き止め|案を比べ|一覧|実測|w[0-9]{3}\.md/.test(text)) return '読み';
  if (/job-sync|台本|\.js|\.ps1|見張り|inbox|hook/.test(text)) return '台本';
  return '他';
}

// ---- 3. 出来事を段の所要に割る（直前の出来事から今の出来事まで＝この枠の段の時間）----
const frames = {};
let prevT = null;
for (const e of flow) {
  const F = frames[e.no] || (frames[e.no] = { no: e.no, arrive: tms(e.mark.split('・')[0] || e.start), job: e.job, steps: [], firstIn: null, card: null, done: 0, total: 0 });
  const [n, m] = (e.step || '0/0').split('/').map(Number);
  if (e.ev === 'frame-in' || e.ev === 'resume') {
    if (F.firstIn == null) F.firstIn = e.t;
    F.done = n; F.total = m; prevT = e.t; continue;
  }
  const dt = prevT == null ? 0 : min(e.t - prevT);
  prevT = e.t;
  if (e.ev === 'step-done' || e.ev === 'card-out') {
    const k = Math.max(1, n - F.done);
    const texts = stepsOf[e.no] || [];
    for (let i = 0; i < k; i++) {
      const idx = F.done + i;
      const text = texts[idx] || (e.ev === 'card-out' ? '札' : '段' + (idx + 1));
      let g = tag(text);
      if (g === '他') { const gj = tag(F.job.replace(/^.*?：/, '')); if (!/^窓|雲/.test(gj)) g = gj === '他' ? '台本' : gj; }
      F.steps.push({ text, dur: dt / k, g });
    }
    if (e.ev === 'card-out') { F.card = e.t; F.steps.push({ text: '札', dur: 0, g: '窓:尾' }); }
    F.done = n; F.total = m || F.total;
  }
}
const list = Object.values(frames).filter(F => F.card && F.firstIn && F.firstIn < F.card).sort((a, b) => a.arrive - b.arrive);
let BACKLOG = false; // true：全部の枠が 0 分に一度に届いた形で回す
const arr = F => BACKLOG ? 0 : min(F.arrive - list[0].arrive);

// ---- 4. 雲の待ち（check.yml）----
let cloud = { runs: 0, medRun: NaN, medQueue: NaN, maxQueue: NaN, medHonta: NaN, medPanel: NaN, perFrame: {} };
try {
  const runs = JSON.parse(rd(path.join(STAGE, 'runs.json'))).filter(r => r.conclusion === 'success');
  const jobs = rd(path.join(STAGE, 'jobs.tsv')).split('\n').filter(Boolean).map(l => l.split('\t'));
  const q = jobs.map(j => (Date.parse(j[3]) - Date.parse(j[2])) / 1000);
  const byRun = {};
  for (const j of jobs) (byRun[j[0]] = byRun[j[0]] || []).push(j);
  const honta = [], panel = [];
  for (const [id, js] of Object.entries(byRun)) {
    const t0 = Math.min(...js.map(j => Date.parse(j[2]))), t1 = Math.max(...js.map(j => Date.parse(j[4])));
    (js.some(j => /honta/.test(j[1])) ? honta : panel).push(min(t1 - t0));
  }
  const gl = rd(path.join(STAGE, 'gitlog.txt')).split('\n');
  const sha2no = {};
  for (const l of gl) { const m = l.match(/^([0-9a-f]{10}) .*?枠 ?([0-9]{3})/); if (m) sha2no[m[1]] = +m[2]; }
  for (const r of runs) {
    const no = sha2no[r.headSha.slice(0, 10)];
    if (no) cloud.perFrame[no] = r1((Date.parse(r.updatedAt) - Date.parse(r.createdAt)) / 60000);
  }
  cloud = { ...cloud, runs: runs.length, medRun: r1(median(runs.map(r => (Date.parse(r.updatedAt) - Date.parse(r.createdAt)) / 60000))),
    medQueue: median(q), maxQueue: Math.max(...q), jobsN: jobs.length, medHonta: r1(median(honta)), medPanel: r1(median(panel)), nHonta: honta.length, nPanel: panel.length };
} catch (e) { cloud.err = String(e); }

// ---- 5. 働き手の見込みと実測（モデル別・全期間）----
const led = rd(path.join(C, 'shirei-ledger.tsv')).split('\n').slice(1).filter(Boolean).map(l => l.split('\t'))
  .map(c => ({ t: c[0], job: c[1], name: c[2], model: c[3], what: c[4], est: +c[5], act: +c[6], st: c[7] }))
  .filter(x => x.st === '済' && x.act > 0);
const byModel = {};
for (const x of led) (byModel[x.model] = byModel[x.model] || []).push(x);
const modelRows = Object.entries(byModel).map(([m, xs]) => {
  const withEst = xs.filter(x => x.est > 0);
  return { model: m, n: xs.length, medAct: median(xs.map(x => x.act)), nEst: withEst.length,
    medRatio: r1(median(withEst.map(x => x.act / x.est)) * 100) / 100, today: xs.filter(x => x.t.startsWith('2026-12-15')).length };
});

// ---- 6. 段の組（触る書き物）にまとめる ----
// 窓:頭・窓:尾は窓が順に。他の組は組の中が順（同じ書き物）、組どうしは並べられる。
function groupsOf(F) {
  const head = [], tail = [], g = {};
  for (const s of F.steps) {
    if (s.g === '窓:頭') head.push(s); else if (s.g === '窓:尾') tail.push(s);
    else (g[s.g] = g[s.g] || []).push(s);
  }
  const groups = Object.entries(g).map(([name, ss]) => ({
    name, dur: ss.reduce((a, s) => a + s.dur, 0), cloud: name === '雲', n: ss.length }));
  return { head: head.reduce((a, s) => a + s.dur, 0), tail: tail.reduce((a, s) => a + s.dur, 0), groups };
}

// ---- 7. 割り振りの案 ----
// k = 手元の手の数（窓を含む）。手 0 は窓（起こす手間なし）、手 1.. は働き手（起こすたび SPAWN）。
// 雲の組：offload=false なら手を握ったまま待つ／true なら手を放し、尾（札）だけがその終わりを待つ。
function placeGroups(groups, k, freeAt, t0, order, offload) {
  const gs = [...groups];
  if (order === 'lpt') gs.sort((a, b) => b.dur - a.dur);
  let end = t0, cloudEnd = t0;
  for (const g of gs) {
    if (g.cloud && offload) { cloudEnd = Math.max(cloudEnd, t0 + g.dur); continue; }
    let h = 0; for (let i = 1; i < k; i++) if (freeAt[i] < freeAt[h]) h = i;
    const st = Math.max(freeAt[h], t0) + (h > 0 ? SPAWN : 0);
    freeAt[h] = st + g.dur;
    if (h > 0) freeAt[0] = Math.max(freeAt[0], freeAt[h]) + MERGE * 0; // 取り込みは尾でまとめて数える
    end = Math.max(end, freeAt[h]);
  }
  return { end: Math.max(end, cloudEnd) };
}

function simBarrier(k, order, offload) {
  // 枠ごとに区切る（次の枠は前の札の後）。今日の作り（作法52 一の前）に近い。
  let t = -Infinity; const turn = [];
  for (const F of list) {
    const A = arr(F);
    const { head, tail, groups } = groupsOf(F);
    let t0 = Math.max(t, A) + head;
    const freeAt = Array(k).fill(t0);
    const { end } = placeGroups(groups, k, freeAt, t0, order, offload);
    const merges = k > 1 ? groups.filter(g => !g.cloud).length * MERGE : 0;
    t = end + merges + tail;
    turn.push(t - A);
  }
  return { makespan: t, meanTurn: turn.reduce((a, b) => a + b, 0) / turn.length };
}

function simSteal(k, offload) {
  // 枠の区切りを外す：届いた枠の組を一つの山に積み、空いた手が「一番長い組」を取りにいく。
  // 本体・パネル・声は枠をまたいでも同じ書き物なので、同じ名の組が走っている間は取らない。
  const pool = []; const fstate = {};
  for (const F of list) {
    const A = arr(F);
    const { head, tail, groups } = groupsOf(F);
    fstate[F.no] = { A, head, tail, left: groups.length, end: 0, ready: Infinity };
    for (const g of groups) pool.push({ ...g, no: F.no });
  }
  const freeAt = Array(k).fill(0);
  const busy = {}; // 書き物の名 → 空く刻
  // 窓は各枠の頭（司令塔）を届いた刻に先に済ませる（短い）
  for (const F of list) { const s = fstate[F.no]; s.ready = s.A + s.head; if (!s.left) s.end = s.ready; }
  const exclusive = n => ['本体', 'パネル', '声', '台本'].includes(n);
  let guard = 0;
  while (pool.length && guard++ < 10000) {
    let h = 0; for (let i = 1; i < k; i++) if (freeAt[i] < freeAt[h]) h = i;
    const now = freeAt[h];
    const avail = pool.filter(g => fstate[g.no].ready <= now && !(exclusive(g.name) && (busy[g.name] || 0) > now));
    if (!avail.length) {
      const nexts = pool.map(g => Math.max(fstate[g.no].ready, exclusive(g.name) ? (busy[g.name] || 0) : 0)).filter(x => x > now);
      freeAt[h] = nexts.length ? Math.min(...nexts) : now + 0.1; continue;
    }
    avail.sort((a, b) => b.dur - a.dur);
    const g = avail[0]; pool.splice(pool.indexOf(g), 1);
    const s = fstate[g.no];
    if (g.cloud && offload) { s.end = Math.max(s.end, now + g.dur); s.left--; continue; }
    const st = now + (h > 0 ? SPAWN : 0);
    freeAt[h] = st + g.dur;
    if (exclusive(g.name)) busy[g.name] = freeAt[h];
    s.end = Math.max(s.end, freeAt[h] + (h > 0 ? MERGE : 0)); s.left--;
  }
  // 尾（札）は窓が順に
  // 札は窓の別の列で、組が全部済んだ順に一本ずつ（窓が組を持っている間の重なりは見ない＝少し甘い）
  let last = 0, tailFree = 0; const turn = [];
  for (const F of [...list].sort((a, b) => fstate[a.no].end - fstate[b.no].end)) {
    const s = fstate[F.no]; const st = Math.max(tailFree, s.end); tailFree = st + s.tail; last = Math.max(last, tailFree); turn.push(tailFree - s.A);
  }
  return { makespan: last, meanTurn: turn.reduce((a, b) => a + b, 0) / turn.length };
}

// ---- 8. 出す ----
const out = [];
const P = s => out.push(s);
const hm = t => new Date(t).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo', hour: '2-digit', minute: '2-digit' });
P('### 表A 枠ごとの実測（frame-flow.tsv の frame-in〜card-out・段は step-done の間）');
P('| 枠 | 届き | 取りかかり | 札 | 待ち分 | 手の分 | 段 | 組（触る書き物：分） | 雲の走り分 | 割り |');
P('|---|---|---|---|---|---|---|---|---|---|');
let sumWork = 0, sumWait = 0;
for (const F of list) {
  const { head, tail, groups } = groupsOf(F);
  const work = F.steps.reduce((a, s) => a + s.dur, 0); sumWork += work; sumWait += min(F.firstIn - F.arrive);
  const gs = [['頭', head], ...groups.map(g => [g.name, g.dur]), ['尾', tail]].filter(x => x[1] > 0.05).map(x => x[0] + ' ' + r1(x[1])).join('・');
  P(`| ${F.no} | ${hm(F.arrive)} | ${hm(F.firstIn)} | ${hm(F.card)} | ${r1(min(F.firstIn - F.arrive))} | ${r1(work)} | ${F.steps.length - 1} | ${gs} | ${cloud.perFrame[F.no] ?? ''} | ${(splitOf[F.no] || '').slice(0, 30)} |`);
}
P(`\n枠 ${list.length} 本・手の分の和 ${r1(sumWork)} 分・届きから取りかかりまでの待ちの和 ${r1(sumWait)} 分（frame-flow.tsv に出来事のある ${LO}〜${HI} の枠だけ）。`);

const tagTot = {};
for (const F of list) for (const s of F.steps) tagTot[s.g] = (tagTot[s.g] || 0) + s.dur;
P('\n### 表B 触る書き物ごとの分（全枠の和）');
P('| 組 | 分 | 割合 |'); P('|---|---|---|');
for (const [g, d] of Object.entries(tagTot).sort((a, b) => b[1] - a[1])) P(`| ${g} | ${r1(d)} | ${Math.round(d / sumWork * 100)}% |`);

P('\n### 表C 雲（check.yml）');
P(`走り ${cloud.runs} 本（成功）・中央 ${cloud.medRun} 分／本体の回 ${cloud.medHonta} 分（${cloud.nHonta} 本）・パネルの回 ${cloud.medPanel} 分（${cloud.nPanel} 本）。ジョブ ${cloud.jobsN} 本の「作られてから走り出すまで」中央 ${cloud.medQueue} 秒・最大 ${cloud.maxQueue} 秒。`);

P('\n### 表D 働き手のモデル別（shirei-ledger.tsv の 済・全期間）');
P('| モデル | 本数 | 実測の中央（分） | 見込みのある本数 | 実測÷見込みの中央 | うち今日 |'); P('|---|---|---|---|---|---|');
for (const m of modelRows) P(`| ${m.model} | ${m.n} | ${m.medAct} | ${m.nEst} | ${m.medRatio} | ${m.today} |`);

const realTurn = list.map(F => min(F.card - F.arrive));
const realTurnNoIdle = list.map(F => min(F.card - F.firstIn));
P(`\n実際（今日）：届きから札まで 平均 ${r1(realTurn.reduce((a, b) => a + b, 0) / realTurn.length)} 分・中央 ${r1(median(realTurn))} 分／取りかかりから札まで 平均 ${r1(realTurnNoIdle.reduce((a, b) => a + b, 0) / realTurnNoIdle.length)} 分（枠 ${list.length} 本）。`);
P('\n### 表E 割り振りの案ごとの所要');
P(`前提：働き手を起こす手間 ${SPAWN} 分・取り込み ${MERGE} 分／組（見当）。手の数は窓を含む（手 1＝窓だけ）。`);
P('E1 は今日の届きの刻のまま流した「届きから札までの平均（分）」、E2 は今日の枠が全部一度に溜まっていた時の「最後の札までの分（makespan）」。');
const res = {};
for (const mode of [false, true]) {
BACKLOG = mode;
P(mode ? '\n#### E2 溜まっていた時の makespan（分）' : '\n#### E1 届きの刻のままの平均（届き→札・分）');
P('| 案 | 手 1 | 手 2 | 手 3 |'); P('|---|---|---|---|');
const plans = [
  ['S 全部順（窓だけ・一本）', k => simBarrier(1, 'list', false)],
  ['A 今：重なりだけで組を分け、枠ごとに区切る・雲を待つ', k => simBarrier(k, 'list', false)],
  ['B A＋長い組から配る（LPT）', k => simBarrier(k, 'lpt', false)],
  ['C B＋雲は手を放す（雲へ外す）', k => simBarrier(k, 'lpt', true)],
  ['D C＋枠の区切りを外し、空いた手が一番長い組を取る（work stealing）', k => simSteal(k, true)],
];
for (const [name, f] of plans) {
  const rs = [1, 2, 3].map(k => f(k)); res[name + (mode ? '|E2' : '|E1')] = rs;
  const v = mode ? rs.map(r => r.makespan) : rs.map(r => r.meanTurn);
  P(`| ${name} | ${r1(v[0])} | ${r1(v[1])} | ${r1(v[2])} |`);
}
}
BACKLOG = false;

// ---- 9. 段の見込みの式（組ごとの中央値）----
const perTag = {};
for (const F of list) for (const s of F.steps) if (s.dur > 0.05) (perTag[s.g] = perTag[s.g] || []).push(s.dur);
P('\n### 表F 段の見込みの元（組ごとの一段の中央値・分）');
P('| 組 | 段の数 | 中央 | 上側（3/4） |'); P('|---|---|---|---|');
for (const [g, a] of Object.entries(perTag).sort()) { const b = [...a].sort((x, y) => x - y); P(`| ${g} | ${a.length} | ${r1(median(a))} | ${r1(b[Math.floor(b.length * 0.75)])} |`); }

process.stdout.write(out.join('\n') + '\n');
if (process.argv.includes('--json')) fs.writeFileSync(path.join(STAGE, 'sim-out.json'), JSON.stringify({ cloud, modelRows, res, frames: list.map(F => ({ no: F.no, steps: F.steps })) }, null, 1));
