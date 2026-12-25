#!/usr/bin/env node
/* w507-reach.js — 枠 507（棚 38・2026-12-04）：w493-voice-reach.js の写しを並べて回す形にした物。
   使い方：子 … node tools/w507-reach.js --worker <種> <出し先.json>（WORK_S 秒）／まとめ … node tools/w507-reach.js --report <子の json の置き場>（OUT_DIR に w507-uncalled.json と w507-summary.md）。
   ＊足す名：w492・w502・w504・w504g の台本の名（組み立てを回して要ると分かった声）も「呼ぶ」に数える。
   ＊以下は元の頭書き。
   w493-voice-reach.js — 枠 四百九十三（棚 38・数えるだけ）：公開している m4a の声のうち、本体（v1565・ADV_W477_ON=true）が一度も呼ばない物を数える（雲で回す・2026-12-03）
   ＊公開の決め＝pack-site.js と同じ（直下の m4a。advy-・advx- は voice-used.txt にある物だけ）。消す物は無い（数えるだけ）。
   ＊「呼ぶ」の見分け＝本体の main の script（DOMContentLoaded の中身）を node の vm で、空の DOM の上でそのまま動かし、
     analyze() → adviceFor() が返す声の並び（audio の name と、方言の声が無い時に落ちる fb）を集める。
     本体の写しは一時ディレクトリでなく文字のまま vm へ渡す。ADV_W477_VOICE は写しの中だけ true にする（書いた文の切れ端の声も数えるため。字は変わらない）。
     手は8種の配り方（普通・字牌寄り・染め寄り・么九寄り・タンヤオ寄り・対子寄り・緑寄り・役牌寄り＋猫牌）。一つの手で、人格7×方言9（語り口は三つから一つ）を全部回す。
   ＊足す物（上から被せる）：①静かな字の池（判定の一言の全候補・面白みの一言・麻雀の言葉の書いた字・大物の一言）の advy、
     ②型で決まる標準の声（数・牌・と・切る牌の部品・タンヤオの測り・巡目・九種九牌・ドラ4枚・四枚・麻雀の言葉の部品・終わりの一言（デレ・ツン））、
     ③枠 四百九十二の切れ端の名（voice-plan/w492-add.json）。
   ＊結果は標準出力（job.yml が reports/cloud-w493-voice-reach-<刻>.md に書く）と reports/w493-voice-reach-uncalled.json（呼ばない名の一覧）。
   ＊一つの子は WORK_S 秒（既定 1150）で手を止めて書く。親は WORK_S＋150 秒で子を殺して集める（job.yml の上限 1500 秒の内）。 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const HTML = path.join(ROOT, 'koushu-handan.html');
const WORK_S = Number(process.env.WORK_S || 1150);
const PAR = Math.max(1, Math.min(8, Number(process.env.PAR || os.cpus().length)));

function loadBody(html) {
  const L = html.split('\n');
  let s = -1, e = -1;
  for (let i = 0; i < L.length; i++) { if (/^document\.addEventListener\('DOMContentLoaded', function \(\) \{/.test(L[i])) { s = i; break; } }
  for (let i = s + 1; i < L.length; i++) { if (/^<\/script>/.test(L[i])) { e = i; break; } }
  if (s < 0 || e < 0) { throw new Error('main script not found'); }
  let body = L.slice(s, e).join('\n');
  body = body.replace("document.addEventListener('DOMContentLoaded', function () {", () => "document.addEventListener('DOMContentLoaded', function () { globalThis.__khEval = function(__s){ return eval(__s); };");
  let any;
  const f = function () { return any; };
  any = new Proxy(f, {
    get(t, p) {
      if (p === Symbol.toPrimitive) { return () => 0; }
      if (p === 'then') { return undefined; }
      if (p === Symbol.iterator) { return function* () {}; }
      if (p === 'length') { return 0; }
      if (p === 'textContent' || p === 'innerHTML' || p === 'value' || p === 'className' || p === 'id' || p === 'src') { return ''; }
      if (p === 'checked' || p === 'hidden') { return false; }
      if (p === 'children' || p === 'childNodes') { return []; }
      return any;
    },
    set() { return true; }, apply() { return any; }, construct() { return any; }, has() { return true; }
  });
  const store = {};
  const ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, key: () => null, length: 0, clear() {} };
  let domReady = null;
  const doc = new Proxy({}, { get(t, p) {
    if (p === 'addEventListener') { return (ev, fn) => { if (ev === 'DOMContentLoaded') { domReady = fn; } }; }
    if (p === 'getElementById' || p === 'querySelector' || p === 'createElement' || p === 'createElementNS' || p === 'createTextNode') { return () => any; }
    if (p === 'querySelectorAll' || p === 'getElementsByClassName' || p === 'getElementsByTagName') { return () => []; }
    if (p === 'visibilityState') { return 'visible'; }
    if (p === 'hidden') { return false; }
    return any;
  } });
  const ctx = {
    console: { log() {}, warn() {}, error() {}, info() {} }, document: doc, localStorage: ls, sessionStorage: ls, navigator: any,
    location: { href: 'https://x/koushu-handan.html', search: '', hash: '', pathname: '/koushu-handan.html', origin: 'https://x', reload() {} },
    setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    fetch: () => new Promise(() => {}), Image: function () { return any; }, Audio: function () { return any; }, AudioContext: function () { return any; },
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }), getComputedStyle: () => any, CustomEvent: function () {}, Event: function () {}, Blob: function () {}, URL: { createObjectURL: () => '' },
    performance: { now: () => Date.now() }, innerWidth: 390, innerHeight: 844, devicePixelRatio: 2, screen: any, history: any, speechSynthesis: any,
    ResizeObserver: function () { return any; }, MutationObserver: function () { return any; }, IntersectionObserver: function () { return any; },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, scrollTo() {}, alert() {}, confirm: () => false, prompt: () => null, open: () => null,
    Math, Date, JSON, Promise, Object, Array, String, Number, Boolean, RegExp, Error, TypeError, Map, Set, WeakMap, Symbol, Proxy, Reflect, parseInt, parseFloat, isNaN, isFinite,
    encodeURIComponent, decodeURIComponent, escape, unescape, atob: s => Buffer.from(s, 'base64').toString('binary'), btoa: s => Buffer.from(s, 'binary').toString('base64'),
    Int16Array, Uint8Array, Float32Array, Int32Array, Uint32Array, ArrayBuffer, DataView, TextEncoder, TextDecoder
  };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; ctx.parent = ctx; ctx.top = ctx;
  vm.createContext(ctx);
  vm.runInContext(body, ctx, { filename: 'body.js' });
  domReady.call(doc);
  return { ev: ctx.__khEval, ctx };
}
function bodyWithVoice() {
  const a = 'const ADV_W477_VOICE = false;';
  const h = fs.readFileSync(HTML, 'utf8');
  if (h.indexOf('const ADV_W477_ON = true;') < 0) { throw new Error('ADV_W477_ON is not true in this body'); }
  return h.indexOf(a) >= 0 ? h.replace(a, () => 'const ADV_W477_VOICE = true;') : h;
}
function mul(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---- 子：手を配って adviceFor の声の名を集める ---- */
function worker(seed, out) {
  const t0 = Date.now();
  const K = loadBody(bodyWithVoice()), ev = K.ev;
  const R = mul(seed); Math.random = R;
  const HON = ['E', 'S', 'W', 'N', 'P', 'F', 'C'], HL = { E: '東', S: '南', W: '西', N: '北', P: '白', F: '發', C: '中' };
  const tileOf = (k, red) => k === 'cat' ? { suit: 'cat', label: '猫', code: 'cat' } : HON.includes(k) ? { suit: 'honor', label: HL[k], code: k } : { suit: { m: 'man', p: 'pin', s: 'sou' }[k[0]], label: k[1], num: +k[1], code: k, red: !!red };
  const ALLK = []; ['m', 'p', 's'].forEach(s => { for (let n = 1; n <= 9; n++) ALLK.push(s + n); }); HON.forEach(h => ALLK.push(h));
  const wall = w => { const o = []; ALLK.forEach(k => { const wt = w(k); for (let i = 0; i < 4; i++) { if (R() < wt) o.push(k); } }); return o; };
  const GENS = [
    () => wall(() => 1),
    () => wall(k => HON.includes(k) ? 1 : 0.35),
    () => { const s = 'mps'[Math.floor(R() * 3)]; return wall(k => k[0] === s ? 1 : HON.includes(k) ? 0.4 : 0.1); },
    () => wall(k => /[19]$/.test(k) || HON.includes(k) ? 1 : 0.15),
    () => wall(k => /^[mps][2-8]$/.test(k) ? 1 : 0.1),
    () => { const ks = []; while (ks.length < 7) { const k = ALLK[Math.floor(R() * ALLK.length)]; if (!ks.includes(k)) ks.push(k); } return ks.flatMap(k => [k, k, k, k]); },
    () => wall(k => ['s2', 's3', 's4', 's6', 's8', 'F'].includes(k) ? 1 : 0.1),
    () => wall(k => ['P', 'F', 'C', 'E', 'S', 'W', 'N'].includes(k) ? 1 : 0.2)
  ];
  const deal = () => {
    let pool = GENS[Math.floor(R() * GENS.length)]();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    if (pool.length < 13) { pool = pool.concat(wall(() => 1)); }
    const cats = R() < 0.15 ? Math.floor(R() * 6) : 0;
    const red = {}; const tiles = pool.slice(0, 13 - cats).map(k => { const r = /5$/.test(k) && !red[k] && R() < 0.25; if (r) red[k] = 1; return tileOf(k, r); });
    for (let i = 0; i < cats; i++) tiles.push(tileOf('cat'));
    return tiles;
  };
  ev('globalThis.__flags = function(a){ lastBorderline = a.borderline; lastPhoenix = a.yakumanReach; lastDragon = a.kokushiSeen && !a.yakumanReach; }; globalThis.__set = function(h, d){ hand = h; doraIndicator = d; }; globalThis.__tone = function(t, d, m){ currentTone = t; currentDialect = d; currentTaunt = m; };');
  const TONES = ev('ADV_TONE_KEYS'), DIALS = ['', 'miyazaki', 'hakata', 'osaka', 'kyoto', 'aomori', 'okinawa', 'bushi', 'yoji'], TAUNTS = ['normal', 'dere', 'tsun'];
  const analyze = ev('analyze'), adviceFor = ev('adviceFor');
  const first = {}; let calls = 0, hands = 0, nulls = 0, wpath = 0, errs = 0;
  const seen = nm => { if (first[nm] === undefined) first[nm] = calls; };
  while ((Date.now() - t0) / 1000 < WORK_S) {
    const tiles = deal();
    K.ctx.__set(tiles, R() < 0.6 ? ALLK[Math.floor(R() * ALLK.length)] : null);
    let a; try { a = analyze(); } catch (e) { errs++; continue; }
    if (!a || a.tooMany) continue;
    hands++;
    const attack = a.verdict === 'attack';
    for (const t of TONES) for (const d of DIALS) {
      K.ctx.__tone(t, d, TAUNTS[Math.floor(R() * 3)]); calls++;
      const r = adviceFor(a, tiles, attack);
      if (!r || !r.audio) { nulls++; continue; }
      if (K.ctx._advCtx && K.ctx._advCtx.w) wpath++;
      r.audio.forEach(it => { seen(it.name); if (it.fb) seen(it.fb); });
    }
    K.ctx.__flags(a);   // 本体は判定の一言の池（鳥・龍・際どい）を、一つ前の判定の印で選ぶ（adviceFor の後で印を替える）。同じ順にする
  }
  fs.writeFileSync(out, JSON.stringify({ seed, hands, calls, nulls, wpath, errs, sec: Math.round((Date.now() - t0) / 1000), first }));
}

