#!/usr/bin/env node
// kumo1308.js - the cloud run of paper w1308-hikae-azuke-wake-4 (frame 1308): the fixed home-backup.ps1 goes to the end
//   while 12 helpers (node children) keep writing files in the same home. Two rounds (two days) on one copy home.
//   The copy home is a fresh `git init`; its origin is a local bare repo (a fake receiver). Nothing real is pushed.
//   home-backup.ps1 (moto/) is copied with only $Root and $today ($env:HB_TODAY) replaced, git.exe -> git, node.exe -> node,
//   and the scheduled-task cmdlets shadowed by fake functions that only write a line to a file. The key check and the gate are not touched.
//   One gate-catching file (the playlist-link shape, made at run time) is placed; it must be taken out of the backup and the rest pushed.
//
//   node kumo1308.js                       12 helpers, 2 days, pwsh
//   node kumo1308.js --hito 2 --kai 1 --ps powershell.exe --work <dir>    a light local trial
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };

// ---- a helper child: keep writing until killed ----
if (argv[0] === '--kaku') {
  const home = argv[1], id = argv[2];
  const kd = path.join(home, 'kaki'), sd = path.join(home, 'shin');
  fs.mkdirSync(kd, { recursive: true }); fs.mkdirSync(sd, { recursive: true });
  let n = 0, said = false;
  const rnd = k => { let s = ''; while (s.length < k) s += Math.random().toString(36).slice(2); return s.slice(0, k); };
  const once = () => {
    try { fs.writeFileSync(path.join(kd, 'k-' + id + '.txt'), rnd(1000 + Math.floor(Math.random() * 40000))); } catch (e) { }
    try { fs.appendFileSync(path.join(kd, 'log-' + id + '.txt'), Date.now() + ' ' + rnd(40) + '\n'); } catch (e) { }
  };
  const fresh = () => { try { fs.writeFileSync(path.join(sd, 's-' + id + '-' + (n++) + '.txt'), rnd(200)); } catch (e) { } };
  once(); fresh();
  setInterval(once, 5);
  setInterval(() => { fresh(); if (!said) { said = true; process.stdout.write('ready\n'); } }, 300);
  return;
}

const HITO = parseInt(opt('--hito', '12'), 10), KAI = parseInt(opt('--kai', '2'), 10);
const PS = opt('--ps', 'pwsh');
const BASE = opt('--work', os.tmpdir());
const MOTO = path.join(__dirname, 'moto');
const DAYS = ['2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06'];

function git(cwd, a, o) { return cp.execFileSync('git', ['-C', cwd].concat(a), Object.assign({ encoding: 'utf8', timeout: 60000 }, o || {})); }
const psq = s => "'" + String(s).replace(/'/g, "''") + "'";
const sleep = ms => new Promise(r => setTimeout(r, ms));

function hbCopy(home, yotei) {
  let t = fs.readFileSync(path.join(MOTO, 'home-backup.ps1'), 'utf8');
  const rep = (re, f, what) => { const b = t; t = t.replace(re, f); if (t === b) throw new Error('差し替えの所が無い：' + what); };
  rep(/^\$Root = 'C:\\Users\\user\\\.claude'$/m, () => '$Root = ' + psq(home), '$Root');
  rep(/^\$today = Get-Date -Format 'yyyy-MM-dd'$/m, () => '$today = $env:HB_TODAY', '$today');
  rep(/\bgit\.exe\b/g, () => 'git', 'git.exe');
  rep(/\bnode\.exe\b/g, () => 'node', 'node.exe');
  const fake = [
    '# kumo1308: the scheduled-task cmdlets are shadowed; they only write a line to $env:HB_FAKE_YOTEI',
    'function New-ScheduledTaskAction { [CmdletBinding()] param($Execute, $Argument) return [pscustomobject]@{ Execute = $Execute; Argument = $Argument } }',
    'function New-ScheduledTaskTrigger { [CmdletBinding()] param([switch]$Once, $At) return [pscustomobject]@{ At = $At } }',
    'function New-ScheduledTaskSettingsSet { [CmdletBinding()] param([switch]$StartWhenAvailable, $MultipleInstances, $ExecutionTimeLimit, [switch]$AllowStartIfOnBatteries, [switch]$DontStopIfGoingOnBatteries) return \'settings\' }',
    'function Register-ScheduledTask { [CmdletBinding()] param($TaskName, $Action, $Trigger, $Settings, $Description, [switch]$Force) Add-Content -LiteralPath $env:HB_FAKE_YOTEI -Encoding UTF8 -Value ((Get-Date -Format \'yyyy-MM-dd HH:mm:ss\') + "`t" + $TaskName + "`t" + $Trigger.At.ToString(\'HH:mm\') + "`t" + $Action.Argument); return $TaskName }',
  ].join('\n');
  rep(/^param\(\[switch\]\$Retry\)$/m, m => m + '\n' + fake, 'param');
  fs.writeFileSync(path.join(home, 'home-backup.ps1'), t.startsWith('\uFEFF') ? t : '\uFEFF' + t);
  let g = fs.readFileSync(path.join(MOTO, 'git-push.ps1'), 'utf8');
  g = g.replace(/\bgit\.exe\b/g, () => 'git').replace(/\bnode\.exe\b/g, () => 'node');
  fs.writeFileSync(path.join(home, 'git-push.ps1'), g);
  fs.copyFileSync(path.join(MOTO, 'secret-gate.js'), path.join(home, 'secret-gate.js'));
  fs.writeFileSync(yotei, '');
}

function setup() {
  fs.mkdirSync(BASE, { recursive: true });
  const work = fs.mkdtempSync(path.join(BASE, 'w1308-'));
  const bare = path.join(work, 'kura.git'), home = path.join(work, 'home');
  fs.mkdirSync(bare); fs.mkdirSync(home);
  git(bare, ['init', '-q', '--bare']); git(bare, ['symbolic-ref', 'HEAD', 'refs/heads/master']);
  git(home, ['init', '-q']); git(home, ['symbolic-ref', 'HEAD', 'refs/heads/master']);
  git(home, ['config', 'user.name', 'kumo1308']); git(home, ['config', 'user.email', 'kumo1308@example.invalid']);
  git(home, ['config', 'core.autocrlf', 'false']);
  fs.writeFileSync(path.join(home, 'README.txt'), '写しの家（kumo1308）\n');
  fs.mkdirSync(path.join(home, 'memo')); fs.writeFileSync(path.join(home, 'memo', 'a.json'), '{"a":1}\n');
  const yotei = path.join(work, 'yotei.txt');
  hbCopy(home, yotei);
  git(home, ['add', '-A']); git(home, ['commit', '-q', '-m', 'はじめ']);
  git(home, ['remote', 'add', 'origin', bare]); git(home, ['push', '-q', 'origin', 'master']);
  return { work, bare, home, yotei, sglog: path.join(work, 'secret-gate.log') };
}

function lines(f) { try { return fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean); } catch (e) { return []; } }
const tsec = l => { const m = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)\t/.exec(l); return m ? Date.parse(m[1] + 'T' + m[2] + 'Z') / 1000 : NaN; };

