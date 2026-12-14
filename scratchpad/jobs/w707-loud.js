// w707-loud.js — 公開の声の大きさを雲で測る（枠 707）
//   ＊中身は tools/w707-loud.js。ここは ffmpeg を用意して、それを呼ぶだけ。
//   ＊job.yml には ffmpeg を入れる段が無いので、無ければ apt で入れる（voice-m4a.yml と同じ手）。
//   ＊結果は reports/w707-loud.md・reports/w707-loud.tsv。job.yml が reports/ の増えた物を枝 cloud-out へ置く。
//   ＊起こし方：gh workflow run job.yml -f only=w707-loud.js
const { spawnSync } = require('child_process');
const path = require('path');
const root = path.resolve(__dirname, '..', '..');
const has = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
if (has.status !== 0) {
  console.log('ffmpeg が無い → apt で入れる');
  const r = spawnSync('bash', ['-c', 'sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg'], { stdio: 'inherit', timeout: 300000 });
  if (r.status !== 0) { console.log('ffmpeg を入れられなかった'); process.exit(2); }
}
const r = spawnSync(process.execPath, [path.join(root, 'tools', 'w707-loud.js'), '--every', '8'].concat(process.argv.slice(2)), { cwd: root, stdio: 'inherit', timeout: 1450000, killSignal: 'SIGKILL' });
if (r.error) { console.log('w707-loud を起こせなかった: ' + r.error.message); }
process.exit(r.status == null ? 1 : r.status);
