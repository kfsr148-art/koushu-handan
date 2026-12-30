// 紙 1893 の 4：写しの置き場と偽の遠くで、同時に 8 枚（うち 3 枚は同じファイルに触る）を回す。
//   使い方：node sim.js <ima|a|i> <置き場の親（写し・本物の木の外）>
//   ima＝今の形（一つの木・名指し add・push-mine と同じ押し直し）
//   a  ＝紙ごとの git worktree・押す所だけ一つずつ
//   i  ＝一つの木のまま、触る物を先に名乗らせ、重なる紙は後に回す
// git の命令は本物（8 枚が同時に本物の git を打つので、index.lock のかち合いも本物）。錠と時刻だけこの一つの node の中に置く
//   （bash で錠待ちを 9 本回すと重すぎて 50 秒に収まらなかった・sim.sh の名残）。
// 偽の遠く：git push は使わない（見張り 錠オ）。遠くは同じ倉の中の ref「refs/toi/main」で真似る。
//   押す＝錠の中で「今の遠くが自分の祖先なら進める・でなければ断る」（non-fast-forward の真似）。取り込み＝refs/toi/main を origin/main へ写す。
//   どこの倉へも何も送らない。本物の ~/.claude・koushu-handan には触らない。ファイルは消さない（毎回新しい置き場）。
'use strict';
const cp = require('child_process');
const fs = require('fs');
const path = require('path');
const MODE = process.argv[2], PARENT = process.argv[3];
if (!['ima', 'a', 'i'].includes(MODE) || !PARENT) { console.error('node sim.js <ima|a|i> <置き場の親>'); process.exit(2); }
const stamp = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
const ROOT = path.join(PARENT, MODE + '-' + stamp);
const MADO = path.join(ROOT, 'mado');
fs.mkdirSync(ROOT, { recursive: true });
const ENV = Object.assign({}, process.env, { GIT_EDITOR: 'true', GIT_TERMINAL_PROMPT: '0', GIT_AUTHOR_NAME: 'sim', GIT_AUTHOR_EMAIL: 'sim@example.invalid', GIT_COMMITTER_NAME: 'sim', GIT_COMMITTER_EMAIL: 'sim@example.invalid' });
const PRE = ['-c', 'core.autocrlf=false', '-c', 'advice.detachedHead=false', '-c', 'gc.auto=0'];   // 写しの倉は新しく init した物で hook は無い
const T0 = Date.now();
const t = () => ((Date.now() - T0) / 1000).toFixed(1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const logs = {}; const say = (k, s) => { (logs[k] = logs[k] || []).push(s + ' @' + t()); };

function git(cwd, args, extraEnv) {
  return new Promise((res) => {
    const p = cp.spawn('git', PRE.concat(args), { cwd, env: extraEnv ? Object.assign({}, ENV, extraEnv) : ENV, windowsHide: true });
    let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    const to = setTimeout(() => p.kill(), 20000);
    p.on('close', (code) => { clearTimeout(to); res({ code, out: out.trim() }); });
    p.on('error', (e) => { clearTimeout(to); res({ code: 127, out: String(e) }); });
  });
}
function gitSync(cwd, args, input) { return cp.execFileSync('git', PRE.concat(args), { cwd, env: ENV, input, encoding: 'utf8', timeout: 20000, windowsHide: true }).trim(); }

// 錠（この node の中だけ）：push-mine の Local\ClaudeGitPushGate・遠くの ref の錠・worktree add の錠・イの git の錠
const locks = {};
async function lock(name) { while (locks[name]) await locks[name].p; let r; locks[name] = { p: new Promise((x) => (r = x)) }; locks[name].r = r; }
function unlock(name) { const l = locks[name]; delete locks[name]; l.r(); }

// git を一つ打ち、index.lock で断られたら 1 秒おきに 3 回まで打ち直す
async function gl(k, cwd, args) {
  for (let i = 0; i < 4; i++) {
    const r = await git(cwd, args);
    if (/index\.lock/.test(r.out)) { say(k, '錠 ' + args[0]); await sleep(1000); continue; }
    return r;
  }
  say(k, '止まった 錠 ' + args[0]); return { code: 99, out: 'index.lock' };
}
const toru = async (cwd) => { const r = await git(cwd, ['rev-parse', 'refs/toi/main']); await git(cwd, ['update-ref', 'refs/remotes/origin/main', r.out]); };
async function okuru(cwd) {
  await lock('toi');
  try {
    const cur = (await git(cwd, ['rev-parse', 'refs/toi/main'])).out;
    if ((await git(cwd, ['merge-base', '--is-ancestor', cur, 'HEAD'])).code !== 0) return false;
    const head = (await git(cwd, ['rev-parse', 'HEAD'])).out;
    return (await git(cwd, ['update-ref', 'refs/toi/main', head, cur])).code === 0;
  } finally { unlock('toi'); }
}

// 押す：push-mine と同じ（断られたら取り込んで 5 回まで・作りかけが同じファイルなら止める 7・ぶつかれば戻して止める 8）
async function oshi(k, cwd) {
  await lock('push');
  try {
    for (let n = 1; n <= 5; n++) {
      if (await okuru(cwd)) { say(k, '押した ' + n); return 0; }
      say(k, '先を越された ' + n); await toru(cwd);
      const inc = (await git(cwd, ['diff', '--name-only', 'HEAD...origin/main'])).out.split('\n').filter(Boolean);
      const dirty = (await git(cwd, ['status', '--porcelain'])).out.split('\n').filter(Boolean).map((l) => l.slice(3));
      const same = inc.filter((f) => dirty.includes(f));
      if (same.length) { say(k, '止まった 7 同じファイルの書きかけ ' + same.join(',')); return 7; }
      const rb = await gl(k, cwd, ['rebase', '-q', '--autostash', 'origin/main']);
      if (rb.code !== 0) { await git(cwd, ['rebase', '--abort']); say(k, '止まった 8 取り込みがぶつかった ' + rb.out.split('\n')[0].slice(0, 80)); return 8; }
    }
    say(k, '止まった 6 五回とも'); return 6;
  } finally { unlock('push'); }
}

// 一枚の紙：自分のファイルを半分書く→間（紙が考えている間）→残り。1〜3 枚目は共有ファイルの k 行目も書き替える。
const SHARED = 'reports/voice-kana.tsv';
const files = (k) => ['w-p' + k + '/note.txt'].concat(k <= 3 ? [SHARED] : []);
async function kaku(k, dir) {
  fs.mkdirSync(path.join(dir, 'w-p' + k), { recursive: true });
  fs.writeFileSync(path.join(dir, 'w-p' + k, 'note.txt'), 'p' + k + ' start\n');
  if (k <= 3) { const f = path.join(dir, SHARED); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(new RegExp('^line ' + k + '$', 'm'), 'line ' + k + ' p' + k)); }
  await sleep(((k * 7) % 4 + 1) * 1000);
  fs.appendFileSync(path.join(dir, 'w-p' + k, 'note.txt'), 'p' + k + '-done\n');
}

