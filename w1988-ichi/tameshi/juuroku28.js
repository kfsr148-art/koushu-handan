// 紙 2001：一代目 4 人・二代目 12 人の働き手が、写しの列から紙を一枚ずつ取って仕上げる試し。
//   node juuroku28.js <置き場> <回>   回 = hitori（一代目 1 人）／yonin（一代目 4 人＋窓の押し＋作りかけ）／juuroku1・juuroku2（16 人同時・二回）／zenbu（この順に全部）／yominaoshi（走らせずに在る回の出を読み直す）
//   写しの倉（bare）・一代目の clone（ichi/koushu-handan・作業場 ichi/wt/1..4・枝 ichidai/w<紙>）・二代目の clone（ni/koushu-handan・ni/wt/1..12・枝 nidaime/w<紙>）。
//   押しの錠は台ごとに別（決まった形）：一代目 Local\ClaudeGitPushGate-w2001i・二代目 Local\ClaudeGitPushGate-w2001n。作業場の錠も台ごとに別。
//   一代目の家 home-ichi：w1988-ichi/ato/push-mine.ps1（455c31bc）＋ w1946-ichi/ato/git-heavy.sh（f50a6d18・handle64 で掴みを見る）＋ w1923-ichi/ato/sagyouba.ps1
//   二代目の家 home-ni：この台の ~/.claude/push-mine.ps1 と git-heavy.sh の写し＋同じ sagyouba.ps1。錠の名は写しの中だけ替える。本物の家には何も書かない。
//   錠の待ちは本物の既定の 600 秒（hito28.ps1 -WaitSec 600）。結果は <置き場>/kekka-<回>.txt と標準出力。
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const T = path.resolve(process.argv[2]), KAI = process.argv[3] || 'zenbu';
const WT = path.resolve(__dirname, '..', '..');
const HOME_REAL = path.join(os.homedir(), '.claude');
const LOCK = { ichi: 'Local\\ClaudeGitPushGate-w2001i', ni: 'Local\\ClaudeGitPushGate-w2001n' };
const SGB = { ichi: 'Local\\NidaimeSagyouba-w2001i', ni: 'Local\\NidaimeSagyouba-w2001n' };
const NIN = { ichi: 4, ni: 12 };
const EDA = { ichi: 'ichidai/w', ni: 'nidaime/w' };
const PUSH_GATE = 'Local\\ClaudeGitPushGate';
function git(args, opt) { return cp.execFileSync('git', args, Object.assign({ encoding: 'utf8', maxBuffer: 1 << 26 }, opt || {})); }
function show(rel) { return cp.execFileSync('git', ['-C', WT, 'show', 'HEAD:' + rel], { maxBuffer: 1 << 26 }); }
function lf(b) { return Buffer.from(b.toString('latin1').replace(/\r/g, ''), 'latin1'); }
function swapLock(buf, name) {   // 押しの錠の名を写しの中だけ替える（当たりが一つ以上・替えた後に元の名が残らない事を見る）
  const s = buf.toString('utf8'); const want = "'" + PUSH_GATE + "'";
  const n = s.split(want).length - 1; if (n < 1) throw new Error('錠の行が無い');
  const t = s.split(want).join("'" + name + "'");
  if (t.indexOf(want) >= 0) throw new Error('錠の名が残った');
  return Buffer.from(t, 'utf8');
}
const log = [];
function say(s) { console.log(s); log.push(s); }
function junbi() {
  if (fs.existsSync(path.join(T, 'junbi-ok'))) return;
  fs.mkdirSync(T, { recursive: true });
  git(['init', '-q', '--bare', '-b', 'main', path.join(T, 'origin.git')]);
  const seed = path.join(T, 'seed'); git(['clone', '-q', path.join(T, 'origin.git'), seed]);
  git(['-C', seed, 'config', 'user.name', 't']); git(['-C', seed, 'config', 'user.email', 't@t']);
  fs.writeFileSync(path.join(seed, 'a.txt'), 'a\n'); fs.mkdirSync(path.join(seed, 'voice')); fs.writeFileSync(path.join(seed, 'voice', 'v.txt'), 'v\n');
  git(['-C', seed, 'add', '-A']); git(['-C', seed, 'commit', '-qm', 'init']); git(['-C', seed, 'push', '-q', 'origin', 'HEAD:main']);
  for (const side of ['ichi', 'ni']) {
    const cl = path.join(T, side, 'koushu-handan');
    git(['clone', '-q', path.join(T, 'origin.git'), cl]);
    git(['-C', cl, 'config', 'user.name', side]); git(['-C', cl, 'config', 'user.email', side + '@t']);
    const h = path.join(T, 'home-' + side); fs.mkdirSync(path.join(h, '.claude'), { recursive: true });
    const pm = side === 'ichi' ? lf(show('w1988-ichi/ato/push-mine.ps1')) : fs.readFileSync(path.join(HOME_REAL, 'push-mine.ps1'));
    fs.writeFileSync(path.join(h, 'push-mine.ps1'), swapLock(pm, LOCK[side]));
    fs.writeFileSync(path.join(h, 'git-heavy.sh'), side === 'ichi' ? lf(show('w1946-ichi/ato/git-heavy.sh')) : fs.readFileSync(path.join(HOME_REAL, 'git-heavy.sh')));
    fs.writeFileSync(path.join(h, 'sagyouba.ps1'), lf(show('w1923-ichi/ato/sagyouba.ps1')));
  }
  fs.writeFileSync(path.join(T, 'junbi-ok'), 'ok');
}
function spawnPs(args, env) {
  return cp.spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass'].concat(args), { env: Object.assign({}, process.env, env || {}), windowsHide: true, stdio: 'ignore' });
}
function hito(side, work, papers) {
  const h = path.join(T, 'home-' + side);
  return spawnPs(['-File', path.join(__dirname, 'hito28.ps1'), '-Home2', h, '-Clone', path.join(T, side, 'koushu-handan'), '-Base', path.join(T, side, 'wt'),
    '-Work', work, '-Side', side, '-N', String(NIN[side]), '-EdaMae', EDA[side], '-PushLock', LOCK[side], '-SgbLock', SGB[side], '-Papers', papers.join(','), '-WaitSec', '600'],
    { HOME: h.replace(/\\/g, '/'), GH_RUN_D: path.join(T, 'run-' + side).replace(/\\/g, '/') });
}
function waitAll(ps, maxMs) {
  return Promise.all(ps.map(p => new Promise(res => { const t = setTimeout(() => { try { p.kill(); } catch (e) { } res(-9); }, maxMs); p.on('exit', c => { clearTimeout(t); res(c); }); })));
}
const SJIS = new TextDecoder('shift_jis');
// push-mine の出は、働き手（Start-Process の出）は窓の字 cp932、窓の押し（*>）は UTF-16LE（頭に FF FE）
function yomu(f) { const b = fs.readFileSync(f); return (b[0] === 0xFF && b[1] === 0xFE) ? b.slice(2).toString('utf16le') : SJIS.decode(b); }
function lockWait(f) {   // 「錠を待った N秒」を読む。無ければ 0（1 秒以下は言わない作り）
  try { const m = yomu(f).match(/錠を待った ([0-9]+(?:\.[0-9]+)?)秒/); return m ? Number(m[1]) : 0; } catch (e) { return -1; }
}
function lastLine(f) { try { const s = yomu(f).trim().split(/\r?\n/); return s[s.length - 1].slice(0, 80); } catch (e) { return ''; } }
async function kai(name, plan, extra) {
  const work = path.join(T, 'work-' + name); fs.mkdirSync(work, { recursive: true });
  const t0 = Date.now();
  say('== ' + name + '（' + new Date().toISOString() + '）');
  const papers = kami(name, plan); const ps = [];
  const pre = extra && extra.mae ? extra.mae() : null;
  // 同じ台の働き手は同じ紙の並びを同じ順に取り合う（取り合いを起こす）
  for (const side of Object.keys(plan)) for (let i = 0; i < plan[side]; i++) ps.push(hito(side, work, papers[side]));
  const codes = await waitAll(ps.concat(pre ? pre.ps : []), 40 * 60 * 1000);
  say('  走った ' + ps.length + ' 人・' + Math.round((Date.now() - t0) / 1000) + ' 秒・終わりの番号 ' + codes.join(','));
  matome(name, plan, papers, pre ? pre.ato : null);
}
function kami(name, plan) { const papers = {}; for (const side of Object.keys(plan)) papers[side] = Array.from({ length: plan[side] }, (_, i) => name + '-' + side + '-' + String(i + 1).padStart(2, '0')); return papers; }
// 一回の出を数える（走らせた後と、yominaoshi で走らせずに読み直す時の両方）
function matome(name, plan, papers, ato) {
  const work = path.join(T, 'work-' + name);
  const rows = fs.existsSync(path.join(work, 'hito.tsv')) ? fs.readFileSync(path.join(work, 'hito.tsv'), 'utf8').trim().split('\n').map(l => l.split('\t')) : [];
  const per = {}; for (const r of rows) (per[r[0]] = per[r[0]] || []).push(r);
  let nijuu = 0, nashi = 0, ushinai = 0, oseta = 0, waits = { ichi: [], ni: [] }, nidoCommit = 0;
  const mainLog = git(['-C', path.join(T, 'origin.git'), 'log', '--format=%s', 'main']).split('\n');
  for (const side of Object.keys(plan)) for (const p of papers[side]) {
    const who = fs.existsSync(path.join(work, 'toru', p + '.who')) ? fs.readFileSync(path.join(work, 'toru', p + '.who'), 'utf8').trim().split('\n') : [];
    const r = per[p] || [];
    if (who.length > 1 || r.length > 1) nijuu++;
    if (!r.length) { nashi++; say('  ' + p + '  取った人が無い'); continue; }
    const [, , tok, place, br, what, t1, t2] = r[0];
    let inMain = false; try { inMain = git(['-C', path.join(T, 'origin.git'), 'show', 'main:kami/' + p + '.txt']).trim() === tok; } catch (e) { }
    let inEda = false; if (!inMain && place && br) { try { inEda = git(['-C', place, 'show', br + ':kami/' + p + '.txt']).trim() === tok; } catch (e) { } }
    const n = mainLog.filter(s => s.indexOf(' ' + p + ' ') >= 0).length; if (n > 1) nidoCommit++;
    if (inMain) oseta++; else if (!inEda) ushinai++;
    const w = lockWait(path.join(work, 'push-' + p + '.out')); waits[side].push(w);
    const sec = t1 && t2 ? ((Date.parse(t2) - Date.parse(t1)) / 1000).toFixed(1) : '?';
    say('  ' + p + '  ' + what + '  押しの一手 ' + sec + ' 秒・錠待ち ' + w + ' 秒・' + (inMain ? 'main に在る' : inEda ? '枝に残る（押していない）' : '失った') + '  ' + (inMain ? '' : lastLine(path.join(work, 'push-' + p + '.out'))));
  }
  const all = Object.values(papers).reduce((a, b) => a + b.length, 0);
  say('  紙 ' + all + '・main に入った ' + oseta + '・二重に取った紙 ' + nijuu + '・取られなかった紙 ' + nashi + '・失われた変更 ' + ushinai + '・同じ紙の commit が main に二つ以上 ' + nidoCommit);
  for (const side of Object.keys(plan)) { const ws = waits[side]; say('  錠待ち（' + side + '）：' + ws.join('・') + ' 秒・和 ' + ws.reduce((a, b) => a + Math.max(0, b), 0) + ' 秒'); }
  if (ato) ato();
  fs.writeFileSync(path.join(T, 'kekka-' + name + '.txt'), log.join('\n') + '\n');
}
// yonin：窓の押し（窓の clone の main から、窓の錠と同じ一代目の錠で押す）と、窓の clone の作りかけ（commit していない変更と新しいファイル）を重ねる
function madoMae() {
  const cl = path.join(T, 'ichi', 'koushu-handan');
  git(['-C', cl, 'pull', '-q', '--ff-only']);
  fs.writeFileSync(path.join(cl, 'kami-mado.txt'), 'mado\n'); git(['-C', cl, 'add', 'kami-mado.txt']); git(['-C', cl, 'commit', '-qm', 'w2001 tameshi mado']);
  fs.appendFileSync(path.join(cl, 'a.txt'), 'tsukurikake\n'); fs.writeFileSync(path.join(cl, 'mada-mado.txt'), 'untracked\n');
  const out = path.join(T, 'work-yonin', 'mado.out');
  const h = path.join(T, 'home-ichi');
  const p = spawnPs(['-Command', "& '" + path.join(h, 'push-mine.ps1') + "' -Repo '" + cl + "' -RetryWaitSec 2 *> '" + out + "'"], { HOME: h.replace(/\\/g, '/'), GH_RUN_D: path.join(T, 'run-ichi').replace(/\\/g, '/') });
  return { ps: [p], ato: madoAto };
}
function madoAto() {
  const cl = path.join(T, 'ichi', 'koushu-handan'), out = path.join(T, 'work-yonin', 'mado.out');
  let inMain = false; try { inMain = git(['-C', path.join(T, 'origin.git'), 'show', 'main:kami-mado.txt']).trim() === 'mado'; } catch (e) { }
  const st = git(['-C', cl, 'status', '--porcelain']).trim().split('\n').join('・');
  say('  窓の押し：' + (inMain ? 'main に在る' : '入っていない') + '・錠待ち ' + lockWait(out) + ' 秒・窓の clone の作りかけ（押した後）：' + st);
}
const PLAN = { hitori: { ichi: 1 }, yonin: { ichi: 4 }, juuroku1: { ichi: 4, ni: 12 }, juuroku2: { ichi: 4, ni: 12 } };
(async () => {
  if (KAI === 'yominaoshi') {   // 走らせずに、在る回の出を今の数え方で読み直す
    for (const k of Object.keys(PLAN)) {
      if (!fs.existsSync(path.join(T, 'work-' + k))) continue;
      say('== ' + k + '（読み直し）');
      matome(k, PLAN[k], kami(k, PLAN[k]), k === 'yonin' ? madoAto : null);
    }
    say('main の commit 数 ' + git(['-C', path.join(T, 'origin.git'), 'rev-list', '--count', 'main']).trim());
    fs.writeFileSync(path.join(T, 'kekka-yominaoshi.txt'), log.join('\n') + '\n');
    return;
  }
  junbi();
  const todo = KAI === 'zenbu' ? ['hitori', 'yonin', 'juuroku1', 'juuroku2'] : [KAI];
  for (const k of todo) {
    if (k === 'hitori') await kai('hitori', { ichi: 1 });
    else if (k === 'yonin') await kai('yonin', { ichi: 4 }, { mae: madoMae });
    else if (k === 'juuroku1' || k === 'juuroku2') await kai(k, { ichi: 4, ni: 12 });
  }
  say('main の commit 数 ' + git(['-C', path.join(T, 'origin.git'), 'rev-list', '--count', 'main']).trim());
  fs.writeFileSync(path.join(T, 'kekka-' + KAI + '.txt'), log.join('\n') + '\n');
})().catch(e => { say('止まった：' + e.message); fs.writeFileSync(path.join(T, 'kekka-' + KAI + '.txt'), log.join('\n') + '\n'); process.exit(1); });
