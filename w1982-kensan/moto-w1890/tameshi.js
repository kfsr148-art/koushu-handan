// 紙 1890：kata/ と tsukurine/ の返りを kensan.js に通す。
//   node tameshi.js run <走らせる所> <組> <始め> <終わり>  … 組の名順で [始め, 終わり) を通し kekka.jsonl に足す（重い git grep が在るので分けて回す）
//   node tameshi.js hyou                                     … kekka.jsonl から表と数を出す（同じ名は後の物）
'use strict';
const fs = require('fs'), path = require('path');
const { judge } = require('./kensan.js');
const J = path.join(__dirname, 'kekka.jsonl');
const [mode, dir, sub, a, b] = process.argv.slice(2);
if (mode === 'run') {
  const d = path.join(__dirname, sub);
  const fl = fs.readdirSync(d).filter(x => x.endsWith('.txt')).sort().slice(+a, +b);
  for (const f of fl) {
    const r = judge(fs.readFileSync(path.join(d, f), 'utf8'), dir);
    fs.appendFileSync(J, JSON.stringify(Object.assign({ kumi: sub, na: f.replace(/\.txt$/, '') }, r)) + '\n');
    console.log(sub, f, r.kekka, r.why);
  }
} else if (mode === 'hyou') {
  const m = new Map();
  for (const l of fs.readFileSync(J, 'utf8').split('\n').filter(Boolean)) { const r = JSON.parse(l); m.set(r.kumi + '/' + r.na, r); }
  const count = {};
  console.log('| 組 | 名 | 結果 | 訳 | 確かめ | 出るはず |\n|---|---|---|---|---|---|');
  for (const r of [...m.values()].sort((x, y) => (x.kumi + x.na).localeCompare(y.kumi + y.na))) {
    const k = r.kumi + ':' + r.kekka; count[k] = (count[k] || 0) + 1;
    console.log('| ' + [r.kumi, r.na, r.kekka, r.why, r.cmd || '', r.want || ''].map(s => String(s).replace(/[\t\r\n|]/g, ' ')).join(' | ') + ' |');
  }
  console.log('\n数：' + Object.entries(count).map(([k, v]) => k + ' ' + v).join('・'));
}
