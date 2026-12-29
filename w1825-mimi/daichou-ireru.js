#!/usr/bin/env node
/* w1825-mimi/daichou-ireru.js — 紙 1825 の 5：耳打ちの声が全部そろった後に、声の台帳へ足す（w492 の「旗を上げる手順」の 1 と同じ形）
   ＊voice-plan/w1825-add.json（名→字）を voice-advice-dial.json に混ぜ、voice-plan/w1825-add.txt の行を voice-advice-dial.txt に足す（もう在る名は足さない）。
     この後に node pack-site.js --make-manifest で voice-used.txt を作り直すと、check.js の声の段（318〜344）が耳打ちの声も見る。
   ＊声が一本でも無い時は何も書かずに終了 1（声が揃う前に足すと check.js ④ が落ちる）。
   ＊voice-advice-dial.js を回し直す（generate）と、w492 と同じく混ぜた名が json から消える。回し直した時はこれをもう一度当てる。 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), VR = require(path.join(ROOT, 'pack-site.js')).voiceRel;
const add = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-plan', 'w1825-add.json'), 'utf8'));
const miss = Object.keys(add).filter(n => !fs.existsSync(path.join(ROOT, VR(n + '.m4a'))));
console.log('耳打ちの声 ' + Object.keys(add).length + ' 本／無い ' + miss.length + ' 本');
if (miss.length) { console.log('例 ' + miss.slice(0, 5).join(' ')); process.exit(1); }
const jp = path.join(ROOT, 'voice-advice-dial.json'), d = JSON.parse(fs.readFileSync(jp, 'utf8'));
let jn = 0, clash = 0; Object.keys(add).forEach(k => { if (d[k] === undefined) { jn++; } else if (d[k] !== add[k]) { clash++; } });
if (clash) { console.log('同じ名で字が違う ' + clash + ' 本・書かない'); process.exit(1); }
Object.assign(d, add); const o = {}; Object.keys(d).sort().forEach(k => { o[k] = d[k]; });
const tp = path.join(ROOT, 'voice-advice-dial.txt'), t = fs.readFileSync(tp, 'utf8'), have = new Set(t.split(/\r?\n/).map(l => l.split('\t')[0]));
const lines = fs.readFileSync(path.join(ROOT, 'voice-plan', 'w1825-add.txt'), 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#' && !have.has(l.split('\t')[0]));
if (process.argv.includes('--dry')) { console.log('json に足す ' + jn + '／txt に足す ' + lines.length + '（書かない）'); process.exit(0); }
fs.writeFileSync(jp, JSON.stringify(o));
fs.writeFileSync(tp, t.replace(/\r?\n?$/, '\n') + (lines.length ? lines.join('\n') + '\n' : ''));
console.log('voice-advice-dial.json に ' + jn + ' 本・voice-advice-dial.txt に ' + lines.length + ' 行を足した');
