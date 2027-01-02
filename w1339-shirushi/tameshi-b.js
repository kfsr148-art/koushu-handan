#!/usr/bin/env node
// 枠 1339 分け 11：印の付け直し（shirushiTsukeru）の後、前の紙が済んでいない紙が取れてしまうのを写しの列で起こす試し。
//   本物の列（koushu-state の nidaime）と本物の ~/.claude/kakari.js には一切書かない。
//   起こす kakari は、渡された kakari の写し（既定は w1337-shirushi/mae-ichidai.js を scratchpad へ写した物）。
//   列は KAKARI_STORE で scratchpad の下の置き場へ向ける。ログ・旗・家の道も全部 scratchpad へ向ける（tameshi-a.js と同じ立て方）。
//
//   どの回も：分けた枠（wake・taken 無し）に紙 k1・k2、k2 は k1 の後（ato: {k2: [k1]}）。k1 は済んでいない（kamiSumi 空）。
//   見比べ（toru-na）：二代目が toru-na <枠> --kami k2。maeMada で断られる＝取れない（正しい側）。
//   道 1（1206 行・taken 無しの枝）：二代目が shirushi（nidaime-run/k2.txt に生きている pid）。k2 が hashiru に載れば取れた。
//   道 2（1210 行・taken 有りの枝）：二代目が先に k1 を shirushi で付け（taken＝nidaime・hashiru＝[k1]）、
//          続けて k2 を shirushi で付け直す。k1 は走りかけで済んでいない。k2 が hashiru に載れば取れた。
//   どちらの枝も maeMada を見ない所（mae-ichidai.js 1194〜1212 行）。
//
//   使い方：node tameshi-b.js [--kakari <kakari.js の道>] [--kai N] [--ba <scratchpad の下の作業の道>]
//   出る物：一行ずつ JSON。終わりに {matome, toruNa_toreta, michi1_toreta, michi2_toreta, toreta, toretaKami, maeKami}。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const SCRATCH = 'C:/Users/user/AppData/Local/Temp/claude/s/171461182924/scratchpad';
const BA = path.resolve(arg('--ba', path.join(SCRATCH, 'w1339-tameshi-b')));
const KAI = Number(arg('--kai', 3)) || 3;
const MOTO = path.resolve(arg('--kakari', path.join(__dirname, '..', 'w1337-shirushi', 'mae-ichidai.js')));
const WAKU = '1339', K1 = 'w1339-tameshi-wake-1.md', K2 = 'w1339-tameshi-wake-2.md';

// 本物に書かない見張り：作業の道は scratchpad の下だけ
if (!BA.replace(/\\/g, '/').toLowerCase().startsWith(SCRATCH.toLowerCase())) { console.error('作業の道が scratchpad の外：' + BA); process.exit(3); }
fs.mkdirSync(BA, { recursive: true });
const KAKARI = path.join(BA, 'kakari.js');
fs.copyFileSync(MOTO, KAKARI);   // 写しを起こす（元は読むだけ）

const NOW = Math.floor(Date.now() / 1000);
function oku(root, item) {
  const d = { v: 1, seq: 1, saisaki: null, items: [item], kiroku: [], iki: { ichidai: { at: NOW }, nidaime: { at: NOW } } };
  fs.mkdirSync(path.join(root, 'store', 'narabi'), { recursive: true });
  fs.mkdirSync(path.join(root, 'store', 'shigoto'), { recursive: true });
  fs.writeFileSync(path.join(root, 'store', 'narabi', 'narabi.json'), JSON.stringify(d, null, 1) + '\n');
  for (const k of item.kami) fs.writeFileSync(path.join(root, 'store', 'shigoto', k), '# 試しの紙 ' + k + '\n\n量：5分\n\n1. 試し\n');
  for (const who of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(root, 'jibun-' + who, 'nidaime-run'), { recursive: true });
  fs.mkdirSync(path.join(root, 'log'), { recursive: true });
}
function kakari(root, who, args) {
  const env = Object.assign({}, process.env, {
    KAKARI_STORE: path.join(root, 'store'), KAKARI_ME: who, KAKARI_HOME: path.join(root, 'home'),
    KAKARI_SAIYUSEN_DIR: path.join(root, 'log'), AKASHI_DIR: path.join(root, 'akashi'), KAKARI_JIBUN_DIR: path.join(root, 'jibun-' + who),
    KAKARI_REPO: path.join(root, 'repo'), KAKARI_NOFETCH: '1', KAKARI_FREE_MB: '99999', KAKARI_NOW: String(NOW),
  });
  const r = cp.spawnSync(process.execPath, [KAKARI, ...args], { env, encoding: 'utf8', timeout: 8000 });
  let j = null; try { j = JSON.parse(String(r.stdout).trim().split(/\r?\n/).pop()); } catch (e) { j = { raw: r.stdout, err: r.stderr, status: r.status }; }
  return j;
}
const narabi = root => JSON.parse(fs.readFileSync(path.join(root, 'store', 'narabi', 'narabi.json'), 'utf8'));
const itemOf = root => narabi(root).items.find(y => y.waku === WAKU);
const runDir = root => path.join(root, 'jibun-nidaime', 'nidaime-run');
const nidaimeRun = (root, kami) => fs.writeFileSync(path.join(runDir(root), kami + '.txt'), process.pid + '|tameshi');
const nidaimeRunOwari = (root, kami) => fs.renameSync(path.join(runDir(root), kami + '.txt'), path.join(runDir(root), kami + '.owari'));   // 消さずに名を変えて外す
const umu = () => ({ waku: WAKU, head: '枠 ' + WAKU + '：試し', wake: true, taken: null, kami: [K1, K2], kamiSumi: [], hashiru: [], ato: { [K2]: [K1] } });
// 取れた＝k2 が hashiru に載り、k2 の前の紙（ato[k2]）のどれかが kamiSumi に無い
const toretaKa = x => {
  const mae = ((x.ato || {})[K2] || []).filter(m => !(x.kamiSumi || []).includes(m));
  return (x.hashiru || []).some(h => h.kami === K2) && mae.length ? mae : null;
};

