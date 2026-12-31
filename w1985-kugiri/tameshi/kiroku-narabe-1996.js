// kiroku-narabe-1996.js — 紙 1996：%TEMP%/w1996-kiroku/ の束の JSON（nagasu-1992.js kiroku --na --taba）を読み、分けて並べる（窓が目で見て間違い止めか見逃しかを決めるため・倉には書かない）。
//   node kiroku-narabe-1996.js [ato-tome|ato-toosu|kawatta] [字数]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const OUT = path.join(os.tmpdir(), 'w1996-kiroku');
const kind = process.argv[2] || 'kawatta', w = Number(process.argv[3] || 110);
const items = [];
for (const f of fs.readdirSync(OUT)) if (/-na-taba[0-9]+of[0-9]+\.json$/.test(f)) items.push(...JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')).items);
let i = 0;
for (const x of items) {
  const ok = kind === 'ato-tome' ? x.ato.tome : kind === 'ato-toosu' ? !x.ato.tome : x.ato.tome !== x.mae.tome;
  if (!ok) continue;
  console.log(++i + '\t' + x.n + '\t' + (x.mae.tome ? '前止' : '前通') + '\t' + (x.ato.tome ? '後止' : '後通') + '\t' + x.why.slice(0, 14) + '\t' + x.c.replace(/\s+/g, ' ').slice(0, w));
}
console.log('数 ' + i + '・行 ' + items.filter(x => kind === 'ato-tome' ? x.ato.tome : kind === 'ato-toosu' ? !x.ato.tome : x.ato.tome !== x.mae.tome).reduce((a, x) => a + x.n, 0));
