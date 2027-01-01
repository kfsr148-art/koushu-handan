// doji-ichidai.js (w1281 段3 の 3) — doji-1256.js の形で、一代目の本物 ~/.claude の今の字（24 本を入れた後）を写しの家で 12 本同時に動かす。
//   node doji-ichidai.js <kai> [idle]   → 一回ぶんの行を kekka-doji-ichidai.tsv に足して出す（idle を付けると idle-wake.js も走らせる）
//   一本ごとに家を別に作る（ie.js：~/.claude の .js を全部写し・控えは末尾だけ写し・置き場の作り値は全部その家へ・PATH の頭に偽の git/gh/curl/claude）。
//   走らせる物：card-gate.js・ochita.js list・frame-owner.js list（doji-1256.js と同じ三つ）＋ human-op.js show・tashikame-make.js --print・helper-watch.js・tsumari-ban.js（＋idle-wake.js）。
//   12 本の後に、入れた 24 本のうち .js 20 本を node --check（.ps1 3 本は ps-kensa.ps1 で別に見る）。
//   合格：時間切れ 0・構文の落ち 0・走らせた物の落ち（終わりの番号が決まりの外・例外の字）0。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const IE = require('./ie.js');
const kai = process.argv[2] || '1', withIdle = process.argv[3] === 'idle';
// 25 秒に収まらない時は組を分けて回す：node doji-ichidai.js <kai> <組>（組 a＝doji-1256.js と同じ三つ・b＝human-op・tashikame・helper-watch・tsumari-ban・idle＝idle-wake だけ）
const KUMI = process.argv[3] || 'all';
const NIJUYON = fs.readdirSync(path.join(__dirname, '..', 'ato')).filter(n => /\.js$/.test(n));
const RUN = [
  ['card-gate.js', ['✅ 終わりました'], [0, 3]],
  ['ochita.js', ['list'], [0]],
  ['frame-owner.js', ['list'], [0, 2]],
  ['human-op.js', ['show'], [0]],
  ['tashikame-make.js', ['x', '--print'], [0]],
  ['helper-watch.js', [], [0]],
  ['tsumari-ban.js', [], [0, 1]]
].concat(withIdle ? [['idle-wake.js', [], [0]]] : []).filter((r, i) => KUMI === 'all' || (KUMI === 'a' && i < 3) || (KUMI === 'b' && i >= 3 && r[0] !== 'idle-wake.js') || (KUMI === 'b1' && (i === 3 || i === 4)) || (KUMI === 'b2' && (i === 5 || i === 6)) || (KUMI === 'idle' && r[0] === 'idle-wake.js'));
const HON = Number(process.env.DOJI_HON) || 12;   // 本数（元を探す時だけ減らす・合否は 12 本で見る）
// 家を作るのが遅い（4 軒で 12 秒）ので、先に作り置く：node doji-ichidai.js <kai> tsukuru <始め> <終わり>（家は BASE/doji<kai>/h<i>）
const homeAt = i => path.join(IE.BASE, 'doji' + kai, 'h' + i);
if (KUMI === 'tsukuru') {
  const a = Number(process.argv[4]) || 0, b = Number(process.argv[5]) || 11;
  for (let i = a; i <= b; i++) { IE.mk('ato', '', homeAt(i)); }
  console.log('家を作った：doji' + kai + ' h' + a + '〜h' + b + '・' + process.uptime().toFixed(1) + '秒'); process.exit(0);
}
const homes = Array.from({ length: HON }, (_, i) => fs.existsSync(path.join(homeAt(i), '.claude', 'card-gate.js')) ? homeAt(i) : IE.mk('ato', 'doji' + kai + '-' + i));
console.error('家 ' + HON + ' 軒 ' + process.uptime().toFixed(1) + '秒');
const one = h => new Promise(res => {
  const C = path.join(h, '.claude');
  const code = [
    "const cp=require('child_process'),path=require('path');const C=process.argv[1],R=JSON.parse(process.argv[2]);let bad=[];",
    "R.forEach(x=>{const r=cp.spawnSync(process.execPath,[path.join(C,x[0])].concat(x[1]),{timeout:20000,encoding:'utf8',env:process.env,cwd:C,windowsHide:true});const e=String(r.stderr||'');if(x[2].indexOf(r.status)<0||/TypeError|ReferenceError|SyntaxError/.test(e))bad.push(x[0]+' '+r.status+' '+e.slice(0,80).replace(/\\s+/g,' '));});",
    "process.stdout.write(bad.join('|'));"
  ].join('');
  const p = cp.spawn(process.execPath, ['-e', code, C, JSON.stringify(RUN)], { env: IE.env(h, Math.floor(Date.now() / 1000)), windowsHide: true });
  let out = '', to = setTimeout(() => { p.kill(); res('timeout'); }, 24000);
  p.stdout.on('data', d => out += d); p.on('close', () => { clearTimeout(to); res(out); });
});
(async () => {
  const t0 = Date.now();
  const all = await Promise.all(homes.map(one));
  const sec = Math.round((Date.now() - t0) / 100) / 10;
  const to = all.filter(x => x === 'timeout').length, bad = all.filter(x => x && x !== 'timeout');
  const C0 = path.join(homes[0], '.claude'); let chk = 0;
  NIJUYON.forEach(x => { const r = cp.spawnSync(process.execPath, ['--check', path.join(C0, x)], { timeout: 5000 }); if (r.status !== 0) { chk++; bad.push('check ' + x); } });
  const row = 'kai ' + kai + '\t' + (to === 0 && bad.length === 0 ? 'ok' : 'NG') + '\t' + HON + ' 本同時・' + sec + '秒・走らせた ' + RUN.map(r => r[0]).join(',') + '・node --check ' + NIJUYON.length + ' 本（落ち ' + chk + '）・時間切れ ' + to + '・落ち ' + bad.length + (bad.length ? '\t' + bad.slice(0, 3).join(' ／ ') : '');
  fs.appendFileSync(path.join(__dirname, 'kekka-doji-ichidai.tsv'), row + '\n');
  console.log(row);
})();
