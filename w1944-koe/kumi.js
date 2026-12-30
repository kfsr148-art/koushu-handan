// 紙 1944：甲（声づくりの台本）を作業場 wt に組む。前の行は消さない（保管の表から戻す 5 名だけ、pack-site.js の決め「戻す時はこの表から名を消し、枝から直下へ戻す」どおり外す）。
//   voice-plan/dial.txt   … 新しい 606 名の行（名.wav.wav<TAB>全部カタカナの読み）を後ろへ足す
//   voice-plan/redo.txt   … 台本に名だけ在った 5 名（保管の声を戻す）を、全部カタカナの読みで作り直す行として後ろへ足す
//   voice-plan/w1944-add.json … 611 名の 名→字（乙を当てた本体の字）
//   voice-used.txt        … 5 名の .m4a を並びの所へ入れる（並び順のファイル）
//   voice-archived.txt    … 5 名の行を外す
//   使い方: node kumi.js <wt> [--dry]
'use strict';
const fs = require('fs'), path = require('path');
const WT = process.argv[2], dry = process.argv.includes('--dry'), D = __dirname;
const rd = f => fs.readFileSync(path.join(WT, f), 'utf8');
const eol = s => /\r\n/.test(s) ? '\r\n' : '\n';
const lines = s => s.split(/\r?\n/);
const mei = fs.readFileSync(path.join(D, 'meibo.tsv'), 'utf8').split('\n').filter(Boolean).map(l => l.split('\t'));
const dh = new Map(fs.readFileSync(path.join(D, 'daihon.txt'), 'utf8').split('\n').filter(Boolean).map(l => { const c = l.split('\t'); return [c[0].replace(/\.wav\.wav$/, ''), c[1]]; }));
const planT = rd('voice-plan/dial.txt'), planS = new Set(lines(planT).filter(Boolean).map(l => l.split('\t')[0].replace(/\.wav\.wav$/, '')));
const neu = mei.filter(c => c[2] === 'new').map(c => c[0]), old = mei.filter(c => c[2] === 'json').map(c => c[0]);
if (neu.some(n => planS.has(n))) throw new Error('新しい名が dial.txt に在る');
if (old.some(n => !planS.has(n))) throw new Error('json の名が dial.txt に無い');
const out = {};
const app = (f, add) => { const t = rd(f), e = eol(t); out[f] = (t.endsWith('\n') ? t : t + e) + add.join(e) + e; };
app('voice-plan/dial.txt', neu.map(n => n + '.wav.wav\t' + dh.get(n)));
const redoT = rd('voice-plan/redo.txt'), redoS = new Set(lines(redoT).filter(Boolean).map(l => l.split('\t')[0]));
if (old.some(n => redoS.has(n + '.wav.wav'))) throw new Error('5 名が redo に在る');
app('voice-plan/redo.txt', old.map(n => n + '.wav.wav\t' + dh.get(n)));
out['voice-plan/w1944-add.json'] = JSON.stringify(Object.fromEntries(mei.map(c => [c[0], c[3]])));
// voice-used：並びの所へ
{ const t = rd('voice-used.txt'), e = eol(t); const L = lines(t).filter(Boolean); old.forEach(n => { const f = n + '.m4a'; if (L.includes(f)) throw new Error('台帳に在る ' + f); L.push(f); }); L.sort(); out['voice-used.txt'] = L.join(e) + e; }
{ const t = rd('voice-archived.txt'), e = eol(t); const L = lines(t).filter(Boolean); const want = new Set(old.map(n => n + '.m4a')); const K = L.filter(x => !want.has(x)); if (L.length - K.length !== old.length) throw new Error('保管の表の外し数が違う'); out['voice-archived.txt'] = K.join(e) + e; }
for (const f in out) console.log(f, dry ? '（空打ち）' : '書いた', out[f].length, '字');
console.log('新しい名', neu.length, '作り直す 5 名', old.join(' '));
if (!dry) for (const f in out) fs.writeFileSync(path.join(WT, f), out[f]);
