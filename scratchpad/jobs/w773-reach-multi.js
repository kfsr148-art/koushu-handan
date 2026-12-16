// 雲で：枠 773（2026-12-16）声の漏れの残りを、乱数の選びの違いまで拾うために同じ数えを何度も回して重ねる。
//   ＊tools/w549-reach.js は全部の場合を回すが、本体の中の言い回しの選びに乱数があり、回すたびに拾う稀な名が変わる（一度目 23 本・検査の走りの 20 本のうち 11 本は一度目に無かった）。
//   ＊漏れの残っていた四つの方言（aomori・hakata・miyazaki・osaka）を PASSES 回ずつ回し、漏れを全部重ねて reports/w773-reach-multi.json（名→字）に書く。本体には触らない。
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const DIALS = ['aomori', 'hakata', 'miyazaki', 'osaka'], PASSES = 3;   // 一回り約 7 分。6 回り（41 分）は job.yml の 1500 秒で切られたので 3 回りにし、回りごとに書き出す
const all = {}, per = {}, t0 = Date.now();
for (let p = 0; p < PASSES; p++) for (const d of DIALS) {
  const o = path.join(os.tmpdir(), 'w773-' + d + '-' + p + '.json');
  execFileSync(process.execPath, ['tools/w549-reach.js', d, 'all', o], { cwd: ROOT, stdio: 'inherit', timeout: 600 * 1000 });
  const j = JSON.parse(fs.readFileSync(o, 'utf8'));
  j.miss.forEach(m => { if (/^advy-/.test(m.name)) { if (!(m.name in all)) { per[d] = (per[d] || 0) + 1; } all[m.name] = m.text; } });
  fs.writeFileSync(path.join(ROOT, 'reports', 'w773-reach-multi.json'), JSON.stringify(all));   // 切られても、そこまでの分は残す
  console.log('回 ' + (p + 1) + ' ' + d + ' 漏れ ' + j.missN + '・重ねた数 ' + Object.keys(all).length);
}
fs.writeFileSync(path.join(ROOT, 'reports', 'w773-reach-multi.json'), JSON.stringify(all));
console.log('方言ごとの新しい名 ' + JSON.stringify(per));
console.log('漏れ（重なり除き） ' + Object.keys(all).length + '本・所要 ' + Math.round((Date.now() - t0) / 1000) + '秒');
