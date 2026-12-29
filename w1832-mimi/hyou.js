#!/usr/bin/env node
/* hyou.js — 耳打ちの表 ADV_MIMI（紙 1832）を w1825-mimi/tooru.tsv の 1,089 行だけから作る（紙 1842：w1842-mimi/hazusu.tsv の行は外す）。
   形：{方言:{人格:{場面:[文…]}}}。文＝tmpl（［牌］を {cut}／{keep} にした字）。固の行だけ ["p1", tmpl]（その牌が切る牌＝エは残す牌と同じ時だけ出す）。
   使い方  node w1832-mimi/hyou.js          … 行を一行で出す（stdout）
           node w1832-mimi/hyou.js --check  … 部品 40-advice-text.js.part の ADV_MIMI の一行がこれと一字も違わないか（違えば終了 1） */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const L = fs.readFileSync(path.join(ROOT, 'w1825-mimi', 'tooru.tsv'), 'utf8').split(/\r?\n/).filter(Boolean), H = L.shift().split('\t');
const allRows = L.map(l => { const c = l.split('\t'), o = {}; H.forEach((k, i) => { o[k] = c[i]; }); return o; });
/* 紙 1842：声の違いが見つかった片を使う行は w1842-mimi/hazusu.tsv に並べて表から外す（tooru.tsv と声の台本は変えない）。一つの行に当たらない鍵は誤り */
const rowKey = r => r.persona + '|' + r.dial + '|' + r.scene + '|' + r.no;
const HZ = path.join(ROOT, 'w1842-mimi', 'hazusu.tsv');
const hazusu = new Set(fs.existsSync(HZ) ? fs.readFileSync(HZ, 'utf8').split(/\r?\n/).filter(Boolean).slice(1).map(l => l.split('\t').slice(0, 4).join('|')) : []);
hazusu.forEach(k => { if (allRows.filter(r => rowKey(r) === k).length !== 1) throw new Error('外す行が tooru.tsv の一行に当たらない ' + k); });
const rows = allRows.filter(r => !hazusu.has(rowKey(r)));
const DIALS = ['std', 'osaka', 'kyoto', 'hakata', 'miyazaki', 'aomori', 'okinawa', 'bushi', 'yoji'];
const TONES = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei'];
const SCENES = ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ'];
const T = {};
DIALS.forEach(d => { T[d] = {}; TONES.forEach(t => { T[d][t] = {}; SCENES.forEach(s => { T[d][t][s] = []; }); }); });
rows.slice().sort((x, y) => DIALS.indexOf(x.dial) - DIALS.indexOf(y.dial) || TONES.indexOf(x.persona) - TONES.indexOf(y.persona) || SCENES.indexOf(x.scene) - SCENES.indexOf(y.scene) || (+x.no) - (+y.no)).forEach(r => {
  if (!T[r.dial] || !T[r.dial][r.persona] || !T[r.dial][r.persona][r.scene]) throw new Error('知らない組 ' + r.dial + ' ' + r.persona + ' ' + r.scene);
  T[r.dial][r.persona][r.scene].push(r.kae === '固' ? [r.pai, r.tmpl] : r.tmpl);
});
const line = '  const ADV_MIMI = ' + JSON.stringify(T) + ';   // 紙 1832：耳打ち（w1825-mimi/tooru.tsv の ' + allRows.length.toLocaleString('en-US') + ' 行から w1842-mimi/hazusu.tsv の ' + hazusu.size + ' 行を外した ' + rows.length.toLocaleString('en-US') + ' 行・w1832-mimi/hyou.js が作る・手で直さない）';
module.exports = { line, rows, T, allRows, hazusu, rowKey };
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
