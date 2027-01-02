#!/usr/bin/env node
// 枠 1339 分け 32：直す前の w1337-shirushi/mae-ichidai.js の写しで、付け直し（shirushi）を混ぜた16人同時を回し、
//   二重取り・消えた印・飛ばした順を数える。手本は w1326-juurokunin/juurokunin.js（16人・一人＝一つの node の子・go の印で一斉）、
//   数え方は tameshi-a.js（消えた印・飛ばした順）と tameshi-b.js（前の紙が済んでいない紙が取れた）に揃える。
//   juurokunin.js には付け直しを混ぜる口が無い（子は toruNa・kaesu・tochuu・sumi だけを呼ぶ）ので、これを別に作った。juurokunin.js は書き替えない。
//   本物の列（koushu-state の nidaime）と本物の ~/.claude/kakari.js には一切書かない。列・ログ・旗・家の道は全部 scratchpad の下。
//
//   列：分けた枠（wake・枠の印 taken 無し）8 つ × 紙 4 枚＝32 枚。どの枠も ato = { wake-3: [wake-1, wake-2], wake-4: [wake-3] }。
//   一人の回り（16 人：一代目 4・二代目 12。同じ台の人は同じ KAKARI_ME）：
//     残っている紙（kekka に答えの無い物）を混ぜて一枚ずつ見る。
//       確率 P_SHIRU で「付け直しだけで始める」（job-sync の resume のように toru をせずに shirushi [{waku, kami}]）。
//       ほかは toruNa で取り、持っている間に確率 P_TSUKE で自分の紙を shirushi で付け直す（job-sync の出来事ごとの shirushi）。
//     取れた＝toruNa が hashiru を返した／shirushi の後に走りの控え hashiru に {その紙, 自分の台} が載った（前に載っていなかった）。
//     持っている間：付け直しの前と済みの前に列を読み、自分の台の {紙} が hashiru から消えていれば「消えた印」1。
//     取れた直後に列を読み、ato の前の紙が kamiSumi に揃っていなければ「飛ばした順」1（tameshi-b の toretaKa と同じ）。
//     答えを kekka に置いて sumi。断られたら「済めなかった」に数える。
//   二重取り：同じ紙を持つ間（t0〜t1）が重なった取りの数（juurokunin.js の kazoe と同じ）。台をまたいだ物は別にも数える。
//   使い方：node juuroku-mae.js [--kakari <kakari.js の道>] [--kai N（既定 1）] [--ba <scratchpad の下の作業の道>]
//   出る物：標準出力に回ごとの JSON 一行と、終わりに {matome: true, ...}。作業の道に kekka-<刻>.json。
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const NIN = Object.freeze({ ichidai: 4, nidaime: 12 });
const P_SHIRU = 0.25, P_TSUKE = 0.5;
const wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const TORN = /JSON|EBUSY|EPERM|ENOENT|EACCES/;

