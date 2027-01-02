#!/usr/bin/env node
// 枠 1324 の「同」（12 人同時・二回）を雲で回す起こし口。job.yml は scratchpad/jobs/ の台本だけを回すので、
//   窓がこの一枚を scratchpad/jobs/w1324-12nin.js へ写して `gh workflow run job.yml -f only=w1324-12nin.js` で起こす。
//   置き場（倉の中）：w1324-sumi-akashi/kumo/mae/（直す前 kakari.js・jou.js）・kumo/ato/（直した kakari.js・sumi-akashi.js・jou.js）
//   証拠の commit 709ce55ecf を見るため、倉を深く取り直してから KAKARI_REPO=倉 で回す。mae・ato を同じ数え方で一回ずつ（一回の中で 12 人同時・二回）。
//   見る物：ato の kaketaSumi 0・nijuu 0（二回とも）。mae の kaketaSumi は比べの数。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = process.env.GITHUB_WORKSPACE || process.cwd();
const W = path.join(ROOT, 'w1324-sumi-akashi'), T = path.join(W, 'tameshi-12nin.js');
const g = a => cp.spawnSync('git', ['-C', ROOT].concat(a), { encoding: 'utf8', timeout: 120000 });
g(['fetch', '-q', '--unshallow', 'origin']);
g(['fetch', '-q', 'origin', '+refs/heads/main:refs/remotes/origin/main']);
const shaOk = g(['merge-base', '--is-ancestor', '709ce55ecf', 'origin/main']).status === 0;
console.log('証拠の commit 709ce55ecf が origin/main に在る：' + shaOk);
const env = Object.assign({}, process.env, { KAKARI_REPO: ROOT });
const kekka = {};
for (const k of ['mae', 'ato']) {
  const out = path.join(W, 'kumo', 'kekka-' + k + '.json');
  const r = cp.spawnSync(process.execPath, [T, path.join(W, 'kumo', k, 'kakari.js'), '--kai', '2', '--nin', '12', '--out', out], { env, encoding: 'utf8', timeout: 600000 });
  console.log('## ' + k + '（終了 ' + r.status + '）');
  if (r.stderr) console.log(r.stderr.slice(-2000));
  let j = null; try { j = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) { console.log('結果が読めない：' + e.message); }
  if (j) { kekka[k] = j.kai.map(x => ({ toru: x.toru, sumi: x.sumi, kaketaSumi: x.kaketaSumi, nijuu: x.nijuu, nokotta: x.nokotta.length, temachi: x.temachi.length, kitaMatsu: x.kitaMatsu.length })); console.log(JSON.stringify(kekka[k])); }
}
const ok = shaOk && kekka.ato && kekka.ato.length === 2 && kekka.ato.every(x => x.kaketaSumi === 0 && x.nijuu === 0);
console.log('まとめ：' + JSON.stringify(kekka));
console.log(ok ? '通る：直した後 二回とも 欠けたまま済み 0・二重取り 0' : '落ちる：直した後に欠けたまま済みか二重取りが在る（または回らなかった）');
process.exitCode = ok ? 0 : 1;
