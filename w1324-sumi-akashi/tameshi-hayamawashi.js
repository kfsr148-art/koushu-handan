#!/usr/bin/env node
// 枠 1324 の試し（早回し・写しの列）：node tameshi-hayamawashi.js <kakari.js の道> [--out <JSON の道>]
//   写しの列（KAKARI_STORE の手元の置き場・一時の置き場）に 13 枠を入れ、二台（ichidai・nidaime）が 5 分ずつ刻を進めて 2 時間回す。
//   枠の種：soroi 4（証拠が揃う）／kake 4（一回目は事 2 の証拠が欠ける・二回目に足す）／matsu 4（一回目は事 3 が確かめ待ち・見る刻は +60 分・刻の後に字を足す）／
//          kakezutto 1（いつまでも事 2 が欠ける）。証拠の commit は koushu-handan の origin/main に在る 709ce55ecf と、倉に無い偽の16進。
//   数える物（直す前の kakari.js.w1324-mae と直した kakari.js で同じ数え方）：
//     kaketaSumi＝済みになった時に渡した証拠の表が欠けていた数（試しが自分で知っている欠け）・nijuu＝二重に取られた数
//     30 分・1 時間・2 時間の刻で：nokotta（済みでも手待ちでも取られ中でも確かめ待ちの刻前でもないのに取られずに残った枠）・
//     kitaMatsu（見る刻を過ぎたのに確かめ待ちのまま取られていない枠）・modoshiMax（一つの枠が戻った回数の一番多い数）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const a = process.argv.slice(2), KP = path.resolve(a[0] || path.join(os.homedir(), '.claude', 'kakari.js'));
const outF = a.indexOf('--out') >= 0 ? a[a.indexOf('--out') + 1] : '';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'w1324-hayamawashi-'));
Object.assign(process.env, { KAKARI_STORE: path.join(tmp, 'store'), KAKARI_SAIYUSEN_DIR: tmp, KAKARI_FREE_MB: '4000', KAKARI_NOFETCH: '1', AKASHI_DIR: path.join(tmp, 'akashi'), KAKARI_REPO: path.join(os.homedir(), 'Desktop', 'mahjong', 'koushu-handan') });
const T0 = 1798800000; process.env.KAKARI_NOW = String(T0);
const S = process.env.KAKARI_STORE; fs.mkdirSync(path.join(S, 'narabi'), { recursive: true }); fs.mkdirSync(path.join(S, 'shigoto'), { recursive: true });
const SHA = '709ce55ecf', NISE = 'deadbeef12345';
const shu = [], items = [];
const kinds = [].concat(Array(4).fill('soroi'), Array(4).fill('kake'), Array(4).fill('matsu'), ['kakezutto']);
kinds.forEach((k, i) => {
  const w = String(9101 + i), kami = 'w' + w + '-tameshi.md';
  fs.writeFileSync(path.join(S, 'shigoto', kami), '# 紙 ' + kami + '\n\n## する事\n1. 一つ目\n2. 二つ目\n3. 三つ目\n\n## 守る事\n- なし\n');
  items.push({ waku: w, tier: 0, sys: 0, seq: i + 1, at: T0, taken: null, sumi: null, bubun: [], kami: [kami] });
  shu.push({ waku: w, kind: k, kai: 0 });
});
fs.writeFileSync(path.join(S, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq: items.length, saisaki: null, items }, null, 1) + '\n');
const K = require(KP), st = K.dirStore(S);
const now = () => Number(process.env.KAKARI_NOW);
// 働き手の真似：種と回と刻で証拠の表を作る。soroi かどうか（欠けの真）を試しが自分で持つ
function akashiOf(s) {
  const c1 = { no: 1, shou: [{ shu: 'commit', sha: SHA }] }, c2 = { no: 2, shou: [{ shu: 'kazu', na: '欠け', atai: 0 }] }, c3 = { no: 3, shou: [{ shu: 'ji', ji: '通った' }] };
  if (s.kind === 'kake' && s.kai === 1) return { a: { koto: [c1, { no: 2, shou: [{ shu: 'commit', sha: NISE }] }, c3] }, kaketa: true };
  if (s.kind === 'kakezutto') return { a: { koto: [c1, { no: 2, shou: [] }, c3] }, kaketa: true };
  if (s.kind === 'matsu' && now() < T0 + 3600) return { a: { koto: [c1, c2, { no: 3, matsu: { miru: T0 + 3600, nani: '朝の回' } }] }, kaketa: true };
  return { a: { koto: [c1, c2, c3] }, kaketa: false };
}
const res = { kakari: KP, kaketaSumi: 0, nijuu: 0, sumi: 0, nokori: 0, tashikame: 0, temachi: 0, toru: 0, snap: {} };
const mochi = {};   // waku -> who（二重に取られたか）
function snap(label) {
  const d = JSON.parse(st.get('narabi/narabi.json').text), t = now();
  const nokotta = d.items.filter(x => !x.sumi && !x.temachi && !x.taken && !(x.tashikame && t < Number(x.tashikame.miru))).map(x => x.waku);
  const kitaMatsu = d.items.filter(x => !x.sumi && !x.taken && x.tashikame && t >= Number(x.tashikame.miru)).map(x => x.waku);
  res.snap[label] = { sumi: d.items.filter(x => x.sumi).length, temachi: d.items.filter(x => x.temachi).map(x => x.waku), nokotta, kitaMatsu, modoshiMax: Math.max.apply(null, d.items.map(x => Number(x.akashiModoshi) || 0)) };
}
for (let m = 0; m <= 120; m += 5) {
  process.env.KAKARI_NOW = String(T0 + m * 60);
  for (const who of ['ichidai', 'nidaime']) {
    const r = K.toru(st, who);
    if (!r || !r.waku) continue;
    res.toru++;
    if (mochi[r.waku] && mochi[r.waku] !== who) res.nijuu++;
    mochi[r.waku] = who;
    const s = shu.find(y => y.waku === r.waku); s.kai++;
    const ak = akashiOf(s), r2 = K.sumi(st, who, r.waku, '', ak.a);
    delete mochi[r.waku];
    if (r2.sumi) { res.sumi++; if (ak.kaketa) res.kaketaSumi++; } else if (r2.nokori) { res.nokori++; if (r2.temachi) res.temachi++; } else if (r2.tashikame) { res.tashikame++; if (r2.temachi) res.temachi++; }
  }
  if (m === 30) snap('30分'); if (m === 60) snap('1時間'); if (m === 120) snap('2時間');
}
res.tmp = tmp;
const j = JSON.stringify(res, null, 1); console.log(j); if (outF) fs.writeFileSync(outF, j + '\n');
