#!/usr/bin/env node
// onaji.js（紙 2010「同」）：16 人同時（一代目 4・二代目 12）の写しで、控えへの書き込みと渡しを一度に走らせる。置き場は os.tmpdir() の下の写しだけ。
//   一人＝同じ窓の id を持つ node の子 2 つ（甲＝書いて渡す・乙＝渡すだけ。一つの窓で道具が並んで走り、hook が同時に起きる形）。
//   親は途中で見ているファイルを一度だけ書き換える（控え無しの変わり＝控えに一行だけ足されるはず）。
//   数える物：重なった番号・抜けた番号・渡し漏れ・二度渡し・添え書きの無い渡し・控え無しの行の数・一回の渡しの ms。
//   比べに、錠を外した書き方（番号を読んでから足すだけ）でも同じ 16 人を走らせ、重なった番号を数える（合否には入れない）。
//   使い方：node w2010-kimari/onaji.js [<回の数 既定 2>]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const K = require('./kimari.js');
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

// ---- 子 ----
if (process.argv[2] === 'ko') {
  const [, , , dir, sid, dai, yaku, seed, mitai, kata] = process.argv;
  const R = rng(Number(seed)), log = { watashi: [], ms: [], soe: 0, kaki: [] };
  for (let k = 0; k < 40; k++) {
    sleep(Math.floor(R() * 12));
    if (yaku === 'kou' && R() < 0.3) {
      const youten = sid + ' の ' + k + ' 手目：' + (R() < 0.2 ? '本人の許しが出た（作り値）' : '作法を一行変えた');
      if (kata === 'nashi') { // 錠なし：番号を読んでから足す
        const a = K.yomu(dir), no = (a.length ? a[a.length - 1].no : 0) + 1;
        sleep(Math.floor(R() * 2));
        fs.appendFileSync(path.join(dir, 'kawari.tsv'), [no, Math.floor(Date.now() / 1000), dai, sid, 'CLAUDE.md', youten].join('\t') + '\n');
        log.kaki.push(no);
      } else { const r = K.kaku({ dir, dai, sid, mono: '.claude/skills/mawashi/SKILL.md', youten }); if (r.ok) log.kaki.push(r.no); }
    }
    if (kata === 'nashi') continue;
    const t0 = process.hrtime.bigint();
    const r = K.watasu({ dir, sid, mitai: [mitai] });
    log.ms.push(Number(process.hrtime.bigint() - t0) / 1e6);
    if (!r.ok) log.jouNashi = (log.jouNashi || 0) + 1;
    for (const x of r.gyo) log.watashi.push(x.no);
    if (r.text && !r.text.endsWith(K.SOERU)) log.soe++;
  }
  fs.writeFileSync(path.join(dir, 'log-' + sid + '-' + yaku + '.json'), JSON.stringify(log));
  process.exit(0);
}

