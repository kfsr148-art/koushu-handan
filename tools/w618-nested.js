// 枠 618 段3「入れ子の確かめ」：1束を抜いた9束で 段2 と同じ選び方を丸ごとやり直し、抜いた束で全員5と差を比べる（読むだけ・本体は書き替えない）。
//   ＊入力：reports/w618-table.json・w618-folds.json（段1）。出力：reports/w618-nested-<始まり>-<終わり>.json・.md（束の番号の範囲だけ）。
//   ＊一回＝束 k を抜く→残り9束で 登り（段2と同じ本数・同じ種）→ 一番弱い束の値で形の違う6つ（最強1〜3・強い1〜3）→ 抜いた束 k の差と、同じ束での全員5の差を比べる。
//   ＊集計は段5（w618-explain.js）が10回分を集めてする：順位ごとに「抜いた束で全員5を越えた回数・越えた差の平均」。
//   ＊内側の上限（作法35）：登り1回の上限は --climb-s 秒（既定 330）。全体 1350秒の手前で残りの束はやめて md に書く。
//   使い方：node tools/w618-nested.js --from 0 --to 2 [--in <dir>] [--out <dir>] [--climbs N] [--climb-s S]   … 束 0,1,2 を抜く3回
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const L = require('./w618-lib.js');
const { KEYS, scoreOf, ALL, sgn, makeFast, runClimb, pickDistinct, ROOT } = L;
const T0 = Date.now(), TOTAL_MS = 1350 * 1000;
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const elapsed = () => Math.round((Date.now() - T0) / 1000);

async function main() {
  const lines = []; const say = s => { lines.push(s); console.log(s); };
  const inDir = path.resolve(arg('--in', path.join(ROOT, 'reports'))), outDir = path.resolve(arg('--out', path.join(ROOT, 'reports')));
  const NCL = Number(arg('--climbs', 20000)), CLIMB_S = Number(arg('--climb-s', 330));
  const NW = Math.max(1, Math.min(Number(arg('--workers', 0)) || os.cpus().length, 4));
  const from = Number(arg('--from', 0)), to = Number(arg('--to', 0));
  const ff = path.join(inDir, 'w618-folds.json');
  if (!fs.existsSync(ff)) { console.log('段1の束の表が無い（' + inDir + '）。'); process.exit(2); }
  const fj = JSON.parse(fs.readFileSync(ff, 'utf8'));
  const B = L.loadReal(); const C = L.makeC(B);
  const Fs = fj.g.map(g => makeFast(g, C));
  const names = ['最強1', '最強2', '最強3', '強い1', '強い2', '強い3'];
  say('段3 入れ子：束 ' + from + '〜' + to + ' を一つずつ抜く・登り ' + NCL + '本（1回の上限 ' + CLIMB_S + '秒）・並べる手 ' + NW);
  const runs = [];
  for (let k = from; k <= to; k++) {
    if (Date.now() - T0 > TOTAL_MS - (CLIMB_S + 60) * 1000) { say('＊上限の手前なので束 ' + k + ' 以降はやめた（次の回へ回す）'); break; }
    const t1 = Date.now();
    const rest = fj.g.filter((g, i) => i !== k);
    const r = await runClimb(rest, C, NCL, Date.now() + CLIMB_S * 1000, NW);
    const six = pickDistinct(r.list, 6);
    const held5 = Fs[k].diff(ALL(5));
    const picks = six.map((o, i) => { const d = Fs[k].diff(o.u); return { name: names[i], u: o.u, minFold9: o.best, held: d, held5, over: isFinite(d) && isFinite(held5) && d > held5 }; });
    runs.push({ k, climbs: r.climbs, finished: r.finished, cut: r.cut, secs: Math.round((Date.now() - t1) / 1000), held5, picks });
    say('');
    say('### 束 ' + k + ' を抜く（登り ' + r.climbs + '本・登り切り ' + r.finished + '本・' + Math.round((Date.now() - t1) / 1000) + '秒' + (r.cut ? '・＊時間で切った' : '') + '）');
    say('');
    say('抜いた束の全員5の差 ' + sgn(held5) + '（手 ' + fj.n[k] + '）');
    say('');
    say('| 順位 | 重み | 9束の一番弱い差 | 抜いた束の差 | 全員5との違い | 越えた |'); say('|---|---|---|---|---|---|');
    picks.forEach(p => say('| ' + p.name + ' | ' + p.u.join(' ') + ' | ' + sgn(p.minFold9) + ' | ' + sgn(p.held) + ' | ' + sgn(p.held - p.held5) + ' | ' + (p.over ? '越えた' : '越えず') + ' |'));
  }
  const secs = elapsed();
  say('');
  say('段3（束 ' + from + '〜' + to + '）のかかった時間 ' + secs + '秒・やった回数 ' + runs.length);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'w618-nested-' + from + '-' + to + '.json'), JSON.stringify({ from, to, nClimbs: NCL, secs, runs }));
  fs.writeFileSync(path.join(outDir, 'w618-nested-' + from + '-' + to + '.md'), '\n## 段3：入れ子（束 ' + from + '〜' + to + '）\n\n' + lines.join('\n') + '\n');
}
main().catch(e => { console.error(e); process.exit(1); });
