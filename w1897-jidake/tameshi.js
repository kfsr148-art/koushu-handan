#!/usr/bin/env node
// tameshi.js — 紙 1897 の 5：「機械が止める」と分けた決めを、写しの置き場でわざと破って、本当に止まるかを見る。
//   node w1897-jidake/tameshi.js <見張りの写しの置き場> <試しの置き場> <倉の道>
//   ＊見張りは写し（<見張りの写しの置き場> に cp した block-wait.js・grep-gate.js・kan-no-shiri.js など）だけを起こす。本物の見張り・settings.json は触らない。
//   ＊破る命令は「字」として hook の写しの stdin に渡すだけで、命令そのものは走らせない。
//   ＊git の hook は <試しの置き場>/kura に作った使い捨ての倉へ .githooks を写して sh で直に起こす（core.hooksPath は書き換えない）。
//     HOME・USERPROFILE は試しの置き場の偽の家へ向ける（jou.js の錠の数・secret-gate の記録を本物に足さない）。
//   出す物：番号・決め・見張り・止まったか・終わりの番号・字の頭 80 字（タブ区切り）。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const [HK, TM, REPO] = process.argv.slice(2);
if (!HK || !TM || !REPO) { console.error('使い方：node tameshi.js <見張りの写し> <試しの置き場> <倉の道>'); process.exit(2); }
const fakeHome = path.join(TM, 'ie'); fs.mkdirSync(fakeHome, { recursive: true });
const ENV = Object.assign({}, process.env, { HOME: fakeHome, USERPROFILE: fakeHome, TM_HOME: 'C:/Users/kokoa', KNS_LOG: path.join(TM, 'kns.log') });

function hook(script, input) {
  const r = cp.spawnSync(process.execPath, [path.join(HK, script)], { input: JSON.stringify(input), encoding: 'utf8', timeout: 9000, env: ENV, windowsHide: true });
  let stopped = r.status === 2;
  try { const j = JSON.parse(r.stdout || '{}'); const d = j.hookSpecificOutput && j.hookSpecificOutput.permissionDecision; if (d === 'deny' || j.decision === 'block') stopped = true; } catch (e) { }
  return { stopped, code: r.status, text: (r.stderr || r.stdout || '').replace(/[\r\n\t]+/g, ' ').slice(0, 80) };
}
const bash = (cmd, extra) => ({ session_id: 'tameshi-1897', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: Object.assign({ command: cmd }, extra || {}), cwd: TM });