async function oneDay(W, kai) {
  const today = DAYS[kai - 1];
  const bad = [];
  const gateRel = 'kado/見本-リンク.txt';
  const gateAbs = path.join(W.home, 'kado', '見本-リンク.txt');
  if (kai === 1) {
    fs.mkdirSync(path.dirname(gateAbs), { recursive: true });
    // the shape is put together here so that this source file itself does not carry it
    fs.writeFileSync(gateAbs, '見本の動画 https://www.youtube.com/watch?v=abcdefghijk&' + 'li' + 'st=' + 'PL' + 'kumo1308mihon0000000' + '\n');
  }
  const logP = path.join(W.home, 'git-push.log');
  const log0 = lines(logP).length, yot0 = lines(W.yotei).length;
  const cnt0 = parseInt(git(W.bare, ['rev-list', '--count', 'master']).trim(), 10);
  // the helpers
  const kids = [];
  await Promise.all(Array.from({ length: HITO }, (_, i) => new Promise((res, rej) => {
    const ch = cp.spawn(process.execPath, [__filename, '--kaku', W.home, kai + '-' + i], { stdio: ['ignore', 'pipe', 'inherit'] });
    kids.push(ch);
    const to = setTimeout(() => rej(new Error('手伝い ' + i + ' が起きない')), 20000);
    ch.stdout.on('data', d => { if (/ready/.test(String(d))) { clearTimeout(to); res(); } });
    ch.on('error', rej);
  })));
  const shinBefore = fs.readdirSync(path.join(W.home, 'shin'));
  // the backup, once
  const t0 = Date.now();
  const r = await new Promise(res => {
    const ch = cp.spawn(PS, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(W.home, 'home-backup.ps1')], {
      env: Object.assign({}, process.env, { HB_TODAY: today, HB_FAKE_YOTEI: W.yotei, SECRET_GATE_LOG: W.sglog, HB_RETRY_WAIT: '5' }),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '', killed = false;
    ch.stdout.on('data', d => { out += d; }); ch.stderr.on('data', d => { out += d; });
    const to = setTimeout(() => { killed = true; ch.kill('SIGKILL'); }, 600000);
    ch.on('error', e => { clearTimeout(to); res({ code: -2, out: String(e.message), killed }); });
    ch.on('close', code => { clearTimeout(to); res({ code, out, killed }); });
  });
  const wall = ((Date.now() - t0) / 1000).toFixed(1);
  const shinDuring = fs.readdirSync(path.join(W.home, 'shin')).length - shinBefore.length;
  for (const ch of kids) { try { ch.kill(); } catch (e) { } }
  await Promise.all(kids.map(ch => ch.exitCode !== null || ch.signalCode ? null : new Promise(r2 => ch.on('exit', r2))));
  // the checks
  if (r.killed) bad.push('預けが 600 秒で終わらない');
  if (r.code !== 0) bad.push('預けの終わりの数 ' + r.code);
  const nl = lines(logP).slice(log0).filter(l => l.includes('\thome-backup\t'));
  const sonae = nl.find(l => /\thome-backup\t備え（/.test(l)), oshita = nl.find(l => /\thome-backup\t押した：/.test(l));
  if (!sonae) bad.push('「備え」の行が無い');
  if (!oshita) bad.push('「押した」の行が無い');
  const secs = sonae && oshita ? tsec(oshita) - tsec(sonae) : NaN;
  if (kai === 1 && !nl.some(l => l.includes('門が挙げた'))) bad.push('門に掛かった綴りを外した行が無い');
  const cnt1 = parseInt(git(W.bare, ['rev-list', '--count', 'master']).trim(), 10);
  if (cnt1 - cnt0 !== 1) bad.push('偽の倉の commit が ' + (cnt1 - cnt0) + ' 個増えた（1 のはず）');
  const stamp = lines(path.join(W.home, 'home-backup-last.txt'))[0] || '';
  if (stamp.trim() !== today) bad.push('日付が刻まれていない（' + stamp.trim() + '）');
  const tree = git(W.bare, ['-c', 'core.quotepath=off', 'ls-tree', '-r', '--name-only', 'master']).split('\n').filter(Boolean);
  if (tree.includes(gateRel)) bad.push('門に掛かる綴りが偽の倉に入った');
  if (!fs.existsSync(gateAbs)) bad.push('門に掛かる綴りが作業場から消えた');
  const shinIn = shinBefore.filter(n => tree.includes('shin/' + n)).length;
  if (shinIn === 0) bad.push('新しい綴りが一つも押されていない');
  if (!tree.some(n => /^kaki\/k-/.test(n))) bad.push('書き続けの綴りが押されていない');
  const yot = lines(W.yotei).slice(yot0);
  if (yot.length < 1) bad.push('打ち直しの備えが立っていない（作り物の予定表に行が無い）');
  const head = git(W.home, ['rev-parse', 'HEAD']).trim(), rhead = git(W.bare, ['rev-parse', 'master']).trim();
  if (head !== rhead) bad.push('家の HEAD と偽の倉の master が違う');
  const subj = git(W.bare, ['log', '-1', '--format=%s', 'master']).trim();
  if (!subj.startsWith('控え: ' + today)) bad.push('押した commit の題が違う');
  console.log('-- ' + kai + ' 日目（' + today + '・手伝い ' + HITO + ' 人）');
  console.log('   預け ' + wall + ' 秒（終わりの数 ' + r.code + '）・「備え」から「押した」まで ' + (isNaN(secs) ? '?' : secs) + ' 秒・預けの間に手伝いが作った新しい綴り ' + shinDuring + '・押した新しい綴り ' + shinIn + '/' + shinBefore.length + '・予定表の作り物 ' + yot.length + ' 行・偽の倉 ' + cnt0 + '→' + cnt1);
  for (const l of nl) console.log('   記録| ' + l.split('\t').slice(0, 1).concat(l.split('\t').slice(2)).join(' ').slice(0, 220));
  if (bad.length) { console.log('   預けの出した字（終わり 20 行）:'); r.out.split(/\r?\n/).filter(Boolean).slice(-20).forEach(l => console.log('   | ' + l.slice(0, 220))); }
  console.log('   ' + (bad.length ? 'NG：' + bad.join(' ／ ') : 'ALL OK'));
  return { ok: bad.length === 0, secs };
}

(async () => {
  const v = cp.spawnSync(PS, ['-NoProfile', '-NonInteractive', '-Command', '$PSVersionTable.PSVersion.ToString()'], { encoding: 'utf8', timeout: 60000 });
  if (v.error || v.status !== 0) { console.log('NG：' + PS + ' が無い・起きない（' + (v.error ? v.error.code : v.status) + '）。止まる'); process.exitCode = 1; return; }
  console.log('kumo1308: ' + PS + ' ' + String(v.stdout).trim() + '・node ' + process.version + '・' + String(git('.', ['--version'])).trim() + '・' + os.platform());
  const W = setup();
  console.log('kumo1308: 写しの家 ' + W.home);
  const res = [];
  for (let k = 1; k <= KAI; k++) {
    try { res.push(await oneDay(W, k)); } catch (e) { console.log('-- ' + k + ' 日目 NG：' + e.message); res.push({ ok: false }); }
  }
  const good = res.filter(x => x.ok).length;
  console.log('秒（備え→押した）: ' + res.map(x => (x.secs === undefined || isNaN(x.secs) ? '?' : x.secs)).join(' / '));
  console.log(good === KAI ? 'ALL OK (' + good + '/' + KAI + ')' : 'NG (' + (KAI - good) + '/' + KAI + ')');
  process.exitCode = good === KAI ? 0 : 1;
})().catch(e => { console.log('NG：' + e.message); process.exitCode = 1; });
