// 枠 618 段2「探し」：40000手を10束に分けた表の上で、各組の強さ＝「10束それぞれで測った差」の一番弱い束の値、で最強1〜3・強い1〜3 を選ぶ（読むだけ・本体は書き替えない）。
//   ＊入力：reports/w618-table.json・w618-folds.json（段1）。出力：reports/w618-search.json・w618-search.md。
//   ＊登り：611 と同じ座標上り（始まり＝全員5・一人ずつ10・残りは種つきの乱数）。登りの目的も一番弱い束の値（選び方と同じ物を登る・618 の決め）。本数は --climbs で決める（既定 2000）。入れ子（w618-nested.js）と同じ手順・同じ本数。
//   ＊選び方：登り先を一番弱い束の値の大きい順に並べ、形が違う物（611 と同じ決め＝12の目のうち2つ以上が違う・大元は 0 か 1以上かだけで比べる・値も違う）を上から6つ。頭の3つが最強1〜3・次の3つが強い1〜3。線は使わない。
//   ＊内側の上限（作法35）：登りは --climb-s 秒（既定 900）で切る。切ったら md に書く。
//   使い方：node tools/w618-search.js [--in <dir>] [--out <dir>] [--climbs N] [--climb-s S]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const L = require('./w618-lib.js');
const { KEYS, NAMES, scoreOf, ALL, sgn, wstr, makeFast, runClimb, pickDistinct, foldDiffs, ROOT } = L;
const T0 = Date.now();
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const elapsed = () => Math.round((Date.now() - T0) / 1000);

async function main() {
  const lines = []; const say = s => { lines.push(s); console.log(s); };
  const inDir = path.resolve(arg('--in', path.join(ROOT, 'reports'))), outDir = path.resolve(arg('--out', path.join(ROOT, 'reports')));
  const NCL = Number(arg('--climbs', 20000)), CLIMB_S = Number(arg('--climb-s', 900));
  const NW = Math.max(1, Math.min(Number(arg('--workers', 0)) || os.cpus().length, 4));
  const tf = path.join(inDir, 'w618-table.json'), ff = path.join(inDir, 'w618-folds.json');
  if (!fs.existsSync(tf) || !fs.existsSync(ff)) { console.log('段1の表が無い（' + inDir + '）。先に scratchpad/jobs/w618-table.js を回す。'); process.exit(2); }
  const table = JSON.parse(fs.readFileSync(tf, 'utf8')), fj = JSON.parse(fs.readFileSync(ff, 'utf8'));
  const B = L.loadReal(); const C = L.makeC(B);
  const Fall = makeFast(table.g, C), Fs = fj.g.map(g => makeFast(g, C));
  say('段2 入力：手 ' + table.n + '・束 ' + fj.g.length + '（' + fj.n.join('／') + '）・d100 ' + table.d100 + '・並べる手 ' + NW + '・登り ' + NCL + '本（上限 ' + CLIMB_S + '秒）');
  const r = await runClimb(fj.g, C, NCL, Date.now() + CLIMB_S * 1000, NW);
  say('');
  say('## 探し（一番弱い束の差を登る）');
  say('');
  say('登り ' + r.climbs + '本（動かなくなるまで登り切った ' + r.finished + '本）・' + elapsed() + '秒' + (r.cut ? '　＊時間の上限で切った' : '') + '。登り先 ' + r.list.length + '組。一番弱い束の差の上位：' + r.list.slice(0, 6).map(o => sgn(o.best)).join('・'));
  const six = pickDistinct(r.list, 6);
  const f5 = foldDiffs(Fs, ALL(5));
  const names = ['最強1', '最強2', '最強3', '強い1', '強い2', '強い3'];
  const picks = six.map((o, i) => {
    const fd = foldDiffs(Fs, o.u); const rs = Fall.full(o.u); const dall = Fall.diffOf(rs);
    return { name: names[i], u: o.u, minFold: fd.min, weakFold: fd.diffs.indexOf(fd.min), foldDiffs: fd.diffs, nStronger: fd.diffs.filter((d, k) => d > f5.diffs[k]).length, diffAll: dall, score: scoreOf(dall, table.d100), atk: rs.na / (rs.na + rs.nd) };
  });
  say('');
  say('| 組 | 重み（' + KEYS.map(k => NAMES[k]).join('・') + '） | 一番弱い束の差 | 全部の差 | 点 | 攻めの割合 | 全員5より強い束 |'); say('|---|---|---|---|---|---|---|');
  picks.forEach(p => say('| ' + p.name + ' | ' + p.u.join(' ') + ' | ' + sgn(p.minFold) + '（束' + p.weakFold + '） | ' + sgn(p.diffAll) + ' | ' + p.score + ' | ' + (p.atk * 100).toFixed(1) + '% | ' + p.nStronger + '／10 |'));
  say('');
  say('全員5：束ごとの差 ' + f5.diffs.map(sgn).join('・') + '（一番弱い束 ' + sgn(f5.min) + '・全部の差 ' + sgn(Fall.diff(ALL(5))) + '）');
  if (picks.length < 6) { say('＊形が違う組が ' + picks.length + ' 組しか無い'); }
  const secs = elapsed();
  say('段2のかかった時間 ' + secs + '秒');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'w618-search.json'), JSON.stringify({ d100: table.d100, climbs: r.climbs, finished: r.finished, cut: r.cut, nClimbs: NCL, secs, all5: { foldDiffs: f5.diffs, min: f5.min, diffAll: Fall.diff(ALL(5)) }, picks, top: r.list.slice(0, 30) }));
  fs.writeFileSync(path.join(outDir, 'w618-search.md'), '\n## 段2：探し\n\n' + lines.join('\n') + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
