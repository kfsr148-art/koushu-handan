#!/usr/bin/env node
// tameshi1312-neko.js - 紙 w1312-neko-wake-2（枠 1312 の分け 2）の確かめの数。写しだけ（作法14）：
//   panel.html の猫の所（var catFrames 〜 function showMain の前）と panel-core.js を、版ごとに git から読み、
//   vm の中の偽の画面（img の src を持つだけ・fetch も ntfy も無い）で runCatTick を回して、出た猫の絵の名を見る。
//   列は kakari.js の写しを一時の置き場（KAKARI_STORE）で回す。本物の列・ntfy・push には触らない。
// 使い方：
//   node tools/tameshi1312-neko.js --ref <commit> --part M              無駄の数（台が止まって札が残る組で指差しが出た回数）
//   node tools/tameshi1312-neko.js --ref <commit> --part A --step 30|60|120   開き直し（刻を早回しした写し）
//   node tools/tameshi1312-neko.js --ref <commit> --part B --kai 1|2 --kakari <kakari.js> --worker tools/tameshi1312-hataraki.js   12人同時
//   node tools/tameshi1312-neko.js --ref <前> --ato <後> --part H       前と後で、台が止まって札が残る組の外の猫が変わっていないか
// 数え方（M・A・B・H で同じ）：
//   「台が止まっている」＝作業中・検査中でない・接続不良でも確認中でもない・ヨシ待ちの札0・雲の見込みの前でない・裏方（下請け・雲）0本。
//   「いつもの止まっている猫」＝同じ様子で写していない札だけ0件にした時に出る猫（札の数では猫を変えない）。
//   「無駄」＝台が止まっていて札が1件以上残る組で、指差しの猫（genba-cat-80.png）が出た回数。
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process'), vm = require('vm');
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : ''; };
const REPO = path.resolve(__dirname, '..');
const show = (ref, f) => cp.execFileSync('git', ['-C', REPO, 'show', ref + ':' + f], { encoding: 'utf8', maxBuffer: 64 << 20 });

function loader(ref) {
  const html = show(ref, 'panel.html'), coreSrc = show(ref, 'panel-core.js');
  const a = html.indexOf('  var catFrames = '), b = html.indexOf('  function showMain()');
  if (a < 0 || b < a) throw new Error('panel.html の猫の所が見つからない（' + ref + '）');
  const verM = /PANEL_VER *= *'?([0-9]+)/.exec(html);
  const block = html.slice(a, b);
  const pre = [
    'var window = this; var __now = 1800000000000; Date.now = function () { return __now; };',
    'var lastStat = "", lastStartedAt = 0, lastSubj = "", lastStatAt = 0, lastCloud = "", lastDetail = "", lastLost = false, lastChecking = false, lastResting = false;',
    'var lastCardOwedAt = 0, lastCardOwedEta = 0, allRows = [], lastUra = null, lastNya = "", lastStepTotal = 0, lastStepDone = 0, lastFoot = null, lastModel = null, lastEta = null;',
    'function core() { var c = window.PanelCore; if (!c) { throw new Error("no core"); } return c; }',
    'function isRunning() { return core().isRunning(lastStat, lastLost || lastChecking); }',
    'function mkEndSec() { return 0; } function pad2s(s) { return String(s); } function hopPendRead() { return {}; }',
    'function Image() { } var location = { hash: "", pathname: "/panel.html", search: "" }; var history = { replaceState: function () { } };',
    'var localStorage = { getItem: function () { return null; }, setItem: function () { } };',
    'function __el() { var at = {}; return { src: "", className: "", complete: true, textContent: "", getAttribute: function (k) { return at[k] == null ? null : at[k]; }, setAttribute: function (k, v) { at[k] = String(v); } }; }',
    'var __els = { runcat: __el(), headWait: __el(), hTitle: __el() }; function $(id) { return __els[id] || null; }'
  ].join('\n');
  const post = [
    'function __set(o) {',
    '  lastStat = o.stat || ""; lastDetail = o.detail || ""; lastLost = !!o.lost; lastChecking = !!o.checking; lastResting = !!o.resting; lastUra = o.ura || null;',
    '  lastStatAt = o.statAt || 0; lastKumo = o.kumo || ""; lastYoshiOpen = o.yoshi || []; copyLeft = o.copyLeft || 0; lastQuiet = false;',
    '  lastStepTotal = o.stepTotal || 0; lastStepDone = o.stepDone || 0; lastFoot = o.waitN ? { wait: o.waitN } : null; allRows = o.rows || []; lastCardOwedAt = o.owedAt || 0; lastCardOwedEta = o.owedEta || 0;',
    '  if (o.nowMs) { __now = o.nowMs; }',
    '}',
    'function __tick(n) { for (var i = 0; i < (n || 3); i++) { runCatTick(); __now += 100; } return __els.runcat.src; }',
    'function __label() { return __els.headWait.getAttribute("data-label"); }'
  ].join('\n');
  const script = new vm.Script(pre + '\n' + coreSrc + '\n' + block + '\n' + post, { filename: 'panel-neko-' + ref + '.js' });
  const make = () => { const ctx = vm.createContext({ console, JSON, Math, String, Number, Array, Object, RegExp, Error }); script.runInContext(ctx); return ctx; };
  return { make, ver: verM ? verM[1] : '?', ref };
}

