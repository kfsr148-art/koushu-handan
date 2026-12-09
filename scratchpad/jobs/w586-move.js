'use strict';
// 枠 586：一番上の声を voice/ へ分ける。雲の job.yml で `node scratchpad/jobs/w586-move.js`（根）。
// 既定(count)：数えて reports/w586-plan.{tsv,md} を書くだけ。W586_MODE=move：git mv → commit → push origin HEAD:w586-move。
// 報告は commit の後に書く（job.yml は未追跡の reports/ だけ cloud-out へ持ち帰るため）。
const fs = require('fs'), cp = require('child_process');
const { planPaths, countByDir, PLAN_MAX, isVoice } = require('../../tools/voice-path.js');
const sh = (a, o) => cp.execFileSync('git', a, Object.assign({ encoding: 'utf8', maxBuffer: 1 << 28 }, o || {}));
fs.mkdirSync('reports', { recursive: true });
const top = sh(['ls-files', '-z']).split('\0').filter(f => f && !f.includes('/'));
const plan = planPaths(top);
const dirs = {};
for (const p of plan.values()) { const d = p.replace(/\/[^/]*$/, ''); dirs[d] = (dirs[d] || 0) + 1; }
const kinds = {};
for (const n of top) if (!plan.has(n)) { const e = (/\.[^.]+$/.exec(n) || ['(拡張子なし)'])[0]; kinds[e] = (kinds[e] || 0) + 1; }
const sorted = Object.entries(dirs).sort((a, b) => b[1] - a[1]);
const over = Object.entries(countByDir(top)).filter(e => e[1] > PLAN_MAX);
function writePlan() {
  fs.writeFileSync('reports/w586-plan.tsv', sorted.map(e => e[0] + '\t' + e[1]).join('\n') + '\n');
  fs.writeFileSync('reports/w586-plan.md', [
    '# w586 計画', '',
    '- 一番上の物：' + top.length + '（移す ' + plan.size + '／移さない ' + (top.length - plan.size) + '）',
    '- 移した後の一番上：' + (top.length - plan.size),
    '- 新しいフォルダの数：' + sorted.length,
    '- 最大のフォルダ：' + (sorted[0] ? sorted[0][0] + '（' + sorted[0][1] + '）' : '無し'),
    '- ' + PLAN_MAX + ' 超えの一段目：' + (over.length ? over.map(e => e[0] + '=' + e[1]).join(', ') + '（深くした）' : '無し'),
    '- 移さない物の種類ごと：' + (Object.entries(kinds).map(e => e[0] + '=' + e[1]).join(', ') || '無し'), ''].join('\n'));
}
if (process.env.W586_MODE !== 'move') { writePlan(); console.log('count のみ。top=' + top.length + ' 移す=' + plan.size); process.exit(0); }

function stop(why) { fs.writeFileSync('reports/w586-stop.md', '# w586 押さずに終えた\n\n' + why + '\n'); console.log('停止：' + why); process.exit(0); }
const br = sh(['rev-parse', '--abbrev-ref', 'HEAD']).trim();
if (sh(['status', '--porcelain', '--untracked-files=no']).trim()) stop('作業木が汚れている');
if (plan.size === 0) stop('移す物が無い');
const dup = new Set(); for (const p of plan.values()) { if (dup.has(p)) stop('道が重なる ' + p); dup.add(p); }
sh(['config', 'user.name', 'github-actions[bot]']); sh(['config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com']);
// git mv -k を数百ずつ（引数で渡さず1本ずつ stdin 形式は無いので execFileSync の配列で＝空白も安全）。移し先は先に mkdir。
function mvAll(pairs) {
  const B = 300;
  for (let i = 0; i < pairs.length; i += B) {
    const ch = pairs.slice(i, i + B);
    for (const d of new Set(ch.map(p => p[1].replace(/\/[^/]*$/, '')))) fs.mkdirSync(d, { recursive: true });
    // 一つのコマンドに束ねる：git mv a b c … dir は同じ dir にしか使えないので、移し先ごとに束ねる
    const by = {}; for (const [s, t] of ch) { const d = t.replace(/\/[^/]*$/, ''); (by[d] = by[d] || []).push(s); }
    for (const d in by) sh(['mv', '-k', ...by[d], d + '/']);
  }
}
mvAll([...plan].map(([n, p]) => [n, p]));
if (fs.existsSync('reports/w586-old.txt')) {
  const olds = fs.readFileSync('reports/w586-old.txt', 'utf8').split(/\r?\n/).filter(Boolean).filter(f => fs.existsSync(f));
  fs.mkdirSync('old', { recursive: true });
  for (let i = 0; i < olds.length; i += 300) sh(['mv', '-k', ...olds.slice(i, i + 300).map(f => f), 'old/']);
}
// 食い違い：移した後に一番上に残る声が無いか
const left = sh(['ls-files', '-z']).split('\0').filter(f => f && !f.includes('/') && isVoice(f));
if (left.length) { sh(['reset', '--hard']); stop('移した後も一番上に声が ' + left.length + ' 個残った（例 ' + left[0] + '）。戻した'); }
const had = fs.existsSync('reports/w586-old.txt') ? fs.readFileSync('reports/w586-old.txt') : null;
sh(['commit', '-q', '-m', 'w586 移し：一番上の声を voice/ へ']);
sh(['push', 'origin', 'HEAD:w586-move']);
// 参照の欠け数え（枠だけ。窓が後で中身を足す）。voicePathJS で組んだ声の名がファイルとしてあるか。
function refsCheck() {
  const html = fs.existsSync('koushu-handan.html') ? fs.readFileSync('koushu-handan.html', 'utf8') : '';
  const files = new Set(sh(['ls-files', '-z']).split('\0'));
  const refs = new Set(); let m; const re = /voicePathJS\(\s*['"`]([^'"`]+\.(?:m4a|wav\.wav))['"`]/g;
  while ((m = re.exec(html))) refs.add(m[1]);
  let miss = 0; const ex = [];
  for (const r of refs) { const p = plan.get(r) || r; if (!files.has(p)) { miss++; if (ex.length < 20) ex.push(r); } }
  return { refs: refs.size, miss, ex };
}
const r = refsCheck();
writePlan();
fs.writeFileSync('reports/w586-refs-check.md', '# w586 参照の欠け数え（枠だけ）\n\n- koushu-handan.html の voicePathJS(\'…\') の字面の名：' + r.refs + '\n- 欠け：' + r.miss + '\n' + r.ex.map(x => '  - ' + x).join('\n') + '\n\n（本体・panel・phone-gate 等の参照は窓が後で足す）\n');
console.log('済：branch=' + br + ' 移した=' + plan.size + ' 押した=w586-move');
