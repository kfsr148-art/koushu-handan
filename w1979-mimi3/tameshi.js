#!/usr/bin/env node
/* w1979-mimi3/tameshi.js — 紙 1979 の 4 の試し（本体には触らない。写しを一時の所に作り、包みの内側へ探索の一片を差し込んで headless Edge で動かす）。
   作りは w1974-mimi2/tameshi.js の写し（手・場面・写しを動かす所は同じ）。替えたのは下の調べ方。
   使い方（一回の走りは 30 秒の内に収まるよう、手と行を区切る）
     node w1979-mimi3/tameshi.js bamen mihon 2        … 27 場面ごとの見本の手で、場面の付かない手・bamen2.js との食い違い・9 方言×7 人で文の出ない組
     node w1979-mimi3/tameshi.js gyou <頭> <行数>      … 写しで表の行を組み、字と声の名が kazoe.js と同じか → out/gyou-<頭>.json
     node w1979-mimi3/tameshi.js kazu                 … 30 回で同じ文がもう一度出る割合（前＝v1667 の表・後＝今の表）
     node w1979-mimi3/tameshi.js yomi <voice-kana.tsv> … 足した声の台本の読みと声のカナ
     node w1979-mimi3/tameshi.js ni <tree.txt> <sizes.txt> … 公開の荷の実の大きさ（全部／E3 を外す／幼児の続きを外す） */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const OUTD = path.join(__dirname, 'out');
const args = process.argv.slice(2), MODE = args[0] || '';
if (!fs.existsSync(OUTD)) fs.mkdirSync(OUTD);

