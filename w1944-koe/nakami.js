// 紙 1944：origin/main の木で、台本（voice-advice-dial.json・voice-plan/dial.txt・redo.txt）の名のうち、voice/ に声の無い名を数える。
// 使い方: node nakami.js <作業場> [<rev>]
'use strict';
const { execFileSync } = require('child_process'), fs = require('fs');
const [WT, REV = 'origin/main'] = process.argv.slice(2);
const g = a => execFileSync('git', ['-C', WT, ...a], { maxBuffer: 1 << 30 }).toString('utf8');
const tree = g(['ls-tree', '-r', '--name-only', REV, 'voice/']).split('\n').filter(Boolean);
const have = new Set(tree.map(f => f.replace(/^.*\//, '').replace(/\.(m4a|wav\.wav)$/, '')));
const dj = JSON.parse(g(['show', REV + ':voice-advice-dial.json']));
const plan = g(['show', REV + ':voice-plan/dial.txt']).split(/\r?\n/).filter(Boolean).map(l => l.split('\t')[0].replace(/\.wav\.wav$/, ''));
const arc = new Set(g(['show', REV + ':voice-archived.txt']).split(/\r?\n/).map(s => s.trim().replace(/\.m4a$/, '')).filter(Boolean));
const planS = new Set(plan);
const jMiss = Object.keys(dj).filter(n => !have.has(n) && !arc.has(n));
const pMiss = [...planS].filter(n => !have.has(n) && !arc.has(n));
console.log('声のファイル', tree.length, '台本 json の名', Object.keys(dj).length, 'json で声の無い名', jMiss.length, 'うち dial.txt に在る', jMiss.filter(n => planS.has(n)).length, 'うち archived', jMiss.filter(n => arc.has(n)).length);
console.log('json で声の無い名', jMiss.join(' '));
console.log('dial.txt の名', planS.size, '声の無い名', pMiss.length);
if (pMiss.length <= 40) console.log(pMiss.join(' '));
