#!/usr/bin/env node
/* awase.js — 紙 1943（w1870-yomi/awase.js の写し。漢字の語の二本の答えは紙 1870 の w1870-yomi/erabi/ の分も読む＝紙 1870 で二本とも同じに直した語は、この紙の新しい片でも同じに直す。この置き場の答えが後から上書き）。元の説明：紙 1870：下請け二本（い・ろ）が別々に選んだ答えを突き合わせ、kime.tsv（名<TAB>決めた読み<TAB>訳）を書く。
   入れる物：erabi/chigai-NN.tsv（選ばせた表）・erabi/kotae-chigai-NN-{i,ro}.tsv（名<TAB>選び<TAB>読み<TAB>訳）
            erabi/kotae-kanji-NN-{i,ro}.tsv（字<TAB>今の読み<TAB>正しい読み<TAB>訳）・kata.tsv（片ごとの語の切れ）
            kime-te.tsv（割れた物を窓が意味から決めた物：名<TAB>読み<TAB>訳。在ればこれが一番先）
   決め方：
     食い違いの片＝二本の読みが canon()（tools/voice-yomi-gate.js）で同じなら、その読み（い の字）。違えば wareta.tsv へ。
     漢字の語＝二本とも同じ正しい読みを出し、どちらも「文脈で変わる」と言っていない語は、その語が出る新しい片の全部で読みを替える。
              片方だけ・読みが割れた・文脈で変わる語は、その語が出る片を wareta.tsv へ（窓が片ごとに決める）。
     食い違いの片の中に替える漢字の語が在る時も wareta.tsv へ（二つの決めが重なるため）。
   読みは全部カタカナ（ー と 、。！？ のほかを含めば wareta.tsv へ）。
   使い方：node w1870-yomi/awase.js   → kime.tsv・wareta.tsv・awase.md（数） */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), D = __dirname, E = path.join(D, 'erabi');
const { canon } = require(path.join(ROOT, 'tools', 'voice-yomi-gate.js'));
const lines = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#') : [];
const OKY = /^[ァ-ヺー、。！？]+$/;
const clean = s => (s || '').trim().replace(/[\s　]/g, '').replace(/ヴ/g, 'ヴ');
const tsv = f => { const L = lines(path.join(D, f)); const h = L.shift().split('\t'); return L.map(l => { const c = l.split('\t'), o = {}; h.forEach((k, i) => { o[k] = c[i] || ''; }); return o; }); };
const kata = new Map(tsv('kata.tsv').map(r => [r['名'], r]));

/* 1 食い違いの片 */
const asked = new Map();
fs.readdirSync(E).filter(f => /^chigai-\d+\.tsv$/.test(f)).forEach(f => lines(path.join(E, f)).slice(1).forEach(l => { const c = l.split('\t'); asked.set(c[0], c); }));
const ans = { i: new Map(), ro: new Map() };
Object.keys(ans).forEach(j => fs.readdirSync(E).filter(f => new RegExp('^kotae-chigai-\\d+-' + j + '\\.tsv$').test(f)).forEach(f => lines(path.join(E, f)).forEach(l => { const c = l.split('\t'); if (!/^advy-/.test(c[0])) return; ans[j].set(c[0], { sel: clean(c[1]), y: clean(c[2]), why: (c[3] || '').trim() }); })));

/* 2 漢字の語 */
const kj = { i: new Map(), ro: new Map() };
const E1870 = path.join(ROOT, 'w1870-yomi', 'erabi');
Object.keys(kj).forEach(j => [E1870, E].forEach(DD => fs.readdirSync(DD).filter(f => new RegExp('^kotae-kanji-\\d+-' + j + '\\.tsv$').test(f)).forEach(f => lines(path.join(DD, f)).forEach(l => { const c = l.split('\t'); if (c.length < 3 || c[0] === '字') return; kj[j].set(c[0].trim() + '\t' + clean(c[1]), { y: clean(c[2]), why: (c[3] || '').trim() }); }))));
const kjKeys = new Set([...kj.i.keys(), ...kj.ro.keys()]);
const kjAgree = new Map(), kjSplit = new Map();
kjKeys.forEach(k => { const a = kj.i.get(k), b = kj.ro.get(k); const ctx = x => x && /文脈/.test(x.why); if (a && b && canon(a.y) === canon(b.y) && !ctx(a) && !ctx(b) && OKY.test(a.y)) kjAgree.set(k, { y: a.y, why: a.why + '／' + b.why }); else kjSplit.set(k, { i: a, ro: b }); });
/* 片の語の切れから、替える語を持つ片を拾う */
const tokOf = r => r['別の道具の切れ'].split('|').map(p => { const j = p.lastIndexOf('/'); return [p.slice(0, j), p.slice(j + 1)]; });
const join = t => t.map(x => x[1]).join('').replace(/、+/g, '、').replace(/^、/, '').replace(/、([。！？])/g, '$1');
const kjHit = new Map();   // 名 → { agree: [[字,今,正]], split: [[字,今]] }
kata.forEach((r, n) => { if (r['在る'] !== '新') return; tokOf(r).forEach(([s, y]) => { const k = s + '\t' + y; if (!kjKeys.has(k)) return; if (!kjHit.has(n)) kjHit.set(n, { agree: [], split: [] }); if (kjAgree.has(k)) kjHit.get(n).agree.push([s, y, kjAgree.get(k).y]); else kjHit.get(n).split.push([s, y]); }); });

