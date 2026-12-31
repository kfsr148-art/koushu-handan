#!/usr/bin/env node
/* erabi.js — 紙 1943（w1870-yomi/erabi.js の写し。読む表を紙 1868 の九枚と紙 1840 の幼児に・漢字の語は紙 1870 で二本が見た語（w1870-yomi/kanji.tsv）を除く）。元の説明：紙 1870：下請けに選ばせる表を作る（yomi.js --write の後に回す）。
   erabi.tsv：三つの読みが食い違う片（chigai.tsv）と、紙 1853 の直しの語が出るのに直した読みが入っていない片（naoshi.tsv の いいえ）を一つの表に。
              名・方言・字・書いた者の読み（A）・別の道具の読み（B）・紙 1853 の直し・行の字（頭の一つ）
   kanji.tsv：新しく作る片で、書いた者の kana の欄に漢字が残り別の道具が読んだ語（字/読み）の一覧。数・例の片（三つまで）
   使い方：node w1870-yomi/erabi.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), D = __dirname;
const tsv = f => { const L = fs.readFileSync(path.join(D, f), 'utf8').split(/\r?\n/).filter(Boolean); const h = L.shift().split('\t'); return L.map(l => { const c = l.split('\t'), o = {}; h.forEach((k, i) => { o[k] = c[i] || ''; }); return o; }); };
const KANJI = /[\u3400-\u9fff々〆ヶ]/;
const rowText = new Map();
[['m3', 'w1868-mimi3/kaeri/', 'std,osaka,kyoto,hakata,miyazaki,aomori,okinawa,bushi,yoji'], ['m2', 'w1840-mimi2/kaeri/', 'yoji']].forEach(([tag, dir, ds]) => ds.split(',').forEach(d => {
  const L = fs.readFileSync(path.join(ROOT, dir + d + '.tsv'), 'utf8').split(/\r?\n/).filter(Boolean); const h = L.shift().split('\t');
  L.forEach(l => { const c = l.split('\t'), o = {}; h.forEach((k, i) => { o[k] = c[i]; }); rowText.set(tag + '-' + o.dial + '-' + o.scene + '-' + o.persona + '-' + o.no, o.persona + '：' + o.text); });
}));
const kata = new Map(tsv('kata.tsv').map(r => [r['名'], r]));
const nao = new Map(); tsv('naoshi.tsv').forEach(r => { if (r['入っているか'] !== 'いいえ') return; const n = r['続きの片の名']; if (!nao.has(n)) nao.set(n, new Set()); nao.get(n).add(r['字'] + '→' + r['直した読み']); });
const ch = new Map(tsv('chigai.tsv').map(r => [r['名'], r]));
const names = [...new Set([...ch.keys(), ...nao.keys()])].sort();
const out = ['名\t方言\t字\t書いた者の読み（kana の欄）\tA 書いた者の読み（カタカナ）\tB 別の道具の読み\t紙1853の直し\t行の字']; let i = 0;
names.forEach(n => {
  const k = kata.get(n), c = ch.get(n), rid = (c ? c['使う行（頭の三つ）'] : '').split(',')[0] || '';
  const firstRow = rid || [...rowText.keys()].find(id => rowText.get(id).includes(k['字'])) || '';
  out.push([n, k['方言'], k['字'], k['書いた者の読み'], c ? c['書いた者の読み（カタカナ）'] : k['決めた読み'], k['別の道具の読み'], nao.has(n) ? [...nao.get(n)].join('・') : '', rowText.get(firstRow) || ''].join('\t'));
  i++;
});
fs.writeFileSync(path.join(D, 'erabi.tsv'), out.join('\n') + '\n');
/* 漢字の語の一覧 */
const kj = new Map();
kata.forEach((r, n) => { if (r['在る'] !== '新') return; r['別の道具の切れ'].split('|').forEach(p => { const j = p.lastIndexOf('/'), s = p.slice(0, j), y = p.slice(j + 1); if (!KANJI.test(s)) return; const key = s + '\t' + y; if (!kj.has(key)) kj.set(key, { n: 0, ex: [] }); const e = kj.get(key); e.n++; if (e.ex.length < 3) e.ex.push(n + '＝' + r['字']); }); });
const seen1870 = new Set(fs.readFileSync(path.join(ROOT, 'w1870-yomi', 'kanji.tsv'), 'utf8').split(/\r?\n/).slice(1).filter(Boolean).map(l => l.split('\t').slice(0, 2).join('\t')));
const kl = [...kj.entries()].filter(([k]) => !seen1870.has(k)).sort((a, b) => b[1].n - a[1].n || (a[0] < b[0] ? -1 : 1));
fs.writeFileSync(path.join(D, 'kanji.tsv'), '字\t読み（別の道具）\t数\t例の片\n' + kl.map(([k, e]) => k + '\t' + e.n + '\t' + e.ex.join('／')).join('\n') + '\n');
console.log('erabi.tsv ' + i + ' 片（食い違い ' + ch.size + '・直しの抜け ' + nao.size + '）／kanji.tsv ' + kl.length + ' 語（紙 1870 で見た語 ' + [...kj.keys()].filter(k => seen1870.has(k)).length + ' を除いた）');
