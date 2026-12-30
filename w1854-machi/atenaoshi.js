/* 紙 1854：12-29 07:00 からの本物の state.json（koushu-state の origin/main）を一分おきに当て直し、
   2台目の四角が「切断中」の分を、直す前（HEAD~ の panel-core.js または引数の古い道）と後（作業場の panel-core.js）で数える。
   「二代目が列の印を書いていた」＝origin/nidaime の narabi/narabi.json の iki.nidaime.at がその分から NIDAI_OK_S 以内。
   使い方：node w1854-machi/atenaoshi.js <koushu-state の道> <古い panel-core.js の道> <新しい panel-core.js の道> */
'use strict';
const cp = require('child_process'), path = require('path');
const [ST, OLD, NEW] = process.argv.slice(2);
const git = a => cp.execFileSync('git', ['-C', ST].concat(a), { encoding: 'utf8', maxBuffer: 1 << 30 });
const since = Math.floor(Date.UTC(2026, 11, 28, 22, 0, 0) / 1000);   /* 12-29 07:00（日本） */
const load = p => { delete require.cache[require.resolve(p)]; return require(p); };
const Pold = load(path.resolve(OLD)), Pnew = load(path.resolve(NEW));
const blobs = (ref, file) => {
  const lines = git(['log', '--format=%H %ct', '--since=' + (since - 7200), ref, '--', file]).trim().split('\n').filter(Boolean).map(l => l.split(' '));
  const input = lines.map(([h]) => h + ':' + file).join('\n') + '\n';
  const out = cp.execFileSync('git', ['-C', ST, 'cat-file', '--batch'], { input, maxBuffer: 1 << 30 });
  const res = []; let i = 0;
  for (const [h, ct] of lines) {
    const nl = out.indexOf(10, i), head = out.slice(i, nl).toString('utf8').split(' '), sz = Number(head[2]);
    const body = out.slice(nl + 1, nl + 1 + sz).toString('utf8'); i = nl + 1 + sz + 1;
    try { res.push({ ct: Number(ct), j: JSON.parse(body.replace(/^\uFEFF/, '')) }); } catch (e) { }
  }
  return res.sort((a, b) => a.ct - b.ct);
};
const S = blobs('origin/main', 'state.json'), N = blobs('origin/nidaime', 'narabi/narabi.json');
const end = S.length ? S[S.length - 1].ct : since;
const last = (arr, t) => { let r = null; for (const x of arr) { if (x.ct <= t) { r = x; } else { break; } } return r; };
const cnt = { old: { kire: 0, kireIki: 0, runs: 0 }, new: { kire: 0, kireIki: 0, runs: 0, machi: 0 } }, prev = { old: false, new: false }, minutesOld = [], minutesNew = [];
const hm = t => { const x = new Date((t + 9 * 3600) * 1000); return (x.getUTCMonth() + 1) + '-' + x.getUTCDate() + ' ' + ('0' + x.getUTCHours()).slice(-2) + ':' + ('0' + x.getUTCMinutes()).slice(-2); };
let mins = 0;
for (let t = since; t <= end; t += 60) {
  const s = last(S, t); if (!s) { continue; }
  mins++;
  const nb = last(N, t), nAt = nb && nb.j && nb.j.iki && nb.j.iki.nidaime ? (Number(nb.j.iki.nidaime.at) || Date.parse(nb.j.iki.nidaime.at) / 1000 || 0) : 0;
  const iki = nAt > 0 && t - nAt <= 1200;
  for (const [k, P] of [['old', Pold], ['new', Pnew]]) {
    const d = JSON.parse(JSON.stringify(s.j)), V = P.daiView(d, t, { has: true }), top = V.rows[1].box.top, K = P.kanshiView(d, t, { has: true }).boxes[1].cl.w;
    if (K !== top) { console.log('監視の図と四角の字が違う', k, hm(t), top, K); }
    const kire = top === '切断中';
    if (kire) { cnt[k].kire++; if (iki) { cnt[k].kireIki++; (k === 'old' ? minutesOld : minutesNew).push(hm(t)); } if (!prev[k]) { cnt[k].runs++; } }
    if (k === 'new' && top === '記録待ち') { cnt.new.machi++; }
    prev[k] = kire;
  }
}
console.log('分の数', mins, '（' + hm(since) + '〜' + hm(end) + '・state.json ' + S.length + ' 回・narabi ' + N.length + ' 回）');
console.log('直す前：切断中 ' + cnt.old.runs + ' 回・' + cnt.old.kire + ' 分（うち二代目が列の印を書いていた分 ' + cnt.old.kireIki + '）');
console.log('直す後：切断中 ' + cnt.new.runs + ' 回・' + cnt.new.kire + ' 分（うち二代目が列の印を書いていた分 ' + cnt.new.kireIki + '）・記録待ち ' + cnt.new.machi + ' 分');
console.log('前の印つきの切断中の分：' + minutesOld.join(' '));
console.log('後の印つきの切断中の分：' + minutesNew.join(' '));
