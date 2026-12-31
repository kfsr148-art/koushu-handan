#!/usr/bin/env node
// w2007-akashi/onaji.js（紙 2007「同：12 人同時で二回」）
//   node onaji.js [回の数=2] [人=12]
// 12 人を別々の node の子で同時に起こす。一人が止まりの返りを 10 本ずつ作り、akashi.js miru（CLI・覚えの置き場は皆で一つ）
// に当てる。書き足しと言われたら一回だけ書き足して出し直す（二割の人は書き足さずに出し直す）。
// 作った時に答え（欠けの有無）を持っているので、間違って止めた数・見逃した数・書き足しの空回り（一つの止まりに二回以上の書き足し）を数える。
// 覚えと返りは os.tmpdir() の使い捨ての所にだけ書く。
'use strict';
const cp = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const AK = path.join(__dirname, 'akashi.js');
const RAN = ['nani', 'ji', 'michi', 'tsugi', 'tarinai'];
const ZEN = { nani: 'push-mine.ps1 で押せない', ji: '「error: failed to push some refs」', michi: 'push-mine.ps1 を打ち直す ×5', tsugi: '16:40 にもう一度', tarinai: 'main が止まる事' };
const KOTO = { nani: 'git stash push が打てない', ji: '「止めました（ぶつかりの見張り）：書きかけを巻き込みます」', kotowari: 'ぶつかりの見張り', dare: '本人' };
const MIDASHI = { nani: '何', ji: '出た字', michi: '試した道', tsugi: '次', tarinai: '足りない', kotowari: '断り', dare: '誰の許し' };
const kaku = (r) => '止まり：\n' + Object.entries(r).map(([k, v]) => `- ${MIDASHI[k]}：${v}`).join('\n') + '\n\nMARK: TOCHUU\n';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

if (process.argv[2] === 'ko') {
  const [, , , id, dir, seed] = process.argv;
  const R = rng(Number(seed)), kiroku = [];
  const ganko = R() < 0.2;   // 書き足さずに出し直す人
  for (let i = 0; i < 10; i++) {
    const x = R(); let r, kake;
    if (x < 0.4) { r = Object.assign({}, ZEN); kake = []; }
    else if (x < 0.75) { r = Object.assign({}, ZEN); const n = 1 + Math.floor(R() * 2); kake = []; while (kake.length < n) { const k = RAN[Math.floor(R() * 5)]; if (!kake.includes(k)) kake.push(k); } for (const k of kake) delete r[k]; }
    else if (x < 0.9) { r = Object.assign({}, KOTO); kake = []; }
    else { r = Object.assign({}, KOTO); delete r.dare; kake = ['dare']; }
    const kagi = `w${id}-${i}`, f = path.join(dir, kagi + '.md');
    let kai = 0, kakitashi = 0, te = 0, ms = 0, hajime = null, owari = null, kotoba = [];
    for (;;) {
      fs.writeFileSync(f, kaku(r));
      const t0 = Date.now();
      const p = cp.spawnSync(process.execPath, [AK, 'miru', f, '--jou', path.join(dir, 'jou'), '--kagi', kagi], { encoding: 'utf8', timeout: 15000 });
      ms += Date.now() - t0; te++;
      if (hajime === null) hajime = p.status;
      kotoba.push(p.stdout.trim());
      if (p.status !== 3) { owari = p.stdout.trim(); break; }
      kakitashi++;
      if (kakitashi > 3) { owari = '空回り'; break; }
      if (!ganko) { for (const k of kake) r[k] = k === 'dare' ? '本人' : ZEN[k]; }
      kai++;
    }
    kiroku.push({ kagi, kake, hajime, kakitashi, te, ms, owari, kotoba, koto: !!r.kotowari });
  }
  process.stdout.write(JSON.stringify({ id, ganko, kiroku }));
  process.exit(0);
}

const KAI = Number(process.argv[2] || 2), HITO = Number(process.argv[3] || 12);
function ikkai(n) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `akashi-onaji-${n}-`)); fs.mkdirSync(path.join(dir, 'jou'));
  const t0 = Date.now();
  return Promise.all(Array.from({ length: HITO }, (_, i) => new Promise((ok) => {
    const p = cp.spawn(process.execPath, [__filename, 'ko', String(100 + i), dir, String(n * 7919 + i * 104729)], { windowsHide: true });
    let o = ''; p.stdout.on('data', d => o += d); p.on('close', () => ok(JSON.parse(o)));
  }))).then((hito) => {
    const z = hito.flatMap(h => h.kiroku);
    const ayamari = z.filter(k => !k.kake.length && k.hajime === 3).length;   // 揃っているのに書き足させた
    const minogashi = z.filter(k => k.kake.length && k.hajime !== 3).length;   // 欠けているのに一回目で通した
    const karamawari = z.filter(k => k.kakitashi > 1).length;                 // 一つの止まりに二回以上の書き足し
    const kakeTsuki = z.filter(k => k.kake.length && k.kakitashi === 1 && /欠け/.test(k.owari)).length;
    const nobashi = z.filter(k => /試せ|別の道を試/.test(k.kotoba.join(' ').replace(/別の道は試さない/g, ''))).length;
    const tsuika = z.reduce((a, k) => a + (k.te - 1), 0), tsuikaMs = z.reduce((a, k) => a + (k.kakitashi ? k.ms : 0), 0);
    return { n, hito: HITO, ganko: hito.filter(h => h.ganko).length, tomari: z.length, kake: z.filter(k => k.kake.length).length,
      koto: z.filter(k => k.koto).length, ayamari, minogashi, karamawari, kakeTsuki, nobashi, tsuika, tsuikaMs,
      hitoMs: Math.round(z.reduce((a, k) => a + k.ms, 0) / z.reduce((a, k) => a + k.te, 0)), zenbu: Date.now() - t0 };
  });
}
(async () => {
  let ok = true;
  console.log('回\t人\t書き足さない人\t止まり\tうち欠け\tうち断り\t間違って止めた\t見逃した\t空回り\t二回目で欠けつき\t別の道を言った\t増えた手番\t増えた ms\t一回見る ms\t全部 ms');
  for (let n = 1; n <= KAI; n++) {
    const r = await ikkai(n);
    console.log([r.n, r.hito, r.ganko, r.tomari, r.kake, r.koto, r.ayamari, r.minogashi, r.karamawari, r.kakeTsuki, r.nobashi, r.tsuika, r.tsuikaMs, r.hitoMs, r.zenbu].join('\t'));
    if (r.ayamari || r.minogashi || r.karamawari || r.nobashi) ok = false;
  }
  console.log(ok ? '合う（間違って止めた 0・見逃した 0・空回り 0・別の道を言った 0）' : '合わない');
  process.exit(ok ? 0 : 1);
})();
