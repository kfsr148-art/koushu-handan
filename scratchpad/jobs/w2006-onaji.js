// 紙 2006：雲で回す。w2006-saikaku の作り値の試し・今日の済んだ紙の流し直し・12 人同時を二回。
//   手元（VAIO）では 24 本同時が 45 秒に収まらなかったので雲へ（作法 35）。読むだけ：直し・押しはしない。
//   浅い写し（20 commit）では今日の朝の main が無いので、先に履歴を深くする。
'use strict';
const cp = require('child_process');
const path = require('path');
const env = Object.assign({}, process.env, { KENSAN_JS: path.resolve('w2006-saikaku/kensan.js') });
const sh = (c, a) => {
  const t = Date.now();
  const r = cp.spawnSync(c, a, { encoding: 'utf8', env, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  console.log('$ ' + c + ' ' + a.join(' ') + '   （' + (Date.now() - t) + ' ms・終わりの番号 ' + r.status + '）');
  process.stdout.write((r.stdout || '') + (r.stderr || ''));
  return r;
};
sh('git', ['fetch', '-q', '--deepen=400', 'origin', 'main']);
const M = sh('git', ['rev-parse', 'HEAD']).stdout.trim();
console.log('\n## 作り値の試し（17 枚）');
sh('node', ['w2006-saikaku/tameshi.js']);
console.log('\n## 今日の済んだ紙（kami-1231.json）を今の main へ・覚え無し／覚え有りの二度');
const kio = '/tmp/w2006-kioku.json';
for (let i = 0; i < 2; i++) {
  const r = sh('node', ['w2006-saikaku/saikaku.js', '--kami', 'w2006-saikaku/kami-1231.json', '--dir', '.', '--main', M, '--kioku', kio]);
  void r;
}
console.log('\n## まとめて一回：同じ main の二度目は流さない');
sh('node', ['w2006-saikaku/saikaku.js', '--kami', 'w2006-saikaku/kami-1231.json', '--dir', '.', '--main', M, '--jotai', '/tmp/w2006-jotai.txt']);
sh('node', ['w2006-saikaku/saikaku.js', '--kami', 'w2006-saikaku/kami-1231.json', '--dir', '.', '--main', M, '--jotai', '/tmp/w2006-jotai.txt']);
console.log('\n## 12 人同時・一回目');
sh('node', ['w2006-saikaku/onaji.js', '.', M, '12']);
console.log('\n## 12 人同時・二回目');
sh('node', ['w2006-saikaku/onaji.js', '.', M, '12']);