/* 3 決める */
const kime = new Map(), wareta = [];
const te = new Map(); lines(path.join(D, 'kime-te.tsv')).forEach(l => { const c = l.split('\t'); if (/^advy-/.test(c[0])) te.set(c[0], { y: clean(c[1]), why: (c[2] || '').trim() }); });
let nAgree = 0, nSplit = 0, nMiss = 0, nKj = 0;
asked.forEach((c, n) => {
  const a = ans.i.get(n), b = ans.ro.get(n), h = kjHit.get(n);
  if (!a || !b) { nMiss++; wareta.push([n, '答えが無い（' + (!a ? 'い' : '') + (!b ? 'ろ' : '') + '）', c[2], c[4], c[5], a ? a.y : '', b ? b.y : '', '']); return; }
  if (canon(a.y) === canon(b.y) && OKY.test(a.y) && !(h && (h.agree.length || h.split.length))) { nAgree++; kime.set(n, { y: a.y, why: '二本とも ' + a.sel + '/' + b.sel + '：' + a.why }); return; }
  nSplit++; wareta.push([n, h && (h.agree.length || h.split.length) ? '漢字の語も替わる' : '二本が割れた', c[2], c[4], c[5], a.sel + ' ' + a.y + '（' + a.why + '）', b.sel + ' ' + b.y + '（' + b.why + '）', h ? h.agree.concat(h.split).map(x => x.join('→')).join('・') : '']);
});
kjHit.forEach((h, n) => {
  if (asked.has(n)) return;
  const r = kata.get(n);
  if (h.split.length) { wareta.push([n, '漢字の語が割れた・文脈で変わる', r['字'], r['決めた読み'], r['別の道具の読み'], h.split.map(x => { const k = x.join('\t'), p = kjSplit.get(k); return x.join('→') + '［い ' + (p.i ? p.i.y + ' ' + p.i.why : '無し') + '／ろ ' + (p.ro ? p.ro.y + ' ' + p.ro.why : '無し') + '］'; }).join('・'), '', h.agree.map(x => x.join('→')).join('・')]); return; }
  const t = tokOf(r).map(([s, y]) => { const g = h.agree.find(x => x[0] === s && x[1] === y); return [s, g ? g[2] : y]; });
  nKj++; kime.set(n, { y: join(t), why: '漢字の語を二本とも同じに直した：' + h.agree.map(x => x[0] + ' ' + x[1] + '→' + x[2]).join('・') });
});
te.forEach((v, n) => { kime.set(n, { y: v.y, why: '割れた物を意味から決めた：' + v.why }); });
const bad = [...kime.entries()].filter(([, v]) => !OKY.test(v.y));
const left = wareta.filter(w => !te.has(w[0]));
fs.writeFileSync(path.join(D, 'kime.tsv'), '# 紙 1943：決めた読み（awase.js が書く。手で直す物は kime-te.tsv へ）。名<TAB>決めた読み<TAB>訳\n名\t決めた読み\t訳\n' + [...kime.keys()].sort().map(n => n + '\t' + kime.get(n).y + '\t' + kime.get(n).why).join('\n') + '\n');
fs.writeFileSync(path.join(D, 'wareta.tsv'), '名\t訳\t字\tA 書いた者\tB 別の道具\tい\tろ\t漢字の語\t窓の決め\n' + wareta.map(w => w.concat([te.has(w[0]) ? te.get(w[0]).y + '（' + te.get(w[0]).why + '）' : 'まだ']).join('\t')).join('\n') + '\n');
const sum = ['選ばせた片 ' + asked.size + '・二本が同じ ' + nAgree + '・割れた ' + nSplit + '・答えが無い ' + nMiss,
  '漢字の語：い ' + kj.i.size + '・ろ ' + kj.ro.size + ' 語を直すと言った・二本とも同じ ' + kjAgree.size + '・割れた／文脈 ' + kjSplit.size + '・それで替えた片 ' + nKj,
  '割れた物（wareta.tsv）' + wareta.length + '・窓が決めた ' + (wareta.length - left.length) + '・まだ ' + left.length + '／カタカナでない決め ' + bad.length];
fs.writeFileSync(path.join(D, 'awase.md'), '# 紙 1943：二本の突き合わせ（awase.js が書く）\n\n' + sum.map(s => '- ' + s).join('\n') + '\n');
sum.forEach(s => console.log(s)); bad.slice(0, 10).forEach(([n, v]) => console.log('  カタカナでない：' + n + ' ' + v.y));
process.exit(left.length || bad.length ? 1 : 0);
