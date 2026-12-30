#!/usr/bin/env node
/* w1974-mimi2/daichou-ireru.js — 紙 1974 の 3：表に入れた続きの行（kaeri の標準と七方言から hazusu.tsv の行を外した物）の声の名を、
   声の台帳 voice-advice-dial.json（名→字）と voice-advice-dial.txt（名.wav.wav<TAB>読み・読みは w1870-yomi/daihon.txt の行）へ足す（w1825-mimi/daichou-ireru.js と同じ形）。
   この後に node pack-site.js --make-manifest で voice-used.txt を作り直す。
   ＊声が一本でも無い・同じ名で字が違う時は何も書かずに終了 1。もう在る名は足さない。
   使い方  node w1974-mimi2/daichou-ireru.js [--dry] */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const K = require('./kazoe.js'), H = require(path.join(ROOT, 'w1832-mimi', 'hyou.js'));
const voiced = p => /[^\s、。！？「」『』（）…・ー,.!?]/.test(p);
const add = {};
let clashIn = 0;
H.zoku.forEach(r => K.pieces(r.tmpl).filter(voiced).forEach(p => { const n = 'advy-' + K.advHash(p); if (add[n] !== undefined && add[n] !== p) clashIn++; add[n] = p; }));
if (clashIn) { console.log('続きの中で同じ名に二つの字 ' + clashIn + '・書かない'); process.exit(1); }
const nm = Object.keys(add);
/* 在るか：kazoe.js の hazusu.tsv が外した行のほかは在る（kazoe.js --check が通ること） */
const cp = require('child_process'), chk = cp.spawnSync(process.execPath, [path.join(__dirname, 'kazoe.js'), '--check'], { encoding: 'utf8', timeout: 25000 });
if (chk.status !== 0) { console.log('kazoe.js --check が通らない：' + (chk.stdout || '') + (chk.stderr || '')); process.exit(1); }
const daihon = new Map();
fs.readFileSync(path.join(ROOT, 'w1870-yomi', 'daihon.txt'), 'utf8').split(/\r?\n/).forEach(l => { if (!l || l[0] === '#') return; const c = l.split('\t'); daihon.set(c[0].replace(/[.]wav[.]wav$/, ''), l); });
const jp = path.join(ROOT, 'voice-advice-dial.json'), d = JSON.parse(fs.readFileSync(jp, 'utf8'));
let jn = 0, clash = 0; nm.forEach(k => { if (d[k] === undefined) jn++; else if (d[k] !== add[k]) clash++; });
if (clash) { console.log('同じ名で字が違う ' + clash + ' 本・書かない'); process.exit(1); }
const tp = path.join(ROOT, 'voice-advice-dial.txt'), t = fs.readFileSync(tp, 'utf8'), have = new Set(t.split(/\r?\n/).map(l => l.split('\t')[0].replace(/[.]wav[.]wav$/, '')));
const lines = [], noYomi = [];
nm.slice().sort().forEach(n => { if (have.has(n)) return; if (daihon.has(n)) lines.push(daihon.get(n)); else noYomi.push(n); });
console.log('続きの声の名 ' + nm.length + ' 本／json に足す ' + jn + '／txt に足す ' + lines.length + '／txt に無く台本にも無い（前からの声で読みの行が別の所）' + noYomi.length);
if (process.argv.includes('--dry')) process.exit(0);
Object.assign(d, add); const o = {}; Object.keys(d).sort().forEach(k => { o[k] = d[k]; });
fs.writeFileSync(jp, JSON.stringify(o));
fs.writeFileSync(tp, t.replace(/\r?\n?$/, '\n') + (lines.length ? lines.join('\n') + '\n' : ''));
console.log('voice-advice-dial.json に ' + jn + ' 本・voice-advice-dial.txt に ' + lines.length + ' 行を足した');