// ---- 一人（子）：node juuroku-mae.js --ko <kakari.js> <ctl> <hito>
if (process.argv[2] === '--ko') {
  const [, , , kj, ctl, hito] = process.argv;
  const K = require(kj), who = process.env.KAKARI_ME, sd = process.env.KAKARI_STORE, S = () => K.dirStore(sd);
  let torn = 0;
  const tr = f => { for (let i = 0; i < 40; i++) { try { return f(); } catch (e) { if (!TORN.test(String(e && e.message))) throw e; torn++; wait(15); } } throw new Error('torn 40 times'); };
  const item = w => tr(() => JSON.parse(fs.readFileSync(path.join(sd, 'narabi', 'narabi.json'), 'utf8'))).items.find(y => y.waku === String(w));
  const mine = (x, n) => (x.hashiru || []).some(h => h.kami === n && h.by === who);
  const takes = [], dame = []; let idle = 0, nageta = null, tsukeKai = 0;
  while (!fs.existsSync(path.join(ctl, 'go'))) wait(20);
  const owari = Date.now() + 10000;   // 子は 10 秒で回りを止めて答える（親の 25 秒の切りより前に数を返す・錠の待ちは一手で 10 秒まで）
  let kireta = 0;
  try {
    while (idle < 4 && !(kireta = Date.now() > owari ? 1 : 0)) {
      const kekka = new Set(fs.readdirSync(path.join(sd, 'kekka')));
      const names = fs.readdirSync(path.join(sd, 'shigoto')).filter(n => /\.md$/.test(n) && !kekka.has(n));
      for (let i = names.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [names[i], names[j]] = [names[j], names[i]]; }
      let any = false;
      for (const n of names) {
        if (Date.now() > owari) break;
        const w = String(Number(K.wakuOfKami(n)));
        const via = Math.random() < P_SHIRU ? 'shirushi' : 'toru';
        let took = false;
        if (via === 'toru') {
          const r = tr(() => K.toruNa(S(), who, w, n));
          if (r && r.dame) dame.push('toruNa ' + n + ' ' + (r.why || ''));
          took = !!(r && r.waku && Array.isArray(r.hashiru));
        } else {
          const x0 = item(w); if (!x0 || x0.sumi || (x0.kamiSumi || []).includes(n) || mine(x0, n)) continue;
          const s = tr(() => K.shirushi(S(), who, [{ waku: w, kami: n }]));
          if (s && s.dame) dame.push('shirushi ' + n + ' ' + (s.why || ''));
          took = mine(item(w), n);
        }
        if (!took) continue;
        any = true;
        const x1 = item(w), mae = ((x1.ato || {})[n] || []).filter(m => !(x1.kamiSumi || []).includes(m));
        const k = { n, w, who, hito, via, t0: Date.now(), tobashi: mae.length ? 1 : 0, mae, kieta: 0, hokaTaken: 0 };
        takes.push(k);
        wait(20 + Math.floor(Math.random() * 60));
        if (via === 'toru' && Math.random() < P_TSUKE) {   // 持っている間の付け直し
          const xa = item(w); if (!mine(xa, n) && !(xa.kamiSumi || []).includes(n)) k.kieta = 1;
          const s2 = tr(() => K.shirushi(S(), who, [{ waku: w, kami: n }])); tsukeKai++;
          if (s2 && s2.dame) dame.push('shirushi2 ' + n + ' ' + (s2.why || ''));
          wait(10 + Math.floor(Math.random() * 30));
        }
        const xb = item(w);
        if (!mine(xb, n) && !(xb.kamiSumi || []).includes(n)) k.kieta = 1;
        if (xb.taken && xb.taken.by && xb.taken.by !== who) k.hokaTaken = 1;
        fs.writeFileSync(path.join(sd, 'kekka', n), 'answer\n');
        k.t1 = Date.now();
        const t = tr(() => K.sumi(S(), who, w, n));
        k.sumi = !!(t && (t.sumi || t.kamiSumi));
        if (t && t.dame) dame.push('sumi ' + n + ' ' + (t.why || ''));
        break;
      }
      idle = any ? 0 : idle + 1; wait(20 + Math.floor(Math.random() * 30));
    }
  } catch (e) { nageta = String(e && e.message || e).slice(0, 160); }
  console.log(JSON.stringify({ who, hito, takes, dame, torn, nageta, tsukeKai, kireta })); process.exit(0);
}

// ---- 親
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const SCRATCH = 'C:/Users/user/AppData/Local/Temp/claude/s/171461182924/scratchpad';
const BA = path.resolve(arg('--ba', path.join(SCRATCH, 'w1339-32')));
const KAI = Number(arg('--kai', 1)) || 1;
const MOTO = path.resolve(arg('--kakari', path.join(__dirname, '..', 'w1337-shirushi', 'mae-ichidai.js')));
if (!BA.replace(/\\/g, '/').toLowerCase().startsWith(SCRATCH.toLowerCase())) { console.error('作業の道が scratchpad の外：' + BA); process.exit(3); }
fs.mkdirSync(BA, { recursive: true });
const KJ = path.join(BA, 'kakari.js');
fs.copyFileSync(MOTO, KJ);   // 写しを起こす（元は読むだけ）
// 済みの証拠の見張り（sumi-akashi.js）は、この試しでは見ない：いつも「済み」と答える作り値を写しの横に置く（印の数だけを見るため）
fs.writeFileSync(path.join(BA, 'sumi-akashi.js'), "module.exports = { hantei: () => ({ kekka: 'sumi' }), yomu: () => null, commitOkOf: () => () => null, kotoKazuOf: () => 1 };\n");

