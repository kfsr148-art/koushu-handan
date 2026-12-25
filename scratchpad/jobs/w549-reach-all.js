// 雲で：枠 549（2026-12-08）本体が呼びうるのに声の無い名を、全部の方言×全部の人格×終わりの一言の三つの選びで数える。
//   ＊tools/w549-reach.js を方言ごとに回し、漏れを reports/w549-reach-all.json（名→字）にまとめる。本体には触らない（写しを読むだけ）。
//   ＊VAIO だと一つの方言で約3分半（3分の決めを越える）なので雲で回す。この走りの記録は job.yml が reports/cloud-w549-reach-all-<刻>.md に残す。
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const DIALS = ['aomori', 'bushi', 'hakata', 'kyoto', 'miyazaki', 'okinawa', 'osaka', 'std', 'yoji'];
const all = {}; const per = {}; const t0 = Date.now();
for (const d of DIALS) {
  const o = path.join(os.tmpdir(), 'w549-' + d + '.json');
  execFileSync(process.execPath, ['tools/w549-reach.js', d, 'all', o], { cwd: ROOT, stdio: 'inherit', timeout: 600 * 1000 });
  const j = JSON.parse(fs.readFileSync(o, 'utf8'));
  per[d] = { runs: j.runs, errs: j.errs, names: j.names, miss: j.missN };
  j.miss.forEach(m => { if (/^advy-/.test(m.name)) all[m.name] = m.text; });
}
fs.writeFileSync(path.join(ROOT, 'reports', 'w549-reach-all.json'), JSON.stringify(all));
console.log('方言ごと ' + JSON.stringify(per));
console.log('漏れ（重なり除き） ' + Object.keys(all).length + '本・所要 ' + Math.round((Date.now() - t0) / 1000) + '秒');
Object.keys(all).slice(0, 30).forEach(n => console.log('  ' + n + ' ' + all[n].slice(0, 50)));
