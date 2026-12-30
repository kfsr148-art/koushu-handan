// 紙 1944：一回目の機械の読み（yomi-all-v1.tsv）で落としていた長音 ー を、決めた台本（daihon.txt）へ戻す。
//   直した機械の読み（yomi-all.tsv）と台本の行を字で並べ（編集の距離の表）、機械の読みにだけ在る ー を、前の字が合っている所へ差し込む。
//   台本の行が一回目の機械の読みのままなら、直した機械の読みに替える。ー の外の字は変えない（変えたら落ちる）。
'use strict';
const fs = require('fs'), path = require('path');
const D = __dirname;
const r = f => new Map(fs.readFileSync(path.join(D, f), 'utf8').split('\n').filter(Boolean).map(l => l.split('\t')));
const v1 = r('yomi-all-v1.tsv'), v2 = r('yomi-all.tsv');
const dl = fs.readFileSync(path.join(D, 'daihon.txt'), 'utf8').split('\n').filter(Boolean).map(l => l.split('\t'));
function ins(F, S) {   // S の ー で F に無い物を差し込む
  const n = F.length, m = S.length, dp = [];
  for (let i = 0; i <= n; i++) { dp.push(new Int32Array(m + 1)); }
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) dp[i][j] = i === 0 ? j : j === 0 ? i : Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (F[i - 1] === S[j - 1] ? 0 : 1));
  let i = n, j = m; const out = [];
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && F[i - 1] === S[j - 1] && dp[i][j] === dp[i - 1][j - 1]) { out.push(F[i - 1]); i--; j--; }
    else if (j > 0 && dp[i][j] === dp[i][j - 1] + 1) { if (S[j - 1] === 'ー' && i > 0 && F[i - 1] !== 'ー') out.push('ー'); j--; }
    else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) { out.push(F[i - 1]); i--; }
    else { out.push(F[i - 1]); i--; j--; }
  }
  return out.reverse().join('');
}
let a = 0, b = 0, bad = 0;
const out = dl.map(([nm, F]) => {
  const n = nm.replace(/\.wav\.wav$/, ''); const s1 = v1.get(n), s2 = v2.get(n);
  if (s1 === s2) return [nm, F];
  if (F === s1) { a++; return [nm, s2]; }
  const G = ins(F, s2); b++;
  if (G.replace(/ー/g, '') !== F.replace(/ー/g, '')) { bad++; console.log('ー の外が変わった', n); return [nm, F]; }
  console.log('戻した', n, (G.match(/ー/g) || []).length - (F.match(/ー/g) || []).length, '個');
  return [nm, G];
});
console.log('機械の読みのままの行を替えた', a, '直した行に ー を戻した', b, '落ち', bad);
if (!bad) fs.writeFileSync(path.join(D, 'daihon.txt'), out.map(x => x.join('\t')).join('\n') + '\n'); else process.exitCode = 1;