// ---- 親 ----
function ikkai(kai, kata) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kimari-onaji-')), mitai = path.join(dir, 'CLAUDE.md');
  fs.writeFileSync(mitai, '# 作法\n');
  const hito = []; for (let i = 0; i < 16; i++) hito.push({ sid: 'S' + kai + '-' + i, dai: i < 4 ? 'ichidai' : 'nidaime' });
  for (const h of hito) K.watasu({ dir, sid: h.sid, mitai: [mitai] });   // どの窓も始めに今の決まりを読んだ所から
  const kids = [];
  hito.forEach((h, i) => { for (const yaku of ['kou', 'otsu']) kids.push(cp.spawn(process.execPath, [__filename, 'ko', dir, h.sid, h.dai, yaku, String(20101231 + kai * 1000 + i * 2 + (yaku === 'kou' ? 0 : 1)), mitai, kata], { stdio: ['ignore', 'ignore', 'inherit'], windowsHide: true })); });
  return new Promise(done => {
    let alive = kids.length; let kaeta = false;
    setTimeout(() => { if (kata !== 'nashi') { fs.appendFileSync(mitai, '- 作法 99：控えを書かずに足した\n'); kaeta = true; } }, 150);
    kids.forEach(k => k.on('exit', () => {
      if (--alive) return;
      if (!kaeta && kata !== 'nashi') fs.appendFileSync(mitai, '- 作法 99\n');
      const a = K.yomu(dir), nos = a.map(x => x.no);
      const kasanari = nos.length - new Set(nos).size;
      const nuke = nos.length ? Math.max(...nos) - new Set(nos).size : 0;
      if (kata === 'nashi') return done({ kai, kata, gyo: a.length, kasanari });
      let more = 0, nido = 0, soe = 0, nokoshi = 0, jouNashi = 0; const ms = [];
      for (const h of hito) {
        const got = [];
        for (const yaku of ['kou', 'otsu']) { const l = JSON.parse(fs.readFileSync(path.join(dir, 'log-' + h.sid + '-' + yaku + '.json'), 'utf8')); got.push(...l.watashi); ms.push(...l.ms); soe += l.soe; jouNashi += l.jouNashi || 0; }
        for (let g = 0; g < 100; g++) { const r = K.watasu({ dir, sid: h.sid, mitai: [mitai] }); got.push(...r.gyo.map(x => x.no)); nokoshi += r.gyo.length; if (r.text && !r.text.endsWith(K.SOERU)) soe++; if (r.ok && !r.gyo.length && !r.nokori) break; }
        const hazu = new Set(a.filter(x => x.sid !== h.sid).map(x => x.no)), seen = new Set();
        for (const no of got) { if (seen.has(no)) nido++; seen.add(no); }
        for (const no of hazu) if (!seen.has(no)) more++;
        for (const no of seen) if (!hazu.has(no)) nido++;   // 自分の行や在りもしない行を渡したら二度渡しと同じに数える
      }
      const nashiGyo = a.filter(x => x.sid === '-').length;
      ms.sort((x, y) => x - y);
      done({ kai, kata, gyo: a.length, kasanari, nuke, more, nido, soe, nashiGyo, nokoshi, jouNashi, watashi: ms.length, msHeikin: +(ms.reduce((x, y) => x + y, 0) / ms.length).toFixed(2), ms95: +ms[Math.floor(ms.length * 0.95)].toFixed(2), msMax: +ms[ms.length - 1].toFixed(1) });
    }));
  });
}
(async () => {
  const n = Number(process.argv[2]) || 2; let bad = 0;
  for (let k = 1; k <= n; k++) {
    const r = await ikkai(k, 'jou');
    process.stdout.write('回 ' + k + '：16 人（一代目 4・二代目 12・一人に子 2）・控え ' + r.gyo + ' 行・重なった番号 ' + r.kasanari + '・抜けた番号 ' + r.nuke + '・渡し漏れ ' + r.more + '・二度渡し ' + r.nido +
      '・添え書き無し ' + r.soe + '・控え無しの行 ' + r.nashiGyo + '・終わってからの渡し ' + r.nokoshi + '・錠待ちで渡さず通した ' + r.jouNashi + '・渡した回 ' + r.watashi + '・一回 平均 ' + r.msHeikin + ' ms（95% ' + r.ms95 + '・最大 ' + r.msMax + '）\n');
    if (r.kasanari || r.nuke || r.more || r.nido || r.soe || r.nashiGyo !== 1) bad++;
    const c = await ikkai(k, 'nashi');
    process.stdout.write('　比べ（錠なし・同じ 16 人）：控え ' + c.gyo + ' 行・重なった番号 ' + c.kasanari + '\n');
  }
  process.stdout.write(bad ? 'NG ' + bad + ' 回\n' : '合格（重なった番号 0・渡し漏れ 0・二度渡し 0）\n');
  if (bad) process.exitCode = 1;
})();
