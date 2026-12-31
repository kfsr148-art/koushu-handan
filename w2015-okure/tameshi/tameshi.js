#!/usr/bin/env node
// 紙 2015：okure.js を 12 人同時で二回。12 人が始める間に偽の本当の main が進む写しで、遅れの数え違い 0・知らせ漏れ 0 を見る。
// 本物の clone・GitHub・~/.claude には触らない（--oki の下に偽の本当の main の bare・clone・作業場 12 を作る。消さずに残す）。
//   一回目：clone を --shared で作る（本当の commit が手元の物の置き場に見える → okure の「temoto」の道）。
//   二回目：ふつうの clone（本当の commit が手元に無い → 偽の gh（nise-gh.js）で数える「gh」の道）。
//   どちらも、始める前に main を 3 つ進め、始める間も 0.15 秒ごとに進め、6 人目の後で clone が一度 fetch する（作業場は ref を分け合う）。
// 使い方：node tameshi.js --oki <空の置き場> [--kai 1|2]   （無ければ二回とも）
'use strict';
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const a = process.argv.slice(2);
const opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
const oki = path.resolve(opt('--oki') || '');
const OKURE = path.join(__dirname, '..', 'okure.js');
const NISE = path.join(__dirname, 'nise-gh.js');
const N = 12;
const ENVG = Object.assign({}, process.env, { GIT_TERMINAL_PROMPT: '0', GIT_AUTHOR_NAME: 'tameshi', GIT_AUTHOR_EMAIL: 'tameshi@example.invalid', GIT_COMMITTER_NAME: 'tameshi', GIT_COMMITTER_EMAIL: 'tameshi@example.invalid' });
function g(dir, args) { const r = cp.spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', windowsHide: true, env: ENVG }); if (r.status !== 0) throw new Error('git ' + args.join(' ') + ': ' + r.stderr); return r.stdout.trim(); }
function ga(dir, args) { return new Promise((ok, ng) => { const p = cp.spawn('git', ['-C', dir, ...args], { windowsHide: true, env: ENVG }); let e = ''; p.stderr.on('data', d => e += d); p.on('close', c => c === 0 ? ok() : ng(new Error('git ' + args.join(' ') + ': ' + e))); }); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function kai(k) {
  const base = path.join(oki, 'kai-' + k);
  fs.mkdirSync(base, { recursive: true });
  const bare = path.join(base, 'honmono.git'), oshi = path.join(base, 'oshi'), clone = path.join(base, 'koushu'), kir = path.join(base, 'kiroku');
  g(base, ['init', '-q', '--bare', '-b', 'main', bare]);
  g(base, ['clone', '-q', bare, oshi]);
  const heads = [];
  const susume = async () => { await ga(oshi, ['commit', '-q', '--allow-empty', '-m', 'c' + heads.length]); await ga(oshi, ['push', '-q', 'origin', 'HEAD:main']); heads.push(g(oshi, ['rev-parse', 'HEAD'])); };
  await susume();
  g(base, k === 1 ? ['clone', '-q', '--shared', bare, clone] : ['clone', '-q', bare, clone]);
  for (let i = 1; i <= N; i++) g(clone, ['worktree', 'add', '-q', '--detach', path.join(base, 'wt', String(i)), 'origin/main']);
  for (let i = 0; i < 3; i++) await susume();            // 始める前に 3 つ遅らせる
  let owari = false;
  const oshite = (async () => { while (!owari) { await susume(); await sleep(150); } })();
  const env = Object.assign({}, process.env, { OKURE_TAMESHI_HONMONO: bare });
  if (k === 2) env.OKURE_GH = NISE;
  const runs = [];
  for (let i = 1; i <= N; i++) {
    const dir = path.join(base, 'wt', String(i));
    runs.push(new Promise(ok => {
      const p = cp.spawn(process.execPath, [OKURE, '--dir', dir, '--json', '--kiroku', kir, '--na', 'tameshi-' + i, '--toki', 'hajime'], { windowsHide: true, env });
      let o = ''; p.stdout.on('data', d => o += d); p.on('close', () => { let r = null; try { r = JSON.parse(o); } catch { } ok({ i, r }); });
    }));
    if (i === 6) await ga(clone, ['fetch', '-q', 'origin']);   // 半ばで一度取り込む（作業場の origin/main がそろって進む）
    await sleep(200);
  }
  const res = await Promise.all(runs);
  owari = true; await oshite;
  const pushed = new Set(heads);
  let zure = 0, more = 0, yokei = 0, okure = 0, bad = 0; const michi = {}; const ms = []; const tsu = {};
  for (const { i, r } of res) {
    if (!r || !r.temae || !r.honto || r.commit === null) { bad++; console.log('  ' + i + ' 数えられない ' + JSON.stringify(r)); continue; }
    const shin = +g(bare, ['rev-list', '--count', r.temae + '..' + r.honto]);   // 本当の数（bare で数え直す）
    if (!pushed.has(r.honto)) { bad++; console.log('  ' + i + ' 本当の hash が押した物に無い'); }
    if (shin !== r.commit) { zure++; console.log('  ' + i + ' 数え違い ' + r.commit + ' / ' + shin); }
    if (shin >= 1 && !r.ichigyou) { more++; console.log('  ' + i + ' 知らせ漏れ'); }
    if (shin === 0 && r.ichigyou) { yokei++; console.log('  ' + i + ' 余計な知らせ'); }
    if (shin > 0) okure++;
    if (r.commit > 0 && !(r.fun >= 0 && r.fun <= 2)) { zure++; console.log('  ' + i + ' 分が変 ' + r.fun); }
    michi[r.michi] = (michi[r.michi] || 0) + 1; ms.push(r.ms); tsu[r.tsuushin] = (tsu[r.tsuushin] || 0) + 1;
  }
  const rows = fs.readFileSync(path.join(kir, 'okure.jsonl'), 'utf8').split('\n').filter(Boolean);
  let kOk = 0; for (const l of rows) { try { JSON.parse(l); kOk++; } catch { } }
  ms.sort((x, y) => x - y);
  const line = `${k} 回目：${N} 人・遅れ在り ${okure}・数え違い ${zure}・知らせ漏れ ${more}・余計な知らせ ${yokei}・数えられない ${bad}・記録 ${kOk}/${rows.length} 行・道 ${JSON.stringify(michi)}・通信 ${JSON.stringify(tsu)}・秒 中 ${(ms[ms.length >> 1] / 1000).toFixed(2)} 最大 ${(ms[ms.length - 1] / 1000).toFixed(2)}・main の進み ${heads.length - 1}`;
  console.log(line);
  return zure === 0 && more === 0 && yokei === 0 && bad === 0 && okure > 0 && kOk === N && rows.length === N;
}

(async () => {
  if (!opt('--oki')) { console.error('使い方：node tameshi.js --oki <空の置き場> [--kai 1|2]'); process.exit(3); }
  const ks = opt('--kai') ? [+opt('--kai')] : [1, 2];
  let ok = true;
  for (const k of ks) ok = (await kai(k)) && ok;
  console.log(ok ? '合格' : '不合格');
  process.exit(ok ? 0 : 1);
})();