/* ---- 手（紙 1813 の記録）と bamen2.js の場面（同じ式の写し） ---- */
function hands() {
  const D = path.join(ROOT, 'w1813-mimi'), all = [];
  fs.readdirSync(D).filter(f => /^bamen-kazoe-part-\d+\.json$/.test(f)).sort().forEach(f => JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')).rows.forEach(r => all.push(r)));
  all.sort((x, y) => x.n - y.n); const seen = new Set();
  return all.filter(r => { if (seen.has(r.n)) return false; seen.add(r.n); return true; });
}
const Z = { 1: 'E', 2: 'S', 3: 'W', 4: 'N', 5: 'P', 6: 'F', 7: 'C' };
function cnt(t) { const c = {}; let buf = []; for (const ch of t) { if (/[0-9]/.test(ch)) { buf.push(ch); continue; } buf.forEach(d => { const k = ch === 'z' ? Z[d] : ch + (d === '0' ? '5' : d); c[k] = (c[k] || 0) + 1; }); buf = []; } return c; }
const WS2 = { pinfu: 'キ', yakuhai1: 'ケ', yakuhai2: 'ケ', some: 'コ', chiitoi: 'サ', chanta: 'シ', nashi: 'ス', toitoi: 'ソ', tanyao: 'タ', shosangen: 'テ', ikk: 'ト' };
function scene2(r) {   // w1840-mimi2/bamen2.js の scene()・subE() と同じ
  if (r.sc === 'エ') {
    const c = cnt(r.tiles), hk = Object.keys(c).filter(k => /^[ESWNPFC]$/.test(k));
    if (hk.filter(k => c[k] >= 2).length >= 1) return 'E1';
    if (hk.length === 1) return 'E2';
    if (r.sh >= 5) return 'E3';
    if (Object.keys(c).filter(k => c[k] >= 2).length >= 2) return 'E4';
    if (Object.keys(c).filter(k => /^[mps][19]$/.test(k)).reduce((t, k) => t + c[k], 0) >= 4) return 'E5';
    if (hk.length >= 3) return 'E6';
    return 'E7';
  }
  if (r.sc !== 'none') return r.sc;
  if (r.why === '悪い配牌') return 'ク';
  if (r.why === '九種九牌') return 'チ';
  if (r.why === '国士の芽') return 'ツ';
  if (r.why === '通常・三元牌を切る') return 'セ';
  const m = /^書いた文の場面:(.+)$/.exec(r.why || '');
  if (m && WS2[m[1]]) return WS2[m[1]];
  return 'ナ';
}

/* ---- 写しを動かす ---- */
const PROBE_LIB = `
  var TONES = ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei'];
  var DIALS = ['std', 'osaka', 'kyoto', 'hakata', 'miyazaki', 'aomori', 'okinawa', 'bushi', 'yoji'];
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
  var CODES = ['E','S','W','N','P','F','C']; ['m','p','s'].forEach(function(s){ for(var i = 1; i <= 9; i++) CODES.push(s + i); });
  function handCodes(){ var o = {}; hand.forEach(function(t){ if(t.suit === 'cat') return; o[advKey(t)] = 1; }); return o; }
`;
function wrap(body) {
  return `
/* ---- probe（写しの中だけ） ---- */
window.addEventListener('load', function(){ setTimeout(function(){
  var res = { err: null };
  ${PROBE_LIB}
  try { ${body} } catch (e) { res.err = String(e && e.stack || e); }
  var d = document.createElement('div'); d.id = 'khmm';
  d.textContent = 'KHMM_BEGIN' + btoa(unescape(encodeURIComponent(JSON.stringify(res)))) + 'KHMM_END';
  document.body.appendChild(d);
}, 600); });
`;
}
function drive(probe) {
  const browser = [
    process.env['ProgramFiles(x86)'] && process.env['ProgramFiles(x86)'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env['ProgramFiles'] && process.env['ProgramFiles'] + '\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
  ].filter(p => p && fs.existsSync(p))[0];
  if (!browser) { console.error('ブラウザが無い'); process.exit(2); }
  const html = fs.readFileSync(path.join(ROOT, 'koushu-handan.html'), 'utf8');
  const mark = 'window.shuffleHand = shuffleHand;';
  if (html.split(mark).length !== 2) { console.error('probe の差し込み先が一つでない'); process.exit(3); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w1979-'));
  const pf = path.join(tmp, 'probe.html');
  fs.writeFileSync(pf, html.replace(mark, () => mark + wrap(probe)), 'utf8');
  const cargs = ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--window-size=900,700', '--mute-audio', '--user-data-dir=' + path.join(tmp, 'prof'),
    '--virtual-time-budget=600000', '--dump-dom', 'file:///' + pf.replace(/\\/g, '/')];
  const t0 = Date.now();
  const r = cp.spawnSync(browser, cargs, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: Number(process.env.W1979_TO) || 26000, killSignal: 'SIGKILL' });
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  const hit = /KHMM_BEGIN([A-Za-z0-9+/=]+)KHMM_END/.exec(String(r.stdout || ''));
  if (!hit) { console.error('結果を取り出せない（' + ((Date.now() - t0) / 1000).toFixed(0) + '秒）'); process.exit(3); }
  const res = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8'));
  if (res.err) { console.error('probe の誤り：' + res.err); process.exit(4); }
  res.sec = (Date.now() - t0) / 1000;
  return res;
}

if (MODE === 'bamen') {
  /* bamen mihon <場面ごとの手数> … 場面ごとに頭から何手かだけ（手元で 27 場面を一回で見る）→ out/mihon.json
     bamen <頭> <手数> … 3,000 手を区切って（雲で）→ out/bamen-<頭>.json。紙 1979 で幼児にも 27 場面の行が入ったので、場面の付いた手は 9 方言×7 人の全部で文が出るのが決め */
  const MIHON = args[1] === 'mihon', from = MIHON ? 0 : (+args[1] || 0), n = +args[2] || (MIHON ? 2 : 500);
  let H = hands().map(r => ({ n: r.n, tiles: r.tiles, ind: r.ind, s2: scene2(r) }));
  if (MIHON) { const k = {}; H = H.filter(r => { k[r.s2] = (k[r.s2] || 0) + 1; return k[r.s2] <= n; }); } else H = H.slice(from, from + n);
  const res = drive(`
    var H = ${JSON.stringify(H)};
    res.rows = []; res.bad = [];
    H.forEach(function(r){
      setHand(r); var a = judge(), attack = a.verdict === 'attack';
      var m = null; try { m = advMimiScene(a, hand, attack); } catch(e){ res.bad.push(r.n + ' 場面で落ちた ' + e); }
      var o = { n: r.n, s2: r.s2, s: m ? m.s : null, code: m ? m.code : '', out: 0, nul: 0, foreign: 0, nulYoji: 0 };
      if(m){
        var hc = handCodes();
        DIALS.forEach(function(d){ TONES.forEach(function(t){
          var x = null; try { x = advMimiOut({ s: m.s, code: m.code, noTile: m.noTile }, t, d); } catch(e){ res.bad.push(r.n + ' 文で落ちた ' + e); }
          if(!x){ o.nul++; if(d === 'yoji') o.nulYoji++; return; } o.out++;
          if(m.code && !hc[m.code]) o.foreign++;
        }); });
      }
      res.rows.push(o);
    });`);
  fs.writeFileSync(path.join(OUTD, MIHON ? 'mihon.json' : 'bamen-' + String(from).padStart(5, '0') + '.json'), JSON.stringify(res));
  const diff = res.rows.filter(o => o.s !== o.s2).length, nul = res.rows.filter(o => !o.s).length;
  const sc = {}; res.rows.forEach(o => { sc[o.s] = (sc[o.s] || 0) + 1; });
  const nulN = res.rows.reduce((t, o) => t + o.nul, 0), outN = res.rows.reduce((t, o) => t + o.out, 0), fo = res.rows.filter(o => o.foreign).length;
  console.log('手 ' + res.rows.length + '・場面の付かない手 ' + nul + '・bamen2 と食い違う手 ' + diff + '・誤り ' + res.bad.length + '・文が出た ' + outN + '／出ない ' + nulN + '・配っていない牌を言う手 ' + fo + '・場面 ' + Object.keys(sc).length + ' 種（' + res.sec.toFixed(1) + '秒）');
  res.rows.forEach(o => { if (o.nul) console.log('  文の出ない組がある手 ' + o.n + ' ' + o.s + ' 出ない ' + o.nul + '（うち yoji ' + o.nulYoji + '）'); });
  process.exit(nul || diff || res.bad.length || nulN || fo ? 1 : 0);
}
if (MODE === 'gyou') {
  /* gyou <頭> <行数> … 写しで表の行を advMimiSegs で組み、表に在る・字が tmpl と同じ・声の名が kazoe.js の名と同じかを見る → out/gyou-<頭>.json（一回の Edge に収まるよう区切る） */
  const HY = require(path.join(ROOT, 'w1832-mimi', 'hyou.js')), K = require('./kazoe.js');
  const from = +args[1] || 0, n = +args[2] || HY.rows.length;
  const L = HY.rows.slice(from, from + n).map(r => ({ k: (r.src || 'old') + '|' + HY.rowKey(r), d: r.dial, p: r.persona, s: HY.sceneOf(r), tmpl: r.tmpl, code: (r.kae === '固' && r.pai) ? r.pai : (/\{(cut|keep)\}/.test(r.tmpl) ? 'm1' : ''), names: K.names(r.tmpl) }));
  const res = drive(`
    var L = ${JSON.stringify(L)};
    res.n = 0; res.bad = []; res.inTable = 0;
    L.forEach(function(r){
      res.n++;
      var row = ((ADV_MIMI[r.d] || {})[r.p] || {})[r.s] || [];
      if(row.some(function(x){ return (Array.isArray(x) ? x[1] : x) === r.tmpl; })) res.inTable++; else res.bad.push('表に無い ' + r.k);
      var segs = advMimiSegs(r.tmpl, r.code || 'm1');
      var text = segs.map(function(s){ return s.t; }).join('');
      var want = r.tmpl.replace(/\\{(cut|keep)\\}/g, function(){ return toneCodeName(r.code || 'm1'); });
      if(text !== want) res.bad.push('字が違う ' + r.k);
      var vn = segs.filter(function(s){ return s.v && /^advy-/.test(s.v); }).map(function(s){ return s.v; });
      if(vn.join(' ') !== r.names.join(' ')) res.bad.push('声の名が違う ' + r.k);
    });`);
  res.from = from;
  fs.writeFileSync(path.join(OUTD, 'gyou-' + String(from).padStart(5, '0') + '.json'), JSON.stringify(res));
  console.log('行 ' + from + '〜' + (from + res.n - 1) + '（' + res.n + '）・表に在る ' + res.inTable + '・食い違い ' + res.bad.length + (res.bad.length ? '（' + res.bad.slice(0, 5).join(' ／ ') + '）' : '') + '（' + res.sec.toFixed(1) + '秒）');
  process.exit(res.bad.length ? 1 : 0);
}
/* kazu … 30 回で同じ文がもう一度出る割合（3,000 手・場面は bamen2.js の式・直前の一本を外して選ぶ＝本体と同じ・人ごとに表の本数で）。前＝v1667 の表（紙 1979 の行を除く）・後＝今の表 */
if (MODE === 'kazu') {
  const HY = require(path.join(ROOT, 'w1832-mimi', 'hyou.js'));
  const z3 = new Set(HY.zoku3);
  const build = rows => { const T = {}; HY.DIALS.forEach(d => { T[d] = {}; HY.TONES.forEach(t => { T[d][t] = {}; HY.SCENES.forEach(s => { T[d][t][s] = 0; }); }); }); rows.forEach(r => { if (!(r.kae === '固' && r.pai)) T[r.dial][r.persona][HY.sceneOf(r)]++; }); return T; };
  const Tb = build(HY.rows.filter(r => !z3.has(r))), Ta = build(HY.rows);
  const seq = hands().map(r => scene2(r));
  const W = 30, NW = seq.length - W + 1;
  function rate(T, dials) {
    let seed = 1979; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
    const nOf = (d, t, s) => { let n = T[d][t][s] || 0; if (!n && /^E[1-6]$/.test(s)) n = T[d][t].E7; return n; };   // 本体 advMimiOut と同じ落とし方
    let utt = 0, rep = 0;
    dials.forEach(d => HY.TONES.forEach(t => {
      for (let w0 = 0; w0 < NW; w0++) {
        const used = {}, last = {};
        for (let i = w0; i < w0 + W; i++) {
          const s = seq[i]; if (!s) continue; const N = nOf(d, t, s); if (!N) continue;   // 行の無い組は耳打ちでなく今の助言（数えない）
          let j; do { j = Math.floor(rnd() * N); } while (N > 1 && j === last[s]);
          last[s] = j; const u = used[s] = used[s] || {}; utt++; if (u[j]) rep++; u[j] = 1;
        }
      }
    }));
    return { utt, rep };
  }
  const D8 = HY.DIALS.filter(d => d !== 'yoji'), pc = o => (100 * o.rep / o.utt).toFixed(1) + '%';
  const out = {};
  [['標準と七方言', D8], ['幼児', ['yoji']], ['九方言', HY.DIALS]].forEach(([nm, ds]) => { const b = rate(Tb, ds), a = rate(Ta, ds); out[nm] = { b, a }; console.log(nm + '：前 ' + b.rep + '/' + b.utt + '＝' + pc(b) + ' → 後 ' + a.rep + '/' + a.utt + '＝' + pc(a)); });
  fs.writeFileSync(path.join(OUTD, 'kazu.json'), JSON.stringify(out));
  process.exit(0);
}
/* yomi <voice-kana.tsv> … 足した声（台帳に足した名）の台本の読み（w1943-yomi/daihon.txt・全部カタカナ）と声のカナを canon() で突き合わせる。
   紙 1977 が残した advy-50641b95 も voice-plan/redo.txt の読みで見る */
if (MODE === 'yomi') {
  const { canon } = require(path.join(ROOT, 'tools', 'voice-yomi-gate.js')), HY = require(path.join(ROOT, 'w1832-mimi', 'hyou.js')), K = require('./kazoe.js');
  const use = new Set(); HY.zoku3.forEach(r => K.names(r.tmpl).forEach(n => use.add(n)));
  const kana = new Map(); fs.readFileSync(args[1], 'utf8').split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (c.length >= 3) kana.set(c[0].replace(/[.](wav[.]wav|m4a)$/, ''), c[2]); });
  const yomi = new Map();
  fs.readFileSync(path.join(ROOT, 'w1943-yomi', 'daihon.txt'), 'utf8').split(/\r?\n/).forEach(l => { if (!l || l[0] === '#') return; const c = l.split('\t'), nm = c[0].replace(/[.]wav[.]wav$/, ''); if (use.has(nm)) yomi.set(nm, c[1]); });
  fs.readFileSync(path.join(ROOT, 'voice-plan', 'redo.txt'), 'utf8').split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (/^advy-50641b95[.]/.test(c[0])) yomi.set('advy-50641b95', c[1]); });
  let none = 0; const diff = [];
  yomi.forEach((y, nm) => { const k = kana.get(nm); if (k === undefined) { none++; return; } if (canon(y) !== canon(k)) diff.push(nm + ' 台本 ' + y + ' ／ 声 ' + k); });
  console.log('見た名 ' + yomi.size + '（台本 w1943-yomi ' + (yomi.size - (yomi.has('advy-50641b95') ? 1 : 0)) + '＋advy-50641b95）・声のカナが無い ' + none + '・読み違い ' + diff.length); diff.slice(0, 10).forEach(x => console.log('  ' + x));
  process.exit(none || diff.length ? 1 : 0);
}
/* ni <tree.txt> <sizes.txt> … 公開の荷の実の大きさ。tree.txt＝git ls-tree -r HEAD（全部）、sizes.txt＝その blob の git cat-file --batch-check（名 大きさ）。
   声の倉（PACK_MODE=voice：voice/ の下・台帳 voice-used.txt に無い advy-・advx- は載せない）と本体の倉（PACK_MODE=novoice：pack-site.js の SKIP_TOP・直下の .tsv を除く）を pack-site.js と同じ決めで足す。
   三つの見方：全部入れる／E3 を外す（紙 1979 で足した E3 の行だけが使う声を外す）／幼児の続き（w1840-mimi2/kaeri/yoji.tsv の行）だけが使う声を外す */
