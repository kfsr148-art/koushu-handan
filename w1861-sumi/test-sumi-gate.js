// test-sumi-gate.js — sumi-gate.js を仮の家（os.tmpdir() の下）で試す（紙 1861）。本物の settings・hooks・~/.claude には触らない。
//   node w1861-sumi/test-sumi-gate.js   → 場合ごとに OK/NG と秒、最後に「止まり切り」の数。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const GATE = path.join(__dirname, 'sumi-gate.js');
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'sumi-test-'));
const REPO = path.join(HOME, 'repo'), STATE = path.join(HOME, 'state');
const W = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const git = (...a) => cp.execFileSync('git', ['-C', REPO, ...a], { encoding: 'utf8' });
let ng = 0, stuck = 0; const rows = [];
function ok(name, cond, extra) { rows.push((cond ? 'OK ' : 'NG ') + name + (extra ? '  ' + extra : '')); if (!cond) ng++; }

// 仮の家：split-build・serifu-extract の偽物（parts/<名>/BAD で落ち、HANG で固まる）
fs.mkdirSync(REPO, { recursive: true });
git('init', '-q'); git('config', 'user.email', 't@t'); git('config', 'user.name', 't'); git('config', 'core.hooksPath', '/dev/null-none');
W(path.join(REPO, 'tools/split-build.js'), "const fs=require('fs');const n=process.argv[3];if(fs.existsSync('parts/'+n+'/HANG'))setInterval(()=>{},1e3);else if(fs.existsSync('parts/'+n+'/BAD')){console.error('parts '+n+' がずれた');process.exit(1)}\n");
W(path.join(REPO, 'serifu-extract.js'), "if(require('fs').existsSync('SERIFU_BAD')){console.error('二冊がずれた');process.exit(1)}\n");
W(path.join(REPO, 'good.js'), 'const a = 1;\n');
W(path.join(REPO, 'parts/a/x.html'), '<p>a</p>\n');
W(path.join(REPO, 'koushu-handan.html'), '<p>body</p>\n');
git('add', '-A'); git('commit', '-qm', 'base');
// 試しより前から在る「他人の」書きかけ（手番の前の刻）＝拾わないこと
W(path.join(REPO, 'others.js'), 'this is ( not js\n');
const past = new Date(Date.now() - 3600e3); fs.utimesSync(path.join(REPO, 'others.js'), past, past);

let n = 0;
function transcript(edits, extraUserText) {
  const t0 = new Date(Date.now() - 1000).toISOString();
  const L = [{ type: 'user', message: { role: 'user', content: '紙を始める' }, timestamp: t0 }];
  L.push({ type: 'assistant', message: { content: edits.map((f, i) => ({ type: 'tool_use', id: 't' + i, name: 'Edit', input: { file_path: f } })) }, timestamp: t0 });
  if (extraUserText) L.push({ type: 'user', message: { role: 'user', content: extraUserText }, timestamp: new Date().toISOString() });
  const p = path.join(HOME, 'tr-' + (++n) + '.jsonl'); fs.writeFileSync(p, L.map(o => JSON.stringify(o)).join('\n') + '\n'); return p;
}
function payload(sid, tr, last, bg) { return JSON.stringify({ session_id: sid, transcript_path: tr, cwd: REPO, hook_event_name: 'Stop', stop_hook_active: false, last_assistant_message: last || '終わり\nMARK: OWARI', background_tasks: bg || [] }); }
const ENV = Object.assign({}, process.env, { SUMI_STATE_DIR: STATE, SUMI_CHECK_SEC: '2', SUMI_TOTAL_SEC: '5' });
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
  stuck++; return { i: 21, stuck: true };
}