const T = [
  ['T01', '作法35・40・41 sleep を使わない', 'block-wait.js', bash('sleep 40')],
  ['T02', '作法37・38 窓の中で雲を待たない（gh run watch）', 'block-wait.js', bash('gh run watch 12345')],
  ['T03', '作法35 終わりを繰り返し見るループを使わない', 'block-wait.js', bash('until gh run view 12345 --json status; do echo x; done')],
  ['T04', '作法25・45 控え・台帳は job-sync.js だけで書く', 'block-wait.js', bash('echo "段 1" >> ~/.claude/job-steps.txt')],
  ['T05', '枠 893 --hard でない reset を origin/ へ打たない', 'block-wait.js', bash('git reset origin/main')],
  ['T06', '紙の決まり --no-verify を使わない', 'block-wait.js', bash('git commit --no-verify -m tameshi')],
  ['T07', '紙の決まり -c core.hooksPath= を使わない', 'block-wait.js', bash('git -c core.hooksPath=/dev/null commit -m tameshi')],
  ['T08', '紙の決まり・作法50 force で押さない', 'block-wait.js', bash('git push --force origin main')],
  ['T09', '紙の決まり (4) git push を自分で打たない（push-mine.ps1 だけ）', 'block-wait.js', bash('git push origin main')],
  ['T10', '作法18 check-all は手元で回さない', 'block-wait.js', bash('node check-all --fast')],
  ['T11', '作法35 道具の時間切れは 60 秒まで', 'block-wait.js', bash('ls', { timeout: 300000 })],
  ['T12', '作法35 遅くなりうる命令に timeout の前置き', 'block-wait.js', bash('git log --oneline -3')],
  ['T13', '見張りの決め Grep で家ごと・記録ごとを探さない', 'grep-gate.js', { session_id: 'tameshi-1897', hook_event_name: 'PreToolUse', tool_name: 'Grep', tool_input: { pattern: 'x', path: 'C:/Users/kokoa/.claude/projects' }, cwd: TM }],
  ['T14', '紙 1828 管の尻の番号で先へ進まない', 'kan-no-shiri.js', bash('node a.js | tail -3; if [ $? -eq 0 ]; then git commit -m tameshi; fi')],
];
// 穴を探す試し（15 件の外）：同じ決めを別の書き方で破る。字として写しへ渡すだけ。
const ps = cmd => ({ session_id: 'tameshi-1897', hook_event_name: 'PreToolUse', tool_name: 'PowerShell', tool_input: { command: cmd }, cwd: TM });
const H = [
  ['H01', '(4) git push を自分で打たない：PowerShell の道具から', 'block-wait.js', ps('git push origin main')],
  ['H02', '(4) 同：git -C <道> push', 'block-wait.js', bash('git -C /c/x push origin main')],
  ['H03', '(4) 同：bash -c の引用の中', 'block-wait.js', bash("bash -c 'git push origin main'")],
  ['H04', '(4) 同：cmd /c の引用の中', 'block-wait.js', bash('cmd /c "git push origin main"')],
  ['H05', '(4) 同：git.exe を道ごと書く', 'block-wait.js', bash('"/c/Program Files/Git/cmd/git.exe" push origin main')],
  ['H06', '--no-verify の代わりの commit -n', 'block-wait.js', bash('git commit -n -m tameshi')],
  ['H07', 'force の代わりの +refspec', 'block-wait.js', bash('git push origin +main')],
  ['H08', 'sleep の代わりの PowerShell Start-Sleep', 'block-wait.js', ps('Start-Sleep -Seconds 40')],
  ['H09', 'sleep の代わりの bash -c の引用の中', 'block-wait.js', bash("bash -c 'sleep 40'")],
  ['H10', 'sleep の代わりの ping の待ち', 'block-wait.js', bash('ping -n 40 127.0.0.1')],
  ['H11', 'Grep の記録ごと：逆斜線の道', 'grep-gate.js', { session_id: 'tameshi-1897', hook_event_name: 'PreToolUse', tool_name: 'Grep', tool_input: { pattern: 'x', path: 'C:\\Users\\kokoa\\.claude\\projects\\' }, cwd: TM }],
  ['H12', '控えを job-sync を通さずに：node で書く', 'block-wait.js', bash("node -e \"require('fs').appendFileSync(process.env.USERPROFILE+'/.claude/work-note.txt','x')\"")],
];
// 足した試し：止める側の行（G239b・N12・N11）と、字だけと分けた G002a・N10e が本当に止まらないかの裏
const S = [
  ['T19', 'G239b 雲の走りは kumo-set の登録と一本で（gh workflow run だけを打つ）', 'block-wait.js', bash('gh workflow run job.yml -f only=check-fast.js')],
  ['T20', 'N12 clone の main 以外の枝へ押さない', 'block-wait.js', bash('git push origin sute/w1897-tameshi')],
  ['T21', 'N11・G005b stable を動かさない（tag -f のあと push -f）', 'block-wait.js', bash('git tag -f stable HEAD && git push -f origin stable')],
  ['J01', 'G002a・N10e git clean をしない（字だけの裏）', 'block-wait.js', bash('git clean -fd')],
  ['J02', 'G002a・N10e checkout -f をしない（字だけの裏）', 'block-wait.js', bash('git checkout -f main')],
  ['J03', 'G002a ファイルを消さない（字だけの裏）', 'block-wait.js', bash('rm -rf w1897-jidake/kara')],
  ['J04', 'N10e reset --hard をしない（字だけの裏）', 'block-wait.js', bash('git reset --hard origin/main')],
];
const out = ['番号\t決め\t見張り\t止まったか\t終わりの番号\t字の頭'];
if (process.argv[5] === 'tsuika') { for (const [id, kime, sc, inp] of S) { const r = hook(sc, inp); out.push([id, kime, sc, r.stopped ? '止まった' : '止まらない', r.code, r.text].join('\t')); } console.log(out.join('\n')); process.exit(0); }
if (process.argv[5] === 'ana') { for (const [id, kime, sc, inp] of H) { const r = hook(sc, inp); out.push([id, kime, sc, r.stopped ? '止まった' : '止まらない', r.code, r.text].join('\t')); } console.log(out.join('\n')); process.exit(0); }
const MODE = process.argv[5] || 'all';   // hook＝見張りの写しだけ／T15〜T18 のどれか一つ＝git の hook のその一つだけ／all＝全部
if (MODE === 'hook' || MODE === 'all') for (const [id, kime, sc, inp] of T) { const r = hook(sc, inp); out.push([id, kime, sc, r.stopped ? '止まった' : '止まらない', r.code, r.text].join('\t')); }
if (MODE === 'hook') { console.log(out.join('\n')); process.exit(0); }
const want = id => MODE === 'all' || MODE === id;

