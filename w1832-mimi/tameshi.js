#!/usr/bin/env node
/* tameshi.js — 紙 1832 の試し（本体には触らない。写しを一時の所に作り、包みの内側へ探索の一片を差し込んで headless Edge で動かす。作りは w1813-mimi/bamen-kazoe.js と同じ）
   配牌の元：core-battle-log-10k.tsv の頭から行順（bamen-kazoe.js と同じ 3,000 手）。乱数は tools/advice-common.js の khSeed（手と人の組ごとに決めた種）。
   使い方（一回の走りは 50 秒の内に収まるよう、手を区切る）
     node w1832-mimi/tameshi.js onaji <old|new> <頭> <手数>   … 63 人×手の adviceFor の返り（key・字・声の名と間・scene）の指紋 → out/onaji-<old|new>-<頭>.json
                                                           old＝直す前（git の HEAD~ でなく、引数 --html で渡した一枚）・new＝今の koushu-handan.html。どちらも旗は今のまま（false）
     node w1832-mimi/tameshi.js kurabe                      … onaji の old と new を突き合わせて数を出す
     node w1832-mimi/tameshi.js bamen <頭> <手数>            … 旗 true の写しで、advMimiScene の場面を bamen-kazoe-part の場面と突き合わせ、六場面の手で 63 人の耳打ちを篩う → out/bamen-<頭>.json
     node w1832-mimi/tameshi.js gyou                        … 旗 true の写しで 1,089 行の全部を組み、字が表の字・声の名が voice-advice-mimi.js の名と一字も違わないか
     node w1832-mimi/tameshi.js haba                        … 旗 true の写し・幅 375 で判定を押し、1,089 行の字を .scene-line に入れてはみ出しを測る
     node w1832-mimi/tameshi.js matome                      … out/ を束ねて kekka.md */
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
const FLAG_F = '  const ADV_MIMI_ON = false;', FLAG_T = '  const ADV_MIMI_ON = true; ';
if (!fs.existsSync(OUTD)) fs.mkdirSync(OUTD);

