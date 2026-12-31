#!/usr/bin/env node
// 紙 2018（w2018-oshimae）：12 人同時の試し。二手に分けて打つ（12 人の押しは一手の時間を超えるため）。
//   node onaji.js 1        … 写しと 12 人の作業場・commit を作る（写しの道を一行出す）
//   node onaji.js osu <道>   … 12 人の押しを同時に起こし、全員が終わってから数える
//   node onaji.js kazoe <道> … 数え直すだけ（12 人とも終わっていなければ「まだ」と言って返る）
//   2 回目は node onaji.js 2（割り振りが違う）。
//   %TEMP%\w2018-onaji-<回>-<刻>\ に 偽の origin（bare）・koushu-handan（倉）・作業場 wt1〜wt12（枝 nidaime/wN）を作り、
//   12 人がみな kyou.txt を触って commit し、写しの push-mine.ps1 を同時に打つ。
//   写しの push-mine.ps1 は錠の名だけ試し用に替える（本物の押しの錠を掴まない）。git-heavy.sh は git を打つだけの代わり。
//   secret-gate.js・kakari.js・role.ps1・ntfy-say.ps1 は写しの置き場に無いので走らない（本物の ntfy・push に触らない）。
//   数える物：見逃したぶつかり（取り込みでぶつかったのに読みに無いファイル）・無いぶつかりを言った数（読みに在るのにぶつからなかったファイル）・
//   失われた変更（main にも自分の枝にも残っていない人）・読みの後に木か枝が変わった人・終わりの番号の内訳。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const N = 12;

function git(cwd, args, ok) {
  const r = cp.spawnSync('git', ['-C', cwd].concat(args), { encoding: 'utf8', windowsHide: true, timeout: 20000 });
  if (!ok && r.status !== 0) throw new Error('git ' + args.join(' ') + ' → ' + r.status + ' ' + (r.stderr || ''));
  return r;
}
function lines(n) { const a = []; for (let i = 1; i <= n; i++) a.push('gyou ' + i); return a; }

// 回ごとの割り振り：触る行（kyou.txt の行番号）と、別のファイル
//   1 回目：1〜6 は 10 行ずつ離れた別の行、7〜12 は同じ行 115
//   2 回目：奇数は 8 行ずつ離れた別の行、偶数は同じ行 60、3 と 4 は futatsu.txt の同じ行 5 も触る
function plan(kai, k) {
  const p = { kyou: [], futatsu: [] };
  if (kai === '1') p.kyou.push(k <= 6 ? k * 10 : 115);
  else {
    p.kyou.push(k % 2 ? k * 8 : 60);
    if (k === 3 || k === 4) p.futatsu.push(5);
  }
  return p;
}

function okosu(kai) {
  const here = __dirname;
  const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
  const root = path.join(os.tmpdir(), 'w2018-onaji-' + kai + '-' + stamp);
  const t0 = Date.now();
  fs.mkdirSync(root, { recursive: true });
  const origin = path.join(root, 'origin.git');
  const kura = path.join(root, 'koushu-handan');
  const tools = path.join(root, 'tools');
  fs.mkdirSync(tools);
  git(root, ['init', '-q', '--bare', '-b', 'main', origin]);
  git(root, ['init', '-q', '-b', 'main', kura]);
  for (const [k, v] of [['user.name', 'onaji'], ['user.email', 'onaji@example.invalid'], ['core.autocrlf', 'false'], ['commit.gpgsign', 'false']]) git(kura, ['config', k, v]);
  fs.writeFileSync(path.join(kura, 'kyou.txt'), lines(120).join('\n') + '\n');
  fs.writeFileSync(path.join(kura, 'futatsu.txt'), lines(10).join('\n') + '\n');
  git(kura, ['add', 'kyou.txt', 'futatsu.txt']);
  git(kura, ['commit', '-q', '-m', 'hajime']);
  git(kura, ['remote', 'add', 'origin', origin.replace(/\\/g, '/')]);
  git(kura, ['push', '-q', 'origin', 'main']);
  git(kura, ['fetch', '-q', 'origin']);

  // 写しの push-mine.ps1（錠の名だけ替える）と、git を打つだけの git-heavy.sh
  const src = fs.readFileSync(path.join(here, 'push-mine.ps1'), 'utf8');
  const lockName = 'Local\\W2018Onaji-' + kai + '-' + stamp;
  const replaced = src.replace("'Local\\ClaudeGitPushGate'", () => "'" + lockName + "'");
  if (replaced === src) throw new Error('錠の名が見つからない');
  fs.writeFileSync(path.join(tools, 'push-mine.ps1'), replaced);
  fs.writeFileSync(path.join(tools, 'git-heavy.sh'),
    '#!/bin/bash\nREPO=.\nwhile [ $# -gt 0 ]; do case "$1" in --repo) REPO="$2"; shift 2;; --) shift; break;; *) break;; esac; done\nexport GIT_ASK_YESNO=false\ngit -C "$REPO" "$@"\n');

  fs.writeFileSync(path.join(root, 'hito.json'), JSON.stringify({ kai, stamp, t0, hito: [] }, null, 1));
  tsukuru(root);
}

