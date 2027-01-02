#!/usr/bin/env node
// 枠 1339 分け 28：分け 17 の ato.js の写しで、写しの列の刻（KAKARI_NOW）を一手ごとに30分進めて早回しし、
//   消えた印と飛ばした順を数える。本物の列（koushu-state の nidaime）・本物の ~/.claude/kakari.js・ntfy・push には触らない。
//   写しの kakari.js・列・ログ・家の道は全部 --ba（既定：この紙の作業場 ~/.claude/nidaime-jobs/w1339-shirushi-wake-28/ba）の下。
//   二台が同時に動く試しではない（一つの node の中で一代目・二代目を順に呼ぶ・刻は作り値）ので juurokunin.js は使わない。
//
//   列：分けた枠（wake・枠の印無し）8 つ × 紙 4 枚＝32 枚。どの枠も ato = { wake-3: [wake-1, wake-2], wake-4: [wake-3] }（juuroku-mae.js と同じ）。
//   一手：刻を 30 分進める → 二台を混ぜた順に一台ずつ：
//     ① 持っている紙ごとに、自分の {紙, 台} が hashiru に残っているかを見る。無く kamiSumi にも無ければ「消えた印」1。
//     ② 持っている紙ごとに、半分は済ませる（kekka を置いて sumi）、残りは持ち続けて付け直す（型 S：shirushi だけ＝job-sync の出来事の形／
//        型 N：nobasu の後に shirushi＝二代目の回りが仕事中に呼ぶ形）。消えていた紙を付け直せたら「付け直せた」、もう一台が持っていれば「二重」。
//     ③ 持つ紙が 2 枚より少なければ、済んでいない紙（hashiru に誰の印も無い・自分の持つ紙でない物。もう一台が持っているつもりの紙は外さない）を一枚選んで toruNa。取れたら、ato の前の紙が kamiSumi に揃っていなければ「飛ばした順」1。
//   数：消えた印・そのうち列の記録に hazushita が有った物・もう一台が持っていた物・飛ばした順・二重・取れた・済んだ・手の数。
//   使い方：node hayamawashi.js [--kakari <kakari.js の道>（既定 ato.js）] [--kai N（既定 10）] [--kata S|N|SN（既定 SN）] [--ba <道>] [--tane N]
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const BA = path.resolve(arg('--ba', path.join(os.homedir(), '.claude', 'nidaime-jobs', 'w1339-shirushi-wake-28', 'ba')));
const MOTO = path.resolve(arg('--kakari', path.join(__dirname, 'ato.js')));
const KAI = Number(arg('--kai', 10)) || 10, KATA = String(arg('--kata', 'SN')).split(''), TANE0 = Number(arg('--tane', 1339)) || 1339;
const STEP = 30 * 60, TE_MAX = 60, MOCHI_MAX = 2;
const repoTop = path.resolve(__dirname, '..').replace(/\\/g, '/').toLowerCase();
if (BA.replace(/\\/g, '/').toLowerCase().startsWith(repoTop)) { console.error('作業の道が clone の中：' + BA); process.exit(3); }
fs.mkdirSync(BA, { recursive: true });
const KD = path.join(BA, 'k-' + KATA.join('') + ((Number(arg('--tane', 1339)) || 1339) + 1)), KJ = path.join(KD, 'kakari.js');   // 同時に幾つ起こしても写しがぶつからないよう、種ごとに別の所
fs.mkdirSync(KD, { recursive: true });
fs.copyFileSync(MOTO, KJ);   // 写し（元は読むだけ）
fs.writeFileSync(path.join(KD, 'sumi-akashi.js'), "module.exports = { hantei: () => ({ kekka: 'sumi' }), yomu: () => null, commitOkOf: () => () => null, kotoKazuOf: () => 1 };\n");   // 済みの証拠は見ない（印の数だけを見る）
const T0 = 1798000000;   // 作り値の刻の始め（秒）
const STAMP = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');

function newRoot(root) {
  const st = path.join(root, 'store');
  for (const d of ['shigoto', 'narabi', 'kekka', 'temachi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  for (const d of ['jibun', 'log', 'home', 'akashi', 'repo']) fs.mkdirSync(path.join(root, d), { recursive: true });
  const items = [];
  for (let i = 0; i < 8; i++) {
    const w = String(1901 + i), ks = [1, 2, 3, 4].map(j => 'w' + w + '-haya-wake-' + j + '.md');
    for (const k of ks) fs.writeFileSync(path.join(st, 'shigoto', k), '# 試しの紙 ' + k + '\n\n量：5分\n\n1. 試し\n');
    items.push({ waku: w, head: '枠 ' + w + '：試し', wake: true, tier: 0, seq: i + 1, at: T0 - 600 + i, taken: null, sumi: null, kami: ks, kamiSumi: [], hashiru: [], ato: { [ks[2]]: [ks[0], ks[1]], [ks[3]]: [ks[2]] } });
  }
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq: 8, saisaki: null, items, kiroku: [], iki: { ichidai: { at: T0 }, nidaime: { at: T0 } } }, null, 1) + '\n');
  Object.assign(process.env, {
    KAKARI_STORE: st, KAKARI_HOME: path.join(root, 'home'), KAKARI_SAIYUSEN_DIR: path.join(root, 'log'), AKASHI_DIR: path.join(root, 'akashi'),
    KAKARI_JIBUN_DIR: path.join(root, 'jibun'), KAKARI_REPO: path.join(root, 'repo'), KAKARI_NOFETCH: '1', KAKARI_FREE_MB: '99999', KAKARI_IKI_MAI_S: '',
  });
  return st;
}
const rng = s => () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };

