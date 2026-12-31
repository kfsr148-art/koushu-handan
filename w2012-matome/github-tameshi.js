#!/usr/bin/env node
'use strict';
// github-tameshi.js（紙 2012 する事 6）：haru-ichigyou.txt の一行を、そのまま写しの家で打つ（GitHub から取る・一行の中で SHA256 を比べる・終わりまで）。
//   node w2012-matome/github-tameshi.js（入る・写しの道を出す）→ nido <写し>（同じ一行を二度目）→ modosu <写し>（同じ台本を -Modosu・一行の SHA256 違い）
//   写しへ向けるのは環境の ITSUTSU_UTSUSHI（写しの .claude）と ITSUTSU_FAKE_PUT（上げる先を写しの中の置き場に）。一行の字は変えない。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const IE = require('./ie.js');
let ok = 0, ng = 0;
const miru = (na, c, x) => { if (c) ok++; else ng++; console.log((c ? 'ok  ' : 'NG  ') + na + (x ? '　' + String(x).replace(/\s+/g, ' ').slice(0, 260) : '')); };
const line = fs.readFileSync(path.join(__dirname, 'haru-ichigyou.txt'), 'utf8').trim();
const c = /\$c='([0-9a-f]{40})'/.exec(line)[1];
const arg = process.argv[2] || 'ireru';
const ie = arg === 'ireru' ? IE.tsukuru('github') : { T: process.argv[3], C: path.join(process.argv[3], '.claude'), env: Object.assign({}, process.env, { USERPROFILE: process.argv[3], HOME: process.argv[3], ITSUTSU_FAKE_PUT: path.join(process.argv[3], 'put') }) };
if (arg === 'ireru') fs.writeFileSync(path.join(ie.T, 'mae.json'), JSON.stringify(IE.kao(ie.C)));
const mae = JSON.parse(fs.readFileSync(path.join(ie.T, 'mae.json'), 'utf8'));
const env = Object.assign({}, ie.env, { ITSUTSU_UTSUSHI: ie.C });
const utsu = l => cp.spawnSync('powershell.exe', ['-NoProfile', '-Command', l], { encoding: 'utf8', env, windowsHide: true, timeout: 55000 });
const kekka = () => { const D = path.join(ie.C, 'itsutsu'); const ns = fs.readdirSync(D).filter(n => /^ireru-kekka-.*\.md$/.test(n)).sort(); return ns.length ? fs.readFileSync(path.join(D, ns[ns.length - 1]), 'utf8') : ''; };
const puts = () => { const d = path.join(ie.T, 'put', 'kekka'); return fs.existsSync(d) ? fs.readdirSync(d).filter(n => /^itsutsu-2012-ireta-/.test(n)) : []; };
if (arg === 'ireru') {
  let r = utsu(line);
  const md = kekka();
  miru('貼る一行：GitHub から取り、九つとも SHA256 が合う', (md.match(/^- ok /gm) || []).length === 9 && /commit [0-9a-f]{40}/.test(md), md.split('\n').slice(0, 4).join(' '));
  miru('貼る一行：終わりの番号 0・三つとも入れた後の形', r.status === 0 && /入れた 3 つ/.test(md) && (md.match(/\tato\t/g) || []).length === 3, r.status + ' ' + md.slice(-200));
  miru('貼る一行：走った結果を kekka/ に一枚上げる（偽の送り手）', puts().length === 1 && /exit 0/.test(fs.readFileSync(path.join(ie.T, 'put', 'kekka', puts()[0]), 'utf8')), puts().join());
  console.log('写し：' + ie.T);
} else if (arg === 'nido') {
  let r = utsu(line);
  miru('貼る一行を二度：もう入っている・字は変わらない・結果は二枚目', r.status === 0 && /もう入っている（二度目/.test(kekka()) && puts().length === 2, r.status);
} else if (arg === 'modosu') {
  let r;
  const f = path.join(require('os').tmpdir(), 'ireru31-' + c + '.ps1');
  r = cp.spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', f, '-Modosu'], { encoding: 'utf8', env, windowsHide: true, timeout: 55000 });
  miru('戻す（同じ台本の -Modosu）：三つとも前の字', r.status === 0 && IE.kao(ie.C).every((x, i) => x === mae[i]) && /戻した 3 つ/.test(kekka()), r.status);
  // SHA256 が違う時の一行（$h だけ替えた写し）は何も取り込まない
  const bad = line.replace(/\$h='[0-9a-f]{64}'/, () => "$h='" + '0'.repeat(64) + "'");
  const before = IE.kao(ie.C), n0 = puts().length;
  r = utsu(bad);
  miru('一行の SHA256 が違う：何もしない（台本を走らせない）', /SHA256 ga chigau/.test(r.stdout) && IE.kao(ie.C).every((x, i) => x === before[i]) && puts().length === n0, (r.stdout || '').trim());
}
console.log('合格 ' + ok + '／' + (ok + ng) + '（commit ' + c.slice(0, 9) + '）');
process.exitCode = ng ? 1 : 0;
