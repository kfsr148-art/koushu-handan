#!/usr/bin/env node
/* w1979-mimi3/kazoe.js — 紙 1979 の 2：よく出る手の耳打ち（w1868-mimi3/kaeri/ の九枚・3,591 行）と幼児の続き（w1840-mimi2/kaeri/yoji.tsv・514 行）の行を数え、
   声の名（本体の advMimiSegs と同じ切り方：{cut}／{keep} で割った字の片＝advy-<advHash(片)>・句読点だけの片は声なし）が
   voice/advy/ に在るかを見て、声の無い名を使う行を hazusu.tsv に並べる（表から外す行）。作りは w1974-mimi2/kazoe.js と同じ。
   ＊読む行は紙 1943（w1943-yomi/）が声の読みを決めた 4,105 行と同じ。
   ＊行の鍵は 元|人格|方言|場面|番号（元＝m3：w1868-mimi3・m2：w1840-mimi2。番号は元ごとに振ってあるので、元を鍵に入れる）。
   ＊声の在り処：voice/ が手元に在ればそこ、無ければ git ls-tree HEAD（疎の作業場でも数えられるように）。
   使い方  node w1979-mimi3/kazoe.js           … 数を出し、hazusu.tsv を書く
           node w1979-mimi3/kazoe.js --check   … 書いた hazusu.tsv が数え直しと同じか（違えば終了 1） */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const K4 = require(path.join(ROOT, 'w1974-mimi2', 'kazoe.js'));   // advHash・pieces・names は紙 1974 と同じ物を使う
const SRC = [
  { src: 'm3', dir: path.join('w1868-mimi3', 'kaeri'), dials: ['std', 'osaka', 'kyoto', 'hakata', 'miyazaki', 'aomori', 'okinawa', 'bushi', 'yoji'] },
  { src: 'm2', dir: path.join('w1840-mimi2', 'kaeri'), dials: ['yoji'] }   // 紙 1974 が入れなかった幼児の続き
];
function rows() {
  const out = [];
  SRC.forEach(S => S.dials.forEach(d => {
    const L = fs.readFileSync(path.join(ROOT, S.dir, d + '.tsv'), 'utf8').split(/\r?\n/).filter(Boolean), H = L.shift().split('\t');
    L.forEach(l => { const c = l.split('\t'), o = {}; H.forEach((k, i) => { o[k] = c[i] === undefined ? '' : c[i]; }); if (o.dial !== d) throw new Error('方言の欄が違う ' + S.src + ' ' + d + ' ' + l.slice(0, 40)); o.src = S.src; out.push(o); });
  }));
  return out;
}
const rowKey = r => r.src + '|' + r.persona + '|' + r.dial + '|' + r.scene + '|' + r.no;
/* 声は在るが、読みが台本と違う名（tameshi.js yomi と tools/voice-yomi-gate.js の judge() が外した物）。紙 1842 と同じく、使う行を表から外す（字と声は消さない） */
const CHIGAU = new Set(['advy-6ac379c7']);   // 台本 シイクヮーサー ／ 声 シイクワアサア（judge：表の読みと違う）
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
  const keys = new Set(); R.forEach(r => { const k = rowKey(r); if (keys.has(k)) throw new Error('同じ鍵の行が二つ ' + k); keys.add(k); });
  R.forEach(r => {
    const back = r.tmpl.replace(/\{(cut|keep)\}/g, '［*］');
    const tx = r.text.replace(/［[^］]*］/g, '［*］');
    if (back !== tx) throw new Error('tmpl と text が合わない ' + rowKey(r));
    const ms = K4.names(r.tmpl).filter(n => !H.s.has(n));
    ms.forEach(n => { miss.set(n, (miss.get(n) || 0) + 1); });
    const cg = K4.names(r.tmpl).filter(n => CHIGAU.has(n));
    if (ms.length || cg.length) out.push([r.src, r.persona, r.dial, r.scene, r.no, ms.concat(cg.map(n => n + '（読み違い）')).join(' ')]);
  });
  const all = new Set(); R.forEach(r => K4.names(r.tmpl).forEach(n => all.add(n)));
  const txt = 'src\tpersona\tdial\tscene\tno\tnai\n' + out.map(c => c.join('\t')).join('\n') + (out.length ? '\n' : '');
  return { R, H, miss, out, all, txt };
}
module.exports = { rows, rowKey, CHIGAU, names: K4.names, pieces: K4.pieces, advHash: K4.advHash, SRC };
if (require.main === module) {
  const c = count(), hp = path.join(__dirname, 'hazusu.tsv');
  const by = {}; c.R.forEach(r => { const k = r.src + ':' + r.dial; by[k] = (by[k] || 0) + 1; });
  console.log('行 ' + c.R.length + '（' + Object.keys(by).map(k => k + ' ' + by[k]).join('・') + '）／声の名 ' + c.all.size + ' 本／在る ' + (c.all.size - c.miss.size) + '／無い ' + c.miss.size + ' 本' + (c.miss.size ? '（' + [...c.miss.keys()].slice(0, 20).join(' ') + '）' : '') + '／外す行 ' + c.out.length + '／声の在り処 ' + c.H.from + '（' + c.H.s.size + ' 本）');
  if (process.argv.includes('--check')) { const same = fs.existsSync(hp) && fs.readFileSync(hp, 'utf8') === c.txt; console.log(same ? 'hazusu.tsv は数え直しと同じ' : 'hazusu.tsv が数え直しと違う'); process.exit(same ? 0 : 1); }
  fs.writeFileSync(hp, c.txt); console.log('→ w1979-mimi3/hazusu.tsv');
}
