#!/usr/bin/env node
// 枠 1339 分け 26：分けていない枠（wake 無し）の付け直し（shirushi）で、分け 17 の ato.js が直す前の mae-ichidai.js と同じ答えを出すかを測る試し。
//   本物の列（koushu-state の nidaime）と本物の ~/.claude/kakari.js には一切書かない。
//   作業の道はこの機械の一時置き場（os.tmpdir()）の下だけ。kakari はそこへ写した写しを起こす。
//   どの場合も、同じ列を二つ作り、片方を mae-ichidai.js、片方を ato.js の写しで shirushi する。
//   比べる物：shirushi の返り（tsuketa・hoka・nai・yatteru）と、後の列の項目（刻の at は除く）と kiroku（刻を除く）。
//   使い方：node tameshi-e.js [--kai N]（分け 25 の tameshi-d.js と名がぶつかったので e に替えた）
//   出る物：場合ごとに一行の JSON。終わりに {matome, basho, onaji, chigau}。
const fs = require('fs'), path = require('path'), cp = require('child_process'), os = require('os');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const TMP = os.tmpdir();
const BA = path.join(TMP, 'w1339-tameshi-e');
const KAI = Number(arg('--kai', 3)) || 3;
const MAE = path.join(__dirname, '..', 'w1337-shirushi', 'mae-ichidai.js');
const ATO = path.join(__dirname, 'ato.js');
if (!path.resolve(BA).toLowerCase().startsWith(path.resolve(TMP).toLowerCase())) { console.error('作業の道が一時置き場の外：' + BA); process.exit(3); }
fs.mkdirSync(BA, { recursive: true });
const K = { mae: path.join(BA, 'mae-ichidai.js'), ato: path.join(BA, 'ato.js') };
fs.copyFileSync(MAE, K.mae); fs.copyFileSync(ATO, K.ato);   // 元は読むだけ

const NOW = Math.floor(Date.now() / 1000);
const KM = 'w1339-tameshi-e.md', KM2 = 'w1339-tameshi-e-2.md';
// 分けていない枠の場合（wake 無し）。list は shirushi に渡す字（枠の番号か紙の名）。
const BASHO = [
  { na: 'taken無し・紙あり', item: { waku: '1339', head: '試し', taken: null, kami: [KM] }, list: [KM] },
  { na: 'taken無し・番号だけ', item: { waku: '1339', head: '試し', taken: null }, list: ['1339'] },
  { na: 'もう一台のtaken', item: { waku: '1339', head: '試し', taken: { by: 'ichidai', at: NOW }, hashiru: [{ kami: KM, by: 'ichidai', at: NOW }] }, list: [KM] },
  { na: '自分のtaken・新しい紙', item: { waku: '1339', head: '試し', taken: { by: 'nidaime', at: NOW }, hashiru: [{ kami: KM, by: 'nidaime', at: NOW }] }, list: [KM2] },
  { na: '自分のtaken・同じ紙', item: { waku: '1339', head: '試し', taken: { by: 'nidaime', at: NOW }, hashiru: [{ kami: KM, by: 'nidaime', at: NOW }] }, list: [KM] },
  { na: '済んだ紙', item: { waku: '1339', head: '試し', taken: null, kamiSumi: [KM] }, list: [KM] },
  { na: '済んだ枠', item: { waku: '1339', head: '試し', taken: null, sumi: true }, list: [KM] },
  { na: '列に無い枠', item: { waku: '1338', head: '試し', taken: null }, list: ['1339'] },
  { na: 'ato の縛りだけ有る（wake無し）', item: { waku: '1339', head: '試し', taken: null, ato: { [KM]: [KM2] } }, list: [KM] },
];
function oku(root, item) {
  const d = { v: 1, seq: 1, saisaki: null, items: [JSON.parse(JSON.stringify(item))], kiroku: [], iki: { ichidai: { at: NOW }, nidaime: { at: NOW } } };
  fs.mkdirSync(path.join(root, 'store', 'narabi'), { recursive: true });
  fs.mkdirSync(path.join(root, 'store', 'shigoto'), { recursive: true });
  fs.writeFileSync(path.join(root, 'store', 'narabi', 'narabi.json'), JSON.stringify(d, null, 1) + '\n');
  fs.mkdirSync(path.join(root, 'jibun-nidaime', 'nidaime-run'), { recursive: true });
  fs.mkdirSync(path.join(root, 'log'), { recursive: true });
}
function kakari(root, js, who, args) {
  const env = Object.assign({}, process.env, {
    KAKARI_STORE: path.join(root, 'store'), KAKARI_ME: who, KAKARI_HOME: path.join(root, 'home'),
    KAKARI_SAIYUSEN_DIR: path.join(root, 'log'), AKASHI_DIR: path.join(root, 'akashi'), KAKARI_JIBUN_DIR: path.join(root, 'jibun-' + who),
    KAKARI_REPO: path.join(root, 'repo'), KAKARI_NOFETCH: '1', KAKARI_FREE_MB: '99999', KAKARI_NOW: String(NOW),
  });
  const r = cp.spawnSync(process.execPath, [js, ...args], { env, encoding: 'utf8', timeout: 8000 });
  try { return JSON.parse(String(r.stdout).trim().split(/\r?\n/).pop()); } catch (e) { return { raw: r.stdout, err: r.stderr, status: r.status }; }
}
// 刻（at）を除いて比べる
const nukuAt = v => JSON.parse(JSON.stringify(v, (k, x) => (k === 'at' ? undefined : x)));
const narabi = root => JSON.parse(fs.readFileSync(path.join(root, 'store', 'narabi', 'narabi.json'), 'utf8'));
const kotae = r => { const o = {}; for (const k of ['yatteru', 'tsuketa', 'hoka', 'nai', 'dame']) if (r && r[k] !== undefined) o[k] = r[k]; return o; };

let onaji = 0, chigau = 0, kazu = 0;
for (let i = 1; i <= KAI; i++) {
  BASHO.forEach((b, n) => {
    if (arg('--basho', null) !== null && String(n) !== arg('--basho', null)) return;   // 一つの場合だけ回す（前面30秒の決めに収めるため）
    const out = {};
    for (const s of ['mae', 'ato']) {
      const root = path.join(BA, s + '-' + NOW + '-' + i + '-' + n);
      oku(root, b.item);
      const r = kakari(root, K[s], 'nidaime', ['shirushi', ...b.list]);
      const d = narabi(root);
      out[s] = { kotae: kotae(r), items: nukuAt(d.items), kiroku: nukuAt(d.kiroku) };
    }
    const same = JSON.stringify(out.mae) === JSON.stringify(out.ato);
    kazu++; if (same) onaji++; else chigau++;
    if (!same && process.argv.includes('--kuwashiku')) console.log(JSON.stringify({ chigai: b.na, mae: out.mae, ato: out.ato }));
    console.log(JSON.stringify({ kai: i, basho: b.na, onaji: same, mae: out.mae.kotae, ato: out.ato.kotae, gyou: out.ato.items.map(x => ({ taken: x.taken ? x.taken.by : null, hashiru: (x.hashiru || []).map(h => h.kami + ':' + h.by) })) }));
  });
}
console.log(JSON.stringify({ matome: true, kai: KAI, basho: BASHO.length, kazu, onaji, chigau }));
