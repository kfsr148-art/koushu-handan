#!/usr/bin/env node
// 紙 2006「同」：12 人同時。作り値の git（tameshi.js --tsukuru-dake・一時の置き場）を一つだけ作り、
//   12 人が同時にその一つの写しへ saikaku.js を流す（覚え kioku は 12 人で一つを分け合う）。同じ時に、
//   12 人が今日の済んだ紙（kami-1231.json）を、同じ一つの main の commit に向けて流す。合わせて 24 本の node の子。
//   見る物：作り値は 12 本とも答えと同じか（見逃した崩れ・間違った知らせ・ほかの見立て違い）、
//          今日の紙は 12 本とも同じ見立てか（見立ての種類が 1）と崩れの数、覚えのファイルが壊れていないか。
// 使い方：node onaji.js <写し> <main の commit> [人数 12]   一回ずつ打つ（二回は二度打つ）。合えば 0。
'use strict';
const fs = require('fs');
const path = require('path');
const cp = require('child_process');
const [dir, M, nin = '12'] = process.argv.slice(2);
if (!dir || !M) { console.error('使い方：node onaji.js <写し> <main の commit> [人数]'); process.exit(3); }
const SK = path.join(__dirname, 'saikaku.js'), TS = path.join(__dirname, 'tameshi.js'), KF = path.join(__dirname, 'kami-1231.json');
const okosu = args => new Promise(res => {
  const p = cp.spawn(process.execPath, [SK, ...args], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let o = '', e = ''; p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
  p.stdout.on('data', d => { o += d; }); p.stderr.on('data', d => { e += d; });
  p.on('close', code => res({ code, o, e }));
});
(async () => {
  const t0 = Date.now();
  const b = cp.spawnSync(process.execPath, [TS, '--tsukuru-dake'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  const { D, kf, K } = JSON.parse(b.stdout);
  const kio = D + '-onaji-kioku.json', kio2 = D + '-onaji-kioku-kyou.json';
  // 覚えを一度だけ温める（済んだ刻の main での結果と番号の解きは替わらないので、12 人はそれを分け合う）
  await Promise.all([okosu(['--kami', kf, '--dir', D, '--main', 'main', '--json', '--kioku', kio]), okosu(['--kami', KF, '--dir', dir, '--main', M, '--json', '--kioku', kio2])]);
  const t1 = Date.now();
  const jobs = [];
  for (let i = 0; i < +nin; i++) {
    jobs.push(okosu(['--kami', kf, '--dir', D, '--main', 'main', '--json', '--kioku', kio, '--nami', '2']));
    jobs.push(okosu(['--kami', KF, '--dir', dir, '--main', M, '--json', '--kioku', kio2, '--nami', '2']));
  }
  const rs = await Promise.all(jobs);
  const t2 = Date.now();
  let minogashi = 0, machigai = 0, chigai = 0, yomenai = 0, kuzure = 0; const mitate = new Set(); const bad = [];
  rs.forEach((r, i) => {
    let j; try { j = JSON.parse(r.o); } catch { yomenai++; bad.push('読めない返り ' + i + '：' + (r.o + r.e).slice(0, 160)); return; }
    if (i % 2 === 0) {
      j.rows.forEach((row, n) => {
        const [na, , , , kekka, doko] = K[n];
        const ok = row.kekka === kekka && (kekka !== 'kuzure' || (row.doko && doko.startsWith(row.doko.commit)));
        if (ok) return;
        if (kekka === 'kuzure') minogashi++; else if (row.kekka === 'kuzure') machigai++; else chigai++;
        bad.push(`作り値 ${i / 2 + 1} 人目 ${na}：答え ${kekka}／出た ${row.kekka}（${row.why || ''}）`);
      });
    } else {
      kuzure += j.kazu.kuzure;
      mitate.add(JSON.stringify(j.rows.map(x => [x.na, x.kekka, x.mae || '', x.doko ? x.doko.commit : ''])));
    }
  });
  let kioOk = true; try { JSON.parse(fs.readFileSync(kio, 'utf8')); } catch { kioOk = false; bad.push('覚えのファイルが壊れた'); }
  const ok = !bad.length && mitate.size === 1 && kuzure === 0;
  for (const x of bad.slice(0, 10)) console.log('違う：' + x);
  console.log(`${nin} 人同時（作り値 ${nin}・今日の紙 ${nin}）：作り値 見逃した崩れ ${minogashi}・間違った知らせ ${machigai}・ほかの見立て違い ${chigai}／今日の紙 崩れ ${kuzure}・見立ての種類 ${mitate.size}／読めない返り ${yomenai}・覚え ${kioOk ? '壊れない' : '壊れた'}／作りと温め ${t1 - t0} ms・同時に流す ${t2 - t1} ms／${ok ? '合う' : '違う'}`);
  process.exit(ok ? 0 : 1);
})();
