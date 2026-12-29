#!/usr/bin/env node
/* w1825-mimi/tameshi-mi.js — 紙 1825 の 4：先に作った 20 本（tameshi20.tsv）が、今の「書いた文」の前半（w492 の切れ端で文の途中で終わる物）と同じ作り方かを見る
   見る物（手元に ffmpeg が無いので、雲が残した物で見る）：
     a. 声が在る（voice/ の道）・大きさ
     b. 声に渡した読み（reports/voice-kana.tsv の 2 欄目）が say(片) そのまま（句点を足していない）＝ w492 の前半と同じ渡し方
     c. VOICEVOX のカナ（3 欄目）の終わり方：問いの「？」が付いていない・最後の区切りの形（w492 の前半と並べる）
     d. 一字あたりの大きさ（w492 の前半と並べる・極端に短い＝途中で切れた声は無いか） */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), VR = require(path.join(ROOT, 'pack-site.js')).voiceRel;
const kana = new Map(fs.readFileSync(path.join(ROOT, 'reports', 'voice-kana.tsv'), 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => { const c = l.split('\t'); return [c[0].replace(/[.]wav[.]wav$/, ''), c]; }));
const t20 = fs.readFileSync(path.join(__dirname, 'tameshi20.tsv'), 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => l.split('\t'));
const sz = n => { const p = VR(n + '.m4a'); return fs.existsSync(p) ? fs.statSync(p).size : 0; };
const endOf = k => (k || '').replace(/'/g, '').slice(-3);
let have = 0, sameSay = 0, q = 0; const per = [];
const out = ['| 名 | 字 | 在る | 大きさ | 読みが say() のまま | カナの終わり |', '|---|---|---|---:|---|---|'];
t20.forEach(([n, say, text]) => { const s = sz(n), k = kana.get(n); if (s) { have++; per.push(s / text.length); } if (k && k[1] === say) { sameSay++; } if (k && /？/.test(k[2])) { q++; } out.push('| ' + n + ' | ' + text + ' | ' + (s ? '在る' : '無い') + ' | ' + s + ' | ' + (k ? (k[1] === say ? 'そう' : '違う') : 'カナ無し') + ' | ' + (k ? endOf(k[2]) : '') + ' |'); });
const w = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-plan', 'w492-add.json'), 'utf8'));
const wp = Object.keys(w).filter(n => !/[。！？!?]$/.test(w[n]) && w[n].length <= 40);
let wq = 0, wn = 0; const wper = [];
wp.forEach(n => { const k = kana.get(n), s = sz(n); if (k) { wn++; if (/？/.test(k[2])) { wq++; } } if (s) { wper.push(s / w[n].length); } });
const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? Math.round(b[b.length >> 1]) : 0; };
const mn = a => a.length ? Math.round(Math.min.apply(null, a)) : 0;
const sum = ['20 本：在る ' + have + '／読みが say() のまま ' + sameSay + '／カナに「？」 ' + q + '／一字あたりの大きさ 中 ' + med(per) + ' B・最小 ' + mn(per) + ' B',
  'w492 の前半（文の途中で終わる 40 字以下 ' + wp.length + ' 本・カナの在る ' + wn + '）：カナに「？」 ' + wq + '／一字あたり 中 ' + med(wper) + ' B・最小 ' + mn(wper) + ' B'];
console.log(sum.join('\n'));
if (process.argv.includes('--md')) { fs.writeFileSync(path.join(__dirname, 'tameshi20.md'), '# 先に作った 20 本の見（紙 1825 の 4・tameshi-mi.js）\n\n' + sum.map(s => '- ' + s).join('\n') + '\n\n' + out.join('\n') + '\n'); console.log('→ w1825-mimi/tameshi20.md'); }
process.exit(have === t20.length && sameSay === t20.length && q === 0 ? 0 : 1);
