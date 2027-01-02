#!/usr/bin/env node
// 枠 1339 分け 24：分け 17 の ato.js で、前の紙が済んだら後の紙がすぐ取れるのを写しの列で見る試し。
//   本物の列（koushu-state の nidaime）と本物の ~/.claude/kakari.js には一切書かない。
//   起こす kakari は、渡された kakari の写し（既定は w1339-shirushi/ato.js を一時の場所へ写した物）。
//   列は KAKARI_STORE で一時の場所の下の置き場へ向ける（tameshi-b.js と同じ立て方）。
//
//   どの回も：分けた枠（wake・taken 無し）に紙 k1・k2、k2 は k1 の後（ato: {k2: [k1]}）。
//   ① 一代目が toru-na <枠> --kami k1 で k1 を取る。
//   ② 二代目が toru-na <枠> --kami k2 → maeMada で断られる（前の紙が済んでいない）。
//   ③ 一代目が sumi <枠> --kami k1 で k1 を済みにする。
//   ④ 済んだ直後に、道ごとに後の紙 k2 が取れるかを見る（③の返りから④の返りまでの ms も出す）：
//      道 A：二代目 toru-na <枠> --kami k2（名指し）
//      道 B：二代目 toru（名指し無し・空いた紙を拾う）
//      道 C：二代目 shirushi（nidaime-run/k2.txt に生きている pid＝付け直しの枝）
//   取れた＝k2 が hashiru に載り、k2 の前の紙が全部 kamiSumi に在る。
//
//   使い方：node tameshi-d.js [--kakari <kakari.js の道>] [--kai N] [--ba <一時の場所の下の作業の道>]
//   出る物：一行ずつ JSON。終わりに {matome, kai, mae_kotowari, A_toreta, B_toreta, C_toreta, msMax}。
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const SCRATCH = path.join(os.tmpdir(), 'w1339-tameshi').replace(/\\/g, '/');
const BA = path.resolve(arg('--ba', path.join(SCRATCH, 'd')));
const KAI = Number(arg('--kai', 3)) || 3;
const MOTO = path.resolve(arg('--kakari', path.join(__dirname, 'ato.js')));
const WAKU = '1339', K1 = 'w1339-tameshi-wake-1.md', K2 = 'w1339-tameshi-wake-2.md';

// 本物に書かない見張り：作業の道は一時の場所の下だけ
if (!BA.replace(/\\/g, '/').toLowerCase().startsWith(SCRATCH.toLowerCase())) { console.error('作業の道が一時の場所の外：' + BA); process.exit(3); }
fs.mkdirSync(BA, { recursive: true });
const KAKARI = path.join(BA, 'kakari.js');
fs.copyFileSync(MOTO, KAKARI);   // 写しを起こす（元は読むだけ）
// sumi は写しの横の sumi-akashi.js で証拠を見る（無いと済みにしない）。~/.claude の物を写す（元は読むだけ）
fs.copyFileSync(path.resolve(arg('--akashi-js', path.join(os.homedir(), '.claude', 'sumi-akashi.js'))), path.join(BA, 'sumi-akashi.js'));

const NOW = Math.floor(Date.now() / 1000);
function oku(root, item) {
  const d = { v: 1, seq: 1, saisaki: null, items: [item], kiroku: [], iki: { ichidai: { at: NOW }, nidaime: { at: NOW } } };
  fs.mkdirSync(path.join(root, 'store', 'narabi'), { recursive: true });
  fs.mkdirSync(path.join(root, 'store', 'shigoto'), { recursive: true });
  fs.writeFileSync(path.join(root, 'store', 'narabi', 'narabi.json'), JSON.stringify(d, null, 1) + '\n');
  for (const k of item.kami) fs.writeFileSync(path.join(root, 'store', 'shigoto', k), '# 試しの紙 ' + k + '\n\n量：5分\n\n1. 試し\n');
  for (const who of ['ichidai', 'nidaime']) fs.mkdirSync(path.join(root, 'jibun-' + who, 'nidaime-run'), { recursive: true });
  fs.mkdirSync(path.join(root, 'log'), { recursive: true });
  // k1 の証拠の表（写しの akashi の場所に・見た数の証拠一つ）
  fs.mkdirSync(path.join(root, 'akashi'), { recursive: true });
  fs.writeFileSync(path.join(root, 'akashi', K1.replace(/\.md$/, '') + '.json'), JSON.stringify({ koto: [{ no: 1, shou: [{ shu: 'kazu', atai: 1 }] }] }) + '\n');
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
const umu = () => ({ waku: WAKU, head: '枠 ' + WAKU + '：試し', wake: true, taken: null, kami: [K1, K2], kamiSumi: [], hashiru: [], ato: { [K2]: [K1] } });
const hashiruOf = x => (x.hashiru || []).map(h => h.kami + ':' + h.by);
const toretaKa = x => (x.hashiru || []).some(h => h.kami === K2 && h.by === 'nidaime') && ((x.ato || {})[K2] || []).every(m => (x.kamiSumi || []).includes(m));

let nMae = 0, nA = 0, nB = 0, nC = 0, msMax = 0;
for (let i = 1; i <= KAI; i++) {
  for (const michi of ['A', 'B', 'C']) {
    const r = path.join(BA, michi + '-' + NOW + '-' + i);
    oku(r, umu());
    const t1 = kakari(r, 'ichidai', ['toru-na', WAKU, '--kami', K1]);
    const t2 = kakari(r, 'nidaime', ['toru-na', WAKU, '--kami', K2]);
    const kotowatta = Array.isArray(t2.maeMada) && t2.maeMada.includes(K1) && !toretaKa(itemOf(r));
    if (kotowatta) nMae++;
    const s1 = kakari(r, 'ichidai', ['sumi', WAKU, '--kami', K1]);
    const t0 = Date.now();
    let t3;
    if (michi === 'A') t3 = kakari(r, 'nidaime', ['toru-na', WAKU, '--kami', K2]);
    else if (michi === 'B') t3 = kakari(r, 'nidaime', ['toru']);
    else { fs.writeFileSync(path.join(r, 'jibun-nidaime', 'nidaime-run', K2 + '.txt'), process.pid + '|tameshi'); t3 = kakari(r, 'nidaime', ['shirushi']); }
    const ms = Date.now() - t0;
    const x = itemOf(r), ok = toretaKa(x);
    if (ok) { if (michi === 'A') nA++; else if (michi === 'B') nB++; else nC++; msMax = Math.max(msMax, ms); }
    console.log(JSON.stringify({ michi, kai: i, k1toru: t1.kami || null, maeKotowari: t2.maeMada || null, sumi: { kamiSumi: s1.kamiSumi || null, nokori: s1.nokori || null, dame: s1.dame || null, why: s1.why || null }, ato: { kami: t3.kami || null, tsuketa: t3.tsuketa || null, kakanai: t3.kakanai }, toreta: ok ? 1 : 0, ms, kamiSumi: x.kamiSumi || [], hashiru: hashiruOf(x) }));
  }
}
console.log(JSON.stringify({ matome: true, kakari: path.basename(MOTO), kai: KAI, mae_kotowari: nMae, A_toreta: nA, B_toreta: nB, C_toreta: nC, msMax }));
