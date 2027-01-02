#!/usr/bin/env node
// 枠 1339 分け 2：分け 10 の試し（tameshi-a.js の型 A）の役を入れ替え、付け直すのが一代目の時に二代目の印が残るかを写しの列で測る。
//   本物の列（koushu-state の nidaime）と本物の ~/.claude/kakari.js には一切書かない。
//   起こす kakari は、渡された kakari の写し（既定は同じ所の ato.js＝分け 17）を作業の道へ写した物。
//   作業の道はこの機械の一時置き場（os.tmpdir()）の下だけ（tameshi-a.js の道は別の機械の scratchpad に決め打ちで、ここでは使えない）。
//
//   一回の試し：
//     1. 分けた枠（wake・taken 無し）に紙 k1・k2 を置く。
//     2. 二代目が toru-na <枠> --kami k2 で k2 を取る（hashiru に {k2, nidaime}）。
//     3. 一代目が shirushi で付け直す。一代目の自分の仕事は二通り：
//          型 R：nidaime-run/k1.txt に生きている pid（紙の名の有る付け直し）
//          型 J：job-steps.txt の「仕事: 枠 1339」と未了の段（紙の名の無い付け直し・一代目のふだんの形）
//     4. 二代目の hashiru が残っているか（前 N・後 M）と、全体の印 taken が付いたかを数える。
//
//   使い方：node tameshi-a-ichi.js [--kakari <kakari.js の道>] [--kai N] [--ba <一時置き場の下の作業の道>]
//   出る物：一行ずつ JSON。終わりに型ごとの {kata, kakari, kai, mae, ato, kieta, taken}。
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const TMP = path.resolve(os.tmpdir());
const BA = path.resolve(arg('--ba', path.join(TMP, 'w1339-tameshi-a-ichi')));
const KAI = Number(arg('--kai', 3)) || 3;
const MOTO = path.resolve(arg('--kakari', path.join(__dirname, 'ato.js')));
const WAKU = '1339', K1 = 'w1339-tameshi-wake-1.md', K2 = 'w1339-tameshi-wake-2.md';

// 本物に書かない見張り：作業の道は一時置き場の下だけ
if (!BA.toLowerCase().startsWith(TMP.toLowerCase() + path.sep)) { console.error('作業の道が一時置き場の外：' + BA); process.exit(3); }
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
const niHashiru = root => (itemOf(root).hashiru || []).filter(h => h.by === 'nidaime').length;

const kei = { R: { mae: 0, ato: 0, taken: 0 }, J: { mae: 0, ato: 0, taken: 0 } };
for (let i = 1; i <= KAI; i++) {
  for (const kata of ['R', 'J']) {
    const ra = path.join(BA, kata + '-' + NOW + '-' + i);
    oku(ra, { waku: WAKU, head: '枠 ' + WAKU + '：試し', wake: true, taken: null, kami: [K1, K2], kamiSumi: [], hashiru: [] });
    const t2 = kakari(ra, 'nidaime', ['toru-na', WAKU, '--kami', K2]);
    const n = niHashiru(ra);
    const jd = path.join(ra, 'jibun-ichidai');
    if (kata === 'R') fs.writeFileSync(path.join(jd, 'nidaime-run', K1 + '.txt'), process.pid + '|tameshi');
    else fs.writeFileSync(path.join(jd, 'job-steps.txt'), '仕事: 枠 ' + WAKU + '（試し）\n[ ] 段 1\n');
    const s = kakari(ra, 'ichidai', ['shirushi']);
    const x = itemOf(ra), m = niHashiru(ra), tk = x.taken && x.taken.by ? 1 : 0;
    kei[kata].mae += n; kei[kata].ato += m; kei[kata].taken += tk;
    console.log(JSON.stringify({ kata, kai: i, toru: { kami: t2.kami, wake: t2.wake }, shirushi: { tsuketa: s.tsuketa, hoka: s.hoka }, mae: n, ato: m, taken: x.taken ? x.taken.by : null, hashiru: (x.hashiru || []).map(h => h.kami + ':' + h.by) }));
  }
}
for (const kata of ['R', 'J']) console.log(JSON.stringify({ kata, kakari: path.basename(MOTO), kai: KAI, mae: kei[kata].mae, ato: kei[kata].ato, kieta: kei[kata].mae - kei[kata].ato, taken: kei[kata].taken }));
