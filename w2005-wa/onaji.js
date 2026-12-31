#!/usr/bin/env node
// onaji.js（紙 2005「同」）：16 人同時（一代目 4・二代目 12）の写しで、待ちの書き物を一度に書かせながら machi-wa.js で見続ける。
//   置き場は os.tmpdir() の下の写しだけ。16 人はそれぞれ別の node の子で、自分の待ちの一行（narabi/machi）と列の紙（shigoto）を
//   少しずつ間を空けて書く。親は書かれている間ずっと見て、終わってからもう一度見る。
//   正しい答えは、親が組んだ線の表から別の数え方（届くかの表＝Floyd–Warshall）で出し、machi-wa.js（Tarjan）の答えと比べる。
//   数える物：見逃した輪・間違った知らせ（書かれている間の知らせも、輪の道が本当の線で出来ているかを見る）・二度鳴った輪・一回見る秒・気づくまでの秒。
//   使い方：node w2005-wa/onaji.js [<回の数 既定 2>]   … 回ごとに一行、終わりに「見逃し 0・間違い 0・二度 0」なら合格（終わりの数 0）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const M = require('./machi-wa.js');
const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const kaku = (root, p, o) => { const f = path.join(root, p), t = f + '.' + process.pid + '.tmp'; fs.writeFileSync(t, typeof o === 'string' ? o : JSON.stringify(o)); fs.renameSync(t, f); };

// ---- 子：自分の分を書く ----
if (process.argv[2] === 'ko') {
  const root = process.argv[3], me = JSON.parse(fs.readFileSync(process.argv[4], 'utf8')).hito[Number(process.argv[5])];
  const log = [];
  for (const w of me.kaku) {
    sleep(w.mae);
    const now = Math.floor(Date.now() / 1000);
    if (w.machi) kaku(root, 'narabi/machi/' + me.dai[0] + '-' + me.waku + '.json', Object.assign({ v: 1, dai: me.dai, waku: me.waku, at: w.machi.furui ? now - 9999 : now, on: w.machi.on }, w.machi.owari ? { owari: now } : {}));
    if (w.kami) kaku(root, 'shigoto/' + w.kami.na, '# 列の紙\n\n' + w.kami.lines.map(l => '- ' + l + '\n').join('') + '\n');
    log.push({ id: w.id, ms: Date.now() });
  }
  kaku(root, 'log/' + me.waku + '.json', log);
  process.exit(0);
}

