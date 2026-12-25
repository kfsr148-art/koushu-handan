// 枠 590：本体へ入れる先生の細かい点（JUDGE_FINE580.sensei）と線（JUDGE_SOLO_LINE.sensei）を、
//   雲の台本 scratchpad/jobs/w590-sensei.js の数と突き合わせる（580 の突き合わせと同じ形・読むだけ）。
//   ・本体に `  JUDGE_FINE580.sensei = function(ctx){…};   /* 枠 590 先生 */` があればその字を、無ければ
//     reports/w590-sensei-pick.json の src（台本が選んだ字）を起こし、台本の makeSensei(選んだ並べ) と 400 手で並びを比べる（食い違い 0 を見る）。
//   ・本体の字が台本の senseiSrc(選んだ並べ) と一字も違わないか、JUDGE_SOLO_LINE.sensei が pick の線と同じかも見る。
//   ・本体の judgeSoloNumber と同じ ctx（h は oneSuitMax・pairKinds だけ）で呼ぶ。
//   使い方：node tools/w590-sensei-check.js                 … 400 手（皿の頭から 100 局）
//           node tools/w590-sensei-check.js --order A       … pick.json が無い時に並べを名指し
//           node tools/w590-sensei-check.js --n 80          … 手の数を変える
//   終了コード：0＝食い違い 0／1＝食い違いあり／2＝比べる物が無い
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BODY = path.join(ROOT, 'koushu-handan.html');
const PLATE = path.join(ROOT, 'reports', 'cloud-shinpan-omomi-rec-20261123-104345.tsv');
const PICK = path.join(ROOT, 'reports', 'w590-sensei-pick.json');
const W590 = require(path.join(ROOT, 'scratchpad', 'jobs', 'w590-sensei.js'));
const { makeAnalyze, parseHand } = require(path.join(ROOT, 'core-probe.js'));

const argv = process.argv.slice(2);
const io = argv.indexOf('--order'), inn = argv.indexOf('--n');
const N = inn >= 0 ? Math.max(1, Number(argv[inn + 1]) || 400) : 400;

let pick = null;
if (fs.existsSync(PICK)) { try { pick = JSON.parse(fs.readFileSync(PICK, 'utf8')); } catch (e) { pick = null; } }
const orderName = io >= 0 ? argv[io + 1] : (pick && pick.pick);
if (!orderName || !W590.ORDERS[orderName]) { console.log('比べる並べが無い（reports/w590-sensei-pick.json の pick も --order も無い）'); process.exit(2); }
const order = W590.ORDERS[orderName];
const wantSrc = W590.senseiSrc(order);

const lines = fs.readFileSync(BODY, 'utf8').split(/\r?\n/);
const HEAD = '  JUDGE_FINE580.sensei = ';
const bi = lines.findIndex(l => l.startsWith(HEAD));
let bodySrc = null, from;
if (bi >= 0) {
  // 頭の行から「};   /* 枠 590 先生 */」の行までを取る
  const out = [];
  for (let j = bi; j < lines.length; j++) { out.push(lines[j]); if (/^\s*\};\s*\/\* 枠 590 先生 \*\/\s*$/.test(lines[j])) { break; } }
  const t = out.join('\n');
  bodySrc = t.slice(HEAD.length, t.lastIndexOf('};') + 1);
  from = '本体 ' + (bi + 1) + '行';
} else if (pick && pick.src) { bodySrc = pick.src; from = 'reports/w590-sensei-pick.json の src（本体にはまだ無い）'; }
else { bodySrc = wantSrc; from = '台本の senseiSrc（本体にも pick にも無い）'; }
const bodyFn = new Function('return ' + bodySrc + ';')();
const srcSame = bodySrc === wantSrc;

/* 本体の線 */
let bodyLine = null;
const ll = lines.find(l => l.startsWith('  const JUDGE_SOLO_LINE = '));
if (ll) { const o = new Function('return ' + ll.slice(ll.indexOf('{'), ll.lastIndexOf('};') + 1) + ';')(); bodyLine = o.sensei || null; }

/* 400 手 */
const analyze = makeAnalyze(BODY);
const ref = W590.makeSensei(order);
const tl = fs.readFileSync(PLATE, 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#');
const head = tl[0].split('\t'), ih = head.indexOf('配牌');
let n = 0, diff = 0, fail = 0; const ex = [];
for (const l of tl.slice(1)) {
  if (n >= N) { break; }
  const raw = l.split('\t')[ih]; if (!raw) { continue; }
  const tiles = parseHand(raw);
  let a; try { a = analyze(tiles, 'E', 'E', 0); } catch (e) { fail++; continue; }
  if (!a || a.tooMany) { continue; }
  const sn = { man: 0, pin: 0, sou: 0 }; tiles.forEach(x => { if (sn[x.suit] !== undefined) { sn[x.suit]++; } });
  const c0 = {}; tiles.forEach(x => { if (x.suit !== 'cat') { c0[x.code] = (c0[x.code] || 0) + 1; } });
  const ctxBody = { a, h: { oneSuitMax: Math.max(sn.man, sn.pin, sn.sou), pairKinds: Object.keys(c0).filter(q => c0[q] >= 2).length }, catN: 0, tiles };
  const x = bodyFn(ctxBody), y = ref({ a, h: ctxBody.h, catN: 0, tiles });
  if (JSON.stringify(x) !== JSON.stringify(y) || x[0] !== ctxBody.h.oneSuitMax) { diff++; if (ex.length < 5) { ex.push(raw + ' 本体 ' + JSON.stringify(x) + ' 台本 ' + JSON.stringify(y)); } }
  n++;
}
const lineSame = !pick || !pick.line ? null : (bodyLine ? JSON.stringify(bodyLine) === JSON.stringify(pick.line) : false);
console.log('並べ ' + orderName + ' ' + JSON.stringify(order) + '／比べた字：' + from);
console.log('本体の字と台本の senseiSrc：' + (srcSame ? '一字も違わない' : '違う'));
console.log('JUDGE_SOLO_LINE.sensei：' + (bodyLine ? JSON.stringify(bodyLine) : '本体に無い') + '／pick の線 ' + (pick && pick.line ? JSON.stringify(pick.line) : '無い') + (lineSame === null ? '' : (lineSame ? '（同じ）' : '（違う）')));
console.log('手 ' + n + '（analyze が落ちた ' + fail + '）で並びの食い違い ' + diff + '＝0 のはず');
ex.forEach(e => console.log('  ' + e));
process.exit(diff === 0 && srcSame && lineSame !== false ? 0 : 1);