if (MODE === 'ni') {
  const HY = require(path.join(ROOT, 'w1832-mimi', 'hyou.js')), K = require('./kazoe.js'), PK = require(path.join(ROOT, 'pack-site.js'));
  const sz = new Map(); fs.readFileSync(args[2], 'utf8').split(/\r?\n/).forEach(l => { const c = l.split(' '); if (c.length === 2) sz.set(c[0], +c[1]); });
  const man = PK.readManifest();
  const SKIP_TOP = new Set(['.git', '.github', 'node_modules', 'scratchpad', '_site', 'reports', 'shots', 'parts']);
  let vB = 0, vN = 0, nvB = 0, nvN = 0, noSz = 0; const vSize = new Map();
  fs.readFileSync(args[1], 'utf8').split(/\r?\n/).forEach(l => {
    const m = /^\d+ blob ([0-9a-f]+)\t(.+)$/.exec(l); if (!m) return; const rel = m[2], name = rel.split('/').pop(), b = sz.get(m[1]);
    if (b === undefined) { noSz++; return; }
    if (/^voice\//.test(rel)) {
      if (PK.isManaged(name) && rel === PK.voiceRel(name) && !man.has(name)) return;
      vB += b; vN++; vSize.set(name.replace(/[.](m4a|wav[.]wav)$/, ''), b); return;
    }
    const top = rel.split('/')[0];
    if (SKIP_TOP.has(top)) return;
    if (rel === name && /\.tsv$/.test(name)) return;
    if (PK.isManaged(name) && rel === name && !man.has(name)) return;
    nvB += b; nvN++;
  });
  /* 外す見方：その行の名のうち、紙 1979 で台帳に足した名（前の台帳に無い名）で、残る行のどれも使わない名 */
  const vm = cp.spawnSync('git', ['-C', ROOT, 'show', (process.env.W1979_MAE || 'HEAD') + ':voice-used.txt'], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 10000 });
  const base0 = new Set(String(vm.stdout || '').split(/\r?\n/).map(s => s.trim().replace(/[.]m4a$/, '')).filter(Boolean));
  const allUse = rows => { const s = new Set(); rows.forEach(r => K.names(r.tmpl).forEach(n => s.add(n))); return s; };
  function drop(pred) {
    const keep = allUse(HY.rows.filter(r => !pred(r))), gone = allUse(HY.rows.filter(pred));
    let n = 0, b = 0; gone.forEach(nm => { if (keep.has(nm) || base0.has(nm)) return; n++; b += vSize.get(nm) || 0; }); return { n, b };
  }
  const z3 = new Set(HY.zoku3);
  const E3 = drop(r => z3.has(r) && HY.sceneOf(r) === 'E3'), YJ = drop(r => z3.has(r) && r.src === 'm2');
  const MB = b => (b / 1e6).toFixed(1) + 'MB', MiB = b => (b / 1048576).toFixed(1) + 'MiB', both = b => MB(b) + '（' + MiB(b) + '）';
  const L = ['声の倉（voice/）：' + vN + ' 本 ' + both(vB), '本体の倉（voice/ の外）：' + nvN + ' 本 ' + both(nvB), '大きさの分からない blob ' + noSz,
    '全部入れる：声の倉 ' + both(vB),
    'E3 を外す（' + E3.n + ' 本 −' + both(E3.b) + '）：声の倉 ' + both(vB - E3.b),
    '幼児の続きを外す（' + YJ.n + ' 本 −' + both(YJ.b) + '）：声の倉 ' + both(vB - YJ.b)];
  console.log(L.join('\n'));
  fs.writeFileSync(path.join(OUTD, 'ni.json'), JSON.stringify({ vB, vN, nvB, nvN, noSz, E3, YJ }));
  process.exit(0);
}
console.log('使い方：bamen <頭> <手数> ／ bamen mihon <場面ごとの手数> ／ gyou <頭> <行数> ／ kazu ／ yomi <voice-kana.tsv> ／ ni <tree.txt> <sizes.txt>'); process.exit(1);
