// 紙 2019：trouble.md T4 の本物 5 件（reports/w946.md の「同じ受領の刻の別の枠が、前の枠の名のまま段だけ替わった・消えた」）を写しで起こし、
//   元（job-sync.moto.js・--ban 無し）と直した写し（job-sync.js・--ban あり）で一件ずつ見る。node tameshi/t4-goken.js [--out f]
//   形：前の仕事 P → 窓が版 v0 を読む → 枠 A を frame-in（v0 で通る）→ 枠 B を v0 のまま（A の前に読んだ見立てで）frame-in → 読み直して B をもう一度。
//   頭の形は控えに残っていないので二つとも見る：番号あり（「枠 566 …」）・番号なし（「566 …」）。
//   6 件目は作り：読んだ後に別の枠が入ったのに、読んだ時の見立てで --merge（前の仕事への足し）を打つ形（元では違う仕事に混ざる）。
'use strict';
const fs = require('fs'), path = require('path');
const D = require('./dougu.js');
const o = {}; { const a = process.argv.slice(2); for (let i = 0; i < a.length; i += 2) { o[a[i].replace(/^--/, '')] = a[i + 1]; } }
const MOTO = path.join(__dirname, '..', 'job-sync.moto.js'), SHIN = path.join(__dirname, '..', 'job-sync.js');
const KEN = [
  { na: '12-09 566→567', at: '2026-12-09 10:43:01', A: 566, B: 567 },
  { na: '12-10 591→590', at: '2026-12-10 00:06:29', A: 591, B: 590 },
  { na: '12-10 591・590→589', at: '2026-12-10 00:06:29', A: 590, B: 589, mae: 591 },
  { na: '12-11 635→634', at: '2026-12-11 09:13:56', A: 635, B: 634 },
  { na: '12-11 652→651', at: '2026-12-11 15:32:44', A: 652, B: 651 }
];
const M = 5;
function nokori(d, no, kata) { const s = D.rd(d + '/root/job-steps.txt'), k = D.rd(d + '/root/job-stack.json'); const w = 'x' + no; return s.indexOf(w) >= 0 ? '段に在る' : k.indexOf(w) >= 0 ? '預けに在る' : '無い'; }
function head(no, kata) { return kata === 'ari' ? '枠 ' + no + ' の仕事' : no + ' の仕事'; }
function okosu(js, k, kata, ban) {
  const d = D.oki(js, 't4');
  const fi = (at, no, extra) => D.js(d, ['frame-in', at, head(no, kata), '--steps', 'x' + no + '|y' + no, '--mikomi', String(M)].concat(extra || []));
  D.js(d, ['frame-in', '2026-12-08 08:00:00', '枠 500 前の仕事', '--steps', 'x500|y500', '--mikomi', String(M)]);
  if (k.mae) { fi(k.at, k.mae); }
  const v0 = D.js(d, ['ban']).out.trim();
  const a = fi(k.at, k.A, ban ? ['--ban', v0] : []);
  const b = fi(k.at, k.B, ban ? ['--ban', v0] : []);
  const r = { A: a.code, B_furui: b.code, A_nokori: nokori(d, k.A), B_nokori: nokori(d, k.B) };
  if (ban) { const v1 = D.js(d, ['ban']).out.trim(); const b2 = fi(k.at, k.B, ['--ban', v1]); r.B_yominaoshi = b2.code; r.A_nokori2 = nokori(d, k.A); r.B_nokori2 = nokori(d, k.B); }
  return r;
}
function tsukuri(js, ban) {   // 6 件目：読んだ後に枠 701 が入ったのに、読んだ時の見立て（今の仕事＝枠 700）で --merge を打つ
  const d = D.oki(js, 't4m');
  D.js(d, ['frame-in', '2026-12-31 08:00:00', '枠 700 の仕事', '--steps', 'x700|y700', '--mikomi', String(M)]);
  const v0 = D.js(d, ['ban']).out.trim();
  D.js(d, ['frame-in', '2026-12-31 08:05:00', '枠 701 の仕事', '--steps', 'x701|y701', '--mikomi', String(M)]);
  const m = D.js(d, ['frame-in', '2026-12-31 08:07:00', '枠 700 の足し', '--steps', 'z700', '--merge'].concat(ban ? ['--ban', v0] : []));
  const s = D.rd(d + '/root/job-steps.txt'), job = (/^仕事:[ ]*(.*)$/m.exec(s) || [])[1] || '';
  return { merge: m.code, ima_shigoto: job, z700_ga_701_ni_mazatta: s.indexOf('z700') >= 0 && /枠 701/.test(job) };
}
const out = { ken: [] };
KEN.forEach(k => ['ari', 'nashi'].forEach(kata => { out.ken.push({ na: k.na, kata: kata === 'ari' ? '番号あり' : '番号なし', moto: okosu(MOTO, k, kata, false), shin: okosu(SHIN, k, kata, true) }); }));
out.tsukuri = { na: '作り：読んだ後に別の枠が入ってからの --merge', moto: tsukuri(MOTO, false), shin: tsukuri(SHIN, true) };
console.log(JSON.stringify(out, null, 1));
if (o.out) { fs.writeFileSync(o.out, JSON.stringify(out, null, 1) + '\n'); }
