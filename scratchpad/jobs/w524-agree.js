// 雲で：棚42（枠 524 の一）見本130局で、助言の切る牌と majiang-ai（MIT）の切る牌の一致率を出す（2026-12-07）
//   ＊VAIO だと約7分（3分の決めを越える）なので雲で回す。依存は npm ci で入れる。本体には触らない（字面を読むだけ）。
//   ＊結果は reports/w524-agree.md（tools/w524-agree.js が書く）。この走りの記録は job.yml が reports/cloud-w524-agree-<刻>.md に残す。
'use strict';
const path = require('path'), { execSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
console.log('依存を入れる（npm ci）…');
execSync('npm ci --no-audit --no-fund', { cwd: ROOT, stdio: 'inherit' });
const t0 = Date.now();
execSync('node tools/w524-agree.js --out reports/w524-agree.md', { cwd: ROOT, stdio: 'inherit', timeout: 1400 * 1000 });
console.log('所要 ' + Math.round((Date.now() - t0) / 1000) + '秒');
console.log(require('fs').readFileSync(path.join(ROOT, 'reports', 'w524-agree.md'), 'utf8').slice(0, 6000));
