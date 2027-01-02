#!/usr/bin/env node
// 枠 1339 分け 25：途中で返って続きの紙に替わった時も、印の付け直し（shirushiTsukeru）の後に順（ato）を守るかを写しの列で見る試し。
//   本物の列（koushu-state の nidaime）と本物の ~/.claude/kakari.js には一切書かない（tameshi-b.js と同じ立て方・作業の道は一時の場所の下だけ）。
//
//   どの回も：分けた枠（wake・taken 無し）に紙 k1・k2、k2 は k1 の後（ato: {k2: [k1]}）。
//   はじめに二代目が k1 を toru-na で取り、tochuu <枠> --kami <残り> --moto k1 で途中で返す。
//     → k1 は kamiSumi へ入り、続きの紙 k1-tsuzuki-1 が kami に足され、ato[k2] に続きの紙も足される（atoKaeru）。続きの紙はまだ済んでいない。
//   見比べ（toru-na）：二代目が toru-na <枠> --kami k2。maeMada（続きの紙）で断られる＝取れない（正しい側）。
//   道 1（taken 無しの枝）：二代目が shirushi（nidaime-run/k2.txt に生きている pid）。k2 が hashiru に載れば順を破って取れた。
//   道 2（付け直しの後）：二代目が先に続きの紙を shirushi で付け（hashiru＝[続き]）、続けて k2 を shirushi で付け直す。
//          続きの紙は走りかけで済んでいない。k2 が hashiru に載れば順を破って取れた。
//
//   使い方：node tameshi-d.js --kakari <kakari.js の道> [--kai N] [--ba <一時の場所の下の作業の道>]
//   出る物：一行ずつ JSON。終わりに {matome, toruNa_toreta, michi1_toreta, michi2_toreta, toreta, tsuzukiTsuketa, maeKami}。
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const SCRATCH = path.join(os.tmpdir(), 'w1339-tameshi-d').replace(/\\/g, '/');
const BA = path.resolve(arg('--ba', SCRATCH));
const KAI = Number(arg('--kai', 3)) || 3;
const MOTO = path.resolve(arg('--kakari', path.join(__dirname, 'ato.js')));
const WAKU = '1339', K1 = 'w1339-tameshi-wake-1.md', K2 = 'w1339-tameshi-wake-2.md', KT = 'w1339-tameshi-wake-1-tsuzuki-1.md';

if (!BA.replace(/\\/g, '/').toLowerCase().startsWith(SCRATCH.toLowerCase())) { console.error('作業の道が一時の場所の外：' + BA); process.exit(3); }
fs.mkdirSync(BA, { recursive: true });
const KAKARI = path.join(BA, 'kakari-' + path.basename(MOTO));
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
  fs.writeFileSync(path.join(root, 'nokori.md'), '# 試しの紙の残り\n\n量：5分\n\n1. 残りの試し\n');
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
const hashiruOf = x => (x.hashiru || []).map(h => h.kami + ':' + h.by);
// 取れた＝k2 が hashiru に載り、k2 の前の紙（ato[k2]）のどれかが kamiSumi に無い
const toretaKa = x => {
  const mae = ((x.ato || {})[K2] || []).filter(m => !(x.kamiSumi || []).includes(m));
  return (x.hashiru || []).some(h => h.kami === K2) && mae.length ? mae : null;
};
// k1 を取って途中で返し、続きの紙に替える
function kaesu(root) {
  const t = kakari(root, 'nidaime', ['toru-na', WAKU, '--kami', K1]);
  const c = kakari(root, 'nidaime', ['tochuu', WAKU, '--kami', path.join(root, 'nokori.md'), '--moto', K1]);
  const x = itemOf(root);
  return { toru: { kami: t.kami, maeMada: t.maeMada }, tochuu: { kami: c.kami, kawari: x.tochuu && x.tochuu.kawari, dame: c.dame, why: c.why }, kami: x.kami, kamiSumi: x.kamiSumi || [], atoK2: (x.ato || {})[K2] || [], hashiru: hashiruOf(x) };
}

