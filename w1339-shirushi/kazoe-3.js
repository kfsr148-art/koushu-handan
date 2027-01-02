// 枠 1339 分け 3：ippo-3.js が書いた <pid>.jsonl を読んで、刻（+0分・+30分・+1時間・+2時間）ごとに 取れた・消えた印・飛ばした順 を数える。
//   使い方：node kazoe-3.js <ログの道>   （読むだけ。標準出力に JSON）
'use strict';
const fs = require('fs'), path = require('path');
const dir = process.argv[2]; if (!dir) { console.error('use: node kazoe-3.js <log dir>'); process.exit(2); }
const L = [];
for (const n of fs.readdirSync(dir)) if (/\.jsonl$/.test(n)) for (const ln of fs.readFileSync(path.join(dir, n), 'utf8').split('\n')) if (ln.trim()) L.push(JSON.parse(ln));
const t0 = {}; for (const x of L) if (!(x.store in t0) || x.now < t0[x.store]) t0[x.store] = x.now;
const out = {};
for (const x of L) {
  const k = x.store + ' +' + Math.round((x.now - t0[x.store]) / 60) + '分';
  const o = out[k] = out[k] || { toreta_toru: 0, toreta_shirushi: 0, tsukenaoshi: 0, wakeru: 0, kieta: 0, tobashi: 0, tobashi_toru: 0, tobashi_shirushi: 0, rei: [] };
  if (x.ji === 'toreta') { o.toreta_toru++; if (x.kieta) { o.kieta++; o.rei.push('消えた(取った直後) ' + x.kami + ' ' + x.who); } if (x.tobashi) { o.tobashi++; o.tobashi_toru++; o.rei.push('飛ばした ' + x.kami + ' <- ' + x.mae.join(',') + ' ' + x.who); } }
  if (x.ji === 'wakeru' && x.ok) o.wakeru++;
  if (x.ji === 'tsukenaoshi') { o.tsukenaoshi++; if (x.kietaMae || x.kietaAto) { o.kieta++; o.rei.push('消えた(付け直し) ' + x.kami + ' ' + x.who); } }
  if (x.ji === 'shirushi' && x.tsuita) { o.toreta_shirushi++; if (x.kieta) { o.kieta++; o.rei.push('消えた(resume) ' + x.kami + ' ' + x.who); } if (x.tobashi) { o.tobashi++; o.tobashi_shirushi++; o.rei.push('飛ばした ' + x.kami + ' <- ' + x.mae.join(',') + ' ' + x.who); } }
  if (x.ji === 'sumiMae' && x.kieta) { o.kieta++; o.rei.push('消えた(済みの前) ' + x.kami + ' ' + x.who); }
}
const kei = { toreta_toru: 0, toreta_shirushi: 0, tsukenaoshi: 0, wakeru: 0, kieta: 0, tobashi: 0 };
for (const o of Object.values(out)) for (const k of Object.keys(kei)) kei[k] += o[k];
console.log(JSON.stringify({ gyou: L.length, kizami: out, kei }, null, 1));
