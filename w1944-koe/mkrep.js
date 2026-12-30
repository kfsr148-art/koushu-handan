// 紙 1944：乙（apply526.js＋yoji4.js）を「字→字・数つき」の置き換えの並びに書き出す（雲で同じ乙を組むため）。
// v1665 の土台（LF）に順に当てて数を控え、当てた物が手元の乙（kh・CR を外す）と一字も違わないかを見てから書く。
// 使い方: node mkrep.js <kh> <出し先.json>
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [KH, OUT] = process.argv.slice(2);
const W = 'C:/Users/kokoa/.claude/nidaime-jobs/';
const BASE = '6f58bdd3ed3f8061ef49e3dc5ab0f0fc903fbf15';
const ir = new Set(fs.readFileSync(W + '1770-koe-shitagoshirae/work/out/ireru.txt', 'utf8').split(/\s+/).filter(Boolean));
const r595 = JSON.parse(fs.readFileSync(W + '1770-koe-shitagoshirae/work/out/rows595.json', 'utf8'));
const old = JSON.parse(fs.readFileSync(W + 'w1137-kotoba-ji/work/out/rows.json', 'utf8'));
const v178 = new Set(JSON.parse(fs.readFileSync(W + 'w1137-kotoba-ji/work/out/voiced_ids.json', 'utf8')));
const b7 = new Set(fs.readFileSync(W + 'w1137-2-kotoba-ji/work/back.txt', 'utf8').split(/\s+/).filter(Boolean));
const all = [...r595, ...old.filter(r => v178.has(r.id)), ...old.filter(r => b7.has(r.id))];
const m = new Map(); for (const r of all) if (ir.has(r.id) && !m.has(r.id)) m.set(r.id, r);
const rows = [...m.values()]; if (rows.length !== ir.size) throw new Error('数が合わない');
rows.sort((a, b) => b.src.length - a.src.length);
const CORE = 'advice-tone-core.js', P40 = 'parts/koushu-handan/40-advice-text.js.part';
const FILES = [CORE, P40, 'parts/koushu-handan/70-tone-judge-facts.js.part'];
const txt = {}; for (const f of FILES) txt[f] = execFileSync('git', ['-C', KH, 'show', BASE + ':' + f], { maxBuffer: 1 << 30 }).toString('utf8').replace(/\r\n/g, '\n');
const ops = [];
const rep = (f, src, nw) => { const c = txt[f].split(src).length - 1; if (!c) return 0; txt[f] = txt[f].split(src).join(nw); ops.push({ f, src, new: nw, n: c }); return c; };
for (const r of rows) { rep('parts/koushu-handan/' + r.part + '.js.part', r.src, r.new); rep(CORE, r.src, r.new); }
// yoji4 の 4 個：新しい鍵の直後の値を替える（当てた時の字をそのまま控える）
const hy = fs.readFileSync(W + '1770-koe-shitagoshirae/work/out/hyou.tsv', 'utf8').split('\n');
for (const id of ['J278', 'J740', 'J750', 'J762']) {
  const r = r595.find(x => x.id === id);
  const nv = hy.find(l => l.startsWith(id + '\t')).split('\t')[3].replace(/^yoji の値も要る：/, '').trim();
  const pre = JSON.stringify(r.new) + ':';
  const re = new RegExp(pre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*"((?:[^"\\\\]|\\\\.)*)"', 'g');
  for (const f of [P40, CORE]) { const hits = [...new Set(txt[f].match(re) || [])]; for (const h of hits) rep(f, h, pre + JSON.stringify(nv)); }
}
let bad = 0;
for (const f of FILES) { const n = fs.readFileSync(path.join(KH, f), 'utf8').replace(/\r\n/g, '\n'); const same = n === txt[f]; console.log(f, same ? '手元の乙と同じ' : '違う'); if (!same) bad++; }
console.log('置き換え', ops.length, '個・数の和', ops.reduce((a, o) => a + o.n, 0));
if (bad) { process.exitCode = 1; return; }
fs.writeFileSync(OUT, JSON.stringify({ base: BASE, ops }));
console.log('書いた', OUT, fs.statSync(OUT).size, 'バイト');