// ---- 親 ----
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function kumu(kai) {
  const R = rng(20051231 + kai * 7919), base = 6000 + kai * 100;
  const hito = [], sen = [];   // sen：本当の線 { kara, e, id }（id＝それを書く一手）
  for (let i = 0; i < 16; i++) hito.push({ i, waku: String(base + i), dai: i < 4 ? 'ichidai' : 'nidaime', q: String(base + 50 + i), kaku: [] });
  const tgt = i => { let j; do { j = Math.floor(R() * 16); } while (j === i); return j; };
  for (const h of hito) {
    // 札の待ち：0〜2 人の札を待つ（2 割は外した待ち・切れた待ち＝線にならない作り値）
    const n = R() < 0.1 ? 0 : R() < 0.5 ? 1 : 2, on = { fuda: [], waku: [] }, js = new Set();
    for (let k = 0; k < n; k++) js.add(tgt(h.i));
    for (const j of js) on.fuda.push('g/f' + j + '.js');
    if (R() < 0.2) on.waku.push(hito[tgt(h.i)].q);   // 列の紙を名指しで待つ
    const kazari = R() < 0.2 ? (R() < 0.5 ? { owari: 1 } : { furui: 1 }) : {};
    const id = 'm' + h.waku;
    if (on.fuda.length || on.waku.length) {
      h.kaku.push({ id, mae: Math.floor(R() * 700), machi: Object.assign({ on }, kazari) });
      if (!kazari.owari && !kazari.furui) { for (const j of js) sen.push({ kara: h.waku, e: hito[j].waku, id }); for (const q of on.waku) sen.push({ kara: h.waku, e: q, id }); }
    }
    // 列の紙 q：続で別の列の紙を・触で誰かの持つ道を待つ
    const lines = [], kid = 'k' + h.q;
    if (R() < 0.35) { const j = tgt(h.i); lines.push('続：' + hito[j].q); sen.push({ kara: h.q, e: hito[j].q, id: kid }); }
    if (R() < 0.35) { const j = tgt(h.i); lines.push('触：g/m' + j); sen.push({ kara: h.q, e: hito[j].waku, id: kid }); }
    h.kaku.push({ id: kid, mae: Math.floor(R() * 700), kami: { na: h.q + '-q.md', lines } });
  }
  // 必ず在る輪：一代目 0 と二代目 7 の札の輪・二代目 3 人（8→9→10）の札の輪・列の紙と人にまたがる輪（q11 触→11、11 札名指し→q11）
  const tsuika = (a, b, kind) => {
    const h = hito[a], id = 'x' + h.waku + '-' + kind;
    if (kind === 'fuda') { h.kaku.push({ id, mae: Math.floor(R() * 700), machi: { on: { fuda: ['g/f' + b + '.js'] } } }); sen.push({ kara: h.waku, e: hito[b].waku, id }); }
  };
  for (const h of hito) h.kaku = h.kaku.filter(w => !w.machi || ![0, 7, 8, 9, 10, 11].includes(h.i));
  for (let k = sen.length - 1; k >= 0; k--) if ([0, 7, 8, 9, 10, 11].some(i => sen[k].id === 'm' + hito[i].waku)) sen.splice(k, 1);
  tsuika(0, 7, 'fuda'); tsuika(7, 0, 'fuda'); tsuika(8, 9, 'fuda'); tsuika(9, 10, 'fuda'); tsuika(10, 8, 'fuda');
  { const h = hito[11], id = 'x' + h.waku; h.kaku.push({ id, mae: Math.floor(R() * 700), machi: { on: { waku: [h.q] } } }); sen.push({ kara: h.waku, e: h.q, id }); }
  { const h = hito[11]; const w = h.kaku.find(x => x.kami); for (let k = sen.length - 1; k >= 0; k--) if (sen[k].id === 'k' + h.q) sen.splice(k, 1); w.kami.lines = ['触：g/m11']; sen.push({ kara: h.q, e: h.waku, id: 'k' + h.q }); }
  return { hito, sen };
}
// 届くかの表で輪の組を出す（machi-wa.js とは別の数え方）
function kotae(sen) {
  const v = [...new Set(sen.flatMap(s => [s.kara, s.e]))].sort(), ix = {}; v.forEach((x, i) => (ix[x] = i));
  const n = v.length, r = Array.from({ length: n }, () => new Array(n).fill(false));
  for (const s of sen) r[ix[s.kara]][ix[s.e]] = true;
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) if (r[i][k]) for (let j = 0; j < n; j++) if (r[k][j]) r[i][j] = true;
  const kumi = new Set();
  for (let i = 0; i < n; i++) if (r[i][i]) kumi.add(v.filter((x, j) => r[i][j] && r[j][i]).sort((a, b) => Number(a) - Number(b)).join('-'));
  return kumi;
}
function ikkai(kai) {
  const { hito, sen } = kumu(kai);
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'machi-wa-onaji-'));
  for (const d of ['shigoto', 'kekka', 'narabi/kami-in', 'narabi/kami-matsu/michi', 'narabi/machi', 'log']) fs.mkdirSync(path.join(root, d), { recursive: true });
  const now = Math.floor(Date.now() / 1000), files = {};
  // 16 人は働いている（列の印・札・道の印を持つ）。これは始まる前に置く
  kaku(root, 'narabi/narabi.json', { v: 1, items: hito.map(h => ({ waku: h.waku, taken: { by: h.dai, at: now } })) });
  for (const h of hito) {
    files['g/f' + h.i + '.js'] = { by: h.dai, waku: h.waku, at: now, until: now + 2400 };
    const kami = 'w' + h.waku + '-hito.md';
    kaku(root, 'shigoto/' + kami, '# 働いている紙\n\n- 触：g/m' + h.i + '\n');
    kaku(root, M.michiFile('g/m' + h.i), { v: 1, michi: 'g/m' + h.i, kami, dai: h.dai, at: now });
  }
  kaku(root, 'narabi/kakari.json', { v: 1, files });
  const plan = path.join(root, 'plan.json'); fs.writeFileSync(plan, JSON.stringify({ hito }));
  const truth = kotae(sen), senSet = new Set(sen.map(s => s.kara + '>' + s.e));
  const jou = path.join(root, 'jou.json'), deru = path.join(root, 'deru.json');
  // 16 人を同時に起こす
  const kids = hito.map(h => cp.spawn(process.execPath, [__filename, 'ko', root, plan, String(h.i)], { stdio: 'ignore', windowsHide: true }));
  let alive = kids.length; kids.forEach(k => k.on('exit', () => alive--));
  const naru = {}, hajime = {}, scans = [];
  let machigai = 0, nido = 0;
  const miru = () => {
    const t0 = process.hrtime.bigint();
    const r = M.waMiru(M.dirStore(root), { jou, deru });
    scans.push(Number(process.hrtime.bigint() - t0) / 1e6);
    for (const w of r.wa) {
      for (let k = 0; k + 1 < w.michi.length; k++) if (!senSet.has(w.michi[k] + '>' + w.michi[k + 1])) { machigai++; break; }
      if (!(w.kagi in hajime)) hajime[w.kagi] = Date.now();
    }
    for (const k of r.atarashii) { naru[k] = (naru[k] || 0) + 1; if (naru[k] > 1) nido++; }
    return r;
  };
  return new Promise(done => {
    const loop = () => {
      miru();
      if (alive > 0) return setTimeout(loop, 20);
      const last = miru(), found = new Set(last.wa.map(w => w.kagi));
      const minogashi = [...truth].filter(k => !found.has(k)), ayamari = [...found].filter(k => !truth.has(k));
      // 気づくまで：輪の線を書いた一手の一番遅い刻から、初めて見えた刻まで
      const kaita = {}; for (const h of hito) { try { for (const x of JSON.parse(fs.readFileSync(path.join(root, 'log', h.waku + '.json'), 'utf8'))) kaita[x.id] = x.ms; } catch (e) { } }
      const kizuku = [...truth].filter(k => found.has(k)).map(k => { const mem = new Set(k.split('-')); const ms = Math.max(...sen.filter(s => mem.has(s.kara) && mem.has(s.e)).map(s => kaita[s.id] || 0)); return hajime[k] - ms; });
      const deruN = Object.keys(JSON.parse(fs.readFileSync(deru, 'utf8'))).filter(k => k.startsWith('wa:')).length;
      done({ kai, hito: hito.length, ichidai: hito.filter(h => h.dai === 'ichidai').length, sen: sen.length, wa: truth.size, minogashi: minogashi.length, ayamari: ayamari.length + machigai, nido, deruN,
        miru: scans.length, ms: +(scans.reduce((a, b) => a + b, 0) / scans.length).toFixed(1), msMax: +Math.max(...scans).toFixed(1), kizukuMax: Math.max(0, ...kizuku), kagi: [...truth].sort() });
    };
    loop();
  });
}
(async () => {
  const n = Number(process.argv[2]) || 2; let bad = 0;
  for (let k = 1; k <= n; k++) {
    const r = await ikkai(k);
    process.stdout.write('回 ' + r.kai + '：' + r.hito + ' 人（一代目 ' + r.ichidai + '・二代目 ' + (r.hito - r.ichidai) + '）・本当の線 ' + r.sen + '・本当の輪 ' + r.wa + '・見逃し ' + r.minogashi + '・間違い ' + r.ayamari + '・二度 ' + r.nido +
      '・出し物 ' + r.deruN + '・見た回 ' + r.miru + '・一回 ' + r.ms + ' ms（最大 ' + r.msMax + '）・気づくまで最大 ' + r.kizukuMax + ' ms・輪 ' + r.kagi.join(' ') + '\n');
    if (r.minogashi || r.ayamari || r.nido || r.deruN !== r.wa) bad++;
  }
  process.stdout.write(bad ? 'NG ' + bad + ' 回\n' : '合格（見逃し 0・間違い 0・二度 0）\n');
  if (bad) process.exitCode = 1;
})();
