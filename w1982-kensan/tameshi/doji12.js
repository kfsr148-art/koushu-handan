// 紙 1982 の「同」：kensan.js --kiroku を 12 人同時に起こすのを二回。記録の行が混ざらない・失われない・日ごとの数が合うのを見る。
//   node doji12.js <kensan.js> <走らせる所（clone）> <置き場（写し・空の所）> <返りの組（au.txt と awanai.txt が在る所）>
//   書き込みは <置き場> の中だけ（kensan.jsonl・kensan-hi.json）。走らせる命令は返りに書かれた読むだけの git だけ。
'use strict';
const cp = require('child_process'), fs = require('fs'), path = require('path');
const [kj, dir, oki, kumi] = process.argv.slice(2);
function kai(n) {
  return new Promise(res => {
    let left = 12; const out = [];
    for (let i = 0; i < 12; i++) {
      const f = path.join(kumi, i % 2 ? 'awanai.txt' : 'au.txt');
      const na = 'doji-' + n + '-' + String(i).padStart(2, '0');
      const p = cp.spawn(process.execPath, [kj, f, '--dir', dir, '--json', '--kiroku', oki, '--na', na], { windowsHide: true });
      let s = ''; p.stdout.on('data', d => s += d);
      p.on('close', code => { out.push({ na, code, s: s.trim() }); if (--left === 0) res(out); });
    }
  });
}
(async () => {
  const t0 = Date.now();
  const r1 = await kai(1);
  const r2 = await kai(2);
  const ms = Date.now() - t0;
  const all = r1.concat(r2);
  const rows = fs.readFileSync(path.join(oki, 'kensan.jsonl'), 'utf8').split('\n').filter(Boolean);
  let broken = 0; const seen = new Set();
  for (const l of rows) { try { seen.add(JSON.parse(l).na); } catch { broken++; } }
  const lost = all.filter(x => !seen.has(x.na)).map(x => x.na);
  const hi = JSON.parse(fs.readFileSync(path.join(oki, 'kensan-hi.json'), 'utf8'));
  const day = Object.values(hi.hi)[0] || {};
  const codes = {}; for (const x of all) codes[x.code] = (codes[x.code] || 0) + 1;
  const kiroku = {}; for (const x of all) { let k = '?'; try { k = JSON.parse(x.s).kiroku; } catch { } kiroku[k] = (kiroku[k] || 0) + 1; }
  console.log(JSON.stringify({ okoshita: all.length, gyou: rows.length, kowareta: broken, nakunatta: lost, hiGyou: hi.gyou, hi: day, bangou: codes, kiroku, ms }));
  const ok = rows.length === 24 && broken === 0 && lost.length === 0 && hi.gyou === 24 && day.kei === 24 && day.au === 12 && day.awanai === 12;
  console.log(ok ? '合格' : '不合格');
  process.exit(ok ? 0 : 1);
})();
