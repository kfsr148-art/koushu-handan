#!/usr/bin/env node
/* w732-ate.js — 枠 732：reports/w732-naoshi.tsv の直し案を本体の写しに当てて、篩（w732-furui.js）を回し直す。本体は書き替えない。
   使い方： node tools/w732-ate.js [直し案の tsv]      （リポジトリ直下で。十秒ほど）
   写しは一時の置き場 %TEMP%/koushu-w732-ate-<pid>/ に作り（名に koushu- を入れる・作法35）、終わったら写しごと消す。
   当て方：直し案の行ごとに、場所の鍵（ADV_W477.<方言>.<人格>.<場面>[i] か ADV_W706_NUM.…）の今の字が「今の文」と同じ時だけ「直した文」へ替え、その行を JSON で書き直す。
   出す物：標準出力（当てた数・合わなかった数・篩の数）と reports/w732-ate-furui.tsv（当てた後の w732-furui.tsv の写し）。 */
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const tsvPath = process.argv[2] || path.join(ROOT, 'reports', 'w732-naoshi.tsv');
const rows = fs.readFileSync(tsvPath, 'utf8').split(/\r?\n/).slice(1).filter(Boolean).map(l => l.split('\t'));
const dir = path.join(os.tmpdir(), 'koushu-w732-ate-' + process.pid);
fs.mkdirSync(dir, { recursive: true });
try {
  let html = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8');
  const span = name => { const i = html.indexOf('const ' + name + ' = '); const e = html.indexOf('\n', i); return [i, e]; };
  const load = name => { const [i, e] = span(name); return Function('return ' + html.slice(i + ('const ' + name + ' = ').length, e).replace(/;\s*$/, ''))(); };
  const T = { ADV_W477: load('ADV_W477'), ADV_W706_NUM: load('ADV_W706_NUM') };
  let ok = 0, miss = 0; const missList = [];
  rows.forEach(r => {
    const m = /(ADV_W477|ADV_W706_NUM)\.([a-z]+)\.([a-z]+)\.([a-z0-9-]+)\[([0-9]+)\]/.exec(r[3]); if (!m) { miss++; missList.push(r[3]); return; }
    const a = (((T[m[1]][m[2]] || {})[m[3]] || {})[m[4]]); const i = +m[5];
    if (a && a[i] === r[4]) { a[i] = r[5]; ok++; } else { miss++; missList.push(r[3]); }
  });
  ['ADV_W477', 'ADV_W706_NUM'].forEach(name => { const [i, e] = span(name); html = html.slice(0, i) + 'const ' + name + ' = ' + JSON.stringify(T[name]) + ';' + html.slice(e); });
  const copy = path.join(dir, 'koushu-handan.html'); fs.writeFileSync(copy, html, 'utf8');
  console.log('当てた ' + ok + '・今の文と合わず当てなかった ' + miss + (missList.length ? '（' + missList.slice(0, 5).join('／') + '）' : ''));
  const out = cp.execFileSync(process.execPath, [path.join(__dirname, 'w732-furui.js'), copy], { cwd: ROOT, env: Object.assign({}, process.env, { W706_OUT: dir }), timeout: 170000, killSignal: 'SIGKILL', encoding: 'utf8' });
  process.stdout.write(out.replace(/→ .*\n?$/, ''));
  /* w706 の数え（語尾の二文続き・方言どうし同じ字・百語）も写しで回す。書き出しは写しの置き場（reports/ の w706-*.tsv は上書きしない） */
  const env = Object.assign({}, process.env, { W706_OUT: dir, W706_HTML: copy });
  [['w706-kazoe-gobi.js', []], ['w706-kazoe-onaji.js', [copy]], ['w706-kazoe-hyaku.js', []]].forEach(j => {
    try { const o = cp.execFileSync(process.execPath, [path.join(__dirname, j[0])].concat(j[1]), { cwd: ROOT, env, timeout: 170000, killSignal: 'SIGKILL', encoding: 'utf8' }); console.log('［' + j[0] + '］' + o.split('\n').filter(l => l && !/^→|^  /.test(l)).slice(0, 4).join(' ｜ ')); }
    catch (e) { console.log('［' + j[0] + '］終了 ' + e.status + '：' + String(e.stdout || '').split('\n').filter(Boolean).slice(0, 4).join(' ｜ ')); }
  });
  fs.copyFileSync(path.join(dir, 'w732-furui.tsv'), path.join(ROOT, 'reports', 'w732-ate-furui.tsv'));
  fs.copyFileSync(path.join(dir, 'w732-hits.tsv'), path.join(ROOT, 'reports', 'w732-ate-hits.tsv'));
  console.log('→ reports/w732-ate-furui.tsv・reports/w732-ate-hits.tsv（写しは消した）');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
