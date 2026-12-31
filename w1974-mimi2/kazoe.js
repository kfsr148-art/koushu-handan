#!/usr/bin/env node
/* w1974-mimi2/kazoe.js — 紙 1974 の 1：耳打ちの続き（w1840-mimi2/kaeri/ の標準と七方言・幼児の yoji は入れない）の行を数え、
   声の名（本体の advMimiSegs と同じ切り方：{cut}／{keep} で割った字の片＝advy-<advHash(片)>・句読点だけの片は声なし）が
   voice/advy/ に在るかを見て、声の無い名を使う行を hazusu.tsv に並べる（表から外す行）。
   ＊声の在り処：voice/ が手元に在ればそこ、無ければ git ls-tree HEAD（疎の作業場でも数えられるように）。
   使い方  node w1974-mimi2/kazoe.js           … 数を出し、hazusu.tsv を書く
           node w1974-mimi2/kazoe.js --check   … 書いた hazusu.tsv が数え直しと同じか（違えば終了 1） */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const DIALS = ['std', 'osaka', 'kyoto', 'hakata', 'miyazaki', 'aomori', 'okinawa', 'bushi'];   // 幼児（yoji）は紙 1974 では入れない
function advHash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('00000000' + h.toString(16)).slice(-8); }   // 本体 40 の advHash と同じ
const voiced = p => /[^\s、。！？「」『』（）…・ー,.!?]/.test(p);   // 本体 advMimiSegs と同じ
function pieces(tmpl) { return tmpl.split(/(\{(?:cut|keep)\})/).filter(Boolean).filter(p => !/^\{(cut|keep)\}$/.test(p)); }
function names(tmpl) { return pieces(tmpl).filter(voiced).map(p => 'advy-' + advHash(p)); }
function rows() {
  const out = [];
  DIALS.forEach(d => {
    const L = fs.readFileSync(path.join(ROOT, 'w1840-mimi2', 'kaeri', d + '.tsv'), 'utf8').split(/\r?\n/).filter(Boolean), H = L.shift().split('\t');
    L.forEach(l => { const c = l.split('\t'), o = {}; H.forEach((k, i) => { o[k] = c[i] === undefined ? '' : c[i]; }); if (o.dial !== d) throw new Error('方言の欄が違う ' + d + ' ' + l.slice(0, 40)); out.push(o); });
  });
  return out;
}
const rowKey = r => r.persona + '|' + r.dial + '|' + r.scene + '|' + r.no;
function have() {
  const vd = path.join(ROOT, 'voice', 'advy');
  const s = new Set();
  if (fs.existsSync(vd)) { fs.readdirSync(vd).forEach(sub => { const p = path.join(vd, sub); if (fs.statSync(p).isDirectory()) fs.readdirSync(p).forEach(f => { if (/[.]m4a$/.test(f)) s.add(f.replace(/[.]m4a$/, '')); }); }); return { s, from: 'voice/advy' }; }
  const r = cp.spawnSync('git', ['-C', ROOT, 'ls-tree', '-r', '--name-only', 'HEAD', 'voice/advy'], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 20000 });
  if (r.status !== 0) throw new Error('git ls-tree が落ちた ' + (r.stderr || r.error));
  r.stdout.split(/\r?\n/).forEach(f => { const m = /([^/]+)[.]m4a$/.exec(f); if (m) s.add(m[1]); });
  return { s, from: 'git ls-tree HEAD voice/advy' };
}
function count() {
  const R = rows(), H = have(), miss = new Map(), out = [];
  R.forEach(r => {
    const back = r.tmpl.replace(/\{(cut|keep)\}/g, '［' + '*' + '］');
    const tx = r.text.replace(/［[^］]*］/g, '［*］');
    if (back !== tx) throw new Error('tmpl と text が合わない ' + rowKey(r));
    const ms = names(r.tmpl).filter(n => !H.s.has(n));
    ms.forEach(n => { miss.set(n, (miss.get(n) || 0) + 1); });
    if (ms.length) out.push([r.persona, r.dial, r.scene, r.no, ms.join(' ')]);
  });
  const all = new Set(); R.forEach(r => names(r.tmpl).forEach(n => all.add(n)));
  const txt = 'persona\tdial\tscene\tno\tnai\n' + out.map(c => c.join('\t')).join('\n') + (out.length ? '\n' : '');
  return { R, H, miss, out, all, txt };
}
module.exports = { rows, names, pieces, advHash, rowKey, DIALS };
if (require.main === module) {
  const c = count(), hp = path.join(__dirname, 'hazusu.tsv');
  console.log('行 ' + c.R.length + '（' + DIALS.join('・') + '）／声の名 ' + c.all.size + ' 本／在る ' + (c.all.size - c.miss.size) + '／無い ' + c.miss.size + ' 本（' + [...c.miss.keys()].join(' ') + '）／外す行 ' + c.out.length + '／声の在り処 ' + c.H.from + '（' + c.H.s.size + ' 本）');
  if (process.argv.includes('--check')) { const same = fs.existsSync(hp) && fs.readFileSync(hp, 'utf8') === c.txt; console.log(same ? 'hazusu.tsv は数え直しと同じ' : 'hazusu.tsv が数え直しと違う'); process.exit(same ? 0 : 1); }
  fs.writeFileSync(hp, c.txt); console.log('→ w1974-mimi2/hazusu.tsv');
}
