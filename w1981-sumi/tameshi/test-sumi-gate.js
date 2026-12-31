// test-sumi-gate.js — sumi-gate.js を仮の家（os.tmpdir() の下）で試す（紙 1861 の 21 項目・紙 1981 で今の形に合わせ直し、4 項目を足した）。
//   本物の settings・hooks・~/.claude には触らない。
//   紙 1981：仮の家を今の形にした＝元の写し BASE と、そこから git worktree add で切った一枚ごとの作業場 wt\1（wt\N と同じ枝の木）。
//   紙 1981：この機は混んでいて node 一本の立ち上がりが 2〜3 秒かかるので、前面の一手 30 秒に収まるよう段（a〜i）に分けた。
//     段は前の段の家をそのまま使う（家の道は SUMI_HOME）。順に流す：
//       SUMI_PARTS=a node w1981-sumi/tameshi/test-sumi-gate.js        → 家を作り、最後の行に SUMI_HOME=<道> を出す
//       SUMI_HOME=<道> SUMI_PARTS=b node …  （c・d・e・f・g・h・i と続ける。i が締めで、全部の段の OK/NG と止まり切りの数を出す）
//     SUMI_GATE=<道> で前の字の gate（w1861-sumi/sumi-gate.js）を同じ試しに掛けられる（直しの前に同じ不具合を起こす為）。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const GATE = process.env.SUMI_GATE || path.join(__dirname, '..', 'sumi-gate.js');
const PARTS = String(process.env.SUMI_PARTS || 'abcdefghi');
const HOME = process.env.SUMI_HOME || fs.mkdtempSync(path.join(os.tmpdir(), 'sumi-test-'));
const BASE = path.join(HOME, 'base'), REPO = path.join(HOME, 'wt', '1'), STATE = path.join(HOME, 'state');
const ROWS = path.join(HOME, 'rows.txt');
const W = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const git = (...a) => cp.execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' });
const gitB = (...a) => cp.execFileSync('git', ['-C', BASE, ...a], { encoding: 'utf8' });
const T0 = Date.now();
function ok(name, cond, extra) {
  const line = (cond ? 'OK ' : 'NG ') + name + (extra ? '  ' + String(extra).replace(/\n/g, ' ') : '');
  fs.appendFileSync(ROWS, line + '\n'); console.log(line + '  (' + ((Date.now() - T0) / 1000).toFixed(1) + 's)');
}
function stuckOne(name) { fs.appendFileSync(ROWS, 'STUCK ' + name + '\n'); }
function transcript(edits, extraUserText) {
  const t0 = new Date(Date.now() - 1000).toISOString();
  const L = [{ type: 'user', message: { role: 'user', content: '紙を始める' }, timestamp: t0 }];
  L.push({ type: 'assistant', message: { content: edits.map((f, i) => ({ type: 'tool_use', id: 't' + i, name: 'Edit', input: { file_path: f } })) }, timestamp: t0 });
  if (extraUserText) L.push({ type: 'user', message: { role: 'user', content: extraUserText }, timestamp: new Date().toISOString() });
  const p = path.join(HOME, 'tr-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jsonl'); fs.writeFileSync(p, L.map(o => JSON.stringify(o)).join('\n') + '\n'); return p;
}
function payload(sid, tr, last, bg, cwd) { return JSON.stringify({ session_id: sid, transcript_path: tr, cwd: cwd || REPO, hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: last || '終わり\nMARK: OWARI', background_tasks: bg || [] }); }
// 紙 1981：混んだ機では node 一本の立ち上がりが 2〜3 秒あり、2 秒で切ると落ちる検査まで「切って通す」になるので、切りは 10 秒・全部 20 秒。固まる試し（4）だけ 2 秒・5 秒。
const ENV = Object.assign({}, process.env, { SUMI_STATE_DIR: STATE, SUMI_CHECK_SEC: '10', SUMI_TOTAL_SEC: '20' });
const ENV4 = Object.assign({}, ENV, { SUMI_CHECK_SEC: '2', SUMI_TOTAL_SEC: '5' });
function run(p, env) {
  const s = Date.now(); const r = cp.spawnSync(process.execPath, [GATE], { input: p, encoding: 'utf8', env: env || ENV, timeout: 30000 });
  let o = null; try { o = JSON.parse(r.stdout || 'null'); } catch (e) { }
  return { o, code: r.status, ms: Date.now() - s, raw: r.stdout };
}
const isBlock = r => r.o && r.o.decision === 'block';
const isHito = r => r.o && /人へ/.test(r.o.systemMessage || '');
// 「止めた後、直さずにまた終わろうとする」を繰り返し、何回で通すかを見る（上限 20 回で止まり切りと数える）
function loop(sid, mk, last) {
  for (let i = 1; i <= 20; i++) { const r = run(payload(sid, mk(i), last)); if (r.code !== 0) return { i, r, bad: true }; if (!isBlock(r)) return { i, r }; }
  stuckOne(sid); return { i: 21, stuck: true };
}
let r;

