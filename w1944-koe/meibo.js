// 紙 1944：雲の「声の漏れ」九つ（cloud-out の reports/w1944-reach-<方言>.json）から、甲の名簿（声を作る名と字）を作る。
// 名と字が乙の core（kh の advice-tone-core.js）の advDialVoice で合うかを見る。前の名簿（w1137-8 の 606 名）との増減を出す。
// 使い方: node meibo.js <reach の置き場> <kh> <作業場 wt>
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [RD, KH, WT] = process.argv.slice(2);
const OUT = __dirname;
const DIALS = ['aomori', 'bushi', 'hakata', 'kyoto', 'miyazaki', 'okinawa', 'osaka', 'std', 'yoji'];
const C = require(path.join(KH, 'advice-tone-core.js'));
const P = require(path.join(WT, 'voice-advice-persona.js'));
const g = a => execFileSync('git', ['-C', WT, ...a], { maxBuffer: 1 << 30 }).toString('utf8');
const dj = JSON.parse(g(['show', 'origin/main:voice-advice-dial.json']));
const plan = new Set(g(['show', 'origin/main:voice-plan/dial.txt']).split(/\r?\n/).filter(Boolean).map(l => l.split('\t')[0].replace(/\.wav\.wav$/, '')));
const add = new Map(), per = {}, errs = {}; let bad = 0;
for (const d of DIALS) {
  const j = JSON.parse(fs.readFileSync(path.join(RD, 'w1944-reach-' + d + '.json'), 'utf8'));
  errs[d] = j.errs; per[d] = j.miss.length; if (j.errs) bad++;
  for (const m of j.miss) {
    if (!/^advy-[0-9a-f]{8}$/.test(m.name)) { console.log('advy でない名', d, m.name); bad++; continue; }
    if (C.advDialVoice(m.text) !== m.name) { console.log('名と字が合わない', d, m.name); bad++; continue; }
    if (!add.has(m.name)) add.set(m.name, { text: m.text, dials: [] });
    add.get(m.name).dials.push(d);
  }
}
console.log('方言ごとの声の無い名', JSON.stringify(per), '和', Object.values(per).reduce((a, b) => a + b, 0), '誤り', JSON.stringify(errs));
const names = [...add.keys()].sort();
const inJ = names.filter(n => n in dj), inPlan = names.filter(n => plan.has(n));
console.log('重なりを除いた名', names.length, 'うち台本 json に名が在る', inJ.length, inJ.join(' '), 'うち voice-plan/dial.txt に在る', inPlan.length, inPlan.join(' '));
const prev = new Set(fs.readFileSync('C:/Users/kokoa/.claude/nidaime-jobs/w1137-8-koe-ji/work/out/kou-v1659.patch', 'utf8').split('\n').filter(l => /^\+advy-[0-9a-f]{8}\.wav\.wav\t/.test(l)).map(l => l.slice(1, 14)));
const gone = [...prev].filter(n => !add.has(n)), neu = names.filter(n => !prev.has(n) && !(n in dj));
console.log('前の甲 606 名との比べ：消えた', gone.length, gone.join(' '), '／新しく出た（台本 json の外）', neu.length, neu.join(' '));
fs.writeFileSync(path.join(OUT, 'meibo.tsv'), names.map(n => [n, add.get(n).dials.join(','), n in dj ? 'json' : 'new', add.get(n).text, P.say(add.get(n).text)].join('\t')).join('\n') + '\n');
console.log('書いた meibo.tsv', names.length, '行・字の和', names.reduce((a, n) => a + add.get(n).text.length, 0));
if (bad) process.exitCode = 1;
