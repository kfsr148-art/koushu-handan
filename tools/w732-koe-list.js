#!/usr/bin/env node
/* w732-koe-list.js — 枠 732 の 4（#43・#46・枠 477 の四）：書いた文（ADV_W477）と測った数の一文（ADV_W706_NUM）の声のうち、無い名を静かに数える。読むだけ。
   使い方： node tools/w732-koe-list.js [本体の html]      （リポジトリ直下で。数秒。既定は koushu-handan.html。W706_HTML でも替えられる）
   切り方は本体の advWSegs と同じ：文を {n}{m}{turn}{cut}{yomi}{lab}{lab2}{keep} で切り、句読点だけの切れ端は声なし、ほかの切れ端は advy-<advHash(字)>。
     入れ物の値の声（advn-・advt-・advd-and・color-）は今ある物なので数えない。num- の行は本体と同じく ADV_W477 へ足してから数える。
   「声が在る」＝ tools/voice-path.js の voiceExists（voice/ の下か直下）に .m4a か .wav.wav がある、か reports/voice-m4a-out に .m4a がある。
   出す物：
     reports/w732-koe-add.json  … 声の無い名→字（tools/w549-plan.js にそのまま渡せる形。雲の w549-reach-all.json の書いた文の分と同じ名になる見込み）
     reports/w732-koe-old.json  … reports/w732-naoshi.tsv の「今の文」（v1640 の字）だけが使っていた名で、今の表のどこにも出ない名→字（要らなくなる古い声）
     標準出力：本数・字の数・MB の見込み（今ある advy の .m4a の 1 字あたりの大きさで掛ける）。 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const html = fs.readFileSync(process.argv.slice(2).find(x => !/^--/.test(x)) || process.env.W706_HTML || path.join(ROOT, 'koushu-handan.html'), 'utf8');
function loadConst(name) { const i = html.indexOf('const ' + name + ' = '); if (i < 0) throw new Error(name + ' が見つからない'); const e = html.indexOf('\n', i); return Function('return ' + html.slice(i + ('const ' + name + ' = ').length, e).replace(/;\s*$/, ''))(); }
function advHash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('00000000' + h.toString(16)).slice(-8); }
const SLOT = /(\{(?:n|m|turn|cut|yomi|lab|lab2|keep)\})/;
const pieces = t => String(t).split(SLOT).filter(p => p && !/^\{[a-z0-9]+\}$/.test(p) && /[^\s、。！？「」『』（）…・ー,.!?]/.test(p));
const VP = require('./voice-path.js');
const outDir = path.join(ROOT, 'reports', 'voice-m4a-out');
const have = n => VP.voiceExists(ROOT, n + '.m4a') || VP.voiceExists(ROOT, n + '.wav.wav') || fs.existsSync(path.join(outDir, n + '.m4a'));
const W = loadConst('ADV_W477'), N = loadConst('ADV_W706_NUM');
Object.keys(N).forEach(d => { const tb = W[d]; if (!tb) return; Object.keys(N[d]).forEach(t => { if (!tb[t]) return; Object.keys(N[d][t]).forEach(sc => (N[d][t][sc] || []).forEach((x, i) => { if (x) tb[t]['num-' + sc + '-' + i] = [x]; })); }); });
const used = {}; let texts = 0;   // 名 → 字（今の表が呼ぶ名）
Object.keys(W).forEach(d => Object.keys(W[d]).forEach(p => Object.keys(W[d][p]).forEach(s => (W[d][p][s] || []).forEach(t => { if (!t) return; texts++; pieces(t).forEach(x => { used['advy-' + advHash(x)] = x; }); }))));
const add = {}; Object.keys(used).sort().forEach(n => { if (!have(n)) add[n] = used[n]; });
/* 要らなくなる古い声：直し案の「今の文」（直す前の字）の切れ端の名で、今の表に出ない物 */
const old = {}; const nt = path.join(ROOT, 'reports', 'w732-naoshi.tsv');
if (fs.existsSync(nt)) fs.readFileSync(nt, 'utf8').split(/\r?\n/).slice(1).filter(Boolean).forEach(l => { const c = l.split('\t'); pieces(c[4]).forEach(x => { const n = 'advy-' + advHash(x); if (!used[n]) old[n] = x; }); });
const oldHave = Object.keys(old).filter(have);
/* 大きさの見当：今ある advy の .m4a（voice/advy）の 1 字あたり。字は voice-advice-dial.json から引く */
let dial = {}; try { dial = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-advice-dial.json'), 'utf8')); } catch (e) { /* 無ければ平均だけ */ }
let sb = 0, sc = 0, nb = 0, nn = 0;
try { fs.readdirSync(path.join(ROOT, 'voice', 'advy')).forEach(x => { const dd = path.join(ROOT, 'voice', 'advy', x); if (!fs.statSync(dd).isDirectory()) return; fs.readdirSync(dd).filter(f => /\.m4a$/.test(f)).forEach(f => { const b = fs.statSync(path.join(dd, f)).size; nb += b; nn++; const t = dial[f.slice(0, -4)]; if (t) { sb += b; sc += t.length; } }); }); } catch (e) { /* 無ければ飛ばす */ }
const perChar = sc ? sb / sc : 0, perFile = nn ? nb / nn : 0;
const chars = n => Object.keys(n).reduce((a, k) => a + n[k].length, 0);
const mb = b => (b / 1048576).toFixed(1) + 'MB';
fs.writeFileSync(path.join(ROOT, 'reports', 'w732-koe-add.json'), JSON.stringify(add));
fs.writeFileSync(path.join(ROOT, 'reports', 'w732-koe-old.json'), JSON.stringify(old));
console.log('見た文 ' + texts + '（ADV_W477＋num- の行）・呼ぶ名 ' + Object.keys(used).length);
console.log('声の無い名 ' + Object.keys(add).length + ' 本・' + chars(add) + ' 字 → 見当 ' + mb(chars(add) * perChar) + '（1字 ' + (perChar / 1024).toFixed(2) + 'KB）／' + mb(Object.keys(add).length * perFile) + '（1本 ' + (perFile / 1024).toFixed(1) + 'KB）');
const sizeOf = n => { for (const f of [n + '.m4a', n + '.wav.wav']) { for (const p of [VP.voicePath(f), f]) { if (p && fs.existsSync(path.join(ROOT, p))) return fs.statSync(path.join(ROOT, p)).size; } } return 0; };
console.log('要らなくなる古い名 ' + Object.keys(old).length + ' 本（うち声の在る物 ' + oldHave.length + ' 本・' + mb(oldHave.reduce((a, n) => a + sizeOf(n), 0)) + '。外すのは pack-site.js --make-manifest が台帳から外す時）');
console.log('今ある voice/advy の .m4a ' + nn + ' 本・' + mb(nb));
console.log('→ reports/w732-koe-add.json ・ reports/w732-koe-old.json');
