// 紙 1944：声の倉（koushu-voice）の公開の荷の見込み。origin/main の voice-used.txt に在る声の大きさの和（今）と、
// 耳打ちの続き（voice-plan/dial.txt に名が在り、voice-used.txt にまだ無い名）と、甲の名簿（meibo.tsv）の見込みを足す。
// 使い方: node ookisa.js <wt>
'use strict';
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const WT = process.argv[2];
const g = a => execFileSync('git', ['-C', WT, ...a], { maxBuffer: 1 << 30 }).toString('utf8');
const sz = new Map(); g(['ls-tree', '-r', '-l', 'origin/main', 'voice/']).split('\n').filter(Boolean).forEach(l => { const m = l.match(/^\S+ \S+ \S+\s+(\d+)\t(.*)$/); if (m) sz.set(m[2].replace(/^.*\//, ''), +m[1]); });
const used = g(['show', 'origin/main:voice-used.txt']).split(/\r?\n/).map(s => s.trim()).filter(s => s && s[0] !== '#');
const usedS = new Set(used);
let b = 0, n = 0, lack = 0; used.forEach(f => { if (sz.has(f)) { b += sz.get(f); n++; } else lack++; });
const advy = [...sz.entries()].filter(([f]) => /^advy-/.test(f)); const avg = advy.reduce((a, [, s]) => a + s, 0) / advy.length;
// 声の在る名で、台帳に無い物（耳打ちの続きなど、まだ公開に入っていない声）
let nb = 0, nn = 0; for (const [f, s] of sz) if (/^advy-/.test(f) && !usedS.has(f)) { nb += s; nn++; }
const plan = g(['show', 'origin/main:voice-plan/dial.txt']).split(/\r?\n/).filter(Boolean).map(l => l.split('\t')[0].replace(/\.wav\.wav$/, '.m4a'));
const arc = new Set(g(['show', 'origin/main:voice-archived.txt']).split(/\r?\n/).map(s => s.trim()).filter(Boolean));
const planNo = [...new Set(plan)].filter(f => !sz.has(f) && !usedS.has(f) && !arc.has(f));
const mei = fs.readFileSync(path.join(__dirname, 'meibo.tsv'), 'utf8').split('\n').filter(Boolean).map(l => l.split('\t'));
const chars = mei.reduce((a, c) => a + c[3].length, 0);
const MB = x => (x / 1048576).toFixed(1);
console.log('台帳の声', used.length, '本・木に在る', n, '本', MB(b), 'MB・木に無い', lack);
console.log('木に在って台帳に無い advy', nn, '本', MB(nb), 'MB（耳打ちの続きなど・入れれば足される）');
console.log('台本に在って声の無い名（保管の外）', planNo.length, '本・advy の平均', (avg / 1024).toFixed(1), 'KB で', MB(planNo.length * avg), 'MB');
console.log('甲', mei.length, '本・', chars, '字：平均で', MB(mei.length * avg), 'MB／一字 579B で', MB(chars * 579), 'MB');
const all = b + nb + planNo.length * avg + Math.max(mei.length * avg, chars * 579) + 16.6 * 1048576;
console.log('全部入れた見込み（ほかの物 16.6MB を足す）', MB(all), 'MB／上限 1024MB');
