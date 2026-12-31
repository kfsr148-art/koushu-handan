#!/usr/bin/env node
// hayasa.js（紙 2010「無駄」）：一手番で増える秒を、混み合いの無い一人の形で測る。置き場は os.tmpdir() の下の写しだけ。
//   控え 500 行・見るファイル 30（今の決まりの数：CLAUDE.md 二つ・スキル・hook の台本・settings.json と同じくらい）。
//   イ 新しい行が無い手番（ほとんどの手番）／ロ 一行ずつ新しく足された手番 の一回の ms を 300 回ずつ測る。
//   今在る hook の道（tome-kiroku.js matome）の中で require して呼ぶ形なので、node をもう一つ起こす秒は足されない。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const K = require('./kimari.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kimari-hayasa-')), mitai = [];
for (let i = 0; i < 30; i++) { const f = path.join(dir, 'k' + i + '.md'); fs.writeFileSync(f, 'x'.repeat(2000)); mitai.push(f); }
for (let i = 0; i < 500; i++) K.kaku({ dir, dai: 'nidaime', sid: 'A', mono: '.claude/skills/mawashi/SKILL.md', youten: '作法 ' + i + ' を一行変えた（作り値）' });
K.watasu({ dir, sid: 'B', mitai });
const hakaru = f => { const ms = []; for (let i = 0; i < 300; i++) { const t = process.hrtime.bigint(); f(i); ms.push(Number(process.hrtime.bigint() - t) / 1e6); } ms.sort((a, b) => a - b); return { heikin: +(ms.reduce((a, b) => a + b, 0) / ms.length).toFixed(2), naka: +ms[150].toFixed(2), p95: +ms[285].toFixed(2), max: +ms[299].toFixed(2) }; };
const i1 = hakaru(() => K.watasu({ dir, sid: 'B', mitai }));
let watashita = 0;
const r2 = hakaru(i => { K.kaku({ dir, dai: 'ichidai', sid: 'A', mono: 'CLAUDE.md', youten: '足した ' + i }); watashita += K.watasu({ dir, sid: 'B', mitai }).gyo.length; });
const fmt = r => '平均 ' + r.heikin + ' ms・中 ' + r.naka + '・95% ' + r.p95 + '・最大 ' + r.max;
process.stdout.write('イ 新しい行が無い手番：' + fmt(i1) + '\n');
process.stdout.write('ロ 一行足して渡す手番（書く秒も入る）：' + fmt(r2) + '・渡した行 ' + watashita + '／300\n');
