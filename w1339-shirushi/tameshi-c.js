#!/usr/bin/env node
// 枠 1339 分け 12：印の付け直し（shirushiTsukeru）で、分けた枠の全体（枠の行の taken）に片方の台の印が付き、
//   もう一つの台が toru-na で紙を取れなくなるのを写しの列で起こす試し。
//   本物の列（koushu-state の nidaime）と本物の ~/.claude/kakari.js には一切書かない。
//   起こす kakari は、渡された kakari の写し（既定は w1337-shirushi/mae-ichidai.js を scratchpad へ写した物）。
//   列は KAKARI_STORE で scratchpad の下の置き場へ向ける。ログ・旗・家の道も全部 scratchpad へ向ける（tameshi-a.js・tameshi-b.js と同じ立て方）。
//
//   どの回も：分けた枠（wake・taken 無し）に紙 k1・k2（前後の縛り ato は無し）。
//   見比べ（toru-na）：二代目が toru-na <枠> --kami k2 で k2 を取る（枠の印は付かない）。続けて一代目が toru-na <枠> --kami k1。
//          一代目が k1 を取れる（hashiru に k1:ichidai）＝正しい側。
//   道（1206 行・taken 無しの枝）：二代目が shirushi（nidaime-run/k2.txt に生きている pid）で付け直す。
//          枠の行に taken {by: nidaime} が付く。続けて一代目が toru-na <枠> --kami k1。
//          分けた枠の枝（x.wake && !x.taken）を通らず {hoka: nidaime} で断られれば「取れない」。
//   元の行：mae-ichidai.js 1194〜1212 行（1206 行で x.taken を x.wake を見ずに付ける）。
//
//   使い方：node tameshi-c.js [--kakari <kakari.js の道>] [--kai N] [--ba <scratchpad の下の作業の道>]
//   出る物：一行ずつ JSON。終わりに {matome, toruNa_torenai, michi_torenai, torenai, takenBy, kotae}。
const fs = require('fs'), path = require('path'), cp = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const SCRATCH = 'C:/Users/user/AppData/Local/Temp/claude/s/171461182924/scratchpad';
const BA = path.resolve(arg('--ba', path.join(SCRATCH, 'w1339-tameshi-c')));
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
const umu = () => ({ waku: WAKU, head: '枠 ' + WAKU + '：試し', wake: true, taken: null, kami: [K1, K2], kamiSumi: [], hashiru: [] });
// 一代目の返りを字にする（取れた・断られた訳）
const kotaeJi = r => { const o = {}; for (const k of ['waku', 'kami', 'wake', 'hoka', 'maeMada', 'tsuzuki', 'wakeAkiNashi', 'kamiNai', 'yarenai', 'tarinai', 'dame', 'why']) if (r && r[k] !== undefined) o[k] = r[k]; return o; };
const ichidaiToreta = x => (x.hashiru || []).some(h => h.kami === K1 && h.by === 'ichidai');
const gyou = x => ({ wake: !!x.wake, taken: x.taken ? x.taken.by : null, hashiru: (x.hashiru || []).map(h => h.kami + ':' + h.by) });

let nToruNa = 0, nMichi = 0;
const takenBy = new Set(), kotae = new Set();
for (let i = 1; i <= KAI; i++) {
  // 見比べ：二代目が toru-na で k2（枠の印は付かない）→ 一代目は k1 を取れる
  const r0 = path.join(BA, 'T-' + NOW + '-' + i);
  oku(r0, umu());
  const n0 = kakari(r0, 'nidaime', ['toru-na', WAKU, '--kami', K2]);
  const g0 = gyou(itemOf(r0));
  const t0 = kakari(r0, 'ichidai', ['toru-na', WAKU, '--kami', K1]);
  const x0 = itemOf(r0), torenai0 = !ichidaiToreta(x0); if (torenai0) nToruNa++;
  console.log(JSON.stringify({ michi: 'toru-na', kai: i, nidaime: kotaeJi(n0), gyouMae: g0, ichidai: kotaeJi(t0), torenai: torenai0 ? 1 : 0, gyouAto: gyou(x0) }));
  // 道：taken 無しの枝（1206 行）＝二代目の付け直しで枠の行に印
  const r1 = path.join(BA, 'M-' + NOW + '-' + i);
  oku(r1, umu());
  nidaimeRun(r1, K2);
  const s1 = kakari(r1, 'nidaime', ['shirushi']);
  const g1 = gyou(itemOf(r1));
  const t1 = kakari(r1, 'ichidai', ['toru-na', WAKU, '--kami', K1]);
  const x1 = itemOf(r1), torenai1 = !ichidaiToreta(x1);
  if (torenai1) { nMichi++; if (g1.taken) takenBy.add(g1.taken); kotae.add(JSON.stringify(kotaeJi(t1))); }
  console.log(JSON.stringify({ michi: 1, kai: i, shirushi: { tsuketa: s1.tsuketa }, gyouMae: g1, ichidai: kotaeJi(t1), torenai: torenai1 ? 1 : 0, gyouAto: gyou(x1) }));
}
console.log(JSON.stringify({ matome: true, kakari: path.basename(MOTO), kai: KAI, toruNa_torenai: nToruNa, michi_torenai: nMichi, torenai: nMichi, takenBy: [...takenBy], kotae: [...kotae].map(s => JSON.parse(s)) }));