// 12 の作業場と、それぞれの commit（一手の時間に収めるため 18 秒で一度切り、node onaji.js tsuzuki <道> で続きを作る）
function tsukuru(root) {
  const meta = JSON.parse(fs.readFileSync(path.join(root, 'hito.json'), 'utf8'));
  const { kai, stamp, t0 } = meta, hito = meta.hito;
  const kura = path.join(root, 'koushu-handan');
  const ts = Date.now();
  for (let k = hito.length + 1; k <= N; k++) {
    if (Date.now() - ts > 18000) { fs.writeFileSync(path.join(root, 'hito.json'), JSON.stringify(meta, null, 1)); console.log('途中：' + hito.length + '/' + N + ' 人。続きは node onaji.js tsuzuki ' + root); return; }
    const wt = path.join(root, 'wt' + k);
    git(kura, ['worktree', 'add', '-q', '-b', 'nidaime/w' + k, wt, 'origin/main']);
    const p = plan(kai, k), mark = 'w' + k + '-' + stamp;
    const files = [];
    for (const [f, gs] of [['kyou.txt', p.kyou], ['futatsu.txt', p.futatsu]]) {
      if (!gs.length) continue;
      const a = fs.readFileSync(path.join(wt, f), 'utf8').split('\n');
      for (const g of gs) a[g - 1] = 'gyou ' + g + ' ' + mark;
      fs.writeFileSync(path.join(wt, f), a.join('\n')); files.push(f);
    }
    fs.mkdirSync(path.join(wt, 'hito'), { recursive: true });
    fs.writeFileSync(path.join(wt, 'hito', 'w' + k + '.txt'), mark + '\n'); files.push('hito/w' + k + '.txt');
    git(wt, ['add'].concat(files));
    git(wt, ['commit', '-q', '-m', 'w' + k + ' ' + mark]);
    hito.push({ k, wt, mark, files, commit: git(wt, ['rev-parse', 'HEAD']).stdout.trim() });
  }
  meta.tPrep = Date.now();
  fs.writeFileSync(path.join(root, 'hito.json'), JSON.stringify(meta, null, 1));
  console.log('作った：' + N + ' 人の作業場と commit（準備の終わりまで ' + ((meta.tPrep - t0) / 1000).toFixed(1) + ' 秒）');
  console.log(root);
}

// 12 人を同時に起こして、全員が終わるのを待つ（一人 40 秒で切る）。出た字は out<k>.txt、終わりの番号は code<k>.txt
function osu(root) {
  const meta = JSON.parse(fs.readFileSync(path.join(root, 'hito.json'), 'utf8'));
  const ps = path.join(root, 'tools', 'push-mine.ps1');
  const t1 = Date.now();
  return Promise.all(meta.hito.map(h => new Promise(res => {
    const cmd = "[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false); & '" + ps + "' -Repo '" + h.wt + "' -RetryWaitSec 1 -WaitSec 120; exit $LASTEXITCODE";
    const s = Date.now();
    const c = cp.spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmd], { windowsHide: true });
    let out = '';
    c.stdout.on('data', d => { out += d.toString('utf8'); });
    c.stderr.on('data', d => { out += d.toString('utf8'); });
    const kill = setTimeout(() => { try { c.kill(); } catch (e) { } }, 40000);
    c.on('close', code => {
      clearTimeout(kill);
      fs.writeFileSync(path.join(root, 'out' + h.k + '.txt'), out);
      fs.writeFileSync(path.join(root, 'code' + h.k + '.txt'), String(code) + ' ' + ((Date.now() - s) / 1000).toFixed(1) + ' ' + Date.now());
      res();
    });
  }))).then(() => {
    meta.t1 = t1; fs.writeFileSync(path.join(root, 'hito.json'), JSON.stringify(meta, null, 1));
    kazoe(root);
  });
}

