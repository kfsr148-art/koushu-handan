// 二代目の OWARI の返りを新しい順に選ぶ（読むだけ）。node erabu.js <nidaime-jobs の道> [枚数] [除く名]
const fs = require('fs'), path = require('path');
const root = process.argv[2], n = +(process.argv[3] || 30), skip = process.argv[4] || '';
const rows = [];
for (const d of fs.readdirSync(root)) {
  if (d === skip) continue;
  const f = path.join(root, d, 'out.txt');
  let st; try { st = fs.statSync(f); } catch { continue; }
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines[lines.length - 1] === 'MARK: OWARI') rows.push([st.mtimeMs, d, st.size]);
}
rows.sort((a, b) => b[0] - a[0]);
for (const r of rows.slice(0, n)) console.log(new Date(r[0]).toISOString(), r[1], r[2]);
