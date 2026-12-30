// w1855-mita/kazoe.js -- 紙 1855：画面の決まり（panel-core.js の lampBy・2台目→1台目＝1200/2400 秒・2台目→3台目＝2700/4200 秒）を
//   本物の state.json の並び（narabi.tsv）に当て、黄と赤の分を数える。読むだけ。
//   node w1855-mita/kazoe.js narabi.tsv kaki.tsv <from epoch> <to epoch>
//   前：並びに載った mita をそのまま（画面がその分に見た値）
//   後：二代目が書き直す刻＝回りの頭で書いた刻（並びの iki_at）＋回りの中の kakari nobasu の刻（kaki.tsv・本物の二代目の記録から）。
//       書いた刻 w に読む値＝ ichi：w までに main に載った state.json の at／san：同じ state.json の panelView.sandaime.iki.at。
//       画面の刻 t に見える印＝ t までに載った state.json の fetchedAt（一代目が二代目の枝を読んだ刻）から 5 秒より前に書いた最後の印。
//   check：「後」の作り方を頭の刻だけで回すと「前」と同じ数になるか（作り方の確かめ）も出す。
'use strict';
const fs = require('fs');
const [nf, kf, a0, a1] = process.argv.slice(2);
const N = fs.readFileSync(nf, 'utf8').trim().split('\n').slice(1).map((l) => l.split('\t').map(Number));
const K = fs.readFileSync(kf, 'utf8').trim().split('\n').map(Number).filter((x) => x > 0);
const from = Number(a0), to = Number(a1);
const last = (arr, x, key) => { let r = null; for (const e of arr) { if (key(e) <= x) r = e; else break; } return r; };
const lamp = (now, v, ok, late) => { if (!(v > 0) || v > now) return 'mada'; const a = now - v; return a <= ok ? 'ok' : (a <= late ? 'late' : 'stop'); };
function count(getMita) {
  const c = { '2>1': { ok: 0, late: 0, stop: 0, mada: 0 }, '2>3': { ok: 0, late: 0, stop: 0, mada: 0 } };
  for (let t = from; t < to; t += 60) {
    const m = getMita(t) || {};
    c['2>1'][lamp(t, m.ichi, 1200, 2400)]++;
    c['2>3'][lamp(t, m.san, 2700, 4200)]++;
  }
  return c;
}
const before = count((t) => { const r = last(N, t, (e) => e[0]); return r ? { ichi: r[4], san: r[5] } : null; });
const heads = [...new Set(N.map((e) => e[3]).filter((x) => x > 0))].sort((x, y) => x - y);
function sim(writes) {
  const W = writes.map((w) => { const s = last(N, w, (e) => e[0]); return { w, ichi: s ? s[1] : 0, san: s ? s[6] : 0 }; });
  return (t) => { const r = last(N, t, (e) => e[0]); if (!r) return null; const x = last(W, r[2] - 5, (e) => e.w); return x; };
}
const check = count(sim(heads));
const allW = [...new Set(heads.concat(K))].sort((x, y) => x - y);
const after = count(sim(allW));
// 書き直しの間（後）：from〜to の中の、二代目の印が書かれる間の一番長い分
let gapMax = 0; const inW = allW.filter((w) => w >= from - 3600 && w <= to);
for (let i = 1; i < inW.length; i++) gapMax = Math.max(gapMax, inW[i] - inW[i - 1]);
let gapMaxB = 0; const inH = heads.filter((w) => w >= from - 3600 && w <= to);
for (let i = 1; i < inH.length; i++) gapMaxB = Math.max(gapMaxB, inH[i] - inH[i - 1]);
console.log(JSON.stringify({ minutes: (to - from) / 60, before, check_heads_only: check, after, writes_in_range: { heads: inH.length, all: inW.length }, longest_gap_s: { before: gapMaxB, after: gapMax } }, null, 1));
