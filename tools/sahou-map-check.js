// 枠 948：縮める前の CLAUDE.md の行が、新しい形のどこかに一字も欠けずに残っているかを数える（読むだけ）。
// node tools/sahou-map-check.js <縮める前の CLAUDE.md> [分け表 reports/w948-wake.tsv] [--out <対応表.tsv>]
// 見る所：① 元の作法の番号が全部、今の CLAUDE.md の行の頭（**N …）に出るか（「10〜13」「25・26」の形も数える）
//         （全文の控え docs/sahou-keii.md は、分け表で「控えだけ」「見出しの重複」とした行の時だけ数える）
//         ② 元の各行が、分け表で決めた置き場のスキル、または docs/sahou-keii.md の全文の控えに字のまま在るか
// 抜けがあれば終了コード 1。
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2);
const outI = args.indexOf('--out'); const outPath = outI >= 0 ? args.splice(outI, 2)[1] : null;
const [oldPath, tablePath = 'reports/w948-wake.tsv'] = args;
const root = path.resolve(__dirname, '..');
const rd = p => fs.readFileSync(path.resolve(root, p), 'utf8');
const old = fs.readFileSync(oldPath, 'utf8').split(/\r?\n/);
const now = rd('CLAUDE.md');
const keii = rd('docs/sahou-keii.md');
const skill = n => { try { return rd('.claude/skills/' + n + '/SKILL.md'); } catch (e) { try { return fs.readFileSync(path.join(process.env.USERPROFILE || process.env.HOME, '.claude/skills', n, 'SKILL.md'), 'utf8'); } catch (e2) { return ''; } } };

// ① 作法の番号
const oldNums = old.filter(l => /^## [0-9]/.test(l)).map(l => l.match(/^## ([0-9]+(?:\.5)?)/)[1]);
const nowNums = new Set();
for (const m of now.matchAll(/^- \*\*([0-9][0-9.・〜 ]*(?:の[0-9一二三四五六七八九十]+)*)/gm)) {
  for (const part of m[1].split('・')) {
    const r = part.trim().match(/^([0-9.]+)(?:〜([0-9]+))?/);
    if (!r) { continue; }
    if (r[2]) { for (let k = +r[1]; k <= +r[2]; k++) { nowNums.add(String(k)); } } else { nowNums.add(r[1]); }
  }
}
const lostNums = oldNums.filter(n => !nowNums.has(n));

// ② 行ごと
const rows = fs.existsSync(path.resolve(root, tablePath)) ? rd(tablePath).split(/\r?\n/).slice(1).filter(Boolean).map(l => l.split('\t')).filter(c => /^[0-9.]+$/.test(c[0])) : [];
const destOf = {};
for (const c of rows) { (destOf[+c[1]] = destOf[+c[1]] || []).push(c[4]); }
const rowsOf = {};
for (const c of rows) { (rowsOf[+c[1]] = rowsOf[+c[1]] || []).push(c); }
let head = '';
const out = [['元の行', '作法', '置き場（分け表）', '字のまま在る所', '判定'].join('\t')];
let lost = 0, checked = 0;
old.forEach((l, i) => {
  const n = i + 1;
  if (/^## /.test(l)) { head = (l.match(/^## ([0-9]+(?:\.5)?)/) || [, ''])[1]; return; }
  if (!l.trim() || n <= 3) { return; }
  checked++;
  const dests = destOf[n] || [];
  const where = [];
  for (const d of new Set(dests)) { if (/^skill:/.test(d) && skill(d.slice(6)).includes(l)) { where.push(d); } }
  // 裏取り（枠 948）：全文の控えは数えない（元を全部写してあるので、どの行も必ず在る事になる）。控えにだけ置いてよいのは、分け表の訳に「控えだけ」か「見出しの重複」とある行だけ。
  const keiiOnly = rowsOf[n] && rowsOf[n].some(c => /控えだけ|見出しの重複/.test(c[6] || ''));
  if (keiiOnly && keii.includes('    ' + l)) { where.push('docs/sahou-keii.md（控えだけ：' + rowsOf[n].map(c => c[6]).join('／').slice(0, 40) + '）'); }
  const inNow = nowNums.has(head) ? 'CLAUDE.md の **' + head + '** の一行' : '';
  const ok = where.length > 0 && (inNow || !head);
  if (!ok) { lost++; }
  out.push([n, head, dests.join('・') || '（分け表に無い）', [inNow, ...where].filter(Boolean).join('・'), ok ? '在る' : '抜け'].join('\t'));
});
if (outPath) { fs.writeFileSync(outPath, out.join('\n') + '\n'); }
console.log('作法の番号：元 ' + oldNums.length + '・今の CLAUDE.md に出る ' + (oldNums.length - lostNums.length) + '・抜け ' + lostNums.length + (lostNums.length ? '（' + lostNums.join('・') + '）' : ''));
console.log('行：見た ' + checked + '・抜け ' + lost);
process.exit(lostNums.length || lost ? 1 : 0);
