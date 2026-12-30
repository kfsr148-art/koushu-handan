#!/usr/bin/env node
/* tameshi.js — 紙 1841 の試し（本体には触らない。写しを一時の所に作り、包みの内側へ探索の一片を差し込んで headless Edge で動かす。作りは w1832-mimi/tameshi.js と同じ）
   釦を入れた後（1838 で旗が true になってから）に回す。台本は 1838 待ちの間に先に作った物。
   配牌の元：core-battle-log-10k.tsv の頭から行順。乱数は tools/advice-common.js の khSeed（手と人の組ごとに決めた種）。
   使い方（一回の走りは 50 秒の内に収まるよう、手を区切る）
     node w1841-serifu/tameshi.js onaji <側> <頭> <手数> [--html <一枚>]   … 63 人×手の adviceFor の返りの指紋 → out/onaji-<側>-<頭>.json
         側：mae-nagai  … 旗を立てる前の版（--html で渡す・旗 false）
             mae-mijikai… 釦を入れる前の今の版（--html で渡す・旗 true）
             nagai      … 釦を入れた koushu-handan.html・localStorage serifuSwitch='0'
             mijikai    … 釦を入れた koushu-handan.html・serifuSwitch='1'
     node w1841-serifu/tameshi.js kurabe     … nagai と mae-nagai、mijikai と mae-mijikai を 1,000 手×63 人で突き合わせる（違い 0・欠け 0 で 0 を返す）
     node w1841-serifu/tameshi.js botan      … 設定を開き、セリフの釦の字・控え・押す高さ・組の数を見る。押すたびに字と控えが替わるか。控えが無い時・読めない時は短いか
     node w1841-serifu/tameshi.js nokoru     … 一度目の窓で押して長いにし、同じ窓の控え（profile）で開き直して長いのまま残るか
     node w1841-serifu/tameshi.js jinkaku <頭> <手数> … 長い・短いのそれぞれで、人格・方言を替えて advRefresh を通しても側が替わらないか */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const OUTD = path.join(__dirname, 'out');
const common = require(path.join(ROOT, 'tools', 'advice-common.js'));
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; return args.splice(i, 2)[1]; };
const HTML_OPT = opt('--html', '');
const MODE = args[0] || '';
const SRC = 'core-battle-log-10k.tsv';
const HANDS = 1000;
const BTN_RE = '/^セリフ：(短い|長い)$/';
if (!fs.existsSync(OUTD)) fs.mkdirSync(OUTD);