process.env.KAKARI_NOW = String(T0);
const K = require(KJ);
const rows = [];
for (const kata of KATA) for (let kai = 1; kai <= KAI; kai++) {
  const root = path.join(BA, 'kai-' + STAMP + '-' + kata + (TANE0 + kai)), sd = newRoot(root), S = () => K.dirStore(sd), R = rng(TANE0 + kai);
  const Q = () => JSON.parse(fs.readFileSync(path.join(sd, 'narabi', 'narabi.json'), 'utf8'));
  const item = w => Q().items.find(y => y.waku === String(w));
  const by = (x, n) => ((x && x.hashiru) || []).find(h => h.kami === n);
  const mochi = { ichidai: [], nidaime: [] };
  const c = { kieta: 0, kieta_hazushi: 0, kieta_hoka: 0, tsukeNaoshi: 0, niju: 0, tobashi: 0, toreta: 0, sunda: 0, dame: 0, te: 0 };
  const rei = { kieta: [], tobashi: [], niju: [] };
  let t = T0;
  for (let te = 1; te <= TE_MAX; te++) {
    t += STEP; process.env.KAKARI_NOW = String(t); c.te = te;
    const junban = R() < 0.5 ? ['ichidai', 'nidaime'] : ['nidaime', 'ichidai'];
    for (const who of junban) {
      const hoka = who === 'ichidai' ? 'nidaime' : 'ichidai';
      for (const n of mochi[who].slice()) {   // ①②
        const w = String(Number(K.wakuOfKami(n))), x = item(w), h = by(x, n);
        let kieta = false;
        if (!(h && h.by === who) && !(x.kamiSumi || []).includes(n)) {
          kieta = true; c.kieta++;
          const hz = (Q().kiroku || []).some(k => k.ji === 'hazushita' && k.waku === w && k.kara === who && (k.kami || []).includes(n));
          if (hz) c.kieta_hazushi++;
          if (h && h.by === hoka) c.kieta_hoka++;
          if (rei.kieta.length < 3) rei.kieta.push(kata + kai + ' 手' + te + ' ' + n + ' ' + who + (hz ? ' hazushita' : '') + (h ? ' ima ' + h.by : ''));
        }
        if (R() < 0.5) {
          if (h && h.by === hoka) { c.niju++; if (rei.niju.length < 3) rei.niju.push(kata + kai + ' 手' + te + ' ' + n + ' ' + who + ' と ' + hoka + '（済ませる時）'); }
          fs.writeFileSync(path.join(sd, 'kekka', n), 'answer\n');
          const s = K.sumi(S(), who, w, n);
          if (s && s.dame) c.dame++; else c.sunda++;
          mochi[who] = mochi[who].filter(y => y !== n);
          continue;
        }
        if (kata === 'N') K.nobasu(S(), who);
        const s = K.shirushi(S(), who, [{ waku: w, kami: n }]);
        const x2 = item(w), h2 = by(x2, n);
        if (kieta && h2 && h2.by === who) c.tsukeNaoshi++;
        if (h2 && h2.by === hoka) { c.niju++; if (rei.niju.length < 3) rei.niju.push(kata + kai + ' 手' + te + ' ' + n + ' ' + who + ' と ' + hoka); mochi[who] = mochi[who].filter(y => y !== n); }
        if (s && s.dame) c.dame++;
      }
      if (mochi[who].length < MOCHI_MAX) {   // ③
        const d = Q(), aki = [];
        for (const x of d.items) if (!x.sumi) for (const n of x.kami) if (!(x.kamiSumi || []).includes(n) && !by(x, n) && !mochi[who].includes(n)) aki.push([x.waku, n]);
        if (aki.length) {
          const [w, n] = aki[Math.floor(R() * aki.length)];
          const r = K.toruNa(S(), who, w, n);
          if (r && r.waku && Array.isArray(r.hashiru) && by(item(w), n) && by(item(w), n).by === who) {
            c.toreta++; mochi[who].push(n);
            const x1 = item(w), mae = ((x1.ato || {})[n] || []).filter(m => !(x1.kamiSumi || []).includes(m));
            if (mae.length) { c.tobashi++; if (rei.tobashi.length < 3) rei.tobashi.push(kata + kai + ' 手' + te + ' ' + n + ' <- ' + mae.join(',') + ' ' + who); }
          }
        }
      }
    }
    if (Q().items.every(x => x.sumi) && !mochi.ichidai.length && !mochi.nidaime.length) break;
  }
  const q = Q();
  const row = Object.assign({ kata, kai, tane: TANE0 + kai, nokori: q.items.filter(x => !x.sumi).length, hazushitaKiroku: (q.kiroku || []).filter(k => k.ji === 'hazushita').length }, c, { rei });
  rows.push(row); console.log(JSON.stringify(row));
}
const sum = (kata, k) => rows.filter(r => r.kata === kata).reduce((a, r) => a + r[k], 0);
const matome = { matome: true, kakari: path.basename(MOTO), kai: KAI, step: '30分', keys: {} };
for (const kata of KATA) { matome.keys[kata] = {}; for (const k of ['kieta', 'kieta_hazushi', 'kieta_hoka', 'tsukeNaoshi', 'niju', 'tobashi', 'toreta', 'sunda', 'dame', 'te', 'nokori', 'hazushitaKiroku']) matome.keys[kata][k] = sum(kata, k); }
fs.writeFileSync(path.join(BA, 'kekka-' + STAMP + '-' + KATA.join('') + (TANE0 + 1) + '.json'), JSON.stringify({ rows, matome }, null, 1) + '\n');
console.log(JSON.stringify(matome));