async function paperIma(k) {
  await kaku(k, MADO);
  if ((await gl(k, MADO, ['add'].concat(files(k)))).code !== 0) return;
  const c = await gl(k, MADO, ['commit', '-qm', 'p' + k, '--'].concat(files(k)));
  if (c.code !== 0) { say(k, '止まった commit できず ' + c.out.split('\n')[0].slice(0, 60)); return; }
  await oshi(k, MADO);
}
async function paperA(k) {
  const wt = path.join(ROOT, 'wt' + k);
  await lock('wtadd'); const w = await git(MADO, ['worktree', 'add', '-q', '-b', 'p' + k, wt, 'refs/toi/main']); unlock('wtadd');  // config.lock のかち合いを避ける錠
  if (w.code !== 0) { say(k, '止まった worktree ' + w.out.slice(0, 60)); return; }
  await kaku(k, wt);
  await git(wt, ['add'].concat(files(k))); await git(wt, ['commit', '-qm', 'p' + k]);
  await lock('push');
  try {
    for (let n = 1; n <= 5; n++) {
      await toru(wt);
      const rb = await git(wt, ['rebase', '-q', 'origin/main']);
      if (rb.code !== 0) { await git(wt, ['rebase', '--abort']); say(k, '止まった 8 取り込みがぶつかった（枝 p' + k + ' に残る）'); return; }
      if (await okuru(wt)) { say(k, '押した ' + n); return; }
      say(k, '先を越された ' + n);
    }
    say(k, '止まった 6 五回とも');
  } finally { unlock('push'); }
}
const claims = new Set();
async function paperI(k) {
  const want = files(k); let w = 0;
  while (want.some((f) => claims.has(f))) { w++; await sleep(500); }   // 名乗り：先客が一つでも在れば後に回す（取る時は全部を一度に）
  want.forEach((f) => claims.add(f));
  if (w) say(k, '後に回した ' + w);
  try {
    await kaku(k, MADO);
    await lock('git');
    try {
      await gl(k, MADO, ['add'].concat(want));
      const c = await gl(k, MADO, ['commit', '-qm', 'p' + k, '--'].concat(want));
      if (c.code !== 0) { say(k, '止まった commit できず ' + c.out.split('\n')[0].slice(0, 60)); return; }
      await oshi(k, MADO);
    } finally { unlock('git'); }
  } finally { want.forEach((f) => claims.delete(f)); }
}

