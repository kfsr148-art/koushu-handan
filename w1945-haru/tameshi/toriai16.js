#!/usr/bin/env node
// toriai16.js（紙 1945・toriai.js（紙 1923）の人数を 12＋4 に）：二代目 12 人・一代目 4 人の 16 人が、同じ 40 枚を同時に取り合う。
//   置き場は写し（KAMI_IN_STORE＝仮の dir・kami-in.js の dirStore）。本物の枝・本物の ~/.claude は触らない。
//   一人＝一つの node の子。紙ごとに：台の中の印（nidaime-run\<名>.txt と同じ CreateNew）→ kami-in toru。
//   取れた紙を <out>/<台>-<人>.txt に一行ずつ書き、親が数える：二重に取った紙（二人以上が取れた）の数を出す。
// 使い方：node toriai16.js <仮の dir> [回の名] [遅らせ ms]
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const KAMI = path.join(__dirname, '..', 'ato', 'kami-in.js');
const [, , base, kai = 'a', slow = '0'] = process.argv;
if (process.argv[2] === '--hito') {
  // 一人の働き手：argv = --hito <store> <runDir> <dai> <hito> <out>
  const [, , , store, runDir, dai, hito, out] = process.argv;
  const { toru, dirStore } = require(KAMI);
  process.env.KAKARI_ME = dai;
  const st0 = dirStore(store); let butsu = 0;
  const st = { get: p => st0.get(p), put: (p, x, s) => { const r = st0.put(p, x, s); if (r === 'butsukatta') butsu++; return r; } };
  const names = Array.from({ length: 40 }, (_, i) => 'toriai-' + String(i + 1).padStart(2, '0') + '.md');
  for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
  const got = [];
  for (const n of names) {
    // 台の中の印（同じ台の二人目は取らない）＝nidaime-shigoto.ps1 の New-Mark（CreateNew）
    try { fs.writeFileSync(path.join(runDir, n + '.txt'), dai + '|' + hito, { flag: 'wx' }); } catch (e) { continue; }
    const r = toru(st, n, dai);
    if (r.ok) got.push(n);
    else fs.renameSync(path.join(runDir, n + '.txt'), path.join(runDir, n + '.txt.kaeshita-' + hito + '-' + Date.now()));   // 返す（消さずに名を替える）
  }
  fs.writeFileSync(out, got.join('\n') + (got.length ? '\n' : ''));
  fs.writeFileSync(out + '.butsu', String(butsu));
  process.exit(0);
}
if (!base) { console.error('use: node toriai.js <tmp dir> [kai] [slow ms]'); process.exit(2); }
const root = path.join(base, 'toriai-' + kai);
const store = path.join(root, 'store'), outD = path.join(root, 'out');
fs.mkdirSync(store, { recursive: true }); fs.mkdirSync(outD, { recursive: true });
const kids = [];
const t0 = Date.now();
const HITO = { ichidai: 4, nidaime: 12 };
for (const dai of ['ichidai', 'nidaime']) {
  const runDir = path.join(root, dai + '-run'); fs.mkdirSync(runDir, { recursive: true });
  for (let h = 1; h <= HITO[dai]; h++) {
    const out = path.join(outD, dai + '-' + h + '.txt');
    kids.push(new Promise(res => {
      const p = cp.spawn(process.execPath, [__filename, '--hito', store, runDir, dai, String(h), out], { env: Object.assign({}, process.env, { KAMI_IN_SLOW_MS: slow }), stdio: 'inherit', windowsHide: true });
      p.on('exit', c => res(c));
    }));
  }
}
Promise.all(kids).then(codes => {
  const by = {};
  let butsu = 0;
  for (const f of fs.readdirSync(outD)) if (f.endsWith('.butsu')) butsu += Number(fs.readFileSync(path.join(outD, f), 'utf8')) || 0;
  for (const f of fs.readdirSync(outD).filter(f => f.endsWith('.txt'))) for (const n of fs.readFileSync(path.join(outD, f), 'utf8').split('\n').filter(Boolean)) (by[n] = by[n] || []).push(f.replace(/\.txt$/, ''));
  const names = Array.from({ length: 40 }, (_, i) => 'toriai-' + String(i + 1).padStart(2, '0') + '.md');
  const nijuu = names.filter(n => (by[n] || []).length > 1), daremo = names.filter(n => !(by[n] || []).length);
  const perDai = { ichidai: 0, nidaime: 0 };
  for (const n of names) for (const w of (by[n] || [])) perDai[w.split('-')[0]]++;
  const marks = names.map(n => { try { return JSON.parse(fs.readFileSync(path.join(store, 'narabi', 'kami-in', n + '.json'), 'utf8')).dai; } catch (e) { return '(none)'; } });
  const markOk = names.every((n, i) => (by[n] || []).length === 1 && by[n][0].startsWith(marks[i] + '-'));
  console.log(JSON.stringify({ kai, slowMs: Number(slow), ms: Date.now() - t0, exits: codes, totta: perDai, butsukatta: butsu, nijuu: nijuu.length, nijuuNames: nijuu, daremoToranai: daremo.length, inToTottaHitoGaAu: markOk }));
  process.exit(nijuu.length || daremo.length || !markOk ? 1 : 0);
});