const KUMO_MAE = '雲：検査・見込み 23:59';
const stopped = o => !(o.stat === '作業中' || o.stat === '検査中') && !o.lost && !o.checking && !(o.yoshi && o.yoshi.length) && !o.kumo && !o.ura;
const isPoint = s => /genba-cat-80/.test(s), isWork = s => /cat[0-4]-w\.png/.test(s);
const nm = s => String(s).replace(/^.*\//, '');
// 一つの組ごとに新しく開いた画面で見る（--hayaku の時は画面を一つ使い回す。H の 2 万回余りを 30 秒の中に収めるため）
function catOf(L, o) { const c = argv.includes('--hayaku') ? (L.one || (L.one = L.make())) : L.make(); c.__set(o); return { cat: nm(c.__tick(3)), label: c.__label() }; }

function grid() {
  const out = [];
  const STATS = ['', '待ち', '止まり：訳', '動きなし', '作業中', '検査中', 'ヨシ待ち', '手待ち'];
  for (const stat of STATS) for (const copyLeft of [0, 1, 5]) for (const y of [0, 1]) for (const kumo of ['', KUMO_MAE])
    for (const lost of [false, true]) for (const checking of [false, true]) for (const resting of [false, true])
      for (const detail of ['', '窓が閉じている']) for (const ura of [null, { sub: { running: 2 } }]) for (const waitN of [0, 2]) for (const st of [[0, 0], [3, 1]])
        out.push({ stat, copyLeft, yoshi: y ? ['y0102-1200'] : [], kumo, lost, checking, resting, detail, ura, waitN, stepTotal: st[0], stepDone: st[1], nowMs: 1800000000000 });
  return out;
}

function partM(L) {
  let kumi = 0, muda = 0, kawatta = 0, all = 0; const ex = [];
  for (const o of grid()) {
    all++;
    if (!(stopped(o) && o.copyLeft > 0)) continue;
    kumi++;
    const r = catOf(L, o), base = catOf(L, Object.assign({}, o, { copyLeft: 0 }));
    if (isPoint(r.cat)) { muda++; if (ex.length < 3) ex.push(JSON.stringify({ stat: o.stat, copyLeft: o.copyLeft, detail: o.detail, resting: o.resting }) + ' → ' + r.cat + '（札0なら ' + base.cat + '）'); }
    if (r.cat !== base.cat) kawatta++;
  }
  console.log('--- M 無駄の数（版 ' + L.ver + '・' + L.ref + '）');
  console.log('組の数 ' + all + '／台が止まって札が残る組 ' + kumi);
  console.log('無駄（その組で指差しの猫が出た回数） ' + muda);
  console.log('札の数で猫が変わった回数（札0の時の猫と違う） ' + kawatta);
  ex.forEach(e => console.log('例 ' + e));
  return { kumi, muda, kawatta };
}

function partA(L, stepMin) {
  console.log('--- A 開き直し ' + stepMin + ' 分（版 ' + L.ver + '）');
  const t0 = 1800000000; let ok = 0, ng = 0;
  const STOPS = ['待ち', '', '止まり：訳', '動きなし'];
  for (const stat of STOPS) {
    for (const k of [1]) {   // stepMin 分たって開き直す（札は残ったまま・台は止まったまま・画面は新しく組む）
      const now = t0 + k * stepMin * 60;
      const o = { stat, statAt: t0, copyLeft: 5, owedAt: t0, owedEta: t0 + 150, rows: [], nowMs: now * 1000 };
      const r = catOf(L, o), base = catOf(L, Object.assign({}, o, { copyLeft: 0 }));
      const good = !isPoint(r.cat) && r.cat === base.cat;
      good ? ok++ : ng++;
      console.log((good ? 'OK   ' : 'NG   ') + '状態「' + (stat || '（空）') + '」' + (k * stepMin) + ' 分後に開き直し 札5件 → ' + r.cat + '（いつもの止まっている猫 ' + base.cat + '）字 ' + r.label);
    }
  }
  console.log((ng ? 'NG ' : 'ALL OK ') + '(' + ok + '/' + (ok + ng) + ')');
  return { ok, ng };
}

function partB(L, kai, KJ0, WK0) {
  console.log('--- B 12人同時 ' + kai + ' 回目（版 ' + L.ver + '）');
  const tmp = fs.mkdtempSync(path.join(argOf('--work') || os.tmpdir(), 't1312-'));
  const bin = path.join(tmp, 'bin'); fs.mkdirSync(bin);
  fs.copyFileSync(KJ0, path.join(bin, 'kakari.js')); fs.copyFileSync(WK0, path.join(bin, 'worker.js'));
  const storeDir = path.join(tmp, 'store');
  for (const d of ['narabi', 'shigoto', 'kekka', 'temachi', '_main']) fs.mkdirSync(path.join(storeDir, d), { recursive: true });
  Object.assign(process.env, { KAKARI_STORE: storeDir, KAKARI_SAIYUSEN_DIR: tmp, KAKARI_FREE_MB: '8000', KAKARI_IKI_MAI_S: '0', KAKARI_HOME: tmp, KAKARI_NOFETCH: '1' });
  const K = require(path.join(bin, 'kakari.js')), st = K.dirStore(storeDir);
  const N = 24;
  for (let i = 0; i < N; i++) { const w = String(9400 + kai * 50 + i), name = 'w' + w + '-t.md'; fs.writeFileSync(path.join(storeDir, 'shigoto', name), '# ' + name + '\n- 触る：f-' + w + '\n'); K.ireruKami(st, w, 0, { kami: name }); }
  const narabi = () => { try { return JSON.parse(st.get('narabi/narabi.json').text); } catch (e) { return null; } };
  const kids = [];
  for (let i = 0; i < 12; i++) { const who = i < 6 ? 'ichidai' : 'nidaime'; kids.push(cp.spawn(process.execPath, [path.join(bin, 'worker.js'), path.join(bin, 'kakari.js'), storeDir, who, path.join(tmp, 'log-' + i + '.txt'), tmp], { env: process.env, stdio: ['ignore', 'ignore', fs.openSync(path.join(tmp, 'err-' + i + '.txt'), 'w')], windowsHide: true })); }
  let left = kids.length; const ochi = []; kids.forEach((k, i) => k.on('exit', code => { left--; if (code) ochi.push(i); }));   // 落ちた働き手（終わりの数が 0 でない）を控える
  const Lw = L.make(), Lb = L.make();   // 続けて見る画面（作業中のコマ送り・戻りも含めて見る）と、札を0にした同じ画面
  const STOPS = ['待ち', '', '止まり：訳', '動きなし'];
  let n = 0, nb = 0, ns = 0, zure = 0, muda = 0; const ex = []; let idle = 0, tNow = 1800000000000;
  return new Promise(res => {
    const sample = () => {
      const d = narabi(); if (!d) return;
      const hands = d.items.filter(x => x.taken && !x.sumi).length, fuda = d.items.filter(x => x.sumi).length;
      const stat = hands > 0 ? '作業中' : STOPS[n % STOPS.length];
      const o = { stat, copyLeft: fuda, nowMs: tNow }; tNow += 300;
      Lw.__set(o); Lb.__set(Object.assign({}, o, { copyLeft: 0 }));
      const c = nm(Lw.__tick(3)), b = nm(Lb.__tick(3)); n++;
      let bad = false;
      if (hands > 0) { nb++; bad = !isWork(c); } else { ns++; bad = c !== b || isWork(c); if (fuda > 0 && isPoint(c)) muda++; }
      if (bad) { zure++; if (ex.length < 3) ex.push('手元 ' + hands + '本・札 ' + fuda + '件・状態「' + stat + '」→ ' + c + '（いつもの ' + b + '）'); }
    };
    const iv = setInterval(() => {
      sample();
      if (left === 0) { if (++idle >= 24) { clearInterval(iv); finish(); } }
    }, 15);
    const finish = () => {
      const d = narabi(), done = d.items.filter(x => x.sumi).length, dbl = 0;
      console.log((done === N ? 'OK   ' : 'NG   ') + '列の写しの ' + N + ' 枠が全部済み（' + done + '/' + N + '）');
      console.log('見た回数 ' + n + '（台が動いている ' + nb + '・台が止まっている ' + ns + '）');
      console.log((nb > 0 && ns > 0 ? 'OK   ' : 'NG   ') + '動いている時も止まっている時も見た');
      console.log((zure === 0 ? 'OK   ' : 'NG   ') + '猫と台の様子の食い違い ' + zure);
      console.log('無駄（台が止まって札が残るのに指差し） ' + muda);
      ex.forEach(e => console.log('例 ' + e));
      console.log('落ちた働き手 ' + ochi.length + (ochi.length ? '（' + ochi.map(i => { let e = ''; try { e = fs.readFileSync(path.join(tmp, 'err-' + i + '.txt'), 'utf8').split(/\r?\n/).find(l => /Error/.test(l)) || ''; } catch (x) { } return i + '番：' + e.slice(0, 120); }).join('／') + '）' : ''));
      let yn = 0; for (let i = 0; i < 12; i++) { try { fs.readFileSync(path.join(tmp, 'log-' + i + '.txt'), 'utf8').split(/\n/).forEach(l => { const m = /"yomiNaoshi":([0-9]+)/.exec(l); if (m) yn += Number(m[1]); }); } catch (x) { } }
      console.log('写しの置き場の読み直し（書き込みの途中を読んだ回数） ' + yn);
      console.log('tmp: ' + tmp);
      res({ zure, muda, done, n, dbl });
    };
  });
}

function partH(L0, L1) {
  // 変わった組を二つに分ける：札だけの訳（前は札が在ると札0の時と違う猫・後は札0の時と同じ猫）／それ以外（余計な変わり）
  let soto = 0, kawari = 0, naka = 0, fudaDake = 0, yokei = 0; const ex = [], exY = [];
  for (const o of grid()) {
    const a = catOf(L0, o).cat, b = catOf(L1, o).cat;
    if (stopped(o) && o.copyLeft > 0) { naka++; continue; }
    soto++; if (a === b) continue;
    kawari++;
    const z = Object.assign({}, o, { copyLeft: 0 }), a0 = catOf(L0, z).cat, b0 = catOf(L1, z).cat;
    if (o.copyLeft > 0 && a !== a0 && b === b0 && a0 === b0) { fudaDake++; if (ex.length < 3) ex.push(JSON.stringify({ stat: o.stat, copyLeft: o.copyLeft, ura: o.ura, detail: o.detail }) + ' ' + a + ' → ' + b + '（札0なら前も後も ' + b0 + '）'); }
    else { yokei++; if (exY.length < 3) exY.push(JSON.stringify(o).slice(0, 160) + ' ' + a + ' → ' + b); }
  }
  console.log('--- H 前（版 ' + L0.ver + '）と後（版 ' + L1.ver + '）の猫の違い');
  console.log('台が止まって札が残る組の外 ' + soto + ' 組のうち、猫が変わった組 ' + kawari + '（組の中 ' + naka + ' は直す所）');
  console.log('うち札の数だけが訳の指差しが外れた組（後は札0の時と同じ猫） ' + fudaDake);
  console.log('うち札の数と関わらない余計な変わり ' + yokei);
  ex.forEach(e => console.log('例 ' + e)); exY.forEach(e => console.log('余計の例 ' + e));
  return { kawari, yokei };
}

(async () => {
  const part = argOf('--part') || 'M', L = loader(argOf('--ref') || 'HEAD');
  if (part === 'M') partM(L);
  else if (part === 'A') partA(L, Number(argOf('--step')) || 30);
  else if (part === 'B') await partB(L, Number(argOf('--kai')) || 1, path.resolve(argOf('--kakari')), path.resolve(argOf('--worker')));
  else if (part === 'H') partH(L, loader(argOf('--ato')));
})().catch(e => { console.error(e && e.stack || e); process.exit(1); });