function readRows(from, count) {   // w1832-mimi/tameshi.js の readRows と同じ
  const Z = { 1: 'E', 2: 'S', 3: 'W', 4: 'N', 5: 'P', 6: 'F', 7: 'C' };
  const L = fs.readFileSync(path.join(ROOT, SRC), 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#');
  const H = L[0].split('\t'), iH = H.indexOf('配牌'), iD = H.indexOf('ドラ表示牌');
  const rows = [];
  for (let k = 1 + from; k < L.length && rows.length < count; k++) {
    const c = L[k].split('\t'); const d = c[iD] || '';
    const dm = /^([mpsz])([0-9])$/.exec(d);
    const ind = !dm ? null : (dm[1] === 'z' ? Z[dm[2]] : dm[1] + (dm[2] === '0' ? '5' : dm[2]));
    rows.push({ n: from + rows.length + 1, tiles: c[iH], ind: ind });
  }
  return rows;
}
const PROBE_LIB = `
${common.FIXED_JS}
  var TONES = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei'];
  var DIALS = ['', 'osaka', 'kyoto', 'hakata', 'miyazaki', 'aomori', 'okinawa', 'bushi', 'yoji'];
  function khFresh(n){
    ['koushu_adv_last', 'koushu_adv_omo', 'koushu_adv_word', 'koushu_adv_wv', 'koushu_adv_mm'].forEach(function(k){ try { localStorage.removeItem(k); } catch(e){} });
    Object.keys(_advLastMem).forEach(function(k){ delete _advLastMem[k]; });
    _advOmoMem.n = n; _advOmoMem.last = {};
    _advWordMem.recent = [];
    Object.keys(_advWMem).forEach(function(k){ delete _advWMem[k]; });
    if(typeof _advMmMem !== 'undefined') Object.keys(_advMmMem).forEach(function(k){ delete _advMmMem[k]; });
  }
  function setHand(r){ document.getElementById('qiText').value = r.tiles; rebuildHand(); window.ssSetDoraIndicator(r.ind); }
  function judge(){   /* w1832-mimi/tameshi.js の judge と同じ */
    var a = analyze();
    var catN = hand.filter(function(t){ return t.suit === 'cat'; }).length;
    var eff = catN + countIsolatedRealTiles(hand.filter(function(t){ return t.suit !== 'cat'; }));
    var jd = (typeof judgeDecide === 'function') ? judgeDecide(a, eff, hand) : { mode: 'default', rv: revoteVerdict(a, eff) };
    var rv = jd.rv;
    if(rv && (jd.mode === 'solo' || jd.mode === 'cat')){ a.verdict = rv.to; a.judgeMode = jd.mode; a.judgeWho = jd.who || ''; }
    else if(rv){ a.revote = rv; a.verdict = rv.to; }
    return a;
  }
  function fnv(s){ var h = 0x811c9dc5; for(var i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ('00000000' + h.toString(16)).slice(-8); }
  function sig(r){ if(!r) return 'null'; return JSON.stringify([r.key, r.text, r.audio ? r.audio.map(function(x){ return [x.name, x.gap, x.opt || 0, x.fb || '']; }) : null, r.scene || '']); }
  function call(a, tone, dial, seed){
    khFresh(seed); currentTone = tone; currentDialect = dial; khSeed(seed);
    var r = null; try { r = adviceFor(a, hand, a.verdict === 'attack'); } catch(e){ r = { err: String(e) }; }
    khUnseed(); return r;
  }
  function serifuBtn(){ return Array.prototype.filter.call(document.querySelectorAll('button'), function(b){ return ${BTN_RE}.test(b.textContent.trim()); }); }
  function openSettings(){ if(typeof catRoomOpen === 'function') catRoomOpen(); }
`;
function wrap(body) {
  return `
/* ---- probe（写しの中だけ・本体の包みの内側） ---- */
window.addEventListener('load', function(){ setTimeout(function(){
  var res = { err: null };
  ${PROBE_LIB}
  try { ${body} } catch (e) { res.err = String(e && e.stack || e); }
  var d = document.createElement('div'); d.id = 'khsf';
  d.textContent = 'KHSF_BEGIN' + btoa(unescape(encodeURIComponent(JSON.stringify(res)))) + 'KHSF_END';
  document.body.appendChild(d);
}, 600); });
`;
}
function browserPath() {
  return [
    process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env['ProgramFiles'] && process.env['ProgramFiles'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ].filter(p => p && fs.existsSync(p))[0];
}
/* o.dir：写しと窓の控えを置く所（nokoru で二度開く時に同じ所を渡す）。無ければ一時の所を作って消す */
function drive(probe, o) {
  o = o || {};
  const browser = browserPath();
  if (!browser) { console.error('ブラウザが無い'); process.exit(2); }
  const html = fs.readFileSync(o.html || path.join(ROOT, 'koushu-handan.html'), 'utf8');
  const mark = 'window.shuffleHand = shuffleHand;';
  if (html.indexOf(mark) < 0) { console.error('probe の差し込み先が無い'); process.exit(3); }
  const tmp = o.dir || fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-serifu-'));
  const pf = path.join(tmp, 'probe.html');
  fs.writeFileSync(pf, html.replace(mark, () => mark + wrap(probe)), 'utf8');
  const url = 'file:///' + pf.replace(/\\/g, '/');
  const cargs = ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--window-size=' + (o.size || '900,700'), '--mute-audio', '--user-data-dir=' + path.join(tmp, 'prof'),
    '--virtual-time-budget=600000', '--dump-dom', url];
  const t0 = Date.now();
  const r = cp.spawnSync(browser, cargs, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: Number(process.env.W1841_TO) || 44000, killSignal: 'SIGKILL' });
  if (!o.dir) { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { } }
  const hit = /KHSF_BEGIN([A-Za-z0-9+/=]+)KHSF_END/.exec(String(r.stdout || ''));
  if (!hit) { console.error('結果を取り出せない（' + ((Date.now() - t0) / 1000).toFixed(0) + '秒）'); process.exit(3); }
  const res = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8'));
  if (res.err) { console.error('probe の誤り：' + res.err); process.exit(4); }
  res.sec = (Date.now() - t0) / 1000;
  return res;
}
const pad = n => String(n).padStart(5, '0');
const SIDES = { 'mae-nagai': { old: true, sw: null }, 'mae-mijikai': { old: true, sw: null }, nagai: { old: false, sw: '0' }, mijikai: { old: false, sw: '1' } };
let fail = 0;
const ok = (cond, what) => { console.log((cond ? 'よし　' : 'だめ　') + what); if (!cond) fail++; };

