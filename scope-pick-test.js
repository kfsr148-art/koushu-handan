// scope-pick-test.js — 雲の検査の「どの検査を回すか」の作り値の差（2026-11-20）。panel-check.js から呼ぶ。終了コード 0＝全部合い。
'use strict';
const { pick } = require('./scope-pick.js');
let bad = 0; const ck = (n, files, heavy, body) => { const r = pick(Array.isArray(files) ? files.join('\n') : files); if (r.heavy !== heavy || r.body !== body) { bad++; console.log('NG ' + n + ' → heavy=' + r.heavy + ' body=' + r.body + '（当て heavy=' + heavy + ' body=' + body + '）'); } };
ck('パネルだけ', ['panel.html', 'panel-ver.txt', 'panel-check.js'], 1, 0);
ck('パネルの部品だけ（panel-core.js・v210）', ['panel-core.js'], 1, 0);
ck('パネルの行を組む物だけ（panel-view.js・枠 926）', ['panel-view.js'], 1, 0);
ck('終わりの見込みだけ（endat.js・枠 926）', ['endat.js', 'state.json'], 1, 0);
ck('パネルの部品だけ（parts/panel/・枠 926）', ['parts/panel/30-ver.html.part'], 1, 0);
ck('本体の部品は別（parts/koushu-handan/ だけでは今までどおり）', ['parts/koushu-handan/x.part'], 0, 0);
ck('パネル＋パネルの検査が見る物（状態の決め所・数え手・その作り値）', ['panel.html', 'state-decide.js', 'state-decide-test.js', 'orders-count.js', 'orders-count-test.js', 'panel-ver.txt'], 1, 0);
ck('ウィジェットだけ', ['usage-widget.js', 'usage-widget-loader.js', 'widget-check.js'], 1, 0);
ck('パネルとウィジェット', ['panel.html', 'panel-ver.txt', 'usage-widget.js'], 1, 0);
ck('パネル＋報告（reports/・CLAUDE.md は控えの扱い）', ['panel.html', 'panel-ver.txt', 'reports/y1120-1415.md', 'CLAUDE.md', 'report-latest.md'], 1, 0);
ck('本体が入る（koushu-handan.html）', ['panel.html', 'koushu-handan.html', 'ver.txt'], 1, 1);
ck('本体の検査台本が一つでも入る（check.js）', ['panel.html', 'check.js'], 1, 1);
ck('本体の検査台本（adv-check.js）', ['adv-check.js'], 1, 1);
ck('本体の検査台本（check-all.js）', ['panel-check.js', 'check-all.js'], 1, 1);
ck('検査の仕組み（check.yml）が入る', ['panel.html', '.github/workflows/check.yml'], 1, 1);
ck('ver.txt が入る', ['ver.txt'], 1, 1);
ck('ALL は全部', ['ALL'], 1, 1);
ck('控えだけ（検査に掛けない）', ['state.json', 'notices.json', 'status.md', 'reports/x.md'], 0, 0);
ck('空', '', 0, 0);
ck('検査を通った印からの差に本体が残っている回（パネルだけの押しでも差に check.js が入る）', ['panel.html', 'check.js', 'panel-check.js'], 1, 1);
ck('名前が似ているだけの物は本体でない（panel-check.js.bak・koushu-handan.html.bak）', ['panel.html', 'koushu-handan.html.bak', 'check.js.bak-20260914'], 1, 0);
// 枠 926：パネルの検査とパネルが読む直下の .js は、全部この振り分けに載っている事（載せ忘れると検査なしで配られる）
{
  const fs = require('fs'), path = require('path'), { BODY, PANEL } = require('./scope-pick.js');
  const rd = f => { try { return fs.readFileSync(path.join(__dirname, f), 'utf8'); } catch (e) { return ''; } }, seen = new Set();
  const names = t => [...t.matchAll(/['"`](?:[.][/])?([A-Za-z0-9_-]+[.]js)(?:[?][^'"`]*)?['"`]/g)].map(m => m[1]);
  ['panel-check.js', 'panel-view.js', 'panel.html'].forEach(f => names(rd(f)).forEach(n => { if (fs.existsSync(path.join(__dirname, n))) { seen.add(n); } }));
  const OUT = ['pack-site.js'];   // 公開の荷を詰める台本（パネルの表示には効かない）
  const miss = [...seen].filter(n => OUT.indexOf(n) < 0 && !PANEL.test(n) && !BODY.test(n));
  if (seen.size < 6 || miss.length) { bad++; console.log('NG パネルが読むのに振り分けに載っていない物：' + (miss.join('・') || '（拾えた数が少ない ' + seen.size + '）')); }
}
const { kindOf } = require('./scope-pick.js');
const kk = (n, files, want) => { const g = kindOf(pick(files.join('\n'))); if (g !== want) { bad++; console.log('NG 種類 ' + n + '：' + g + '（欲しいのは ' + want + '）'); } };
kk('本体は honta', ['panel.html', 'check.js'], 'honta'); kk('パネルだけは panel', ['panel.html'], 'panel'); kk('ウィジェットも panel', ['usage-widget.js'], 'panel'); kk('控えだけは report', ['state.json'], 'report'); kk('ALL は honta', ['ALL'], 'honta');
console.log('雲の検査の振り分け（scope-pick.js）：' + (bad ? 'NG ' + bad + '件' : '20件＋読む物の突き合わせ＋種類5件 合い'));
process.exit(bad ? 1 : 0);
