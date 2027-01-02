// kimari-yomu.js — 枠 1325（紙 w1325-kimari-a-atsume）：決まりの紙 ~/.claude/kimari.json を読む一つの口。
//   使い方（台本の中）：const K = kimari('kakari.TTL_MIN', 40)  … 紙に在ればその値、無い・読めない・形が違えば渡した今の値（40）。
//   紙が読めない時も台は止まらない（今の値で動き続ける）。紙の道は KIMARI_JSON（写しの試しだけ）で差し替えられる。
//   値の形：数なら有限で 0 以上だけ受ける。ichidai/nidaime の組（物）は、今の値と同じ鍵が全部 0 以上の数の時だけ受ける。
//   この口は値を読むだけで、紙を書かない。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
let memo = null;
function michi() { return process.env.KIMARI_JSON || path.join(os.homedir(), '.claude', 'kimari.json'); }
function kami() {
  const p = michi();
  if (memo && memo.p === p) return memo;
  try {
    const j = JSON.parse(fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, ''));
    if (!j || typeof j !== 'object' || !j.kimari || typeof j.kimari !== 'object') throw new Error('kimari の欄が無い');
    memo = { ok: true, p, j };
  } catch (e) { memo = { ok: false, p, why: String(e && e.message || e) }; }
  return memo;
}
const kazuOk = v => typeof v === 'number' && isFinite(v) && v >= 0;
function kimari(kagi, ima) {
  const k = kami();
  if (!k.ok) return ima;
  const r = k.j.kimari[kagi];
  if (!r || typeof r !== 'object' || !('atai' in r)) return ima;
  const v = r.atai;
  if (typeof ima === 'number') return kazuOk(v) ? v : ima;
  if (ima && typeof ima === 'object') {
    if (!v || typeof v !== 'object') return ima;
    for (const s of Object.keys(ima)) if (!kazuOk(v[s])) return ima;
    const o = {}; for (const s of Object.keys(ima)) o[s] = v[s]; return o;
  }
  return typeof v === typeof ima ? v : ima;
}
kimari.jotai = () => { const k = kami(); return { ok: k.ok, michi: k.p, why: k.why || '' }; };
module.exports = kimari;
if (require.main === module) {
  const a = process.argv.slice(2);
  if (a[0] === 'miru') { const k = kami(); console.log(JSON.stringify({ ok: k.ok, michi: k.p, why: k.why || '', kazu: k.ok ? Object.keys(k.j.kimari).length : 0 })); process.exit(k.ok ? 0 : 1); }
  console.log('node kimari-yomu.js miru … 決まりの紙が読めるかと鍵の数');
}
