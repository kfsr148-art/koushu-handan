#!/usr/bin/env node
// 枠 1324 の試し（12 人同時・二回・写しの列）：雲で回す（一代目の手元では刻の遅れで落ちる・3 分を超える）。
//   node tameshi-12nin.js <kakari.js の道> [--kai 2] [--nin 12] [--byo 90] [--out <JSON の道>]
//   一回ごとに写しの列（KAKARI_STORE の一時の置き場・sha の前提つき）に 24 枠（soroi 8・kake 8・matsu 8）を入れ、12 人を同時に起こす。
//   一人ずつ：toru → 証拠の表を作って sumi（kake は一回目に事 2 が欠ける＝列の akashiModoshi が 0 の時・matsu は見る刻〔起こしてから 20 秒〕の前なら確かめ待ち）。
//   数える物（直す前 kakari.js.w1324-mae と直した kakari.js で同じ数え方）：kaketaSumi＝欠けた表のまま済みになった数／nijuu＝同じ枠を二人が同時に持った数／
//     nokotta＝終わりに済みでも手待ちでもない枠／kitaMatsu＝見る刻を過ぎても確かめ待ちのまま残った枠。
//   雲での回し方（窓が job.yml などに入れる）：actions/checkout で koushu-handan を深さ 0 で取り（証拠の commit 709ce55ecf を main に持つため）、
//     ~/.claude の kakari.js・kakari.js.w1324-mae・sumi-akashi.js・jou.js を同じ置き場に写し、
//     KAKARI_REPO=<取った koushu-handan> で `node tameshi-12nin.js <置き場>/kakari.js.w1324-mae --out mae.json` と `… <置き場>/kakari.js --out ato.json` を回す。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
if (a[0] === '--hito') return hito();
const KP = path.resolve(a[0]), KAI = Number(arg('--kai', 2)), NIN = Number(arg('--nin', 12)), BYO = Number(arg('--byo', 90)), outF = arg('--out', '');
const SHA = '709ce55ecf', NISE = 'deadbeef12345';
const res = { kakari: KP, kai: [] };
(async () => {
for (let k = 1; k <= KAI; k++) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1324-12nin-')), S = path.join(tmp, 'store');
  fs.mkdirSync(path.join(S, 'narabi'), { recursive: true }); fs.mkdirSync(path.join(S, 'shigoto'), { recursive: true });
  const t0 = Math.floor(Date.now() / 1000), miru = t0 + 20, items = [], shu = {};
  for (let i = 0; i < 24; i++) {
    const w = String(9301 + i), kami = 'w' + w + '-tameshi.md', kind = i < 8 ? 'soroi' : i < 16 ? 'kake' : 'matsu'; shu[w] = kind;
    fs.writeFileSync(path.join(S, 'shigoto', kami), '# 紙\n\n## する事\n1. 一つ目\n2. 二つ目\n3. 三つ目\n');
    items.push({ waku: w, tier: 0, sys: 0, seq: i + 1, at: t0, taken: null, sumi: null, bubun: [], kami: [kami] });
  }
  fs.writeFileSync(path.join(S, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq: 24, saisaki: null, items }, null, 1) + '\n');
  fs.writeFileSync(path.join(tmp, 'shu.json'), JSON.stringify({ shu, miru, SHA, NISE }));
  const env = Object.assign({}, process.env, { KAKARI_STORE: S, KAKARI_SAIYUSEN_DIR: tmp, KAKARI_FREE_MB: '4000', KAKARI_NOFETCH: '1', AKASHI_DIR: path.join(tmp, 'akashi') });
  const ps = [];
  for (let n = 1; n <= NIN; n++) ps.push(new Promise(ok => { const c = cp.spawn(process.execPath, [__filename, '--hito', KP, tmp, 'h' + String(n).padStart(2, '0'), String(BYO)], { env, stdio: 'ignore' }); c.on('exit', ok); }));
  await Promise.all(ps); res.kai.push({ tmp });   // 一回ずつ順に（12 人は同時）
}
  for (const r of res.kai) {
    const ev = [];
    for (const f of fs.readdirSync(r.tmp).filter(f => /^ev-.*\.jsonl$/.test(f))) for (const l of fs.readFileSync(path.join(r.tmp, f), 'utf8').split('\n').filter(Boolean)) ev.push(JSON.parse(l));
    const d = JSON.parse(fs.readFileSync(path.join(r.tmp, 'store', 'narabi', 'narabi.json'), 'utf8')), t = Math.floor(Date.now() / 1000);
    let nijuu = 0;
    for (let i = 0; i < ev.length; i++) for (let j = i + 1; j < ev.length; j++) { const x = ev[i], y = ev[j]; if (x.waku === y.waku && x.who !== y.who && x.t1 > y.t0 && y.t1 > x.t0) nijuu++; }
    Object.assign(r, { toru: ev.length, kaketaSumi: ev.filter(e => e.sumi && e.kaketa).length, sumi: d.items.filter(x => x.sumi).length, nijuu,
      nokotta: d.items.filter(x => !x.sumi && !x.temachi).map(x => x.waku), temachi: d.items.filter(x => x.temachi).map(x => x.waku),
      kitaMatsu: d.items.filter(x => !x.sumi && x.tashikame && t >= Number(x.tashikame.miru)).map(x => x.waku) });
  }
  const j = JSON.stringify(res, null, 1); console.log(j); if (outF) fs.writeFileSync(outF, j + '\n');
})();
function hito() {
  const KP = a[1], tmp = a[2], who = a[3], end = Date.now() + Number(a[4]) * 1000;
  const K = require(KP), st = K.dirStore(process.env.KAKARI_STORE), m = JSON.parse(fs.readFileSync(path.join(tmp, 'shu.json'), 'utf8'));
  const evf = path.join(tmp, 'ev-' + who + '.jsonl');
  while (Date.now() < end) {
    const r = K.toru(st, who), t0 = Date.now();
    if (!r || !r.waku) { const w = Date.now() + 300; while (Date.now() < w) { } continue; }
    const x = JSON.parse(st.get('narabi/narabi.json').text).items.find(y => y.waku === r.waku) || {};
    const kind = m.shu[r.waku], now = Math.floor(Date.now() / 1000);
    const c1 = { no: 1, shou: [{ shu: 'commit', sha: m.SHA }] }, c2 = { no: 2, shou: [{ shu: 'kazu', atai: 0 }] }, c3 = { no: 3, shou: [{ shu: 'ji', ji: '通った' }] };
    let ak = { koto: [c1, c2, c3] }, kaketa = false;
    if (kind === 'kake' && !(Number(x.akashiModoshi) > 0)) { ak = { koto: [c1, { no: 2, shou: [{ shu: 'commit', sha: m.NISE }] }, c3] }; kaketa = true; }
    if (kind === 'matsu' && now < m.miru) { ak = { koto: [c1, c2, { no: 3, matsu: { miru: m.miru } }] }; kaketa = true; }
    const r2 = K.sumi(st, who, r.waku, '', ak);
    fs.appendFileSync(evf, JSON.stringify({ who, waku: r.waku, t0, t1: Date.now(), sumi: !!r2.sumi, kaketa, nokori: !!r2.nokori, tashikame: !!r2.tashikame }) + '\n');
  }
}