if (MODE === 'onaji') {
  const side = args[1], from = Number(args[2]) || 0, count = Number(args[3]) || 50;
  const S = SIDES[side];
  if (!S) { console.error('側は ' + Object.keys(SIDES).join('・')); process.exit(1); }
  if (S.old && !HTML_OPT) { console.error(side + ' は --html <前の一枚>'); process.exit(1); }
  const rows = readRows(from, count);
  const res = drive(`
    ${S.sw === null ? '' : "localStorage.setItem('serifuSwitch', " + JSON.stringify(S.sw) + ');'}
    var ROWS = ${JSON.stringify(rows)}; res.h = []; res.nnull = 0;
    ROWS.forEach(function(r){
      setHand(r); var a = judge(); var line = [];
      TONES.forEach(function(t, ti){ DIALS.forEach(function(d, di){
        var x = call(a, t, d, 900000 + r.n * 97 + ti * 9 + di); if(!x) res.nnull++;
        line.push(fnv(sig(x)));
      }); });
      res.h.push({ n: r.n, s: line.join('') });
    });`, { html: HTML_OPT });   // 紙 1853：nagai／mijikai も --html を渡せば、その一枚（釦を入れた v1662）で回す。無ければ今の koushu-handan.html
  fs.writeFileSync(path.join(OUTD, 'onaji-' + side + '-' + pad(from) + '.json'), JSON.stringify({ from, count: rows.length, h: res.h, nnull: res.nnull }), 'utf8');
  console.log('onaji ' + side + ' ' + from + '+' + rows.length + ' ' + res.sec.toFixed(0) + '秒');
}

if (MODE === 'kurabe') {
  const load = side => { const m = new Map(); fs.readdirSync(OUTD).filter(f => f.startsWith('onaji-' + side + '-')).forEach(f => JSON.parse(fs.readFileSync(path.join(OUTD, f), 'utf8')).h.forEach(x => m.set(x.n, x.s))); return m; };
  const out = {};
  [['nagai', 'mae-nagai'], ['mijikai', 'mae-mijikai']].forEach(function (p) {
    const N = load(p[0]), O = load(p[1]);
    let hands = 0, calls = 0, diff = 0, miss = 0;
    for (let n = 1; n <= HANDS; n++) {
      if (!O.has(n) || !N.has(n)) { miss++; continue; }
      hands++; const a = O.get(n), b = N.get(n);
      for (let i = 0; i < a.length; i += 8) { calls++; if (a.substr(i, 8) !== b.substr(i, 8)) diff++; }
    }
    out[p[0]] = { hands, calls, diff, miss };
    ok(diff === 0 && miss === 0 && calls === HANDS * 63, p[0] + ' と ' + p[1] + '：手 ' + hands + '・返り ' + calls + '・違い ' + diff + '・欠けた手 ' + miss);
  });
  fs.writeFileSync(path.join(OUTD, 'kurabe.json'), JSON.stringify(out), 'utf8');
}

if (MODE === 'botan') {
  const res = drive(`
    var cases = [];
    [null, 'x'].forEach(function(v){   // 控えが無い時・読めない時
      if(v === null) localStorage.removeItem('serifuSwitch'); else localStorage.setItem('serifuSwitch', v);
      cases.push({ v: v, short: (typeof serifuShortOn === 'function') ? serifuShortOn() : 'no-fn' });
    });
    localStorage.removeItem('serifuSwitch');
    openSettings();
    var bs = serifuBtn(); res.n = bs.length; res.cases = cases;
    res.groups = document.querySelectorAll('.cat-group-btn').length;
    if(bs.length === 1){
      var b = bs[0], r = b.getBoundingClientRect();
      res.inGroup = !!b.closest('.cat-group-box'); res.h = r.height; res.fs = getComputedStyle(b).fontSize;
      res.seq = [{ t: b.textContent.trim(), s: localStorage.getItem('serifuSwitch') }];
      for(var k = 0; k < 4; k++){ b.click(); res.seq.push({ t: b.textContent.trim(), s: localStorage.getItem('serifuSwitch') }); }
    }`);
  ok(res.n === 1, 'セリフの釦が一つ（' + res.n + '）');
  ok(res.groups === 4, '組の釦が 4 つのまま（' + res.groups + '）');
  ok(res.inGroup === false, '釦は組の外');
  ok(res.h >= 44, '押す高さ 44px 以上（' + res.h + '）');
  ok(res.cases && res.cases.every(c => c.short === true), '控えが無い・読めない時は短い（' + JSON.stringify(res.cases) + '）');
  const want = [['セリフ：短い', null, '1'], ['セリフ：長い', '0'], ['セリフ：短い', '1'], ['セリフ：長い', '0'], ['セリフ：短い', '1']];
  ok(res.seq && res.seq.length === 5 && res.seq.every((x, i) => x.t === want[i][0] && want[i].slice(1).indexOf(x.s) >= 0), '押すたびに字と控えが替わる（' + JSON.stringify(res.seq) + '）');
}

