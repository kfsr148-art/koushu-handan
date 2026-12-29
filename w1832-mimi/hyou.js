#!/usr/bin/env node
/* hyou.js — 耳打ちの表 ADV_MIMI（紙 1832）を w1825-mimi/tooru.tsv の 1,089 行だけから作る。
   形：{方言:{人格:{場面:[文…]}}}。文＝tmpl（［牌］を {cut}／{keep} にした字）。固の行だけ ["p1", tmpl]（その牌が切る牌＝エは残す牌と同じ時だけ出す）。
   使い方  node w1832-mimi/hyou.js          … 行を一行で出す（stdout）
           node w1832-mimi/hyou.js --check  … 部品 40-advice-text.js.part の ADV_MIMI の一行がこれと一字も違わないか（違えば終了 1） */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const L = fs.readFileSync(path.join(ROOT, 'w1825-mimi', 'tooru.tsv'), 'utf8').split(/\r?\n/).filter(Boolean), H = L.shift().split('\t');
const rows = L.map(l => { const c = l.split('\t'), o = {}; H.forEach((k, i) => { o[k] = c[i]; }); return o; });
const DIALS = ['std', 'osaka', 'kyoto', 'hakata', 'miyazaki', 'aomori', 'okinawa', 'bushi', 'yoji'];
const TONES = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei'];
const SCENES = ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ'];
const T = {};
DIALS.forEach(d => { T[d] = {}; TONES.forEach(t => { T[d][t] = {}; SCENES.forEach(s => { T[d][t][s] = []; }); }); });
rows.slice().sort((x, y) => DIALS.indexOf(x.dial) - DIALS.indexOf(y.dial) || TONES.indexOf(x.persona) - TONES.indexOf(y.persona) || SCENES.indexOf(x.scene) - SCENES.indexOf(y.scene) || (+x.no) - (+y.no)).forEach(r => {
  if (!T[r.dial] || !T[r.dial][r.persona] || !T[r.dial][r.persona][r.scene]) throw new Error('知らない組 ' + r.dial + ' ' + r.persona + ' ' + r.scene);
  T[r.dial][r.persona][r.scene].push(r.kae === '固' ? [r.pai, r.tmpl] : r.tmpl);
});
const line = '  const ADV_MIMI = ' + JSON.stringify(T) + ';   // 紙 1832：耳打ち（w1825-mimi/tooru.tsv の 1,089 行・w1832-mimi/hyou.js が作る・手で直さない）';
module.exports = { line, rows, T };
if (require.main === module) {
  if (process.argv.includes('--check')) {
    const part = fs.readFileSync(path.join(ROOT, 'parts', 'koushu-handan', '40-advice-text.js.part'), 'utf8').split(/\r?\n/);
    const got = part.filter(l => l.startsWith('  const ADV_MIMI = '));
    const n = rows.length, empty = [];
    DIALS.forEach(d => TONES.forEach(t => SCENES.forEach(s => { if (!T[d][t][s].some(x => typeof x === 'string')) empty.push(d + '|' + t + '|' + s); })));
    const ok = got.length === 1 && got[0] === line && !empty.length;
    console.log('行 ' + n + '／部品の ADV_MIMI の行 ' + got.length + '本・' + (got[0] === line ? '表と同じ' : '表と違う') + '／替の行が無い組 ' + empty.length);
    process.exit(ok ? 0 : 1);
  }
  process.stdout.write(line + '\n');
}
