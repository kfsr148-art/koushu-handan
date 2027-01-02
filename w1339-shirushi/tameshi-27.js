#!/usr/bin/env node
// 枠 1339 分け 27：分け 17 の ato.js で、再起動の後の付け直しで自分の印が戻り、もう一つの台の印も残るかを写しの列で測る。
//   本物の列（koushu-state の nidaime）と本物の ~/.claude/kakari.js には一切書かない。
//   起こす kakari は、渡された kakari の写し（既定は同じ所の ato.js＝分け 17）を作業の道へ写した物。
//   作業の道はこの機械の一時置き場（os.tmpdir()）の下だけ。刻は KAKARI_NOW で進める（待たない）。
//
//   一回の試し（型 N＝二代目が再起動・型 I＝一代目が再起動。再起動する台を A、もう一台を B と書く）：
//     1. 分けた枠（wake・taken 無し）に紙 k1・k2 を置く。B が toru-na で k1、A が toru-na で k2 を取る（刻 T0）。
//     2. A が再起動して黙る：刻を A の生きている印の切れ目（二代目 30分・一代目 60分）の 1分後へ進め、B が ima を呼ぶ
//        → B の hazusu が A の k2 を hashiru から外す（外れた数を数える）。
//     3. 再起動の後の A：jibun-A/nidaime-run/k2.txt に生きている pid を置き、A が shirushi（引数なし＝自分の仕事を読む）で付け直す。
//     4. A の k2 が hashiru に戻ったか・B の k1 が残ったか・全体の印 taken が付いたかを数える。
//
//   使い方：node tameshi-27.js [--kakari <kakari.js の道>] [--kai N] [--ba <一時置き場の下の作業の道>]
//   出る物：一行ずつ JSON。終わりに型ごとの {kata, kakari, kai, hazureta, modotta, nokotta, taken}。
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const TMP = path.resolve(os.tmpdir());
const BA = path.resolve(arg('--ba', path.join(TMP, 'w1339-tameshi-27')));
const KAI = Number(arg('--kai', 3)) || 3;
const MOTO = path.resolve(arg('--kakari', path.join(__dirname, 'ato.js')));
const WAKU = '1339', K1 = 'w1339-tameshi-wake-1.md', K2 = 'w1339-tameshi-wake-2.md';
const KIRE = { ichidai: 60 * 60, nidaime: 30 * 60 };

if (!BA.toLowerCase().startsWith(TMP.toLowerCase() + path.sep)) { console.error('作業の道が一時置き場の外：' + BA); process.exit(3); }
fs.mkdirSync(BA, { recursive: true });
const KAKARI = path.join(BA, 'kakari.js');
fs.copyFileSync(MOTO, KAKARI);   // 写しを起こす（元は読むだけ）

const T0 = Math.floor(Date.now() / 1000);
function oku(root, item) {
  const d = { v: 1, seq: 1, saisaki: null, items: [item], kiroku: [], iki: { ichidai: { at: T0 }, nidaime: { at: T0 } } };
  fs.mkdirSync(path.join(root, 'store', 'narabi'), { recursive: true });
  fs.mkdirSync(path.join(root, 'store', 'shigoto'), { recursive: true });
  fs.writeFileSync(path.join(root, 'store', 'narabi', 'narabi.json'), JSON.stringify(d, null, 1) + '\n');
  for (const k of item.kami) fs.writeFileSync(path.join(root, 'store', 'shigoto', k), '# 試しの紙 ' + k + '\n\n量：5分\n\n1. 試し\n');
  for (const who of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(root, 'jibun-' + who, 'nidaime-run'), { recursive: true });
  fs.mkdirSync(path.join(root, 'log'), { recursive: true });
}
function kakari(root, who, now, args) {
  const env = Object.assign({}, process.env, {
    KAKARI_STORE: path.join(root, 'store'), KAKARI_ME: who, KAKARI_HOME: path.join(root, 'home'),
    KAKARI_SAIYUSEN_DIR: path.join(root, 'log'), AKASHI_DIR: path.join(root, 'akashi'), KAKARI_JIBUN_DIR: path.join(root, 'jibun-' + who),
    KAKARI_REPO: path.join(root, 'repo'), KAKARI_NOFETCH: '1', KAKARI_FREE_MB: '99999', KAKARI_NOW: String(now),
  });
  const r = cp.spawnSync(process.execPath, [KAKARI, ...args], { env, encoding: 'utf8', timeout: 8000 });
  let j = null; try { j = JSON.parse(String(r.stdout).trim().split(/\r?\n/).pop()); } catch (e) { j = { raw: r.stdout, err: r.stderr, status: r.status }; }
  return j;
}
const narabi = root => JSON.parse(fs.readFileSync(path.join(root, 'store', 'narabi', 'narabi.json'), 'utf8'));
const itemOf = root => narabi(root).items.find(y => y.waku === WAKU);
const aru = (root, kami, by) => (itemOf(root).hashiru || []).some(h => h.kami === kami && h.by === by) ? 1 : 0;

const KATA = { N: { a: 'nidaime', b: 'ichidai' }, I: { a: 'ichidai', b: 'nidaime' } };
const kei = {}; for (const k of Object.keys(KATA)) kei[k] = { hazureta: 0, modotta: 0, nokotta: 0, taken: 0 };
for (let i = 1; i <= KAI; i++) {
  for (const kata of Object.keys(KATA)) {
    const { a, b } = KATA[kata], ra = path.join(BA, kata + '-' + T0 + '-' + i);
    oku(ra, { waku: WAKU, head: '枠 ' + WAKU + '：試し', wake: true, taken: null, kami: [K1, K2], kamiSumi: [], hashiru: [] });
    const tb = kakari(ra, b, T0, ['toru-na', WAKU, '--kami', K1]);
    const ta = kakari(ra, a, T0, ['toru-na', WAKU, '--kami', K2]);
    const mae = aru(ra, K2, a) + aru(ra, K1, b);
    const T1 = T0 + KIRE[a] + 60;                       // A が黙ってから切れ目の 1分後
    const im = kakari(ra, b, T1, ['ima']);
    const hz = aru(ra, K2, a) ? 0 : 1;
    fs.writeFileSync(path.join(ra, 'jibun-' + a, 'nidaime-run', K2 + '.txt'), process.pid + '|tameshi');   // 再起動の後も走っている仕事
    const s = kakari(ra, a, T1 + 60, ['shirushi']);
    const x = itemOf(ra), md = aru(ra, K2, a), nk = aru(ra, K1, b), tk = x.taken && x.taken.by ? 1 : 0;
    Object.assign(kei[kata], { hazureta: kei[kata].hazureta + hz, modotta: kei[kata].modotta + md, nokotta: kei[kata].nokotta + nk, taken: kei[kata].taken + tk });
    console.log(JSON.stringify({ kata, kai: i, toru: [tb.kami, ta.kami], mae, ima: { hazushita: im.hazushita }, shirushi: { tsuketa: s.tsuketa, hoka: s.hoka }, hazureta: hz, modotta: md, nokotta: nk, taken: x.taken ? x.taken.by : null, hashiru: (x.hashiru || []).map(h => h.kami + ':' + h.by) }));
  }
}
for (const kata of Object.keys(KATA)) console.log(JSON.stringify(Object.assign({ kata, kakari: path.basename(MOTO), kai: KAI }, kei[kata])));
