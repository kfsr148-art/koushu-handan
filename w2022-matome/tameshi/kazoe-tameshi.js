#!/usr/bin/env node
'use strict';
// w2022-matome/tameshi/kazoe-tameshi.js — 30 分目の数え（ireru.js kazoe）を作り値の記録で試す。六つそれぞれに「当たった知らせ 1・空振り 1」を置き、
//   数えが 知らせ 2・空振り 1 と出すかを見る（2016 は締まった日の表の行 2）。入れた刻より前の行は数えない事も見る（一つずつ前の刻の行を混ぜる）。
//   node kazoe-tameshi.js   … %TEMP%\w2022-kazoe-<刻> に作る。本物には触らない。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const MATOME = path.dirname(__dirname), REPO = path.dirname(MATOME);
const R = path.join(os.tmpdir(), 'w2022-kazoe-' + Date.now()), RK = path.join(R, 'rokutsu');
for (const d of ['rokutsu', 'iki', 'itsutsu', 'nidaime-jobs/a', 'nidaime-jobs/b', 'nidaime-jobs/c', 'ba1', 'ba2']) fs.mkdirSync(path.join(R, d), { recursive: true });
fs.copyFileSync(path.join(MATOME, 'ireru.js'), path.join(RK, 'ireru.js'));
fs.copyFileSync(path.join(MATOME, 'kawari.json'), path.join(RK, 'kawari.json'));
fs.copyFileSync(path.join(REPO, 'w2014-jou', 'jou.js'), path.join(RK, 'jou.js'));
const g = (d, a) => cp.spawnSync('git', a, { cwd: d, encoding: 'utf8', windowsHide: true });
for (const b of ['ba1', 'ba2']) g(path.join(R, b), ['init', '-q']);
// ba1 には古い錠が在る（当たり）・ba2 には無い（言った錠が閉じた＝空振り）
fs.writeFileSync(path.join(R, 'ba1', '.git', 'index.lock'), '');
const old = new Date(Date.now() - 3600000); fs.utimesSync(path.join(R, 'ba1', '.git', 'index.lock'), old, old);
const at1 = new Date(Math.floor(old.getTime() / 1000) * 1000).toISOString().replace(/\.[0-9]+Z$/, 'Z');
const kara = Date.now() - 600000, mae = new Date(kara - 60000), ato = new Date(kara + 60000);
const pad = n => String(n).padStart(2, '0');
const lt = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
const hi = d => lt(d).slice(0, 10), tk = d => lt(d).slice(11);
fs.writeFileSync(path.join(R, 'nidaime-shigoto.log'), [
  lt(mae) + ' w2014 jou p0: 古い錠 1 件（外していない）：index.lock ' + at1 + ' 持ち主無し',   // 前の刻：数えない
  lt(ato) + ' w1905: p1 works in ' + path.join(R, 'ba1') + ' on b at x',
  lt(ato) + ' w2014 jou p1: 古い錠 1 件（外していない）：index.lock ' + at1 + ' 持ち主無し',
  lt(ato) + ' w1905: p2 works in ' + path.join(R, 'ba2') + ' on b at x',
  lt(ato) + ' w2014 jou p2: 古い錠 1 件（外していない）：index.lock ' + at1 + ' 持ち主無し',
].join('\n') + '\n');
const J = (f, rows) => fs.writeFileSync(path.join(R, f), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
J('iki/kensan.jsonl', [
  { hi: hi(mae), toki: tk(mae), na: 'x0.md', kekka: '合う', mae: ['om-susunda:1..2'] },
  { hi: hi(ato), toki: tk(ato), na: 'okA.md', kekka: '合わない', head: 'h', om: 'o', kaki: 0, mae: ['head-nashi:h'] },
  { hi: hi(ato), toki: tk(ato), na: 'okB.md', kekka: '合う', head: 'h', om: 'o', kaki: 0, mae: ['om-susunda:1..2'] },
]);
J('iki/okure.jsonl', [
  { hi: hi(mae), toki: tk(mae), na: 'x0', shirase: 1 },
  { hi: hi(ato), toki: tk(ato), na: 'okA', shirase: 1 },
  { hi: hi(ato), toki: tk(ato), na: 'okB', shirase: 1 },
  { hi: hi(ato), toki: tk(ato), na: 'okC', shirase: 0 },
]);
fs.writeFileSync(path.join(R, 'iki', 'atari-hi.tsv'), 'hi\tshu\n2026-12-30\ta\n2026-12-30\tb\n');
fs.writeFileSync(path.join(R, 'nidaime-jobs/a/out.txt'), '押す前の読み（紙 2018）：origin/main とぶつかるファイル 1 本（…）\n番号 8\nMARK: TOCHUU\n');
fs.writeFileSync(path.join(R, 'nidaime-jobs/b/out.txt'), '押す前の読み（紙 2018）：origin/main とぶつかるファイル 1 本（…）\nMARK: OWARI\n');
fs.writeFileSync(path.join(R, 'nidaime-jobs/c/out.txt'), '押す前の読み（紙 2018）：origin/main とのぶつかり無し（0.3 秒）\nMARK: OWARI\n');
J('furui-kaki.jsonl', [
  { t: lt(mae), kekka: '断った', args: ['frame-in', 'z'] },
  { t: lt(ato), kekka: '断った', args: ['frame-in', 'A'] }, { t: lt(ato), kekka: '通した', args: ['frame-in', 'A'] },
  { t: lt(ato), kekka: '断った', args: ['frame-in', 'B'] }, { t: lt(ato), kekka: '通した', args: ['frame-in', 'B2'] },
]);
const r = cp.spawnSync(process.execPath, [path.join(RK, 'ireru.js'), 'kazoe', '--root', R, '--kara', String(kara)], { encoding: 'utf8', windowsHide: true, timeout: 25000 });
const md = r.stdout || '';
const want = { '2014 古い錠': [2, 1], '2015 遅れ': [2, 1], '2016 当たり': [2, null], '2017 版の印': [2, 1], '2018 押す前の読み': [2, 1], '2019 古い版の断り': [2, 1] };
let ok = r.status === 0, L = [];
for (const [k, [s, kk]] of Object.entries(want)) {
  const m = md.match(new RegExp('\\| ' + k + ' \\| (\\d+)[^|]*\\| (\\d+|—) \\|'));
  const gou = m && +m[1] === s && (kk === null ? m[2] === '—' : +m[2] === kk); if (!gou) ok = false;
  L.push(k + '：知らせ ' + (m ? m[1] : '?') + '（はず ' + s + '）・空振り ' + (m ? m[2] : '?') + '（はず ' + kk + '）' + (gou ? '' : ' ×'));
}
const line = new Date().toISOString() + '\tkazoe-tameshi\t' + (ok ? '合格' : '不合格') + '\t' + L.join('／');
fs.appendFileSync(path.join(__dirname, 'kekka-kazoe.tsv'), line + '\n');
console.log(line);
if (!ok) console.log(md || r.stderr);
process.exitCode = ok ? 0 : 1;