if (PARTS.includes('a')) {
  // 仮の家：split-build・serifu-extract の偽物（parts/<名>/BAD で落ち、HANG で固まる）
  fs.mkdirSync(BASE, { recursive: true });
  gitB('init', '-q'); gitB('config', 'user.email', 't@t'); gitB('config', 'user.name', 't'); gitB('config', 'core.hooksPath', '/dev/null-none');
  gitB('commit', '-q', '--allow-empty', '-m', 'root');
  gitB('worktree', 'add', '-q', '-b', 'w1', REPO);
  W(path.join(REPO, 'tools/split-build.js'), "const fs=require('fs');const n=process.argv[3];if(fs.existsSync('parts/'+n+'/HANG'))setInterval(()=>{},1e3);else if(fs.existsSync('parts/'+n+'/BAD')){console.error('parts '+n+' がずれた');process.exit(1)}\n");
  W(path.join(REPO, 'serifu-extract.js'), "if(require('fs').existsSync('SERIFU_BAD')){console.error('二冊がずれた');process.exit(1)}\n");
  W(path.join(REPO, 'good.js'), 'const a = 1;\n');
  W(path.join(REPO, 'parts/a/x.html'), '<p>a</p>\n');
  W(path.join(REPO, 'koushu-handan.html'), '<p>body</p>\n');
  git('add', '-A'); git('commit', '-qm', 'base');
  // 試しより前から在る「他人の」書きかけ（手番の前の刻）＝拾わないこと
  W(path.join(REPO, 'others.js'), 'this is ( not js\n');
  const past = new Date(Date.now() - 3600e3); fs.utimesSync(path.join(REPO, 'others.js'), past, past);
  // 1 通る時
  W(path.join(REPO, 'good.js'), 'const a = 2;\n');
  r = run(payload('s1', transcript([path.join(REPO, 'good.js')])));
  ok('1 通る時（good.js を変えた）', r.code === 0 && r.o && !r.o.decision && !r.o.systemMessage, r.ms + 'ms ' + r.raw);
  // 2 落ちる時
  W(path.join(REPO, 'bad.js'), 'function ( {\n');
  r = run(payload('s2', transcript([path.join(REPO, 'bad.js')])));
  ok('2 落ちる時（bad.js）→止める', isBlock(r) && /bad\.js/.test(r.o.reason), r.ms + 'ms');
  // 3 三回続く時：s2 の続き 2 回目・3 回目
  const tr3 = transcript([path.join(REPO, 'bad.js')]);
  const r3a = run(payload('s2', tr3)), r3b = run(payload('s2', tr3));
  ok('3 同じ失敗の 2 回目は止める', isBlock(r3a) && /2\/3/.test(r3a.o.reason));
  ok('3 同じ失敗の 3 回目は「人へ」で通す', !isBlock(r3b) && isHito(r3b), (r3b.raw || '').slice(0, 80));
}
if (PARTS.includes('b')) {
  // 3' 止めた字が会話に戻っても数えが戻らない（手番の始まりに数えない）
  const tr3c = transcript([path.join(REPO, 'bad.js')], 'Stop hook feedback:\nsumi-gate: 変えたファイルの検査が落ちた');
  r = loop('s3', () => tr3c);
  ok("3' 止めた字が会話に戻っても 3 回で通る", !r.stuck && r.i === 3 && isHito(r.r), 'i=' + r.i);
  // 4 検査が固まる時（秒で切って通す）
  W(path.join(REPO, 'parts/a/HANG'), '');
  r = run(payload('s4', transcript([path.join(REPO, 'parts/a/x.html')])), ENV4);
  ok('4 固まる検査は 2 秒で切って通す', r.code === 0 && !isBlock(r) && /時間内に終わらず/.test((r.o && r.o.systemMessage) || '') && r.ms < 12000, r.ms + 'ms');
  fs.unlinkSync(path.join(REPO, 'parts/a/HANG'));
}
if (PARTS.includes('c')) {
  // 4' parts を壊した時は split-build check で止まる・本体を変えたら serifu --check
  W(path.join(REPO, 'parts/a/BAD'), '');
  r = run(payload('s4b', transcript([path.join(REPO, 'parts/a/x.html')])));
  ok("4' parts/a を変えて split-build が落ちる→止める", isBlock(r) && /split-build check a/.test(r.o.reason), r.ms + 'ms');
  fs.unlinkSync(path.join(REPO, 'parts/a/BAD'));
  W(path.join(REPO, 'SERIFU_BAD'), '');
  r = run(payload('s4c', transcript([path.join(REPO, 'koushu-handan.html')])));
  ok("4'' 本体を変えて serifu --check が落ちる→止める", isBlock(r) && /serifu-extract --check/.test(r.o.reason), r.ms + 'ms');
  fs.unlinkSync(path.join(REPO, 'SERIFU_BAD'));
  // 5 変えた物が無い時（others.js の古い書きかけと bad.js は在るが、この手番では触っていない）
  fs.unlinkSync(path.join(REPO, 'bad.js')); W(path.join(REPO, 'good.js'), 'const a = 1;\n'); git('checkout', '-q', '--', 'good.js');
  const before = fs.existsSync(STATE) ? fs.readdirSync(STATE).length : 0;
  const trNone = path.join(HOME, 'tr-none.jsonl'); fs.writeFileSync(trNone, JSON.stringify({ type: 'user', message: { content: 'やあ' }, timestamp: new Date().toISOString() }) + '\n');
  r = run(payload('s5', trNone));
  ok('5 変えた物が無い手番は何もしない（他人の古い書きかけも拾わない）', r.code === 0 && r.raw === '{}' && (fs.existsSync(STATE) ? fs.readdirSync(STATE).length : 0) === before, r.ms + 'ms');
}
if (PARTS.includes('d')) {
  // 6 裏の走りを待って閉じる時（TOCHUU）・裏が残る時
  W(path.join(REPO, 'bad.js'), 'function ( {\n');
  r = run(payload('s6', transcript([path.join(REPO, 'bad.js')]), '裏の走りを待つ\nMARK: TOCHUU'));
  ok('6 MARK: TOCHUU なら止めない', r.code === 0 && !isBlock(r), r.raw);
  r = run(payload('s6b', transcript([path.join(REPO, 'bad.js')]), '待つ', [{ id: 'b1' }]));
  ok('6 裏の走りが残るなら止めない', r.code === 0 && !isBlock(r), r.raw);
  // 7 Bash で書いた物も拾う（transcript に Edit が無くても、手番の後に書かれた変更）
  const tr7 = transcript([]); W(path.join(REPO, 'bad.js'), 'function ( {\n');   // 紙 1981：手番を始めてから Bash で書く（混んだ機で前の段から秒が空いても、手番の後の書き込みになる様に）
  r = run(payload('s7', tr7));
  ok('7 Bash で書いた bad.js（Edit 無し）も拾って止める', isBlock(r) && /bad\.js/.test(r.o.reason), r.ms + 'ms');
}
if (PARTS.includes('e')) {
  // 8 毎回違う失敗でも 5 回で切る
  let k = 0;
  r = loop('s8', () => { W(path.join(REPO, 'bad.js'), '\n'.repeat(++k) + 'function ( {\n'); return transcript([path.join(REPO, 'bad.js')]); });
  ok('8 毎回違う失敗でも 6 回目は「人へ」で通す', !r.stuck && r.i === 6 && isHito(r.r), 'i=' + r.i);
}
if (PARTS.includes('f')) {
  // 9 壊れた入力・状態を書けない
  r = run('これは JSON ではない');
  ok('9 壊れた入力でも exit 0', r.code === 0, r.raw);
  const notDir = path.join(HOME, 'afile'); fs.writeFileSync(notDir, 'x');
  r = run(payload('s9', transcript([path.join(REPO, 'bad.js')])), Object.assign({}, ENV, { SUMI_STATE_DIR: path.join(notDir, 'sub') }));
  ok('9 状態を書けない時は「人へ」で通す', r.code === 0 && !isBlock(r) && isHito(r), (r.raw || '').slice(0, 80));
}
if (PARTS.includes('g')) {
  // 11 紙 1981：隣の作業場・皆で使う木の書きかけを拾わない（手番の後に書かれていても）
  fs.unlinkSync(path.join(REPO, 'bad.js'));
  const WT2 = path.join(HOME, 'wt', '2'); gitB('worktree', 'add', '-q', '-b', 'w2', WT2);
  W(path.join(BASE, 'neighbor-half.js'), 'function ( {\n');   // 元の写し（皆で使う木）に他人が書きかけ
  W(path.join(WT2, 'neighbor-half.js'), 'function ( {\n');    // 隣の作業場 wt\2 に書きかけ
  r = run(payload('s11a', transcript([]), null, null, BASE));
  ok('11a 元の写し（皆で使う木）を cwd にしても、他人の書きかけ（手番の後）を拾わない', r.code === 0 && r.raw === '{}', r.ms + 'ms ' + (r.raw || '').slice(0, 60));
  W(path.join(REPO, 'good.js'), 'const a = 3;\n');
  r = run(payload('s11b', transcript([path.join(REPO, 'good.js')])));
  ok('11b 自分の作業場 wt\\1 の手番は、隣の wt\\2 の書きかけを拾わない（通る）', r.code === 0 && r.o && !r.o.decision && !/neighbor/.test(r.raw), r.ms + 'ms ' + (r.raw || '').slice(0, 60));
  const NOGIT = path.join(HOME, 'claude-home'); fs.mkdirSync(NOGIT, { recursive: true });
  W(path.join(REPO, 'bash-bad.js'), 'function ( {\n');          // Bash で書いた壊れた物（Edit の記録に無い）
  r = run(payload('s11c', transcript([path.join(REPO, 'good.js')]), null, null, NOGIT));
  ok('11c cwd が git でない所へ移っても、Edit した自分の作業場の Bash の書きかけは拾って止める', isBlock(r) && /bash-bad\.js/.test(r.o.reason) && !/neighbor/.test(r.o.reason), r.ms + 'ms');
  fs.unlinkSync(path.join(REPO, 'bash-bad.js')); fs.unlinkSync(path.join(BASE, 'neighbor-half.js'));
  git('checkout', '-q', '--', 'good.js');
}
if (PARTS.includes('h')) {
  // 12 紙 1981：作業場を作り直した時の書き替え（switch -c で紙の枝を切り直す・rebase の書き出し）を「変えた」と取らない
  const UP = path.join(HOME, 'wt', 'up'); gitB('worktree', 'add', '-q', '-b', 'up', UP, 'w1');
  W(path.join(UP, 'tools/up-esm.js'), 'function ( {\n');        // 枝に入っている、node --check に通らない字（作り直しで書き出される）
  W(path.join(UP, 'crlf.txt'), 'a\r\nb\r\n'); W(path.join(UP, 'good.js'), 'const a = 9;\n');
  cp.execFileSync('git', ['-C', UP, 'add', '-A']); cp.execFileSync('git', ['-C', UP, 'commit', '-qm', 'up']);
  W(path.join(UP, 'tools/up2.js'), 'class {\n'); cp.execFileSync('git', ['-C', UP, 'add', '-A']); cp.execFileSync('git', ['-C', UP, 'commit', '-qm', 'up2']);
  const tr12 = transcript([]);
  git('switch', '-q', '--no-track', '-c', 'w1-new', 'up~1');          // sagyouba.ps1 の作り直しと同じ形
  W(path.join(REPO, 'own.txt'), 'x\n'); git('add', 'own.txt'); git('commit', '-qm', 'own');
  git('rebase', '-q', 'up');                                          // push-mine.ps1 の取り込みと同じ形（上の字が書き出される）
  for (const f of ['good.js', 'tools/up-esm.js', 'tools/up2.js', 'crlf.txt']) { const p = path.join(REPO, f); const now = new Date(); fs.utimesSync(p, now, now); }
  r = run(payload('s12', tr12));
  ok('12 作り直し（switch -c・rebase・書き出しの刻が手番の後）を「変えた」と取らない', r.code === 0 && r.raw === '{}' && git('status', '--porcelain', '-uno') === '', r.ms + 'ms ' + (r.raw || '').slice(0, 60));
  W(path.join(REPO, 'bad.js'), 'function ( {\n');   // 10 の為に戻す
}
if (PARTS.includes('i')) {
  // 10 同時に 4 つ（2 本は落ち・2 本は通る。同じ木・別の手番）
  const repo2 = path.join(HOME, 'repo2'); fs.mkdirSync(repo2, { recursive: true }); cp.execFileSync('git', ['-C', repo2, 'init', '-q']);
  W(path.join(repo2, 'ok.js'), 'let z = 1;\n');
  const jobs = [['p1', path.join(REPO, 'bad.js'), REPO], ['p2', path.join(repo2, 'ok.js'), repo2], ['p3', path.join(REPO, 'bad.js'), REPO], ['p4', path.join(repo2, 'ok.js'), repo2]];
  const t10 = Date.now();
  Promise.all(jobs.map(([sid, f, cwd]) => new Promise(res => {
    const tr = transcript([f]); let i = 0, last = null;
    const go = () => {
      i++;
      const c = cp.spawn(process.execPath, [GATE], { env: ENV }); let o = '';
      c.stdout.on('data', d => o += d); c.on('close', code => {
        let j = null; try { j = JSON.parse(o); } catch (e) { }
        last = { code, j };
        if (j && j.decision === 'block' && i < 20) go(); else res({ sid, i, last });
      });
      c.stdin.end(JSON.stringify({ session_id: sid, transcript_path: tr, cwd, last_assistant_message: 'MARK: OWARI', background_tasks: [] }));
    };
    go();
  }))).then(rs => {
    const want = { p1: 3, p2: 1, p3: 3, p4: 1 };
    for (const x of rs) { if (x.i >= 20) stuckOne(x.sid); ok('10 同時 4 本：' + x.sid + ' は ' + want[x.sid] + ' 回目で終わる', x.i === want[x.sid] && x.last.code === 0, 'i=' + x.i); }
    ok('10 状態の札は手番ごとに別（p1〜p4 の 4 枚のうち落ちた 2 本）', ['p1', 'p3'].every(s => fs.existsSync(path.join(STATE, 'st-' + s + '.json'))), '同時 4 本の全体 ' + (Date.now() - t10) + 'ms');
    const all = fs.readFileSync(ROWS, 'utf8').split('\n').filter(Boolean);
    const nOk = all.filter(s => s.startsWith('OK ')).length, nNg = all.filter(s => s.startsWith('NG ')).length, nSt = all.filter(s => s.startsWith('STUCK ')).length;
    console.log('締め：OK ' + nOk + ' 件・NG ' + nNg + ' 件・止まり切り ' + nSt + ' 件（全 ' + (nOk + nNg) + ' 項目・仮の家 ' + HOME + '）');
    process.exitCode = nNg || nSt ? 1 : 0;
  });
} else {
  console.log('SUMI_HOME=' + HOME);
}