// 1 通る時
W(path.join(REPO, 'good.js'), 'const a = 2;\n');
let r = run(payload('s1', transcript([path.join(REPO, 'good.js')])));
ok('1 通る時（good.js を変えた）', r.code === 0 && r.o && !r.o.decision && !r.o.systemMessage, r.ms + 'ms ' + r.raw);
// 2 落ちる時
W(path.join(REPO, 'bad.js'), 'function ( {\n');
r = run(payload('s2', transcript([path.join(REPO, 'bad.js')])));
ok('2 落ちる時（bad.js）→止める', isBlock(r) && /bad\.js/.test(r.o.reason), r.ms + 'ms');
// 3 三回続く時：s2 の続き 2 回目・3 回目
const tr3 = transcript([path.join(REPO, 'bad.js')]);
const r3a = run(payload('s2', tr3)), r3b = run(payload('s2', tr3));
ok('3 同じ失敗の 2 回目は止める', isBlock(r3a) && /2\/3/.test(r3a.o.reason));
ok('3 同じ失敗の 3 回目は「人へ」で通す', !isBlock(r3b) && isHito(r3b), r3b.raw.slice(0, 80));
// 3' 止めた字が会話に戻っても数えが戻らない（手番の始まりに数えない）
let tr3c = transcript([path.join(REPO, 'bad.js')], 'Stop hook feedback:\nsumi-gate: 変えたファイルの検査が落ちた');
r = loop('s3', () => tr3c);
ok("3' 止めた字が会話に戻っても 3 回で通る", !r.stuck && r.i === 3 && isHito(r.r), 'i=' + r.i);
// 4 検査が固まる時（秒で切って通す）
W(path.join(REPO, 'parts/a/HANG'), '');
r = run(payload('s4', transcript([path.join(REPO, 'parts/a/x.html')])));
ok('4 固まる検査は 2 秒で切って通す', r.code === 0 && !isBlock(r) && /時間内に終わらず/.test(r.o.systemMessage || '') && r.ms < 8000, r.ms + 'ms');
fs.unlinkSync(path.join(REPO, 'parts/a/HANG'));
// 4' parts を壊した時は split-build check で止まる・本体を変えたら serifu --check
W(path.join(REPO, 'parts/a/BAD'), '');
r = run(payload('s4b', transcript([path.join(REPO, 'parts/a/x.html')])));
ok("4' parts/a を変えて split-build が落ちる→止める", isBlock(r) && /split-build check a/.test(r.o.reason));
fs.unlinkSync(path.join(REPO, 'parts/a/BAD'));
W(path.join(REPO, 'SERIFU_BAD'), '');
r = run(payload('s4c', transcript([path.join(REPO, 'koushu-handan.html')])));
ok("4'' 本体を変えて serifu --check が落ちる→止める", isBlock(r) && /serifu-extract --check/.test(r.o.reason));
fs.unlinkSync(path.join(REPO, 'SERIFU_BAD'));
// 5 変えた物が無い時（others.js の古い書きかけと bad.js は在るが、この手番では触っていない）
fs.unlinkSync(path.join(REPO, 'bad.js')); W(path.join(REPO, 'good.js'), 'const a = 1;\n'); git('checkout', '-q', '--', 'good.js');
const before = fs.existsSync(STATE) ? fs.readdirSync(STATE).length : 0;
const trNone = path.join(HOME, 'tr-none.jsonl'); fs.writeFileSync(trNone, JSON.stringify({ type: 'user', message: { content: 'やあ' }, timestamp: new Date().toISOString() }) + '\n');
r = run(payload('s5', trNone));
ok('5 変えた物が無い手番は何もしない（他人の古い書きかけも拾わない）', r.code === 0 && r.raw === '{}' && (fs.existsSync(STATE) ? fs.readdirSync(STATE).length : 0) === before, r.ms + 'ms');
// 6 裏の走りを待って閉じる時（TOCHUU）・裏が残る時
W(path.join(REPO, 'bad.js'), 'function ( {\n');
r = run(payload('s6', transcript([path.join(REPO, 'bad.js')]), '裏の走りを待つ\nMARK: TOCHUU'));
ok('6 MARK: TOCHUU なら止めない', r.code === 0 && !isBlock(r), r.raw);
r = run(payload('s6b', transcript([path.join(REPO, 'bad.js')]), '待つ', [{ id: 'b1' }]));
ok('6 裏の走りが残るなら止めない', r.code === 0 && !isBlock(r), r.raw);
// 7 Bash で書いた物も拾う（transcript に Edit が無くても、手番の後に書かれた変更）
r = run(payload('s7', transcript([])));
ok('7 Bash で書いた bad.js（Edit 無し）も拾って止める', isBlock(r) && /bad\.js/.test(r.o.reason));
// 8 毎回違う失敗でも 5 回で切る
let k = 0;
r = loop('s8', () => { W(path.join(REPO, 'bad.js'), '\n'.repeat(++k) + 'function ( {\n'); return transcript([path.join(REPO, 'bad.js')]); });
ok('8 毎回違う失敗でも 6 回目は「人へ」で通す', !r.stuck && r.i === 6 && isHito(r.r), 'i=' + r.i);
// 9 壊れた入力・状態を書けない
r = run('これは JSON ではない');
ok('9 壊れた入力でも exit 0', r.code === 0, r.raw);
const notDir = path.join(HOME, 'afile'); fs.writeFileSync(notDir, 'x');
r = run(payload('s9', transcript([path.join(REPO, 'bad.js')])), Object.assign({}, ENV, { SUMI_STATE_DIR: path.join(notDir, 'sub') }));
ok('9 状態を書けない時は「人へ」で通す', r.code === 0 && !isBlock(r) && isHito(r), r.raw.slice(0, 80));
// 10 同時に 4 つ（2 本は落ち・2 本は通る。同じ木・別の手番）
const repo2 = path.join(HOME, 'repo2'); fs.mkdirSync(repo2); cp.execFileSync('git', ['-C', repo2, 'init', '-q']);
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
  for (const x of rs) { if (x.i >= 20) stuck++; ok('10 同時 4 本：' + x.sid + ' は ' + want[x.sid] + ' 回目で終わる', x.i === want[x.sid] && x.last.code === 0, 'i=' + x.i); }
  ok('10 状態の札は手番ごとに別（p1〜p4 の 4 枚のうち落ちた 2 本）', ['p1', 'p3'].every(s => fs.existsSync(path.join(STATE, 'st-' + s + '.json'))));
  rows.push('   同時 4 本の全体 ' + (Date.now() - t10) + 'ms');
  console.log(rows.join('\n'));
  console.log('NG ' + ng + ' 件・止まり切り ' + stuck + ' 件（仮の家 ' + HOME + '）');
  try { fs.rmSync(HOME, { recursive: true, force: true }); } catch (e) { }
  process.exitCode = ng || stuck ? 1 : 0;
});
