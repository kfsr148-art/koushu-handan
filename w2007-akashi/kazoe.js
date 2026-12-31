#!/usr/bin/env node
// w2007-akashi/kazoe.js（紙 2007 する事 1・4）
// 今日までの返り（koushu-state の origin/nidaime の kekka/）のうち、終わりが MARK: TOCHUU の物を読み、
// 五つの欄がいくつ書けていたかを数える。--label <tsv> を渡すと、人が読んだ印と akashi.js の見分けを比べ、
// 間違って止めた数（全部在るのに書き足させた）・見逃した数（欠けているのに通した）を出す。読むだけ。中身は出さない。
//   node kazoe.js <koushu-state の道> [--label label.tsv] [--hyou]
'use strict';
const cp = require('child_process'), fs = require('fs');
const { yomu, kiru, RAN } = require('./akashi.js');

const a = process.argv.slice(2), o = {}, p = [];
for (let i = 0; i < a.length; i++) { if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true; else p.push(a[i]); }
const repo = p[0];
if (!repo) { console.error('使い方：node kazoe.js <koushu-state> [--label tsv] [--hyou]'); process.exit(2); }
const t0 = Date.now();
const git = (args, input) => cp.execFileSync('git', ['-C', repo, ...args], { input, maxBuffer: 1 << 28, timeout: 25000 }).toString('utf8');
const sha = git(['rev-parse', '--short', 'origin/nidaime']).trim();
const na = git(['ls-tree', '--name-only', 'origin/nidaime', 'kekka/']).split('\n').filter(x => /\.md$/.test(x));
// 一度の cat-file --batch で全部を読む
const out = cp.execFileSync('git', ['-C', repo, 'cat-file', '--batch'], { input: na.map(n => 'origin/nidaime:' + n).join('\n') + '\n', maxBuffer: 1 << 28, timeout: 25000 });
const hon = {}; let at = 0;
for (const n of na) {
  const nl = out.indexOf(10, at); const head = out.slice(at, nl).toString(); const size = Number(head.split(' ')[2]);
  hon[n] = out.slice(nl + 1, nl + 1 + size).toString('utf8'); at = nl + 1 + size + 1;
}
const mark = s => { const m = s.trimEnd().split('\n').reverse().find(g => /^MARK:/.test(g.trim())); return m ? m.trim().slice(5).trim() : ''; };
const tochuu = na.filter(n => mark(hon[n]) === 'TOCHUU');

const hist = [0, 0, 0, 0, 0, 0], per = Object.fromEntries(RAN.map(k => [k, 0]));
let kotowari = 0, kaki = 0, kakiKoto = 0, kata = 0;
const gyo = [];
for (const n of tochuu) {
  const y = yomu(hon[n]); const r = kiru(hon[n], 0);
  const c = RAN.filter(k => y.ran[k]).length; hist[c]++;
  for (const k of RAN) if (y.ran[k]) per[k]++;
  if (y.kata) kata++;
  if (y.kotowari) kotowari++;
  if (r.kotae === 'kakitashi') { kaki++; if (y.kotowari) kakiKoto++; }
  gyo.push([n, c, RAN.map(k => y.ran[k] ? 1 : 0).join(''), y.kotowari ? 1 : 0, r.kotae, r.kake.join(',')].join('\t'));
}
console.log(`元：${repo} の origin/nidaime ${sha}・kekka ${na.length} 件・終わりが TOCHUU ${tochuu.length} 件・決まった形 ${kata} 件`);
console.log('五つの欄の在った数（件）：' + hist.map((v, i) => `${i}欄 ${v}`).join('・'));
console.log('欄ごと（件）：' + RAN.map(k => `${k} ${per[k]}`).join('・'));
console.log(`断られた止まり：${kotowari} 件／初めの見で書き足しになる：${kaki} 件（うち断られた止まり ${kakiKoto}）`);
if (o.hyou) console.log('path\t欄数\t何字道次足\t断り\t答え\t欠け\n' + gyo.join('\n'));

if (o.label) {
  const L = fs.readFileSync(o.label, 'utf8').replace(/\r/g, '').split('\n').filter(Boolean);
  const h = L.shift().split('\t');
  let n = 0, ayamari = 0, minogashi = 0, au = 0; const ranGo = Object.fromEntries(RAN.map(k => [k, { ari_nashi: 0, nashi_ari: 0 }]));
  const zure = [];
  for (const l of L) {
    const v = Object.fromEntries(l.split('\t').map((x, i) => [h[i], x]));
    if (v.mark !== 'TOCHUU' || !hon[v.path]) continue;
    n++;
    const y = yomu(hon[v.path]); const r = kiru(hon[v.path], 0);
    const kot = v.kotowari === '1';
    const iru = kot ? ['nani', 'ji'] : RAN;   // 断られた止まりは、何と出た字（と誰の許し）だけを求める
    const hitoKake = iru.filter(k => v[k] !== '1');
    for (const k of RAN) { if (v[k] === '1' && !y.ran[k]) ranGo[k].ari_nashi++; if (v[k] !== '1' && y.ran[k]) ranGo[k].nashi_ari++; }
    if (!hitoKake.length && r.kotae === 'kakitashi') { ayamari++; zure.push(`${v.path}：間違って止めた（欠けと見た：${r.kake.join(',')}）`); }
    else if (hitoKake.length && r.kotae !== 'kakitashi') { minogashi++; zure.push(`${v.path}：見逃した（人の読みで欠け：${hitoKake.join(',')}）`); }
    else au++;
  }
  console.log(`人の読みと比べた：${n} 件・合った ${au}・間違って止めた ${ayamari}・見逃した ${minogashi}`);
  console.log('欄ごとのずれ（人は在り・見分けは無し／人は無し・見分けは在り）：' + RAN.map(k => `${k} ${ranGo[k].ari_nashi}/${ranGo[k].nashi_ari}`).join('・'));
  for (const z of zure) console.log('  ' + z);
}
console.log(`掛かった秒：${((Date.now() - t0) / 1000).toFixed(2)}`);