// もう一台（偽）：2 秒目に共有ファイルの 10 行目、5 秒目に other.txt を、遠くへ直に足す（作業木は使わない・別の index）
async function tadai1(msg, file, edit) {
  await lock('toi');
  try {
    const ix = { GIT_INDEX_FILE: path.join(ROOT, 'tadai.idx') };
    const tip = (await git(MADO, ['rev-parse', 'refs/toi/main'])).out;
    await git(MADO, ['read-tree', tip], ix);
    const body = edit((await git(MADO, ['show', tip + ':' + file])).out + '\n');
    const tmp = path.join(ROOT, 'tadai.blob'); fs.writeFileSync(tmp, body);
    const b = (await git(MADO, ['hash-object', '-w', tmp])).out;
    await git(MADO, ['update-index', '--cacheinfo', '100644,' + b + ',' + file], ix);
    const tr = (await git(MADO, ['write-tree'], ix)).out;
    const c = (await git(MADO, ['commit-tree', tr, '-p', tip, '-m', msg])).out;
    await git(MADO, ['update-ref', 'refs/toi/main', c, tip]);
  } finally { unlock('toi'); }
}
async function tadai() {
  await sleep(2000); await tadai1('tadai1', SHARED, (s) => s.replace(/^line 10$/m, 'line 10 tadai'));
  await sleep(3000); await tadai1('tadai2', 'other.txt', (s) => s + 'tadai2\n');
}

