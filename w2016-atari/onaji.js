#!/usr/bin/env node
'use strict';
// w2016-atari/onaji.js — 紙 2016 の 12 人同時：写し（os.tmpdir() の w2016-onaji-<回>-<刻>）に
//   iki/kensan.jsonl（本物の写し・日を昨日に替える）と nidaime-jobs/<名>/prompt.txt（本物の紙の写し）を置き、
//   12 人（node の子）が写しの kensan.js（紙 2016 の直し入り）を 5 回ずつ打って記録に一行ずつ足す。
//   その間ずっと親が atari.js で数え、
//     壊れた行（改行で閉じた行が読めない）    0 のはず
//     数え違い（種ごとの計の和 ≠ 行の数・行の数が減る） 0 のはず
//   を見る。12 人が済んだ後、行の数＝はじめ＋60、種と結果ごとの数＝子が打った物どおり、
//   日ごとの表（iki/atari-hi.tsv）は昨日の種ごとの行がちょうど一つずつで本物の昨日の数どおり、かを見る。
//   使い方：node onaji.js <回の番号>（一回ずつ打つ）。本物の ~/.claude には書かない（読むのは kensan.jsonl と紙だけ）。
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const HOME = os.homedir();
const HERE = __dirname;
const atari = require(path.join(HERE, 'atari.js'));
const pad = n => String(n).padStart(2, '0');
const hiOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const N_HITO = 12, N_KAI = 5;
const kai = process.argv[2] || '1';

const root = path.join(os.tmpdir(), 'w2016-onaji-' + kai + '-' + Date.now());
const iki = path.join(root, 'iki'), jobs = path.join(root, 'nidaime-jobs');
fs.mkdirSync(iki, { recursive: true }); fs.mkdirSync(jobs, { recursive: true });
for (const f of ['kensan.js', 'atari.js']) fs.copyFileSync(path.join(HERE, f), path.join(root, f));

// 本物の記録の写し（日を昨日に替える）と、紙の写し
const kino = hiOf(new Date(Date.now() - 864e5)), kyou = hiOf(new Date());
const moto = atari.yomu(path.join(HOME, '.claude', 'iki', 'kensan.jsonl')).rows;
const names = [...new Set(moto.map(r => r.na))];
for (const n of names) {
  const b = n.replace(/\.md$/, ''); const src = path.join(HOME, '.claude', 'nidaime-jobs', b, 'prompt.txt');
  fs.mkdirSync(path.join(jobs, b), { recursive: true });
  try { fs.copyFileSync(src, path.join(jobs, b, 'prompt.txt')); } catch { }
}
fs.writeFileSync(path.join(iki, 'kensan.jsonl'), moto.map(r => JSON.stringify(Object.assign({}, r, { hi: kino }))).join('\n') + '\n');
const hajime = moto.length;
const opt = { kiroku: iki, jobs };
const kinoKazu = atari.kazoe(opt).hi[kino];

// 返りの三つ：合う・合わない・形が無い
fs.writeFileSync(path.join(root, 'yoi.js'), 'module.exports = 1;\n');
fs.writeFileSync(path.join(root, 'warui.js'), 'module.exports = (;\n');
const KAERI = [
  ['合う', '確かめ：node --check ' + path.join(root, 'yoi.js') + '\n出るはず：通る\n'],
  ['合わない', '確かめ：node --check ' + path.join(root, 'warui.js') + '\n出るはず：通る\n'],
  ['形が無い', '確かめの行が無い返り\n'],
];
KAERI.forEach(([, t], i) => fs.writeFileSync(path.join(root, 'kaeri-' + i + '.txt'), t));
const plan = (i, j) => ({ k: (i + j) % 3, na: names[(i * N_KAI + j) % names.length] });

// 子：kensan.js を 5 回（一回ずつ別の node で）
const kodomo = [];
for (let i = 0; i < N_HITO; i++) {
  kodomo.push(new Promise(res => {
    let j = 0;
    const tsugi = () => {
      if (j >= N_KAI) return res();
      const p = plan(i, j++);
      const ch = cp.spawn(process.execPath, [path.join(root, 'kensan.js'), path.join(root, 'kaeri-' + p.k + '.txt'), '--dir', root, '--json', '--kiroku', iki, '--na', p.na], { cwd: root, windowsHide: true, stdio: 'ignore' });
      ch.on('close', tsugi); ch.on('error', tsugi);
    };
    tsugi();
  }));
}

let owari = false, kai_kazu = 0, kowareta = 0, chigai = 0, mae = 0;
const t0 = Date.now();
const miru = () => {
  const k = atari.kazoe(opt); kai_kazu++;
  kowareta += k.kowareta;
  let s = 0; for (const b of Object.values(k.zen)) s += b.kei;
  if (s !== k.gyou || k.gyou < mae) chigai++;
  mae = k.gyou;
};
(async () => {
  const loop = (async () => { while (!owari) { miru(); await new Promise(r => setTimeout(r, 15)); } })();
  await Promise.all(kodomo); owari = true; await loop; miru();
  const k = atari.kazoe(opt);
  // 子が打った物どおりか
  const want = {};
  for (let i = 0; i < N_HITO; i++) for (let j = 0; j < N_KAI; j++) {
    const p = plan(i, j); const s = atari.shuOf(atari.kamiOf(jobs, p.na)); const kk = KAERI[p.k][0];
    want[s + '/' + kk] = (want[s + '/' + kk] || 0) + 1;
  }
  const got = {};
  for (const [s, h] of Object.entries(k.hi[kyou] || {})) for (const kk of atari.KEKKA) if (h[kk]) got[s + '/' + kk] = h[kk];
  const awanai = Object.keys(Object.assign({}, want, got)).filter(x => want[x] !== got[x]);
  // 日ごとの表
  const hyou = fs.readFileSync(path.join(iki, 'atari-hi.tsv'), 'utf8').trim().split(/\r?\n/).slice(1);
  const kinoGyou = hyou.filter(l => l.startsWith(kino + '\t'));
  const shus = kinoGyou.map(l => l.split('\t')[1]);
  const dabur = shus.length - new Set(shus).size;
  const hyouZure = kinoGyou.filter(l => { const c = l.split('\t'); const b = kinoKazu[c[1]]; return !b || +c[2] !== b['合う'] || +c[3] !== b['合わない'] || +c[4] !== b['形が無い'] || +c[6] !== b.kei; }).length
    + Object.keys(kinoKazu).filter(s => !shus.includes(s)).length;
  const kyouGyou = hyou.filter(l => l.startsWith(kyou + '\t')).length;
  const kekka = {
    kai, hito: N_HITO, kaisuu: N_KAI, hajime, owari: k.gyou, fueta: k.gyou - hajime, nozomi: N_HITO * N_KAI,
    kazoeta: kai_kazu, kowareta, kazoe_chigai: chigai, shu_kekka_zure: awanai.length,
    hyou_kino_gyou: kinoGyou.length, hyou_daburi: dabur, hyou_zure: hyouZure, hyou_kyou_gyou: kyouGyou,
    byou: (Date.now() - t0) / 1000, utsushi: root,
  };
  const ok = kekka.fueta === kekka.nozomi && !kowareta && !chigai && !awanai.length && !dabur && !hyouZure && !kyouGyou && kinoGyou.length > 0;
  console.log(JSON.stringify(kekka));
  console.log(ok ? '合う（数え違い 0・壊れた行 0）' : '合わない' + (awanai.length ? '：' + awanai.join(',') : ''));
  process.exit(ok ? 0 : 1);
})();