function kazoe(root) {
  const meta = JSON.parse(fs.readFileSync(path.join(root, 'hito.json'), 'utf8'));
  const hito = meta.hito;
  const mada = hito.filter(h => !fs.existsSync(path.join(root, 'code' + h.k + '.txt')));
  if (mada.length) { console.log('まだ：' + mada.map(h => 'w' + h.k).join(' ')); process.exit(3); }
  const kura = path.join(root, 'koushu-handan');
  git(kura, ['fetch', '-q', 'origin']);
  const tally = { minogashi: 0, iisugi: 0, ushinai: 0, kawatta: 0, yonda: 0, yomiSec: [], codes: {} };
  let tEnd = 0;
  for (const h of hito) {
    const out = fs.readFileSync(path.join(root, 'out' + h.k + '.txt'), 'utf8');
    const [code, sec, end] = fs.readFileSync(path.join(root, 'code' + h.k + '.txt'), 'utf8').trim().split(' ');
    tEnd = Math.max(tEnd, Number(end));
    const ol = out.split(/\r?\n/);
    const yomi = ol.filter(l => l.startsWith('押す前の読み（紙 2018）'));
    tally.yomiSec.push(...yomi.map(l => (l.match(/([0-9.]+) 秒/) || [])[1]).filter(Boolean).map(Number));
    const said = new Set(ol.filter(l => l.startsWith('  ぶつかり：')).map(l => l.slice('  ぶつかり：'.length).trim()));
    const real = new Set(ol.map(l => (l.match(/CONFLICT \([^)]*\): Merge conflict in (.+)$/) || [])[1]).filter(Boolean).map(s => s.trim()));
    if (yomi.length) tally.yonda++;
    let mino = 0, ii = 0;
    for (const f of real) if (!said.has(f)) mino++;
    for (const f of said) if (!real.has(f)) ii++;
    // 番号 8（取り込みがぶつかった）なのに、ぶつかったファイルの字が拾えない時は、読みが一本でも出していなければ見逃しに数える
    if (code === '8' && real.size === 0 && said.size === 0) mino++;
    tally.minogashi += mino; tally.iisugi += ii;
    tally.codes[code] = (tally.codes[code] || 0) + 1;
    // 失われた変更：押せた人は自分の触ったファイルが全部 main に自分の印付きで在る。押せなかった人は枝が元の commit のまま・木が綺麗・枝の上
    const allInMain = h.files.every(f => git(kura, ['show', 'origin/main:' + f], true).stdout.includes(h.mark));
    const br = git(kura, ['rev-parse', 'nidaime/w' + h.k]).stdout.trim();
    const st = git(h.wt, ['status', '--porcelain']).stdout.trim();
    const head = git(h.wt, ['symbolic-ref', '-q', 'HEAD'], true).stdout.trim();
    let nokori = null;
    if (code === '0') nokori = allInMain ? 'main' : null;
    else nokori = (br === h.commit && st === '' && head === 'refs/heads/nidaime/w' + h.k) ? 'eda' : null;
    if (!nokori) tally.ushinai++;
    if (head !== 'refs/heads/nidaime/w' + h.k || st !== '') tally.kawatta++;
    console.log(['w' + h.k, 'code=' + code, 'yomi=' + yomi.length, 'itta=' + ([...said].join(',') || '-'), 'butsukatta=' + ([...real].join(',') || '-'), 'minogashi=' + mino, 'iisugi=' + ii, 'nokori=' + nokori, sec + 's'].join('\t'));
    if (code !== '0' && code !== '8') console.log('--- w' + h.k + ' code ' + code + '\n' + out.slice(-1500));
  }
  const mainLog = git(kura, ['rev-list', '--count', 'origin/main']).stdout.trim();
  console.log(JSON.stringify({
    kai: meta.kai, nin: N, codes: tally.codes, yonda: tally.yonda,
    minogashi: tally.minogashi, iisugi: tally.iisugi, ushinai: tally.ushinai, kawatta: tally.kawatta,
    mainCommits: Number(mainLog),
    yomiSecMax: tally.yomiSec.length ? Math.max(...tally.yomiSec) : null,
    yomiSecAvg: tally.yomiSec.length ? +(tally.yomiSec.reduce((a, b) => a + b, 0) / tally.yomiSec.length).toFixed(3) : null,
    junbiSec: (meta.tPrep - meta.t0) / 1000, oshiSec: (tEnd - (meta.t1 || meta.tPrep)) / 1000,
  }));
}

if (process.argv[2] === 'kazoe') kazoe(process.argv[3]);
else if (process.argv[2] === 'osu') osu(process.argv[3]);
else if (process.argv[2] === 'tsuzuki') tsukuru(process.argv[3]);
else okosu(String(process.argv[2] || '1'));
