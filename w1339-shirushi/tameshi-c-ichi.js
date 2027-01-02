#!/usr/bin/env node
// 枠 1339 分け 23：分け 12 の試し（tameshi-c.js）の役を入れ替え、付け直す（shirushi）のが一代目の時に、
//   二代目が toru-na でほかの紙（k2）を取れるかを写しの列で測る。
//   本物の列（koushu-state の nidaime）と本物の ~/.claude/kakari.js には一切書かない。
//   起こす kakari は、渡された kakari の写し（既定は同じ所の ato.js＝分け 17）を作業の道へ写した物。
//   作業の道はこの機械の一時置き場（os.tmpdir()）の下だけ（tameshi-c.js の道は別の機械の scratchpad に決め打ち）。
//
//   どの回も：分けた枠（wake・taken 無し）に紙 k1・k2（前後の縛り ato は無し）。
//   見比べ（toru-na）：一代目が toru-na <枠> --kami k1（枠の印は付かない）→ 二代目が toru-na <枠> --kami k2。
//   道：一代目が shirushi で付け直す → 二代目が toru-na <枠> --kami k2。一代目の自分の仕事は二通り：
//          型 R：jibun-ichidai/nidaime-run/k1.txt に生きている pid（紙の名の有る付け直し）
//          型 J：jibun-ichidai/job-steps.txt の「仕事: 枠 1339」と未了の段（紙の名の無い付け直し）
//   二代目の hashiru に k2:nidaime が載れば「取れた」。載らなければ「取れない」。
//
//   使い方：node tameshi-c-ichi.js [--kakari <kakari.js の道>] [--kai N] [--ba <一時置き場の下の作業の道>]
//   出る物：一行ずつ JSON。終わりに {matome, kakari, kai, toruNa_torenai, R_torenai, J_torenai, torenai, takenBy, kotae}。
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const TMP = path.resolve(os.tmpdir());
const BA = path.resolve(arg('--ba', path.join(TMP, 'w1339-tameshi-c-ichi')));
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
const umu = () => ({ waku: WAKU, head: '枠 ' + WAKU + '：試し', wake: true, taken: null, kami: [K1, K2], kamiSumi: [], hashiru: [] });
const kotaeJi = r => { const o = {}; for (const k of ['waku', 'kami', 'wake', 'hoka', 'maeMada', 'tsuzuki', 'wakeAkiNashi', 'kamiNai', 'yarenai', 'tarinai', 'dame', 'why']) if (r && r[k] !== undefined) o[k] = r[k]; return o; };
const niToreta = x => (x.hashiru || []).some(h => h.kami === K2 && h.by === 'nidaime');
const gyou = x => ({ wake: !!x.wake, taken: x.taken ? x.taken.by : null, hashiru: (x.hashiru || []).map(h => h.kami + ':' + h.by) });

const kei = { toruNa: 0, R: 0, J: 0 };
const takenBy = new Set(), kotae = new Set();
for (let i = 1; i <= KAI; i++) {
  // 見比べ：一代目が toru-na で k1（枠の印は付かない）→ 二代目は k2 を取れる
  const r0 = path.join(BA, 'T-' + NOW + '-' + i);
  oku(r0, umu());
  const t0a = kakari(r0, 'ichidai', ['toru-na', WAKU, '--kami', K1]);
  const g0 = gyou(itemOf(r0));
  const t0 = kakari(r0, 'nidaime', ['toru-na', WAKU, '--kami', K2]);
  const x0 = itemOf(r0), torenai0 = !niToreta(x0); if (torenai0) kei.toruNa++;
  console.log(JSON.stringify({ michi: 'toru-na', kai: i, ichidai: kotaeJi(t0a), gyouMae: g0, nidaime: kotaeJi(t0), torenai: torenai0 ? 1 : 0, gyouAto: gyou(x0) }));
  // 道：一代目の付け直し（型 R・型 J）→ 二代目が k2
  for (const kata of ['R', 'J']) {
    const r1 = path.join(BA, kata + '-' + NOW + '-' + i);
    oku(r1, umu());
    const jd = path.join(r1, 'jibun-ichidai');
    if (kata === 'R') fs.writeFileSync(path.join(jd, 'nidaime-run', K1 + '.txt'), process.pid + '|tameshi');
    else fs.writeFileSync(path.join(jd, 'job-steps.txt'), '仕事: 枠 ' + WAKU + '（試し）\n[ ] 段 1\n');
    const s1 = kakari(r1, 'ichidai', ['shirushi']);
    const g1 = gyou(itemOf(r1));
    const t1 = kakari(r1, 'nidaime', ['toru-na', WAKU, '--kami', K2]);
    const x1 = itemOf(r1), torenai1 = !niToreta(x1);
    if (torenai1) { kei[kata]++; if (g1.taken) takenBy.add(g1.taken); kotae.add(JSON.stringify(kotaeJi(t1))); }
    console.log(JSON.stringify({ michi: kata, kai: i, shirushi: { tsuketa: s1.tsuketa, hoka: s1.hoka }, gyouMae: g1, nidaime: kotaeJi(t1), torenai: torenai1 ? 1 : 0, gyouAto: gyou(x1) }));
  }
}
console.log(JSON.stringify({ matome: true, kakari: path.basename(MOTO), kai: KAI, toruNa_torenai: kei.toruNa, R_torenai: kei.R, J_torenai: kei.J, torenai: kei.R + kei.J, takenBy: [...takenBy], kotae: [...kotae].map(s => JSON.parse(s)) }));