let nToruNa = 0, n1 = 0, n2 = 0;
const toretaKami = new Set(), maeKami = new Set();
for (let i = 1; i <= KAI; i++) {
  // 見比べ：toru-na は maeMada で断る
  const r0 = path.join(BA, 'T-' + NOW + '-' + i);
  oku(r0, umu());
  const t0 = kakari(r0, 'nidaime', ['toru-na', WAKU, '--kami', K2]);
  const m0 = toretaKa(itemOf(r0)); if (m0) { nToruNa++; toretaKami.add(K2); m0.forEach(m => maeKami.add(m)); }
  console.log(JSON.stringify({ michi: 'toru-na', kai: i, kotae: { maeMada: t0.maeMada, kami: t0.kami }, toreta: m0 ? 1 : 0, hashiru: (itemOf(r0).hashiru || []).map(h => h.kami + ':' + h.by) }));
  // 道 1：taken 無しの枝（1206 行）
  const r1 = path.join(BA, 'M1-' + NOW + '-' + i);
  oku(r1, umu());
  nidaimeRun(r1, K2);
  const s1 = kakari(r1, 'nidaime', ['shirushi']);
  const x1 = itemOf(r1), m1 = toretaKa(x1); if (m1) { n1++; toretaKami.add(K2); m1.forEach(m => maeKami.add(m)); }
  console.log(JSON.stringify({ michi: 1, kai: i, shirushi: { tsuketa: s1.tsuketa }, toreta: m1 ? 1 : 0, mae: m1 || [], kamiSumi: x1.kamiSumi || [], hashiru: (x1.hashiru || []).map(h => h.kami + ':' + h.by) }));
  // 道 2：taken 有りの枝（1210 行）＝付け直しの後
  const r2 = path.join(BA, 'M2-' + NOW + '-' + i);
  oku(r2, umu());
  nidaimeRun(r2, K1);
  const s2a = kakari(r2, 'nidaime', ['shirushi']);
  const xa = itemOf(r2), takenA = xa.taken ? xa.taken.by : null, hashA = (xa.hashiru || []).map(h => h.kami);
  nidaimeRunOwari(r2, K1); nidaimeRun(r2, K2);   // k1 は走りかけ（済みにしない）のまま、k2 の仕事へ
  const s2b = kakari(r2, 'nidaime', ['shirushi']);
  const x2 = itemOf(r2), m2 = toretaKa(x2); if (m2) { n2++; toretaKami.add(K2); m2.forEach(m => maeKami.add(m)); }
  console.log(JSON.stringify({ michi: 2, kai: i, ichi: { tsuketa: s2a.tsuketa, taken: takenA, hashiru: hashA }, ni: { tsuketa: s2b.tsuketa, kakanai: s2b.kakanai }, toreta: m2 ? 1 : 0, mae: m2 || [], kamiSumi: x2.kamiSumi || [], hashiru: (x2.hashiru || []).map(h => h.kami + ':' + h.by) }));
}
console.log(JSON.stringify({ matome: true, kakari: path.basename(MOTO), kai: KAI, toruNa_toreta: nToruNa, michi1_toreta: n1, michi2_toreta: n2, toreta: n1 + n2, toretaKami: [...toretaKami], maeKami: [...maeKami] }));
