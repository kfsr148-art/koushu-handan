#!/usr/bin/env node
/* 枠 501（数えるだけ）：v1568（書いた文の道では言葉の行を付けない）で、(予)になる方言の部品の声の欠けを数え直す。
   tools/w500-count.js を子として PAR 本並べて WORK_S 秒ずつ回し、欠けの名を合わせる（頭打ちの見え方は子を足すごとの増え方で見る）。
   結果は標準出力と reports/w501-miss.json（欠けの名と字）。声は作らない・消さない。 */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const PAR = Math.max(1, Math.min(8, Number(process.env.PAR || os.cpus().length)));
const WORK_S = Number(process.env.WORK_S || 1150);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w501-'));
let left = PAR; const outs = [];
for (let k = 0; k < PAR; k++) {
  const out = path.join(tmp, 'm' + k + '.json'); outs.push(out);
  const ch = cp.spawn(process.execPath, [path.join(ROOT, 'tools', 'w500-count.js'), String(WORK_S), out], { cwd: ROOT, env: Object.assign({}, process.env, { REPO: ROOT }) });
  let log = ''; ch.stdout.on('data', d => log += d); ch.stderr.on('data', d => log += d);
  const kill = setTimeout(() => { try { ch.kill('SIGKILL'); } catch (e) {} }, (WORK_S + 150) * 1000);
  ch.on('exit', code => { clearTimeout(kill); const m = log.match(/回した組 [0-9]+/); console.log('- 子' + k + ' 終わり ' + code + '・' + (m ? m[0] : '') + '・' + ((log.match(/無い \*\*[0-9]+\*\*/) || [''])[0])); if (--left === 0) done(); });
}
function done() {
  const all = {}; const grow = [];
  outs.forEach((o, i) => { try { Object.assign(all, JSON.parse(fs.readFileSync(o, 'utf8'))); } catch (e) { console.log('- 子' + i + ' の json が読めない'); } grow.push(Object.keys(all).length); });
  let ch = 0; const kinds = {};
  for (const k in all) { ch += all[k].length; const t = /」と(言|申)/.test(all[k]) ? '麻雀の言葉の行の形' : 'ほか'; kinds[t] = (kinds[t] || 0) + 1; }
  console.log('');
  console.log('# 枠501 v1568 で数え直した (予) になる声の欠け');
  console.log('- 子 ' + PAR + ' 本 × ' + WORK_S + '秒');
  console.log('- 合わせた欠け **' + Object.keys(all).length + '** 種・字 ' + ch + '・見込み ' + (ch * 0.559 / 1024).toFixed(1) + 'MB');
  console.log('- 子を一本ずつ足した時の合わせた数（頭打ちの見え方）：' + grow.join(' → '));
  console.log('- 字の形：' + JSON.stringify(kinds));
  fs.writeFileSync(path.join(ROOT, 'reports', 'w501-miss.json'), JSON.stringify(all));
}