(async () => {
  // 種
  fs.mkdirSync(path.join(MADO, 'reports'), { recursive: true });
  gitSync(MADO, ['init', '-q', '-b', 'main']);
  fs.writeFileSync(path.join(MADO, SHARED), Array.from({ length: 20 }, (_, i) => 'line ' + (i + 1)).join('\n') + '\n');
  fs.writeFileSync(path.join(MADO, 'other.txt'), 'other\n');
  gitSync(MADO, ['add', '-A']); gitSync(MADO, ['commit', '-qm', 'seed']);
  gitSync(MADO, ['update-ref', 'refs/toi/main', 'HEAD']); gitSync(MADO, ['update-ref', 'refs/remotes/origin/main', 'HEAD']);
  const T1 = Date.now();
  const fn = { ima: paperIma, a: paperA, i: paperI }[MODE];
  await Promise.all([tadai()].concat([1, 2, 3, 4, 5, 6, 7, 8].map((k) => fn(k).catch((e) => say(k, '止まった 例外 ' + e.message)))));
  const sec = (Date.now() - T1) / 1000;

  // 数える：遠く（refs/toi/main）に入った物／手元（木・枝・stash）に残った物／どこにも無い物（＝失った変更）
  const show = (ref, f) => { try { return cp.execFileSync('git', PRE.concat(['show', ref + ':' + f]), { cwd: MADO, env: ENV, encoding: 'utf8', timeout: 20000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch (e) { return null; } };
  // 巻き込み：遠くに入った紙の変更が、ほかの紙の commit に混ざって入った数（失いではないが、名前の違う commit に入る）
  const intro = (s, f) => { try { const l = gitSync(MADO, ['log', '--format=%s', '-G^' + s + '$', 'refs/toi/main', '--', f]).split('\n').filter(Boolean); return l[l.length - 1] || ''; } catch (e) { return ''; } };
  const makikomi = [];
  for (let k = 1; k <= 8; k++) for (const [s, f] of [['p' + k + '-done', 'w-p' + k + '/note.txt']].concat(k <= 3 ? [['line ' + k + ' p' + k, SHARED]] : [])) { const by = intro(s, f); if (by && by !== 'p' + k) makikomi.push('p' + k + '→' + by + '(' + path.basename(f) + ')'); }
  const has = (txt, s) => txt != null && txt.split(/\r?\n/).includes(s);
  const refs = gitSync(MADO, ['for-each-ref', '--format=%(refname)', 'refs/heads', 'refs/stash']).split('\n').filter(Boolean);
  let stash = []; try { stash = gitSync(MADO, ['stash', 'list', '--format=%H']).split('\n').filter(Boolean); } catch (e) {}
  const trees = [MADO].concat(fs.readdirSync(ROOT).filter((d) => /^wt\d$/.test(d)).map((d) => path.join(ROOT, d)));
  function where(s, f) {
    if (has(show('refs/toi/main', f), s)) return 'toi';
    for (const d of trees) { try { if (has(fs.readFileSync(path.join(d, f), 'utf8'), s)) return 'ki'; } catch (e) {} }
    for (const r of refs.concat(stash)) if (has(show(r, f), s)) return 'eda';
    return 'nai';
  }
  const want = [];
  for (let k = 1; k <= 8; k++) { want.push(['p' + k + ':note', 'p' + k + '-done', 'w-p' + k + '/note.txt']); if (k <= 3) want.push(['p' + k + ':kana', 'line ' + k + ' p' + k, SHARED]); }
  want.push(['tadai1', 'line 10 tadai', SHARED], ['tadai2', 'tadai2', 'other.txt']);
  const res = want.map(([id, s, f]) => [id, where(s, f)]);
  const cnt = (w) => res.filter((r) => r[1] === w).length;
  const all = Object.values(logs).flat();
  const c = (re) => all.filter((l) => re.test(l)).length;
  const oshita = Object.keys(logs).filter((k) => logs[k].some((l) => /^押した/.test(l))).length;
  const out = [
    'MODE=' + MODE + ' 置き場=' + ROOT,
    '秒=' + sec.toFixed(1) + ' 分=' + (sec / 60).toFixed(2),
    '押せた紙=' + oshita + '/8 止まった=' + c(/^止まった/) + '（同じファイルの書きかけ ' + c(/^止まった 7/) + '・錠 ' + c(/^止まった 錠/) + '・取り込みのぶつかり ' + c(/^止まった 8/) + '・commit できず ' + c(/^止まった commit/) + '）',
    '待った・やり直した=' + c(/^(先を越された|錠 |後に回した)/) + '（先を越された ' + c(/^先を越された/) + '・錠 ' + c(/^錠 /) + '・後に回した ' + c(/^後に回した/) + '）',
    '変更 ' + res.length + ' 件（紙 11・もう一台 2）：遠くに入った=' + cnt('toi') + ' 手元に残った=' + cnt('ki') + '（木）+' + cnt('eda') + '（枝・stash） 失った=' + cnt('nai') + (cnt('nai') ? '（' + res.filter((r) => r[1] === 'nai').map((r) => r[0]).join(' ') + '）' : ''),
    '巻き込み（ほかの紙の commit に混ざって入った）=' + makikomi.length + (makikomi.length ? '（' + makikomi.join(' ') + '）' : ''),
    '遠くの main：' + gitSync(MADO, ['log', '--format=%s', 'refs/toi/main']).split('\n').reverse().join(' → '),
  ];
  for (let k = 1; k <= 8; k++) out.push('p' + k + ': ' + (logs[k] || []).join(' / '));
  out.push('一件ずつ：' + res.map((r) => r.join('=')).join(' '));
  console.log(out.join('\n'));
})();
