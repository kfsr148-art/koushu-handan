#!/usr/bin/env node
// 枠 1339 分け 10：印の付け直し（shirushiTsukeru）で、もう一つの台の印が消えるのを写しの列で起こす試し。
//   本物の列（koushu-state の nidaime）と本物の ~/.claude/kakari.js には一切書かない。
//   起こす kakari は、渡された kakari の写し（既定は w1337-shirushi/mae-ichidai.js を scratchpad へ写した物）。
//   列は KAKARI_STORE で scratchpad の下の置き場へ向ける。ログ・旗・家の道も全部 scratchpad へ向ける。
//
//   一回の試し（型 A：消える）：
//     1. 分けた枠（wake・枠の印 taken は無し）に紙 k1・k2 を置く。
//     2. 一代目が toru-na <枠> --kami k1 で k1 を取る（走りの控え hashiru に {k1, ichidai}）。
//     3. 二代目が shirushi（自分の仕事＝nidaime-run/k2.txt に生きている pid）で付け直す。
//     4. 一代目の hashiru が残っているかを数える（前 N・後 M）。消えた＝N − M。
//   一回の試し（型 B：飛ばした順）：
//     1. 分けた枠に紙 k1・k2、k2 は k1 の後（ato: {k2: [k1]}）。k1 は済んでいない。
//     2. 二代目が shirushi で k2 を付ける。k2 が hashiru に載れば「前の紙が済む前に取った」＝飛ばした順 1。
//
//   使い方：node tameshi-a.js [--kakari <kakari.js の道>] [--kai N] [--ba <scratchpad の下の作業の道>]
//   出る物：一行ずつ JSON。終わりに {kata:'A', mae, ato, kieta} と {kata:'B', tobashita}。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const SCRATCH = 'C:/Users/user/AppData/Local/Temp/claude/s/171461182924/scratchpad';
const BA = path.resolve(arg('--ba', path.join(SCRATCH, 'w1339-tameshi-a')));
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
const ichiHashiru = root => (itemOf(root).hashiru || []).filter(h => h.by === 'ichidai').length;
const nidaimeRun = (root, kami) => fs.writeFileSync(path.join(root, 'jibun-nidaime', 'nidaime-run', kami + '.txt'), process.pid + '|tameshi');

let mae = 0, ato = 0, tobashita = 0;
for (let i = 1; i <= KAI; i++) {
  // 型 A
  const ra = path.join(BA, 'A-' + NOW + '-' + i);
  oku(ra, { waku: WAKU, head: '枠 ' + WAKU + '：試し', wake: true, taken: null, kami: [K1, K2], kamiSumi: [], hashiru: [] });
  const t1 = kakari(ra, 'ichidai', ['toru-na', WAKU, '--kami', K1]);
  const n = ichiHashiru(ra);
  nidaimeRun(ra, K2);
  const s = kakari(ra, 'nidaime', ['shirushi']);
  const m = ichiHashiru(ra);
  mae += n; ato += m;
  console.log(JSON.stringify({ kata: 'A', kai: i, toru: { kami: t1.kami, wake: t1.wake }, shirushi: { tsuketa: s.tsuketa, hoka: s.hoka }, mae: n, ato: m, hashiru: itemOf(ra).hashiru.map(h => h.kami + ':' + h.by) }));
  // 型 B
  const rb = path.join(BA, 'B-' + NOW + '-' + i);
  oku(rb, { waku: WAKU, head: '枠 ' + WAKU + '：試し', wake: true, taken: null, kami: [K1, K2], kamiSumi: [], hashiru: [], ato: { [K2]: [K1] } });
  nidaimeRun(rb, K2);
  const s2 = kakari(rb, 'nidaime', ['shirushi']);
  const xb = itemOf(rb), tob = (xb.hashiru || []).some(h => h.kami === K2) && !(xb.kamiSumi || []).includes(K1) ? 1 : 0;
  tobashita += tob;
  console.log(JSON.stringify({ kata: 'B', kai: i, shirushi: { tsuketa: s2.tsuketa }, tobashita: tob, hashiru: (xb.hashiru || []).map(h => h.kami + ':' + h.by) }));
}
console.log(JSON.stringify({ kata: 'A', kakari: path.basename(MOTO), kai: KAI, mae, ato, kieta: mae - ato }));
console.log(JSON.stringify({ kata: 'B', kakari: path.basename(MOTO), kai: KAI, tobashita }));