const STAMP = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '').replace('T', '-');
function newStore(root) {
  const st = path.join(root, 'store');
  for (const d of ['shigoto', 'narabi', 'kekka', 'temachi']) fs.mkdirSync(path.join(st, d), { recursive: true });
  for (const d of ['jibun', 'log', 'home', 'akashi', 'repo']) fs.mkdirSync(path.join(root, d), { recursive: true });
  const now = Math.floor(Date.now() / 1000), items = [];
  for (let i = 0; i < 8; i++) {
    const w = String(1901 + i), ks = [1, 2, 3, 4].map(j => 'w' + w + '-juuroku-wake-' + j + '.md');
    for (const k of ks) fs.writeFileSync(path.join(st, 'shigoto', k), '# 試しの紙 ' + k + '\n\n量：5分\n\n1. 試し\n');
    items.push({ waku: w, head: '枠 ' + w + '：試し', wake: true, tier: 0, seq: i + 1, at: now - 600 + i, taken: null, sumi: null, kami: ks, kamiSumi: [], hashiru: [], ato: { [ks[2]]: [ks[0], ks[1]], [ks[3]]: [ks[2]] } });
  }
  fs.writeFileSync(path.join(st, 'narabi', 'narabi.json'), JSON.stringify({ v: 1, seq: 8, saisaki: null, items, kiroku: [], iki: { ichidai: { at: now }, nidaime: { at: now } } }, null, 1) + '\n');
  return st;
}
const envOf = (root, who) => Object.assign({}, process.env, {
  KAKARI_STORE: path.join(root, 'store'), KAKARI_ME: who, KAKARI_HOME: path.join(root, 'home'),
  KAKARI_SAIYUSEN_DIR: path.join(root, 'log'), AKASHI_DIR: path.join(root, 'akashi'), KAKARI_JIBUN_DIR: path.join(root, 'jibun'),
  KAKARI_REPO: path.join(root, 'repo'), KAKARI_NOFETCH: '1', KAKARI_FREE_MB: '99999', KAKARI_NOW: '', KAKARI_IKI_MAI_S: '',
});
async function kumi(root) {
  const ctl = path.join(root, 'ctl'); fs.mkdirSync(ctl, { recursive: true });
  const kids = [];
  for (const who of ['ichidai', 'nidaime']) for (let h = 1; h <= NIN[who]; h++) kids.push(new Promise(done => {
    const c = cp.spawn(process.execPath, [__filename, '--ko', KJ, ctl, String(h)], { env: envOf(root, who), windowsHide: true });
    let o = ''; c.stdout.on('data', b => o += b); c.stderr.on('data', b => o += b);
    const to = setTimeout(() => c.kill(), 25000);
    c.on('close', code => { clearTimeout(to); try { done(JSON.parse(o.trim().split('\n').pop())); } catch (err) { done({ who, hito: h, takes: [], dame: [], ochi: 'no answer (exit ' + code + ') ' + o.slice(0, 160) }); } });
  }));
  await new Promise(r => setTimeout(r, 600)); fs.writeFileSync(path.join(ctl, 'go'), '');
  return Promise.all(kids);
}
(async () => {
  const rows = [];
  for (let kai = 1; kai <= KAI; kai++) {
    const root = path.join(BA, 'kai-' + STAMP + '-' + kai); newStore(root);
    const at = new Date().toISOString(), t0 = Date.now();
    const res = await kumi(root);
    const sec = (Date.now() - t0) / 1000;
    const takes = [], dame = []; let ochi = 0, torn = 0, tsukeKai = 0;
    for (const x of res) { takes.push(...(x.takes || [])); dame.push(...(x.dame || [])); if (x.ochi || x.nageta) ochi++; torn += x.torn || 0; tsukeKai += x.tsukeKai || 0; }
    const by = {}; for (const k of takes) (by[k.n] = by[k.n] || []).push(k);
    let niju = 0, nijuHoka = 0; const nijuNa = [];
    for (const [n, ks] of Object.entries(by)) { ks.sort((p, q) => p.t0 - q.t0); for (let i = 1; i < ks.length; i++) for (let j = 0; j < i; j++) if (ks[i].t0 < ks[j].t1) { niju++; if (ks[i].who !== ks[j].who) nijuHoka++; nijuNa.push(n + ':' + ks[j].via + '>' + ks[i].via); break; } }
    const q = JSON.parse(fs.readFileSync(path.join(root, 'store', 'narabi', 'narabi.json'), 'utf8'));
    const row = {
      kai, at, sec, toreta: takes.length, toreta_toru: takes.filter(k => k.via === 'toru').length, toreta_shirushi: takes.filter(k => k.via === 'shirushi').length, tsukeKai,
      niju, nijuHoka, kieta: takes.filter(k => k.kieta).length, kieta_hoka: takes.filter(k => k.kieta && k.hokaTaken).length,
      tobashi: takes.filter(k => k.tobashi).length, tobashi_shirushi: takes.filter(k => k.tobashi && k.via === 'shirushi').length, tobashi_toru: takes.filter(k => k.tobashi && k.via === 'toru').length,
      sumenai: takes.filter(k => !k.sumi).length, nokori: q.items.filter(x => !x.sumi).length, mochi: q.items.filter(x => (x.hashiru || []).length || x.taken).length,
      ochi, kireta: res.filter(x => x.kireta).length, torn, dame: dame.length, dameRei: dame.slice(0, 3), nijuNa: nijuNa.slice(0, 5),
      kietaRei: takes.filter(k => k.kieta).slice(0, 3).map(k => k.n + ' ' + k.who + k.hito + ' ' + k.via), tobashiRei: takes.filter(k => k.tobashi).slice(0, 3).map(k => k.n + ' <- ' + k.mae.join(',') + ' ' + k.who + ' ' + k.via),
    };
    rows.push(row); console.log(JSON.stringify(row));
  }
  const sum = key => rows.reduce((a, r) => a + r[key], 0);
  const matome = { matome: true, kakari: path.basename(MOTO), kai: KAI, nin: NIN.ichidai + NIN.nidaime, P_SHIRU, P_TSUKE, niju: sum('niju'), nijuHoka: sum('nijuHoka'), kieta: sum('kieta'), tobashi: sum('tobashi'), toreta: sum('toreta'), sec: Number(sum('sec').toFixed(2)) };
  fs.writeFileSync(path.join(BA, 'kekka-' + STAMP + '.json'), JSON.stringify({ rows, matome }, null, 1) + '\n');
  console.log(JSON.stringify(matome));
})();
