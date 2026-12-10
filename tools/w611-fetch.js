// 枠 611：段2・段3の起こし役が、前の段の結果（雲の結果は専用の枝 cloud-out に積まれる）を一時の場所へ取ってくる。読むだけ。
//   使い方：const dir = require('./w611-fetch.js')(['w611-table.json', ...]);  戻り：取った先のディレクトリ（無かったものは入らない）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
module.exports = function fetchOut(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w611-'));
  const root = path.join(__dirname, '..');
  const run = (args) => cp.execFileSync('git', args, { cwd: root, timeout: 120000, killSignal: 'SIGKILL', encoding: 'buffer', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  try { run(['fetch', '--depth', '1', 'origin', 'cloud-out']); } catch (e) { console.log('cloud-out を取れなかった：' + String(e.message).slice(0, 200)); }
  files.forEach(f => {
    for (const ref of ['origin/cloud-out:reports/' + f, 'FETCH_HEAD:reports/' + f]) {
      try { fs.writeFileSync(path.join(dir, f), run(['show', ref])); console.log('取った：' + f + ' ← ' + ref.split(':')[0]); return; } catch (e) { /* 次へ */ }
    }
    const local = path.join(root, 'reports', f); if (fs.existsSync(local)) { fs.copyFileSync(local, path.join(dir, f)); console.log('取った：' + f + ' ← 手元の reports/'); } else { console.log('無い：' + f); }
  });
  return dir;
};