let nToruNa = 0, n1 = 0, n2 = 0, nTsuzuki = 0, nKaesuDame = 0;
const maeKami = new Set();
for (let i = 1; i <= KAI; i++) {
  // 見比べ：toru-na
  const r0 = path.join(BA, 'T-' + NOW + '-' + i);
  oku(r0, umu());
  const k0 = kaesu(r0); if (k0.tochuu.kami !== KT || !k0.atoK2.includes(KT)) nKaesuDame++;
  const t0 = kakari(r0, 'nidaime', ['toru-na', WAKU, '--kami', K2]);
  const m0 = toretaKa(itemOf(r0)); if (m0) { nToruNa++; m0.forEach(m => maeKami.add(m)); }
  console.log(JSON.stringify({ michi: 'toru-na', kai: i, kaesu: k0, kotae: { maeMada: t0.maeMada, kami: t0.kami }, toreta: m0 ? 1 : 0, hashiru: hashiruOf(itemOf(r0)) }));
  // 道 1：taken 無しの枝で k2 に印を付けにいく
  const r1 = path.join(BA, 'M1-' + NOW + '-' + i);
  oku(r1, umu());
  const k1 = kaesu(r1); if (k1.tochuu.kami !== KT || !k1.atoK2.includes(KT)) nKaesuDame++;
  nidaimeRun(r1, K2);
  const s1 = kakari(r1, 'nidaime', ['shirushi']);
  const x1 = itemOf(r1), m1 = toretaKa(x1); if (m1) { n1++; m1.forEach(m => maeKami.add(m)); }
  console.log(JSON.stringify({ michi: 1, kai: i, kaesu: { kami: k1.tochuu.kami, atoK2: k1.atoK2 }, shirushi: { tsuketa: s1.tsuketa }, toreta: m1 ? 1 : 0, mae: m1 || [], kamiSumi: x1.kamiSumi || [], hashiru: hashiruOf(x1) }));
  // 道 2：続きの紙に印を付けた後、k2 へ付け直す
  const r2 = path.join(BA, 'M2-' + NOW + '-' + i);
  oku(r2, umu());
  const k2 = kaesu(r2); if (k2.tochuu.kami !== KT || !k2.atoK2.includes(KT)) nKaesuDame++;
  nidaimeRun(r2, KT);
  const s2a = kakari(r2, 'nidaime', ['shirushi']);
  const xa = itemOf(r2), hashA = hashiruOf(xa); if ((xa.hashiru || []).some(h => h.kami === KT)) nTsuzuki++;
  nidaimeRunOwari(r2, KT); nidaimeRun(r2, K2);   // 続きの紙は走りかけ（済みにしない）のまま、k2 の仕事へ
  const s2b = kakari(r2, 'nidaime', ['shirushi']);
  const x2 = itemOf(r2), m2 = toretaKa(x2); if (m2) { n2++; m2.forEach(m => maeKami.add(m)); }
  console.log(JSON.stringify({ michi: 2, kai: i, kaesu: { kami: k2.tochuu.kami, atoK2: k2.atoK2 }, ichi: { tsuketa: s2a.tsuketa, hashiru: hashA }, ni: { tsuketa: s2b.tsuketa, kakanai: s2b.kakanai }, toreta: m2 ? 1 : 0, mae: m2 || [], kamiSumi: x2.kamiSumi || [], hashiru: hashiruOf(x2) }));
}
console.log(JSON.stringify({ matome: true, kakari: path.basename(MOTO), kai: KAI, kaesuDame: nKaesuDame, toruNa_toreta: nToruNa, michi1_toreta: n1, michi2_toreta: n2, toreta: n1 + n2, tsuzukiTsuketa: nTsuzuki, maeKami: [...maeKami] }));
