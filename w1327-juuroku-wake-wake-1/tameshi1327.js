// 紙 w1327-juuroku-wake-wake-1 の試し：写しの列（dirStore・手元の仮の置き場）だけで kakari.js の wakeru / wakenai / mite を回す。
// 本物の列（koushu-state の nidaime 枝）には触らない。使い方：node tameshi1327.js <kakari.js の道> <仮の置き場の道>
const fs = require('fs'), path = require('path');
const K = require(path.resolve(process.argv[2]));
const root = path.resolve(process.argv[3]);
const T0 = 1800000000;
let kai = 0;
const out = [];
function hajimeru(waku, extra) {   // 枠を一つだけ持つ列を作り直す（取った台＝nidaime）
  const dir = path.join(root, 'r' + (++kai));
  fs.mkdirSync(path.join(dir, 'narabi'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'shigoto'), { recursive: true });
  const x = Object.assign({ waku, taken: { by: 'nidaime', at: T0 }, kami: ['w' + waku + '-kami.md'], kamiSumi: [] }, extra || {});
  fs.writeFileSync(path.join(dir, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq: 1, saisaki: null, items: [x] }));
  return { st: K.dirStore(dir), dir };
}
function kamiTsukuru(dir, n, fn) {   // n 枚の紙を作り、道を返す
  const kd = path.join(dir, 'kami-in'); fs.mkdirSync(kd, { recursive: true });
  const ps = [];
  for (let i = 1; i <= n; i++) { const p = path.join(kd, 'k' + i + '.md'); fs.writeFileSync(p, fn(i)); ps.push(p); }
  return ps;
}
const futsuu = i => '# 分け ' + i + '\n量：5分\nsrc/mod' + i + '.js の関数 f' + i + ' の引数の扱いを直し、試しを一度回して数を書く。\n';
const okareta = dir => (fs.readdirSync(path.join(dir, 'shigoto')).filter(n => /-wake-/.test(n))).length;
function kaku(na, r, dir, yosou) {
  const oki = okareta(dir), ok = yosou === 'tooru' ? (!r.dame && r.kami && r.kami.length === 48) : (!!r.dame && oki === 0);
  out.push((ok ? 'OK ' : 'NG ') + na + ' → ' + (r.dame ? '断った：' + r.why : '通った：' + (r.kami || []).length + '枚') + '（shigoto/ に置いた -wake- 紙 ' + oki + '枚）');
  return ok;
}
process.env.KAKARI_NOW = String(T0 + 60);
let okKazu = 0, zen = 0;
const t = (na, yosou, fn, extra) => { zen++; const { st, dir } = hajimeru(String(9000 + zen), extra); const ps = fn(dir); const r = K.wakeru(st, 'nidaime', String(9000 + zen), ps, 'w' + (9000 + zen) + '-kami.md', false); if (kaku(na, r, dir, yosou)) okKazu++; };
t('48枚（取ってすぐ）', 'tooru', dir => kamiTsukuru(dir, 48, futsuu));
t('47枚', 'kotowaru', dir => kamiTsukuru(dir, 47, futsuu));
t('49枚', 'kotowaru', dir => kamiTsukuru(dir, 49, futsuu));
t('2枚（前の下限）', 'kotowaru', dir => kamiTsukuru(dir, 2, futsuu));
t('空の紙が一枚', 'kotowaru', dir => kamiTsukuru(dir, 48, i => i === 7 ? '\n' : futsuu(i)));
t('ほぼ無い紙が一枚（量の行だけ＋数字）', 'kotowaru', dir => kamiTsukuru(dir, 48, i => i === 7 ? '量：5分\n分け7\n' : futsuu(i)));
t('同じ中身の紙（空白だけ違う）', 'kotowaru', dir => kamiTsukuru(dir, 48, i => i === 9 ? futsuu(8).replace(/ /g, '  ') : futsuu(i)));
t('量の行が無い紙', 'kotowaru', dir => kamiTsukuru(dir, 48, i => i === 11 ? futsuu(i).replace('量：5分\n', '') : futsuu(i)));
t('量のずれた紙（5分の中に20分・比4倍）', 'kotowaru', dir => kamiTsukuru(dir, 48, i => i === 13 ? futsuu(i).replace('量：5分', '量：20分') : futsuu(i)));
t('量のずれが3倍まで（5分の中に15分）', 'tooru', dir => kamiTsukuru(dir, 48, i => i === 13 ? futsuu(i).replace('量：5分', '量：15分') : futsuu(i)));
// wakenai：取った時（hajime）は断る
{
  zen++; const w = String(9000 + zen), { st } = hajimeru(w);
  const m = K.mite(st, 'nidaime', w, 'w' + w + '-kami.md');
  const r = K.wakenai(st, 'nidaime', w, 'w' + w + '-kami.md', '分けられない');
  const ok = m.hajime === true && !!r.dame; if (ok) okKazu++;
  out.push((ok ? 'OK ' : 'NG ') + '取った時の wakenai（mite hajime=' + m.hajime + '）→ ' + (r.dame ? '断った：' + r.why : '通った'));
}
// 30分の残り：分けた紙を30分持って48枚に分け直すのは通る／その48枚の一枚を30分持っても、もう分けない（増え続けない）・wakenai は通る
{
  zen++; const w = String(9000 + zen), moto = 'w' + w + '-kami-wake-3.md';
  const { st, dir } = hajimeru(w, { taken: null, kami: ['w' + w + '-kami.md', moto], kamiSumi: ['w' + w + '-kami.md'], wake: { by: 'nidaime', at: T0, kami: [moto], moto: [] }, wakeKai: [{ by: 'nidaime', at: T0, shu: 'toru', kami: [moto], moto: [] }], hashiru: [{ kami: moto, by: 'nidaime', at: T0 }] });
  process.env.KAKARI_NOW = String(T0 + 31 * 60);
  const m1 = K.mite(st, 'nidaime', w, moto);
  const r1 = K.wakeru(st, 'nidaime', w, kamiTsukuru(dir, 48, i => futsuu(i) + '（残り）'), moto, false);
  const ok1 = m1.sanjuppun === true && !r1.dame && r1.shu === '30' && r1.kami.length === 48; if (ok1) okKazu++;
  out.push((ok1 ? 'OK ' : 'NG ') + '30分の残りを48枚（mite sanjuppun=' + m1.sanjuppun + '）→ ' + (r1.dame ? '断った：' + r1.why : '通った：' + r1.kami.length + '枚・shu ' + r1.shu));
  // その一枚を持って30分
  const g = JSON.parse(st.get('narabi/narabi.json').text), x = g.items[0], mago = r1.kami[0];
  x.hashiru = (x.hashiru || []).concat([{ kami: mago, by: 'nidaime', at: T0 + 31 * 60 }]);
  st.put('narabi/narabi.json', JSON.stringify(g), st.get('narabi/narabi.json').sha);
  process.env.KAKARI_NOW = String(T0 + 62 * 60);
  const m2 = K.mite(st, 'nidaime', w, mago);
  const mae = okareta(dir);
  const r2 = K.wakeru(st, 'nidaime', w, kamiTsukuru(dir, 48, i => futsuu(i) + '（孫）'), mago, false);
  const r3 = K.wakenai(st, 'nidaime', w, mago, '30分の残りから分けた紙はもう分けない');
  const ok2 = m2.suru === 'tsuzukeru' && /もう分けない/.test(m2.kotoba) && !!r2.dame && okareta(dir) === mae && !r3.dame; if (ok2) okKazu++;
  out.push((ok2 ? 'OK ' : 'NG ') + '30分の残りから分けた紙をまた30分（mite suru=' + m2.suru + '）→ wakeru ' + (r2.dame ? '断った：' + r2.why : '通った') + '・紙 ' + mae + '→' + okareta(dir) + '枚・wakenai ' + (r3.dame ? '断った' : '通った'));
  process.env.KAKARI_NOW = String(T0 + 60);
}
// 分けた紙（-wake-N）を取ってすぐまた分けない（前のまま）
{
  zen++; const w = String(9000 + zen), moto = 'w' + w + '-kami-wake-2.md';
  const { st, dir } = hajimeru(w, { taken: null, kami: ['w' + w + '-kami.md', moto], kamiSumi: ['w' + w + '-kami.md'], wake: { by: 'nidaime', at: T0, kami: [moto], moto: [] }, wakeKai: [{ by: 'nidaime', at: T0, shu: 'toru', kami: [moto], moto: [] }], hashiru: [{ kami: moto, by: 'nidaime', at: T0 }] });
  const m = K.mite(st, 'nidaime', w, moto);
  const r = K.wakeru(st, 'nidaime', w, kamiTsukuru(dir, 48, futsuu), moto, false);
  const ok = m.hajime === false && !!r.dame && okareta(dir) === 0; if (ok) okKazu++;
  out.push((ok ? 'OK ' : 'NG ') + '分けた紙を取ってすぐ（mite hajime=' + m.hajime + '）→ ' + (r.dame ? '断った：' + r.why : '通った'));
}
console.log(out.join('\n'));
console.log('合わせて ' + out.filter(l => /^OK /.test(l)).length + '/' + out.length + ' が思った通り');