function readRows(from, count) {   // bamen-kazoe.js の readRows と同じ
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
  function judge(){   /* bamen-kazoe.js の judge と同じ（90-misdiag-ledger-settings.js.part の並び） */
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
  var CODES = ['E','S','W','N','P','F','C']; ['m','p','s'].forEach(function(s){ for(var i = 1; i <= 9; i++) CODES.push(s + i); });
  function handCodes(){ var o = {}; hand.forEach(function(t){ if(t.suit === 'cat') return; o[advKey(t)] = 1; }); return o; }
  /* 字の片の中の牌の名：数牌は名そのもの、字牌は tools/advice-sample.js の篩と同じ『持っていると言う』言い方の時だけ（『真ん中』の中などを数えない） */
  var CLAIM = '(?=(?:の対子|の暗刻|の刻子|を切|から切|を残|は残|を抱|は抱|が(?:あ|ござ|二枚|三枚|2枚|3枚)))';
  function namesIn(text){ var o = []; CODES.forEach(function(c){ var nm = toneCodeName(c); var re = /^[mps]/.test(c) ? new RegExp(nm) : new RegExp('(?:^|[^一-龥])' + nm + CLAIM); if(re.test(text)) o.push(c); }); return o; }
`;
function wrap(body) {
  return `
/* ---- probe（写しの中だけ・本体の包みの内側） ---- */
window.addEventListener('load', function(){ setTimeout(function(){
  var res = { err: null };
  ${PROBE_LIB}
  try { ${body} } catch (e) { res.err = String(e && e.stack || e); }
  var d = document.createElement('div'); d.id = 'khmm';
  d.textContent = 'KHMM_BEGIN' + btoa(unescape(encodeURIComponent(JSON.stringify(res)))) + 'KHMM_END';
  document.body.appendChild(d);
  try { if(window.parent !== window) window.parent.postMessage(d.textContent, '*'); } catch(e){}   // 幅の試し：外の枠（幅 375 の iframe の親）へも渡す
}, 600); });
`;
}
function drive(probe, o) {
  o = o || {};
  const browser = [
    process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env['ProgramFiles'] && process.env['ProgramFiles'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ].filter(p => p && fs.existsSync(p))[0];
  if (!browser) { console.error('ブラウザが無い'); process.exit(2); }
  let html = fs.readFileSync(o.html || path.join(ROOT, 'koushu-handan.html'), 'utf8');
  if (o.flagTrue) {   // 紙 1842：本体の旗が true になったので、旗の行は FLAG_T が一本在れば写しをそのまま使う（前の版の一枚だけ FLAG_F を true にする）
    if (html.split(FLAG_T).length === 2 && html.split(FLAG_F).length === 1) { /* もう true */ }
    else if (html.split(FLAG_F).length === 2 && html.split(FLAG_T).length === 1) html = html.replace(FLAG_F, () => FLAG_T);
    else { console.error('旗の行が一本でない'); process.exit(3); }
  }
  const mark = 'window.shuffleHand = shuffleHand;';
  if (html.indexOf(mark) < 0) { console.error('probe の差し込み先が無い'); process.exit(3); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-mimi-'));
  const pf = path.join(tmp, 'probe.html');
  fs.writeFileSync(pf, html.replace(mark, () => mark + wrap(probe)), 'utf8');
  let url = 'file:///' + pf.replace(/\\/g, '/');
  if (o.frame) {   // 窓の幅が 375 まで縮まない所（Windows の headless）でも、iframe の幅で 375 の画面にする
    const wf = path.join(tmp, 'waku.html');
    fs.writeFileSync(wf, '<!doctype html><html><body style="margin:0"><iframe src="probe.html" style="border:0;width:' + o.frame[0] + 'px;height:' + o.frame[1] + 'px"></iframe><script>window.addEventListener("message",function(e){var d=document.createElement("div");d.textContent=String(e.data);document.body.appendChild(d);});</script></body></html>', 'utf8');
    url = 'file:///' + wf.replace(/\\/g, '/');
  }
  const cargs = ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--window-size=' + (o.size || '900,700'), '--mute-audio', '--user-data-dir=' + path.join(tmp, 'prof'),
    '--virtual-time-budget=600000', '--dump-dom', url];
  const t0 = Date.now();
  const r = cp.spawnSync(browser, cargs, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: o.timeout || Number(process.env.W1832_TO) || 44000, killSignal: 'SIGKILL' });
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  const hit = /KHMM_BEGIN([A-Za-z0-9+/=]+)KHMM_END/.exec(String(r.stdout || ''));
  if (!hit) { console.error('結果を取り出せない（' + ((Date.now() - t0) / 1000).toFixed(0) + '秒）'); process.exit(3); }
  const res = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8'));
  if (res.err) { console.error('probe の誤り：' + res.err); process.exit(4); }
  res.sec = (Date.now() - t0) / 1000;
  return res;
}
const pad = n => String(n).padStart(5, '0');
const tsv = () => { const L = fs.readFileSync(path.join(ROOT, 'w1825-mimi', 'tooru.tsv'), 'utf8').split(/\r?\n/).filter(Boolean), h = L.shift().split('\t'); return L.map(l => { const c = l.split('\t'), o = {}; h.forEach((k, i) => { o[k] = c[i]; }); return o; }); };

if (MODE === 'onaji') {
  const side = args[1], from = Number(args[2]) || 0, count = Number(args[3]) || 50;
  if (side !== 'old' && side !== 'new') { console.error('old か new'); process.exit(1); }
  if (side === 'old' && !HTML_OPT) { console.error('old は --html <直す前の一枚>'); process.exit(1); }
  const rows = readRows(from, count);
  const res = drive(`
    var ROWS = ${JSON.stringify(rows)}; res.h = []; res.nnull = 0;
    ROWS.forEach(function(r){
      setHand(r); var a = judge(); var line = [];
      TONES.forEach(function(t, ti){ DIALS.forEach(function(d, di){
        var x = call(a, t, d, 900000 + r.n * 97 + ti * 9 + di); if(!x) res.nnull++;
        line.push(fnv(sig(x)));
      }); });
      res.h.push({ n: r.n, s: line.join('') });
    });`, { html: side === 'old' ? HTML_OPT : '' });
  fs.writeFileSync(path.join(OUTD, 'onaji-' + side + '-' + pad(from) + '.json'), JSON.stringify({ from, count: rows.length, h: res.h, nnull: res.nnull }), 'utf8');
  console.log('onaji ' + side + ' ' + from + '+' + rows.length + ' ' + res.sec.toFixed(0) + '秒');
}

if (MODE === 'kurabe') {
  const load = side => { const m = new Map(); fs.readdirSync(OUTD).filter(f => f.startsWith('onaji-' + side + '-')).forEach(f => JSON.parse(fs.readFileSync(path.join(OUTD, f), 'utf8')).h.forEach(x => m.set(x.n, x.s))); return m; };
  const O = load('old'), N = load('new');
  /* 紙 1842：旗が true になった後は「直す前」が旗 false の一枚なので、六場面の手は違ってよく、none の手（耳打ちを出さない手）の違いだけを 0 と見る。場面は bamen-*.json から */
  const SC = new Map(); fs.readdirSync(OUTD).filter(f => /^bamen-\d+\.json$/.test(f)).forEach(f => JSON.parse(fs.readFileSync(path.join(OUTD, f), 'utf8')).rows.forEach(x => SC.set(x.n, x.sc)));
  let hands = 0, calls = 0, diff = 0, miss = 0, noSc = 0, sixHands = 0, sixDiffHands = 0, sixDiff = 0, noneHands = 0, noneDiff = 0;
  for (let n = 1; n <= 3000; n++) {
    if (!O.has(n) || !N.has(n)) { miss++; continue; }
    if (!SC.has(n)) { noSc++; continue; }
    hands++; const a = O.get(n), b = N.get(n), six = SC.get(n) !== 'none'; let d = 0;
    for (let i = 0; i < a.length; i += 8) { calls++; if (a.substr(i, 8) !== b.substr(i, 8)) { diff++; d++; } }
    if (six) { sixHands++; sixDiff += d; if (d) sixDiffHands++; } else { noneHands++; noneDiff += d; }
  }
  const o = { hands, calls, diff, miss, noSc, sixHands, sixDiffHands, sixDiff, noneHands, noneDiff };
  fs.writeFileSync(path.join(OUTD, 'kurabe.json'), JSON.stringify(o), 'utf8');
  console.log('kurabe 手 ' + hands + '・返り ' + calls + '・違い ' + diff + '（六場面の手 ' + sixHands + ' のうち違う手 ' + sixDiffHands + '・違う返り ' + sixDiff + '／none の手 ' + noneHands + ' の違う返り ' + noneDiff + '）・欠けた手 ' + miss + '・場面の無い手 ' + noSc);
  process.exit(noneDiff || miss || noSc ? 1 : 0);
}

if (MODE === 'bamen') {
  const from = Number(args[1]) || 0, count = Number(args[2]) || 50;
  const rows = readRows(from, count);
  const res = drive(`
    var ROWS = ${JSON.stringify(rows)}; res.rows = [];
    ROWS.forEach(function(r){
      setHand(r); var a = judge(), att = a.verdict === 'attack';
      var m = advMimiScene(a, hand, att), o = { n: r.n, sc: m ? m.s : 'none', code: m ? m.code : '' };
      if(m){
        var hc = handCodes(), bad = [], out = 0, fb = 0, seg = 0, ctxBad = 0, texts = {};
        TONES.forEach(function(t, ti){ DIALS.forEach(function(d, di){
          var x = call(a, t, d, 900000 + r.n * 97 + ti * 9 + di), c = window._advCtx;
          if(!x || !c || !c.mimi){ fb++; return; }
          out++;
          var re = advMimiOut(c.mimi, t, d);   // 同じ判定の中の言い直し（選び直さない）
          if(!re || re.text !== x.text || JSON.stringify(re.audio) !== JSON.stringify(x.audio)) ctxBad++;
          var j = re ? re.segs.map(function(s){ return s.t; }).join('') : '';
          var ok = re && j === x.text && re.segs.every(function(s){ return s.v === '' ? !/[^\\s、。！？「」『』（）…・ー,.!?]/.test(s.t) : (s.v === advDialVoice(s.t) || s.v === 'advt-' + c.mimi.code); });
          if(!ok) seg++;
          if(re){ re.segs.forEach(function(sg){ if(/^advt-/.test(sg.v)){ var cd = sg.v.slice(5); if(!hc[cd]) bad.push(t + '|' + (d || 'std') + '|言う牌 ' + cd); return; } namesIn(sg.t).forEach(function(cd){ if(!hc[cd]) bad.push(t + '|' + (d || 'std') + '|字の中 ' + cd + '：' + sg.t); }); }); }
          texts[x.text] = 1;
        }); });
        o.out = out; o.fb = fb; o.seg = seg; o.ctxBad = ctxBad; o.bad = bad; o.nt = Object.keys(texts).length;
        /* 人格・方言の釦（advRefresh）：判定の札を写しに置いて、釦を押した後も耳打ちの字か */
        currentTone = 'butler'; currentDialect = ''; khFresh(1); khSeed(1);
        var x0 = adviceFor(a, hand, att); khUnseed(); if(!x0){ o.refreshBad = -1; res.rows.push(o); return; }
        var host = document.createElement('div'); host.innerHTML = '<div class="tone-angle scene-line">' + sayHTML(x0.key, x0.text) + '</div>'; document.body.appendChild(host);
        window._simpleHasAdv = true; var simple0 = (typeof advSimpleOn === 'function') && advSimpleOn();
        var rf = 0;
        if(!simple0){ [['sensei','osaka'],['ichihime','yoji'],['blunt','']].forEach(function(p){ currentTone = p[0]; currentDialect = p[1]; advRefresh(); var el = host.querySelector('.scene-line .say-text'); var want = advMimiOut(window._advCtx.mimi, p[0], p[1]); if(!el || !want || el.textContent !== want.text) rf++; }); }
        host.remove(); o.refreshBad = rf;
      }
      res.rows.push(o);
    });`, { flagTrue: true });
  fs.writeFileSync(path.join(OUTD, 'bamen-' + pad(from) + '.json'), JSON.stringify({ from, rows: res.rows }), 'utf8');
  const by = {}; res.rows.forEach(x => { by[x.sc] = (by[x.sc] || 0) + 1; });
  console.log('bamen ' + from + '+' + res.rows.length + ' ' + JSON.stringify(by) + ' ' + res.sec.toFixed(0) + '秒');
}

if (MODE === 'gyou') {
  const HY = require(path.join(__dirname, 'hyou.js')), R0 = tsv(), V = require(path.join(ROOT, 'voice-advice-mimi.js'));
  const R = R0.filter(r => !HY.hazusu.has(HY.rowKey(r))), HZ = R0.filter(r => HY.hazusu.has(HY.rowKey(r))).map(r => ({ d: r.dial, p: r.persona, s: r.scene, tmpl: r.tmpl }));   // 紙 1842：外した行は表に無いことを見る
  const CODE = { '東': 'E', '南': 'S', '西': 'W', '北': 'N', '白': 'P', '發': 'F', '中': 'C' }, KAN = '一二三四五六七八九', SUIT = { '萬': 'm', '筒': 'p', '索': 's' };
  const code = nm => CODE[nm] || (SUIT[nm.charAt(1)] + (KAN.indexOf(nm.charAt(0)) + 1));
  const want = R.map(r => { const nm = (r.text.match(/［([^］]*)］/) || [])[1], s = V.segs(r); return { d: r.dial, p: r.persona, s: r.scene, kae: r.kae, pai: r.pai, tmpl: r.tmpl, code: code(nm), text: r.text.replace(/［([^］]*)］/, '$1'), names: s ? s.map(x => x.v).filter(Boolean) : null }; });
  const res = drive(`
    var W = ${JSON.stringify(want)}, HZ = ${JSON.stringify(HZ)}; res.bad = []; res.n = 0;
    HZ.forEach(function(h){ var row = ((ADV_MIMI[h.d] || {})[h.p] || {})[h.s] || []; if(row.some(function(x){ return (Array.isArray(x) ? x[1] : x) === h.tmpl; })) res.bad.push('外した行が表に在る ' + h.d + '|' + h.p + '|' + h.s); });
    W.forEach(function(w, i){
      var row = ((ADV_MIMI[w.d] || {})[w.p] || {})[w.s] || [];
      var hit = row.some(function(x){ return (w.kae === '固') ? (Array.isArray(x) && x[0] === w.pai && x[1] === w.tmpl) : x === w.tmpl; });
      if(w.kae === '固' && w.pai !== w.code){ res.bad.push(i + ' 固の牌が字と違う'); }
      var sg = advMimiSegs(w.tmpl, w.code), text = sg.map(function(s){ return s.t; }).join(''), names = sg.map(function(s){ return s.v; }).filter(Boolean);
      if(!hit) res.bad.push(i + ' 表に無い');
      if(text !== w.text) res.bad.push(i + ' 字が違う ' + text + ' ／ ' + w.text);
      if(!w.names || JSON.stringify(names) !== JSON.stringify(w.names)) res.bad.push(i + ' 声の名が違う');
      /* 固の行は牌が合う時だけ・合わない時は出ない */
      if(w.kae === '固'){ var other = w.code === 'C' ? 'N' : 'C', ng = advMimiSegs(w.tmpl, other).map(function(s){ return s.t; }).join(''), ok1 = 0; for(var k = 0; k < 40; k++){ khFresh(k); var o1 = advMimiOut({ s: w.s, code: other }, w.p, w.d); if(o1 && o1.text === ng) res.bad.push(i + ' 固の行が牌の違う手に出た'); var o2 = advMimiOut({ s: w.s, code: w.code }, w.p, w.d); if(o2 && o2.text === w.text) ok1++; } if(!ok1) res.bad.push(i + ' 固の行が牌の合う手に一度も出ない'); res.kotei = (res.kotei || 0) + 1; }
      res.n++;
    });
    /* 同じ文が続けて出ないか：組ごとに 20 回続けて選ぶ（覚えは消さずに続ける。替の文が一つだけの組は続くしかないので数えない） */
    res.ren = 0; res.renKumi = 0; res.hitori = 0;
    khFresh(0); Object.keys(ADV_MIMI).forEach(function(d){ Object.keys(ADV_MIMI[d]).forEach(function(p){ Object.keys(ADV_MIMI[d][p]).forEach(function(s){ var cd = s === 'エ' ? 'E' : (s === 'ア' ? 'S' : 'm1'), nc = ADV_MIMI[d][p][s].filter(function(x){ return typeof x === 'string'; }).length; if(nc < 2){ res.hitori++; return; } res.renKumi++; var prev = null; for(var k = 0; k < 20; k++){ var o = advMimiOut({ s: s, code: cd }, p, d); if(o.text === prev) res.ren++; prev = o.text; } }); }); });
    var tot = 0; Object.keys(ADV_MIMI).forEach(function(d){ Object.keys(ADV_MIMI[d]).forEach(function(p){ Object.keys(ADV_MIMI[d][p]).forEach(function(s){ tot += ADV_MIMI[d][p][s].length; }); }); }); res.tot = tot;`, { flagTrue: true });
  const all = new Set(); want.forEach(w => (w.names || []).forEach(n => all.add(n)));
  console.log('外した行 ' + HZ.length);
  const vpath = nm => { const m = /^advy-([0-9a-f])/.exec(nm); if (m) return 'voice/advy/' + m[1] + '/' + nm; const k = /^([^-]+)-/.exec(nm); return k ? 'voice/' + k[1] + '/' + nm : 'voice/wav/' + nm; };
  const used = new Set(fs.readFileSync(path.join(ROOT, 'voice-used.txt'), 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean));
  const nofile = [...all].filter(n => !fs.existsSync(path.join(ROOT, vpath(n) + '.m4a'))).sort();
  const nouse = [...all].filter(n => /^advy-/.test(n) && !used.has(n + '.m4a')).sort();   // advt-（牌の声 37 本）は voice-used.txt に載らない作りなので、advy- だけ見る
  const o = { rows: res.n, tableRows: res.tot, bad: res.bad, ren: res.ren, renKumi: res.renKumi, hitori: res.hitori, names: all.size, nofile, nouse: nouse.length, nouseHead: nouse.slice(0, 20) };
  fs.writeFileSync(path.join(OUTD, 'gyou.json'), JSON.stringify(o, null, 1), 'utf8');
  console.log('gyou 行 ' + res.n + '・表の文 ' + res.tot + '・食い違い ' + res.bad.length + '・声の名 ' + all.size + '・手元に声の無い名 ' + nofile.length + '・voice-used に無い advy- ' + nouse.length + ' ' + res.sec.toFixed(0) + '秒');
  res.bad.slice(0, 10).forEach(b => console.log('  ' + b));
}

if (MODE === 'haba') {
  const R = tsv();
  const CODE = { '東': 'E', '南': 'S', '西': 'W', '北': 'N', '白': 'P', '發': 'F', '中': 'C' }, KAN = '一二三四五六七八九', SUIT = { '萬': 'm', '筒': 'p', '索': 's' };
  const code = nm => CODE[nm] || (SUIT[nm.charAt(1)] + (KAN.indexOf(nm.charAt(0)) + 1));
  const W = R.map(r => ({ p: r.persona, tmpl: r.tmpl, code: code((r.text.match(/［([^］]*)］/) || [])[1]) }));
  const reps = JSON.parse(fs.readFileSync(path.join(ROOT, 'w1813-mimi', 'bamen-kazoe-reps.json'), 'utf8')).reps;
  const res = drive(`
    var W = ${JSON.stringify(W)}, REP = ${JSON.stringify(reps)}; res.over = []; res.n = 0; res.judged = {};
    try { localStorage.setItem('koushu_simple', '0'); } catch(e){}
    var vw = window.innerWidth; res.vw = vw;
    Object.keys(REP).forEach(function(s){
      setHand(REP[s]); currentTone = 'butler'; currentDialect = '';
      document.getElementById('judgeBtn').onclick();
      var el = document.querySelector('.scene-line'); res.judged[s] = el ? (el.querySelector('.say-text') || el).textContent : '(無い)';
    });
    var el = document.querySelector('.scene-line');
    if(!el){ res.err = 'scene-line が無い'; } else {
      el.style.display = '';
      W.forEach(function(w, i){
        var t = advMimiSegs(w.tmpl, w.code).map(function(s){ return s.t; }).join('');
        el.innerHTML = sayHTML(w.p, t);
        var b = el.getBoundingClientRect(), dw = document.documentElement.scrollWidth;
        var card = el.closest('.verdict-card'), cb = card ? card.getBoundingClientRect() : b;
        if(el.scrollWidth > el.clientWidth + 1 || b.right > vw + 0.5 || b.left < -0.5 || dw > vw + 0.5 || b.right > cb.right + 0.5) res.over.push({ i: i, t: t, sw: el.scrollWidth, cw: el.clientWidth, r: b.right, dw: dw });
        res.n++;
      });
    }`, { flagTrue: true, size: '900,900', frame: [375, 812] });
  fs.writeFileSync(path.join(OUTD, 'haba.json'), JSON.stringify({ vw: res.vw, n: res.n, over: res.over, judged: res.judged }, null, 1), 'utf8');
  console.log('haba 幅 ' + res.vw + '・字 ' + res.n + '・はみ出し ' + res.over.length + ' ' + res.sec.toFixed(0) + '秒');
  Object.keys(res.judged).forEach(k => console.log('  ' + k + ' ' + res.judged[k]));
}

if (MODE === 'matome') {
  const B = []; fs.readdirSync(OUTD).filter(f => /^bamen-\d+\.json$/.test(f)).sort().forEach(f => JSON.parse(fs.readFileSync(path.join(OUTD, f), 'utf8')).rows.forEach(x => B.push(x)));
  const K = new Map(); fs.readdirSync(path.join(ROOT, 'w1813-mimi')).filter(f => /^bamen-kazoe-part-\d+\.json$/.test(f)).forEach(f => JSON.parse(fs.readFileSync(path.join(ROOT, 'w1813-mimi', f), 'utf8')).rows.forEach(x => K.set(x.n, x)));
  const seen = new Set(), U = B.filter(x => { if (seen.has(x.n)) return false; seen.add(x.n); return true; }).sort((x, y) => x.n - y.n);
  const by = {}, kby = {}; let mism = 0, codeMism = 0; const mlist = [];
  U.forEach(x => { by[x.sc] = (by[x.sc] || 0) + 1; const k = K.get(x.n); if (!k) { mism++; return; } kby[k.sc] = (kby[k.sc] || 0) + 1; if (k.sc !== x.sc) { mism++; mlist.push(x.n); } else if (x.sc !== 'none' && (x.sc === 'エ' ? k.keepH : k.cut) !== x.code) codeMism++; });
  const six = U.filter(x => x.sc !== 'none');
  const sum = f => six.reduce((t, x) => t + (f(x) || 0), 0);
  const bad = []; six.forEach(x => (x.bad || []).forEach(b => bad.push(x.n + ':' + b)));
  const fbBy = {}; six.filter(x => x.fb).forEach(x => { fbBy[x.sc] = (fbBy[x.sc] || 0) + 1; });
  const kb = fs.existsSync(path.join(OUTD, 'kurabe.json')) ? JSON.parse(fs.readFileSync(path.join(OUTD, 'kurabe.json'), 'utf8')) : null;
  const gy = fs.existsSync(path.join(OUTD, 'gyou.json')) ? JSON.parse(fs.readFileSync(path.join(OUTD, 'gyou.json'), 'utf8')) : null;
  const hb = fs.existsSync(path.join(OUTD, 'haba.json')) ? JSON.parse(fs.readFileSync(path.join(OUTD, 'haba.json'), 'utf8')) : null;
  const WANT = { 'ア': 220, 'イ': 10, 'ウ': 7, 'エ': 1105, 'オ': 21, 'カ': 90 };
  const md = ['# 紙 1832 の試しの数（w1832-mimi/tameshi.js matome が書く）', ''];
  md.push('## 旗を立てる前（旗 false の一枚）と立てた後（紙 1842）', '');
  md.push(kb ? '- 3,000 手×63 人：手 ' + kb.hands + '・adviceFor の返り ' + kb.calls + '・key／字／声の名と間／scene のどれかが違う返り ' + kb.diff + '（六場面の手 ' + kb.sixHands + ' のうち違う手 ' + kb.sixDiffHands + '・違う返り ' + kb.sixDiff + '）・**none の手 ' + kb.noneHands + ' の違う返り ' + kb.noneDiff + '**・欠けた手 ' + kb.miss + '・場面の無い手 ' + kb.noSc : '- （まだ）', '');
  md.push('## 旗 true（写しの中だけ）：六場面の見分け', '');
  md.push('| 場面 | 本体の advMimiScene | bamen-kazoe.md の表 | bamen-kazoe-part（手ごと） |', '|---|---:|---:|---:|');
  ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ', 'none'].forEach(s => md.push('| ' + s + ' | ' + (by[s] || 0) + ' | ' + (WANT[s] !== undefined ? WANT[s] : 1547) + ' | ' + (kby[s] || 0) + ' |'));
  md.push('', '- 見た手 ' + U.length + '・手ごとに場面が食い違った手 **' + mism + '**' + (mlist.length ? '（' + mlist.slice(0, 20).join(',') + '）' : '') + '・場面は合うが切る牌（エは残す牌）が違う手 ' + codeMism, '');
  md.push('## 旗 true：六場面の手 ' + six.length + ' 手×63 人', '');
  md.push('- 耳打ちが出た返り ' + sum(x => x.out) + '・耳打ちにならず今の助言に落ちた返り ' + sum(x => x.fb) + '（手の数 ' + Object.keys(fbBy).map(k => k + ' ' + fbBy[k]).join('・') + '）');
  md.push('- 配っていない牌の名を言う文 **' + bad.length + '**' + (bad.length ? '（' + bad.slice(0, 10).join(' ') + '）' : ''));
  md.push('- 字と声の片の食い違い **' + sum(x => x.seg) + '**・言い直し（同じ判定で選び直さない）の食い違い ' + sum(x => x.ctxBad) + '・人格／方言の釦（advRefresh）で耳打ちでなくなった数 ' + sum(x => x.refreshBad) + '（' + six.length + ' 手×3 回）');
  md.push('', '## 1,089 行', '');
  if (gy) { md.push('- 組んだ行 ' + gy.rows + '・表の文 ' + gy.tableRows + '・字か声の名が voice-advice-mimi.js と違う行 **' + gy.bad.length + '**'); md.push('- 同じ文が続けて出た回 **' + gy.ren + '**（替の文が二つ以上の組 ' + gy.renKumi + '・各 20 回続けて選んだ。替の文が一つだけの組 ' + gy.hitori + ' は数えない）'); md.push('- 声の名 ' + gy.names + ' 本・手元の voice/ に無い名 **' + gy.nofile.length + '**・voice-used.txt（公開の荷）に無い advy- の名 ' + gy.nouse); if (gy.nofile.length) md.push('', '声の無い片（紙 1826 が終わるまでは在ってよい）：', '', '```', gy.nofile.join('\n'), '```'); }
  md.push('', '## 幅 375', '');
  if (hb) md.push('- 幅 ' + hb.vw + ' で 1,089 行の字を判定の札の .scene-line に入れた：はみ出し **' + hb.over.length + '**', '- 判定を押した時に出た字（代表の手・執事・標準）：', ...Object.keys(hb.judged).map(k => '  - ' + k + '：' + hb.judged[k]));
  fs.writeFileSync(path.join(__dirname, 'kekka.md'), md.join('\n') + '\n', 'utf8');
  console.log(md.join('\n'));
}