if (MODE === 'nokoru') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-serifu-nokoru-'));
  try {
    const a = drive(`localStorage.removeItem('serifuSwitch'); openSettings(); var bs = serifuBtn(); if(bs.length === 1) bs[0].click(); res.t = bs.length === 1 ? bs[0].textContent.trim() : ''; res.s = localStorage.getItem('serifuSwitch');`, { dir });
    const b = drive(`res.s0 = localStorage.getItem('serifuSwitch'); openSettings(); var bs = serifuBtn(); res.t = bs.length === 1 ? bs[0].textContent.trim() : ''; res.short = (typeof serifuShortOn === 'function') ? serifuShortOn() : 'no-fn';`, { dir });
    ok(a.t === 'セリフ：長い' && a.s === '0', '一度目：押して長い（' + a.t + '・' + a.s + '）');
    ok(b.s0 === '0' && b.t === 'セリフ：長い' && b.short === false, '開き直しても長いのまま（' + b.s0 + '・' + b.t + '・' + b.short + '）');
  } finally { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) { } }
}

if (MODE === 'jinkaku') {
  const from = Number(args[1]) || 0, count = Number(args[2]) || 50;
  const rows = readRows(from, count);
  const res = drive(`
    var ROWS = ${JSON.stringify(rows)}; res.r = { '0': { mimi: 0, bad: 0, n: 0 }, '1': { mimi: 0, bad: 0, n: 0 } };
    var host = document.createElement('div'); host.innerHTML = '<div class="tone-angle scene-line"></div>'; document.body.appendChild(host);
    var simple0 = (typeof advSimpleOn === 'function') && advSimpleOn(); res.simple = simple0;
    ['0', '1'].forEach(function(sw){
      localStorage.setItem('serifuSwitch', sw);
      ROWS.forEach(function(r){
        setHand(r); var a = judge(), att = a.verdict === 'attack';
        currentTone = 'butler'; currentDialect = ''; khFresh(1); khSeed(1);
        var x0 = adviceFor(a, hand, att); khUnseed(); if(!x0) return;
        var R = res.r[sw]; R.n++;
        var m0 = !!(window._advCtx && window._advCtx.mimi); if(m0) R.mimi++;
        if(sw === '0' && m0) R.bad++;   // 長いの時に耳打ちが出たら外れ
        host.firstChild.innerHTML = sayHTML(x0.key, x0.text); window._simpleHasAdv = true;
        if(simple0) return;
        [['sensei','osaka'],['ichihime','yoji'],['blunt','']].forEach(function(p){
          currentTone = p[0]; currentDialect = p[1]; advRefresh();
          var m1 = !!(window._advCtx && window._advCtx.mimi);
          if(m1 !== m0) R.bad++;
          if(m1){ var want = advMimiOut(window._advCtx.mimi, p[0], p[1]); var el = host.querySelector('.scene-line .say-text'); if(!el || !want || el.textContent !== want.text) R.bad++; }
        });
      });
    });
    host.remove();`);
  ok(!res.simple, 'シンプルでない窓で試した');
  ok(res.r['0'].bad === 0 && res.r['0'].mimi === 0, '長い：人格・方言の釦の後も長いのまま（' + JSON.stringify(res.r['0']) + '）');
  ok(res.r['1'].bad === 0 && res.r['1'].mimi > 0, '短い：人格・方言の釦の後も短いのまま（' + JSON.stringify(res.r['1']) + '）');
}

if (['onaji', 'kurabe', 'botan', 'nokoru', 'jinkaku'].indexOf(MODE) < 0) { console.error('mode：onaji・kurabe・botan・nokoru・jinkaku'); process.exit(1); }
process.exit(fail ? 1 : 0);
