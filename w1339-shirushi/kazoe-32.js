// kazoe-32.js — 紙 w1339-shirushi-wake-32：ippo-32.js の控え（%TEMP%/ippo32-log/<juurokunin の写しの名>/）を数える。回しはしない。
//   使い方：node w1339-shirushi/kazoe-32.js <juurokunin の写しの名（juurokunin-XXXX）>
//   二重取り＝同じ紙を持つ間が重なった組（持つ間は、juurokunin.js の取りは一手の始め〜終わり・shirushi で取った物は付け〜sumi。
//             本当の持つ間はこれより長いので、下の数は少なめの数）
//   消えた印＝持っている間（付け直しの前）に自分の台の印が枠から消えていた一手（付け直しの後にも消えたままの数も出す）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const name = process.argv[2]; if (!name || !/^juurokunin-/.test(name)) { console.error('use: node kazoe-32.js juurokunin-XXXX'); process.exit(2); }
const root = path.join(os.tmpdir(), 'ippo32-log', name); if (!fs.existsSync(root)) { console.error('無い：' + root); process.exit(2); }
const out = [];
for (const mawari of fs.readdirSync(root).sort()) {
  const rows = [];
  for (const f of fs.readdirSync(path.join(root, mawari))) for (const l of fs.readFileSync(path.join(root, mawari, f), 'utf8').split('\n')) if (l.trim()) rows.push(JSON.parse(l));
  const iv = [];
  for (const r of rows) { iv.push({ n: r.n, t0: r.t0, t1: r.t1, via: 'toru', who: r.who }); if (r.yoko && r.yoko.got) iv.push({ n: r.yoko.n, t0: r.yoko.t0, t1: r.yoko.t1, via: 'shirushi', who: r.who }); }
  const by = {}; for (const k of iv) (by[k.n] = by[k.n] || []).push(k);
  let niju = 0, nijuDai = 0; const kumi = {}, rei = [];
  for (const [n, ks] of Object.entries(by)) { ks.sort((p, q) => p.t0 - q.t0); for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) if (ks[j].t0 < ks[i].t1) { niju++; if (ks[i].who !== ks[j].who) nijuDai++; const kk = ks[i].via + '→' + ks[j].via; kumi[kk] = (kumi[kk] || 0) + 1; if (rei.length < 3) rei.push(n + '(' + ks[i].who + ' ' + ks[i].via + '→' + ks[j].who + ' ' + ks[j].via + ')'); } }
  const yk = rows.filter(r => r.yoko), got = yk.filter(r => r.yoko.got);
  out.push({ mawari, ippo: rows.length, kieta1: rows.filter(r => r.kieta1).length, kieta2: rows.filter(r => r.kieta2).length,
    tsukenaoshi: rows.length, yokoTameshi: yk.length, shirushiToreta: got.length,
    shirushiToretaMae: got.reduce((m, r) => (m[r.yoko.mae || 'nashi'] = (m[r.yoko.mae || 'nashi'] || 0) + 1, m), {}),
    shirushiSumiDame: got.filter(r => r.yoko.sumiDame).length, shirushiHoka: yk.filter(r => !r.yoko.got && r.yoko.hoka.length).length,
    niju, nijuDai, kumi, rei });
}
console.log(JSON.stringify(out, null, 1));
