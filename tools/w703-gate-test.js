// w703-gate-test.js -- 枠 703：mascot.js の Live に足した begin()（届いた時点で先に「判定中」へ閉める）の試し。
//   受け口は起こさない。偽の時計で Live を直に動かし、目録（m3u8）に積まれた切れの名を番号順に集めて当てる。音は鳴らさない。
'use strict';
const path = require('path');
const mascot = require(path.join(__dirname, '..', 'phone-gate-kit', 'lib', 'mascot.js'));

function run(steps, until) {
  let t = 0; const live = new mascot.Live({ now: () => t });
  const seen = new Map();
  const look = () => { const pl = live.playlist(t); for (const m of pl.matchAll(/^([a-z0-9-]+\.ts)\?n=(\d+)$/gm)) seen.set(Number(m[2]), m[1]); };
  let si = 0;
  for (t = 0; t <= until; t += 500) {
    while (si < steps.length && steps[si][0] <= t) { steps[si][1](live, t); si++; }
    look();
  }
  return [...seen.keys()].sort((a, b) => a - b).map(k => seen.get(k));
}
// 連なりを「名×回」に畳む
const fold = a => { const o = []; for (const n of a) { const l = o[o.length - 1]; if (l && l[0] === n) l[1]++; else o.push([n, 1]); } return o.map(([n, c]) => c > 1 ? n + '×' + c : n).join(' '); };

let fail = 0;
function check(name, got, want) {
  const g = fold(got), ok = g === want;
  if (!ok) fail++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + '\n  得た：' + g + (ok ? '' : '\n  当て：' + want));
}

// 一：begin() の後に判定（攻め）が来る。閉は一度だけ、開と答えの子 3×3、準備中へ閉める
check('begin→setState(seme)',
  run([[10000, l => l.begin()], [13000, l => l.setState('seme')]], 40000),
  'junbi.ts×16 shut-from-junbi.ts×3 open-seme.ts seme-0.ts seme-1.ts seme-2.ts seme-0.ts seme-1.ts seme-2.ts seme-0.ts seme-1.ts seme-2.ts rest-from-seme.ts junbi.ts×16');

// 二：begin() だけで判定が来ない。閉の切れから数えて 20 秒目で準備中（閉じたまま「判定中」の切れは 19）、その後準備中へ
check('begin だけ→時間切れ→junbi',
  run([[10000, l => l.begin()]], 40000),
  'junbi.ts×16 shut-from-junbi.ts×19 junbi.ts×11');

// 三：攻めの子が見えている最中に begin()（4 秒後・SHUTTER_SKIP_MS の外）→ 守りの判定
check('攻めの最中に begin→setState(mamori)',
  run([[10000, l => l.setState('seme')], [14000, l => l.begin()], [16000, l => l.setState('mamori')]], 40000),
  'junbi.ts×16 shut-from-junbi.ts open-seme.ts seme-0.ts seme-1.ts shut-from-seme.ts shut-from-junbi.ts open-mamori.ts mamori-0.ts mamori-1.ts mamori-2.ts mamori-0.ts mamori-1.ts mamori-2.ts mamori-0.ts mamori-1.ts mamori-2.ts rest-from-mamori.ts junbi.ts×13');

// 四：判定の直後（3 秒以内）に二つ目の口から begin()→同じ判定：閉め直さない（SHUTTER_SKIP_MS）
check('判定の直後の begin は効かない',
  run([[10000, l => { l.begin(); l.setState('seme'); }], [11500, l => { l.begin(); l.setState('seme'); }]], 30000),
  'junbi.ts×16 shut-from-junbi.ts open-seme.ts seme-0.ts seme-1.ts seme-2.ts seme-0.ts seme-1.ts seme-2.ts seme-0.ts seme-1.ts seme-2.ts rest-from-seme.ts junbi.ts×8');

// 五：begin() の後に判定が落ちた（setState('matsu')）→ すぐ準備中
check('begin→落ちた→junbi',
  run([[10000, l => l.begin()], [13000, l => l.setState('matsu')]], 20000),
  'junbi.ts×16 shut-from-junbi.ts×3 junbi.ts×7');

// 六：begin() を重ねても（busy の頼み）閉は一度・時間は最初の begin から
check('begin の重ね',
  run([[10000, l => l.begin()], [12000, l => l.begin()]], 40000),
  'junbi.ts×16 shut-from-junbi.ts×19 junbi.ts×11');

// 七：begin を呼ばない今までの道（判定だけ）は変わらない
check('今までの道（setState だけ）',
  run([[10000, l => l.setState('mamori')]], 30000),
  'junbi.ts×16 shut-from-junbi.ts open-mamori.ts mamori-0.ts mamori-1.ts mamori-2.ts mamori-0.ts mamori-1.ts mamori-2.ts mamori-0.ts mamori-1.ts mamori-2.ts rest-from-mamori.ts junbi.ts×8');

console.log(fail ? 'FAIL ' + fail + ' 件' : '全て PASS');
process.exit(fail ? 1 : 0);