/* ---- 親：子を並べ、静かな字の池・型で決まる名を足して数える ---- */
function main() {
  const t0 = Date.now(), el = () => Math.round((Date.now() - t0) / 1000);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w493-'));
  console.log('並べて ' + PAR + '本・一本 ' + WORK_S + '秒');
  const kids = [];
  for (let i = 0; i < PAR; i++) {
    const out = path.join(tmp, 'w' + i + '.json');
    const ch = cp.spawn(process.execPath, ['--max-old-space-size=3072', __filename, '--worker', String(4930 + i), out], { stdio: ['ignore', 'inherit', 'inherit'] });
    kids.push({ ch, out, done: new Promise(res => ch.on('close', c => res(c))) });
  }
  const killer = setTimeout(() => kids.forEach(k => { try { k.ch.kill('SIGKILL'); } catch (e) { /* 済み */ } }), (WORK_S + 150) * 1000);
  Promise.all(kids.map(k => k.done)).then(codes => {
    clearTimeout(killer);
    const parts = kids.map(k => { try { return JSON.parse(fs.readFileSync(k.out, 'utf8')); } catch (e) { return null; } }).filter(Boolean);
    console.log('子の終わり ' + codes.join(',') + '・書けた子 ' + parts.length + '／' + PAR + '・' + el() + '秒');
    try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { /* 残っても koushu- の名で片付く */ }
    report(parts, el);
  });
}
function report(parts, el) {
  const { isManaged, readManifest } = require(path.join(ROOT, 'pack-site.js'));
  const man = readManifest();
  const P = {};
  for (const [f, full] of require('./voice-path.js').listVoices(ROOT)) { if (!/\.m4a$/.test(f)) continue; if (isManaged(f) && !man.has(f)) continue; P[f.slice(0, -4)] = fs.statSync(full).size; }   // 枠 586：voice/… と古い直下
  const pub = Object.keys(P);
  /* 動かして集めた名 */
  const dyn = new Set(); let calls = 0, hands = 0, nulls = 0, wpath = 0;
  parts.forEach(p => { calls += p.calls; hands += p.hands; nulls += p.nulls; wpath += p.wpath; Object.keys(p.first).forEach(n => dyn.add(n)); });
  /* 伸び（どの子も、手の後ろ二割で初めて出た公開の名の数） */
  let late = 0; parts.forEach(p => { const cut = p.calls * 0.8; Object.keys(p.first).forEach(n => { if (P[n] !== undefined && p.first[n] >= cut) { const elsewhere = parts.some(q => q !== p && q.first[n] !== undefined); if (!elsewhere) late++; } }); });
  /* 静かな字の池・型で決まる名 */
  const K = loadBody(fs.readFileSync(HTML, 'utf8')), ev = K.ev;
  const TONES = ev('ADV_TONE_KEYS'), DIALS = ['', 'miyazaki', 'hakata', 'osaka', 'kyoto', 'aomori', 'okinawa', 'bushi', 'yoji'];
  ev('globalThis.__fl = function(b, p, d){ lastBorderline = b; lastPhoenix = p; lastDragon = d; };');
  const hc = ev('advHeadCands'), dv = ev('advDialVoice'), big = ev('advBigLine'), OMO = ev('ADV_OMO'), WL = ev('ADV_WORD_LIT'), tn = ev('advTokNames'), WE = ev('ADV_WORD_ENGINE');
  const pool = new Set();
  [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]].forEach(([b, p, d]) => { K.ctx.__fl(!!b, !!p, !!d); [true, false].forEach(at => TONES.forEach(t => DIALS.forEach(di => ['n', 'd', 't'].forEach(m => hc(at, t, di, m).forEach(x => pool.add(dv(x))))))); });
  Object.keys(OMO).forEach(k => Object.keys(OMO[k]).forEach(sc => OMO[k][sc].forEach(x => pool.add(dv(x)))));
  Object.keys(WL).forEach(k => Object.keys(WL[k]).forEach(id => pool.add(dv(WL[k][id]))));
  [true, false].forEach(at => TONES.forEach(t => DIALS.forEach(di => { const s = big(t, di, at); if (s) pool.add(dv(s)); })));
  const shape = new Set();
  for (let n = 0; n <= 13; n++) shape.add('advn-' + n);
  ['E', 'S', 'W', 'N', 'P', 'F', 'C'].concat(...['m', 'p', 's'].map(s => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => s + n))).forEach(c => shape.add('advt-' + c));
  shape.add('advd-and');
  const ids = ['advd-cut-a', 'advd-cut', 'adva-ty-1', 'adva-t3', 'adva-t6', 'adva-t7', 'adva-t8', 'adva-tn', 'adva-yk-2', 'advd-dr-1', 'advk-z-1', 'advk-n-1'];
  const wordIds = (WE.W || []).map(x => x.id);
  TONES.forEach(t => {
    ids.forEach(id => tn(id, t).forEach(n => shape.add(n)));
    wordIds.forEach(w => { if (DIALS.some(di => !(WL[di + ':' + t] && WL[di + ':' + t][w]))) tn('advw-' + w, t).forEach(n => shape.add(n)); });
    ['a', 'd'].forEach(sd => ['d', 't'].forEach(m => [0, 1, 2].forEach(i => tn('advc-' + t + '-' + sd + '-' + m + '-' + i, t).forEach(n => shape.add(n)))));
  });
  let w492 = []; ['w492-add.json', 'w502-add.json', 'w504-add.json', 'w504g-add.json'].forEach(f => { try { w492 = w492.concat(Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-plan', f), 'utf8')))); } catch (e) { console.log('（' + f + ' が読めない）'); } }); const w492s = new Set(w492);
  /* 枠 513：書いた字を advMix が方言で書き替えた名（実機は先にこれを取りに行き、無ければ (予) で標準の声へ落ちる）を、組み立てと同じ作り方で全部数えて足す */
  const mix = new Set(require(path.join(__dirname, 'w513-mixreach.js')).names);
  const called = new Set([...dyn, ...pool, ...shape, ...w492, ...mix]);
  /* 字面で本体に在るか（呼ばないうえに、本体の字にも無い物）：標準は名か部品id、方言は声の字（台本 voice-advice-dial.json）が本体の字に在るか */
  const src = fs.readFileSync(HTML, 'utf8').replace(/data:[a-z/+]+;base64,[A-Za-z0-9+/=]+/g, '');
  const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-advice-dial.json'), 'utf8'));
  const inText = n => {
    if (/^advy-/.test(n)) { const tx = D[n]; if (!tx) return false; return src.indexOf(tx.replace(/[。！？]$/, '')) >= 0; }
    const id = n.replace(/^advx-(butler|strategist|blunt|lady|french|ichihime|sensei)-/, '');
    return src.indexOf("'" + n + "'") >= 0 || src.indexOf('"' + n + '"') >= 0 || src.indexOf("'" + id + "'") >= 0 || src.indexOf('"' + id + '"') >= 0;
  };
  const g = n => /^advy-/.test(n) ? 'dialect' : 'standard';
  const T = { standard: { n: 0, b: 0 }, dialect: { n: 0, b: 0 } }, U = { standard: { n: 0, b: 0 }, dialect: { n: 0, b: 0 } }, UD = { standard: { n: 0, b: 0 }, dialect: { n: 0, b: 0 } }, US = { standard: { n: 0, b: 0 }, dialect: { n: 0, b: 0 } };
  const unc = { standard: [], dialect: [] };
  pub.forEach(n => {
    const k = g(n); T[k].n++; T[k].b += P[n];
    if (!dyn.has(n) && !w492s.has(n)) { UD[k].n++; UD[k].b += P[n]; }
    if (!called.has(n)) { U[k].n++; U[k].b += P[n]; unc[k].push(n); if (!inText(n)) { US[k].n++; US[k].b += P[n]; } }
  });
  const MB = b => (b / 1048576).toFixed(1);
  const OUT = process.env.OUT_DIR || path.join(ROOT, 'reports'); fs.mkdirSync(OUT, { recursive: true }); const _log = console.log, _buf = []; console.log = function () { const t = Array.prototype.join.call(arguments, ' '); _buf.push(t); _log(t); };
  console.log('\n## 結果（w507）\n');
  console.log('- 動かした：手 ' + hands + '・助言 ' + calls + ' 回（人格7×方言9を一つの手で全部）・書いた文の道 ' + wpath + '・声なし ' + nulls + '・' + el() + '秒');
  console.log('- 子ごと：' + parts.map(p => p.hands + '手/' + p.calls + '回/' + p.sec + '秒').join('・'));
  console.log('- 伸び：手の後ろ二割で初めて出て、ほかの子でも出ていない公開の名 ' + late + '本（小さいほど出尽くしている）');
  console.log('- 動かして出た名 ' + dyn.size + '（うち公開 ' + pub.filter(n => dyn.has(n)).length + '）・静かな字の池 ' + pool.size + '（うち公開 ' + pub.filter(n => pool.has(n)).length + '）・型で決まる名 ' + shape.size + '（うち公開 ' + pub.filter(n => shape.has(n)).length + '）・w492 の名 ' + w492.length + '（うち公開 ' + w492.filter(n => P[n] !== undefined).length + '）');
  console.log('\n| | 公開 本 | 公開 MB | 呼ばない 本 | 呼ばない MB | 動かしただけで出ない 本 | MB | 呼ばず字面にも無い 本 | MB |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  ['standard', 'dialect'].forEach(k => console.log('| ' + k + ' | ' + T[k].n + ' | ' + MB(T[k].b) + ' | ' + U[k].n + ' | ' + MB(U[k].b) + ' | ' + UD[k].n + ' | ' + MB(UD[k].b) + ' | ' + US[k].n + ' | ' + MB(US[k].b) + ' |'));
  const tb = T.standard.b + T.dialect.b, ub = U.standard.b + U.dialect.b;
  console.log('| 計 | ' + pub.length + ' | ' + MB(tb) + ' | ' + (U.standard.n + U.dialect.n) + ' | ' + MB(ub) + ' | ' + (UD.standard.n + UD.dialect.n) + ' | ' + MB(UD.standard.b + UD.dialect.b) + ' | ' + (US.standard.n + US.dialect.n) + ' | ' + MB(US.standard.b + US.dialect.b) + ' |');
  const pre = {}; unc.standard.forEach(n => { const p = n.replace(/^(advx-[a-z]+-[a-z]+|[a-z]+)-.*$/, '$1'); pre[p] = (pre[p] || 0) + 1; });
  console.log('\n- 呼ばない標準の内訳（頭）：' + Object.keys(pre).sort().map(p => p + ' ' + pre[p]).join('・'));
  console.log('- 呼ばない方言の例：' + unc.dialect.slice(0, 12).map(n => n + '「' + String(D[n] || '').slice(0, 24) + '」').join('／'));
  const sz = {}; unc.standard.concat(unc.dialect).forEach(n => { sz[n] = P[n]; });
  fs.writeFileSync(path.join(OUT, 'w507-uncalled.json'), JSON.stringify({ at: new Date().toISOString(), hands, calls, late, parts: parts.length, standard: unc.standard, dialect: unc.dialect, size: sz, notInText: unc.standard.concat(unc.dialect).filter(n => !inText(n)) }));
  console.log('\n- 呼ばない名の一覧：w507-uncalled.json');
  fs.writeFileSync(path.join(OUT, 'w507-summary.md'), _buf.join('\n') + '\n'); console.log = _log;
}

if (process.argv[2] === '--worker') { worker(Number(process.argv[3]), process.argv[4]); }
else if (process.argv[2] === '--report') { const d = process.argv[3]; const t0 = Date.now(); const parts = fs.readdirSync(d).filter(f => /[.]json$/.test(f)).map(f => { try { return JSON.parse(fs.readFileSync(path.join(d, f), 'utf8')); } catch (e) { return null; } }).filter(Boolean); console.log('子の json ' + parts.length); report(parts, () => Math.round((Date.now() - t0) / 1000)); }
else { main(); }
