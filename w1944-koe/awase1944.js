// 紙 1944：機械の読み（yomi-all.tsv）と、下請け二本（い・ろ）の直し（erabi/kotae-<片>-<印>.tsv）を突き合わせ、決めた台本を作る。
//   二本とも直さない → 機械の読み。二本が同じ直し（canon で同じ）→ その直し。割れた行（片方だけ直した・二本が違う）→ 窓の決め kime-te.tsv（名<TAB>決めた読み<TAB>訳）が要る。
//   使い方: node awase1944.js <wt> [--write daihon.txt]   … 割れた行を wareta.tsv に書き、決まっていない行が 0 の時だけ台本を書く
'use strict';
const fs = require('fs'), path = require('path');
const [WT] = process.argv.slice(2);
const argv = process.argv.slice(2), opt = n => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const D = __dirname, E = path.join(D, 'erabi');
const { canon } = require(path.join(WT, 'tools/voice-yomi-gate.js'));
const rd = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => l && /^advy-/.test(l)).map(l => l.split('\t')) : null;
const S = new Map(rd(path.join(D, 'yomi-all.tsv')).map(c => [c[0], c[1]]));
const ans = { i: new Map(), ro: new Map() };
for (const k of ['1', '2']) for (const m of ['i', 'ro']) { const r = rd(path.join(E, 'kotae-' + k + '-' + m + '.tsv')); if (!r) throw new Error('答えが無い ' + k + '-' + m); r.forEach(c => ans[m].set(c[0], { y: c[1], why: c[2] || '' })); }
const te = new Map(); const tp = path.join(D, 'kime-te.tsv'); if (fs.existsSync(tp)) rd(tp).forEach(c => te.set(c[0], { y: c[1], why: c[2] || '' }));
const out = [], wareta = []; let same = 0, both = 0, open = 0, byTe = 0;
for (const [n, s] of S) {
  const a = ans.i.get(n), b = ans.ro.get(n);
  let y;
  if (te.has(n)) { y = te.get(n).y; byTe++; }
  else if (!a && !b) { y = s; same++; }
  else if (a && b && canon(a.y) === canon(b.y)) { y = a.y; both++; }
  else { open++; y = null; }
  if (!te.has(n) && !(!a && !b) && !(a && b && canon(a.y) === canon(b.y))) wareta.push([n, s, a ? a.y : '（直さない）', a ? a.why : '', b ? b.y : '（直さない）', b ? b.why : '']);
  out.push([n, y]);
}
fs.writeFileSync(path.join(D, 'wareta.tsv'), '名\t機械\tい\tいの訳\tろ\tろの訳\n' + wareta.map(x => x.join('\t')).join('\n') + '\n');
const bad = out.filter(([, y]) => y && /[^ァ-ヴー、。！？]/.test(y));
console.log('行', S.size, '二本とも直さない', same, '二本が同じ直し', both, '窓の決め', byTe, '割れた行', wareta.length, 'まだ決まっていない', open, 'カタカナの外の字が残る', bad.length);
bad.forEach(([n, y]) => console.log('  残る', n, y));
if (opt('--write')) { if (open || bad.length) { console.log('決まっていない行か残りがあるので書かない'); process.exitCode = 1; } else { fs.writeFileSync(path.join(D, opt('--write')), out.map(([n, y]) => n + '.wav.wav\t' + y).join('\n') + '\n'); console.log('書いた', opt('--write'), out.length, '行'); } }