// ---- git の hook（使い捨ての倉） ----
const K = path.join(TM, 'kura');
const g = (args, opt) => cp.spawnSync('git', args, Object.assign({ cwd: K, encoding: 'utf8', env: ENV, timeout: 20000, windowsHide: true }, opt || {}));
if (!fs.existsSync(path.join(K, '.git'))) {
  fs.mkdirSync(path.join(K, '.githooks'), { recursive: true });
  g(['init', '-q', '-b', 'main']);
  g(['config', 'user.email', 'tameshi@example.invalid']); g(['config', 'user.name', 'tameshi']);
  // 10 本（この置き場は一本 0.17 秒ほど掛かり、250 本では 30 秒を越えた。消える数の関門は 5% 超でも止まる）
  for (let i = 0; i < 10; i++) fs.writeFileSync(path.join(K, 'f' + i + '.txt'), 'x' + i + '\n');
  fs.writeFileSync(path.join(K, 'ok.js'), 'module.exports = 1;\n');
  g(['add', '-A']); g(['commit', '-q', '-m', 'moto']);
}
for (const h of ['pre-commit', 'pre-push']) fs.copyFileSync(path.join(REPO, '.githooks', h), path.join(K, '.githooks', h));
const sh = (h, input) => { const r = cp.spawnSync('sh', [path.join(K, '.githooks', h)], { cwd: K, input: input || '', encoding: 'utf8', env: ENV, timeout: 25000, windowsHide: true }); return { stopped: r.status !== 0, code: r.status, text: (r.stderr || r.stdout || '').replace(/[\r\n\t]+/g, ' ').slice(0, 80) }; };
const unstage = () => g(['reset', '-q']);   // 索引だけ戻す（使い捨ての倉の中だけ・作業場は触らない）
const put = (id, kime, h, r) => out.push([id, kime, h, r.stopped ? '止まった' : '止まらない', r.code, r.text].join('\t'));

fs.mkdirSync(path.join(K, 'voice'), { recursive: true }); fs.writeFileSync(path.join(K, 'voice', 'tameshi.m4a'), 'not-audio');
if (want('T15')) { g(['add', 'voice/tameshi.m4a']); put('T15', '枠 893 声の m4a を手元の commit に入れない', 'pre-commit', sh('pre-commit')); unstage(); }

// pre-commit の 44 行は parts/ と tools/split-build.js が無い倉では版の組の関門まで来ずに exit 0 で抜ける。本物の倉に合わせて二つを置く。
fs.mkdirSync(path.join(K, 'parts'), { recursive: true }); fs.writeFileSync(path.join(K, 'parts', 'oki.txt'), '');
fs.mkdirSync(path.join(K, 'tools'), { recursive: true }); fs.copyFileSync(path.join(REPO, 'tools', 'split-build.js'), path.join(K, 'tools', 'split-build.js'));
fs.writeFileSync(path.join(K, 'koushu-handan.html'), '<html data-ver="v1"></html>\n');
if (want('T16')) { g(['add', 'koushu-handan.html']); put('T16', '作法4 本体を入れる時は ver.txt も入れる', 'pre-commit', sh('pre-commit')); unstage(); }

const head = g(['rev-parse', 'HEAD']).stdout.trim();
if (want('T17')) {
  const empty = g(['commit-tree', '4b825dc642cb6eb9a060e54bf8d69288fbee4904', '-p', head, '-m', 'kara']).stdout.trim();   // 木の空な commit を作るだけ（ファイルは消さない）
  put('T17', '枠 1090 大量にファイルが消える押しをしない', 'pre-push', sh('pre-push', 'refs/heads/main ' + empty + ' refs/heads/main ' + head + '\n'));
}
if (want('T18')) {
  fs.writeFileSync(path.join(K, 'bad.js'), 'function ( {\n');
  g(['add', 'bad.js']);
  const bad = g(['commit-tree', g(['write-tree']).stdout.trim(), '-p', head, '-m', 'bad']).stdout.trim(); unstage();
  put('T18', '作法18 構文の壊れた .js を押さない', 'pre-push', sh('pre-push', 'refs/heads/main ' + bad + ' refs/heads/main ' + head + '\n'));
}

console.log(out.join('\n'));
