// doji-1256.js (w1256) — 消した後の台本（ato/）を写しの家で 12 本同時に二回動かす。本物の ~/.claude は読まない・書かない。
//   node doji-1256.js <kai> [ato|mae]   → 一回ぶんの行を kekka-doji-1256.tsv に足して出す
//   一本の中身：写しの家だけで動く物（env で置き場を写しへ向けられる物）を走らせる。12 本の後に ato/ の .js 全部を node --check。
//   合格：時間切れ 0・構文の落ち 0・走らせた物の落ち（終わりの番号が決まりの外・例外の字）0。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const kai = process.argv[2] || '1', side = process.argv[3] || 'ato';
const SRC = path.join(__dirname, '..', side);
const h = fs.mkdtempSync(path.join(os.tmpdir(), 'w1256-doji-' + kai + '-'));
const C = path.join(h, '.claude'); fs.mkdirSync(C);
fs.readdirSync(SRC).filter(n => /\.js$/.test(n)).forEach(n => fs.copyFileSync(path.join(SRC, n), path.join(C, n)));
fs.writeFileSync(path.join(C, 'job-steps.txt'), '');
fs.writeFileSync(path.join(C, 'work-note.txt'), '');
fs.writeFileSync(path.join(C, 'orders-open.tsv'), '');
const env = Object.assign({}, process.env, {
  USERPROFILE: h, HOME: h,
  CG_STEPS: path.join(C, 'job-steps.txt'), CG_NOTE: path.join(C, 'work-note.txt'), CG_LEDGER: path.join(C, 'orders-open.tsv'),
  CO_FILE: path.join(C, 'card-outbox.jsonl'), CG_OPEN: path.join(C, 'yoshi-open.tsv'),
  OCHITA_HOME: C, FRAME_OWNER_TSV: path.join(C, 'frame-owner.tsv'), HC_HOME: C, KURABE_HOME: C
});
// 走らせる物：[名, 引数, 受ける終わりの番号]
const RUN = [
  ['card-gate.js', ['✅ 終わりました'], [0, 3]],
  ['ochita.js', ['list'], [0]],
  ['frame-owner.js', ['list'], [0, 2]]
].filter(r => fs.existsSync(path.join(C, r[0])));
const one = i => new Promise(res => {
  const code = [
    "const cp=require('child_process'),fs=require('fs'),path=require('path');const C=process.argv[1],R=JSON.parse(process.argv[2]);let bad=[];",
    "R.forEach(x=>{const r=cp.spawnSync(process.execPath,[path.join(C,x[0])].concat(x[1]),{timeout:20000,encoding:'utf8',env:process.env});const e=String(r.stderr||'');if(x[2].indexOf(r.status)<0||/TypeError|ReferenceError|SyntaxError/.test(e))bad.push(x[0]+' '+r.status+' '+e.slice(0,80).replace(/\\s+/g,' '));});",
    "process.stdout.write(bad.join('|'));"
  ].join('');
  const p = cp.spawn(process.execPath, ['-e', code, C, JSON.stringify(RUN)], { env, windowsHide: true });
  let out = '', to = setTimeout(() => { p.kill(); res('timeout'); }, 25000);
  p.stdout.on('data', d => out += d); p.on('close', () => { clearTimeout(to); res(out); });
});
(async () => {
  const all = await Promise.all(Array.from({ length: 12 }, (_, i) => one(i)));
  const to = all.filter(x => x === 'timeout').length, bad = all.filter(x => x && x !== 'timeout');
  const js = fs.readdirSync(C).filter(x => /\.js$/.test(x)), n = js.length;
  js.forEach(x => { const r = cp.spawnSync(process.execPath, ['--check', path.join(C, x)], { timeout: 5000 }); if (r.status !== 0) { bad.push('check ' + x); } });
  const row = 'kai ' + kai + '\t' + side + '\t' + (to === 0 && bad.length === 0 ? 'ok' : 'NG') + '\t12 本同時・台本 ' + n + '・走らせた ' + RUN.map(r => r[0]).join(',') + '・時間切れ ' + to + '・落ち ' + bad.length + (bad.length ? '\t' + bad[0] : '');
  fs.appendFileSync(path.join(__dirname, 'kekka-doji-1256.tsv'), row + '\n');
  console.log(row);
})();
