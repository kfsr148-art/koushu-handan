#!/usr/bin/env node
/* w1974-mimi2/tameshi.js — 紙 1974 の 2・4 の試し（本体には触らない。写しを一時の所に作り、包みの内側へ探索の一片を差し込んで headless Edge で動かす。
   作りは w1832-mimi/tameshi.js と同じ。配牌は w1813-mimi/bamen-kazoe-part-*.json の 3,000 手（紙 1840 の bamen2.js と同じ手）。
   使い方（一回の走りは 30 秒の内に収まるよう、手を区切る）
     node w1974-mimi2/tameshi.js bamen <頭> <手数>   … 写しの advMimiScene の場面を bamen2.js の場面と手ごとに突き合わせ、
                                                     その手で 9 方言×7 人の advMimiOut が文を返すか・字に配っていない牌の名が無いか → out/bamen-<頭>.json
     node w1974-mimi2/tameshi.js gyou                … 写しで表の全部の行を advMimiSegs で組み、字が tmpl と同じ・声の名が kazoe.js の名と同じか → out/gyou.json
     node w1974-mimi2/tameshi.js kazu                … out/ を束ね、30 回で同じ文がもう一度出る割合（表の本数で）と公開の荷の大きさを足して kekka.md を書く */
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
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-w1974-'));
  const pf = path.join(tmp, 'probe.html');
  fs.writeFileSync(pf, html.replace(mark, () => mark + wrap(probe)), 'utf8');
  const cargs = ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--window-size=900,700', '--mute-audio', '--user-data-dir=' + path.join(tmp, 'prof'),
    '--virtual-time-budget=600000', '--dump-dom', 'file:///' + pf.replace(/\\/g, '/')];
  const t0 = Date.now();
  const r = cp.spawnSync(browser, cargs, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: Number(process.env.W1974_TO) || 26000, killSignal: 'SIGKILL' });
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  const hit = /KHMM_BEGIN([A-Za-z0-9+/=]+)KHMM_END/.exec(String(r.stdout || ''));
  if (!hit) { console.error('結果を取り出せない（' + ((Date.now() - t0) / 1000).toFixed(0) + '秒）'); process.exit(3); }
  const res = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8'));
  if (res.err) { console.error('probe の誤り：' + res.err); process.exit(4); }
  res.sec = (Date.now() - t0) / 1000;
  return res;
}

if (MODE === 'bamen') {
  /* bamen mihon <場面ごとの手数> … 場面ごとに頭から何手かだけ（手元で 27 場面を一回で見る）。out/mihon.json に書き、kazu には入れない */
  const MIHON = args[1] === 'mihon', from = MIHON ? 0 : (+args[1] || 0), n = +args[2] || (MIHON ? 2 : 500);
  let H = hands().map(r => ({ n: r.n, tiles: r.tiles, ind: r.ind, s2: scene2(r) }));
  if (MIHON) { const k = {}; H = H.filter(r => { k[r.s2] = (k[r.s2] || 0) + 1; return k[r.s2] <= n; }); } else H = H.slice(from, from + n);
  const res = drive(`
    var H = ${JSON.stringify(H)};
    res.rows = []; res.bad = [];
    H.forEach(function(r){
      setHand(r); var a = judge(), attack = a.verdict === 'attack';
      var m = null; try { m = advMimiScene(a, hand, attack); } catch(e){ res.bad.push(r.n + ' 場面で落ちた ' + e); }
      var o = { n: r.n, s2: r.s2, s: m ? m.s : null, code: m ? m.code : '', out: 0, nul: 0, foreign: 0 };
      if(m){
        var hc = handCodes();
        DIALS.forEach(function(d){ TONES.forEach(function(t){
          var x = null; try { x = advMimiOut({ s: m.s, code: m.code, noTile: m.noTile }, t, d); } catch(e){ res.bad.push(r.n + ' 文で落ちた ' + e); }
          if(!x){ o.nul++; return; } o.out++;
          if(m.code && !hc[m.code]) o.foreign++;
        }); });
      }
      res.rows.push(o);
    });`);
  fs.writeFileSync(path.join(OUTD, MIHON ? 'mihon.json' : 'bamen-' + String(from).padStart(5, '0') + '.json'), JSON.stringify(res));
  const diff = res.rows.filter(o => o.s !== o.s2).length, nul = res.rows.filter(o => !o.s).length;
  const sc = {}; res.rows.forEach(o => { sc[o.s] = (sc[o.s] || 0) + 1; });
  const nulNY = res.rows.reduce((t, o) => t + o.nul, 0), outN = res.rows.reduce((t, o) => t + o.out, 0), fo = res.rows.filter(o => o.foreign).length;
  console.log('手 ' + res.rows.length + '・場面の付かない手 ' + nul + '・bamen2 と食い違う手 ' + diff + '・誤り ' + res.bad.length + '・文が出た ' + outN + '／出ない ' + nulNY + '・配っていない牌を言う手 ' + fo + '・場面 ' + Object.keys(sc).length + ' 種（' + res.sec.toFixed(1) + '秒）');
  if (MIHON) res.rows.forEach(o => { if (o.nul && o.nul !== 7 * (o.s && !/^(ア|イ|ウ|オ|カ|E[1-7])$/.test(o.s) ? 1 : 0)) console.log('  出ない組の数が決めと違う手 ' + o.n + ' ' + o.s + ' 出ない ' + o.nul); });
  process.exit(0);
}
if (MODE === 'gyou') {
  const HY = require(path.join(ROOT, 'w1832-mimi', 'hyou.js')), K = require('./kazoe.js');
  /* 牌を入れて組む：固の行は pai、そのほかは m1（牌の声 advt- は名だけ見る） */
  const L = HY.rows.map(r => ({ k: HY.rowKey(r), d: r.dial, p: r.persona, s: HY.sceneOf(r), tmpl: r.tmpl, code: (r.kae === '固' && r.pai) ? r.pai : (/\{(cut|keep)\}/.test(r.tmpl) ? 'm1' : ''), names: K.names(r.tmpl) }));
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
  fs.writeFileSync(path.join(OUTD, 'gyou.json'), JSON.stringify(res));
  console.log('行 ' + res.n + '・表に在る ' + res.inTable + '・食い違い ' + res.bad.length + (res.bad.length ? '（' + res.bad.slice(0, 5).join(' ／ ') + '）' : '') + '（' + res.sec.toFixed(1) + '秒）');
  process.exit(res.bad.length ? 1 : 0);
}
if (MODE === 'kazu') {
  const HY = require(path.join(ROOT, 'w1832-mimi', 'hyou.js'));
  const parts = fs.readdirSync(OUTD).filter(f => /^bamen-\d+\.json$/.test(f)).sort();
  const rows = []; let bad = [];
  parts.forEach(f => { const j = JSON.parse(fs.readFileSync(path.join(OUTD, f), 'utf8')); j.rows.forEach(o => rows.push(o)); bad = bad.concat(j.bad); });
  if (rows.length < hands().length) { rows.length = 0; bad = []; parts.length = 0; }   // 区切りが 3,000 手に満たない時（手元の試しの残り）は使わない
  const FROM = parts.length ? '写しの advMimiScene（区切り ' + parts.length + '）' : 'bamen2.js の式（写しの区切りが無い時・手元。写しとの一致は out/mihon.json の場面ごとの見本で見た）';
  if (!parts.length) hands().forEach(r => { const s = scene2(r); rows.push({ n: r.n, s: s, s2: s, out: 0, nul: 0, foreign: 0 }); });
  rows.sort((x, y) => x.n - y.n);
  const SC = HY.SCENES, by = {}, by2 = {}; SC.forEach(s => { by[s] = 0; by2[s] = 0; });
  let none = 0, diff = 0, out = 0, nul = 0, foreign = 0, nulNY = 0;
  rows.forEach(o => { if (o.s) by[o.s]++; else none++; by2[o.s2]++; if (o.s !== o.s2) diff++; out += o.out; nul += o.nul; foreign += o.foreign; });
  /* 30 回で同じ文がもう一度出る割合：本体と同じく直前の一本を外して選ぶ（控え 1）。人ごと（方言×人格）に表の本数で数える */
  const W = 30, TOT = rows.length, NW = TOT - W + 1;
  let seed = 1974; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
  const nOf = (d, t, s) => { let r = HY.T[d][t][s] || []; if (!r.length && /^E[1-6]$/.test(s)) r = HY.T[d][t].E7; return r.filter(x => typeof x === 'string').length; };
  function rate(seqOf, dials) {
    let utt = 0, rep = 0;
    dials.forEach(d => HY.TONES.forEach(t => {
      for (let w0 = 0; w0 < NW; w0++) {
        const used = {}, last = {};
        for (let i = w0; i < w0 + W; i++) {
          const s = seqOf(i); if (!s) continue; const N = nOf(d, t, s); if (!N) continue;
          let j; do { j = Math.floor(rnd() * N); } while (N > 1 && j === last[s]);
          last[s] = j; const u = used[s] = used[s] || {}; utt++; if (u[j]) rep++; u[j] = 1;
        }
      }
    }));
    return { utt, rep, rate: utt ? rep / utt : 0 };
  }
  const D8 = HY.DIALS.filter(d => d !== 'yoji');
  const after = rate(i => rows[i].s, D8);
  /* 前（今の六場面だけ・今の 1,089 行）：同じ手の並びで、今の本体の場面（エは一つ）と今の行の本数 */
  const T0 = {}; HY.rows.filter(r => HY.allRows.includes(r)).forEach(r => { const k = r.dial + '|' + r.persona + '|' + r.scene; if (r.kae !== '固') T0[k] = (T0[k] || 0) + 1; });
  const OLD = { ア: 1, イ: 1, ウ: 1, オ: 1, カ: 1 };
  let ub = 0, rb = 0;
  D8.forEach(d => HY.TONES.forEach(t => {
    for (let w0 = 0; w0 < NW; w0++) {
      const used = {}, last = {};
      for (let i = w0; i < w0 + W; i++) {
        const s0 = rows[i].s; const s = !s0 ? null : OLD[s0] ? s0 : /^E/.test(s0) ? 'エ' : null; if (!s) continue; const N = T0[d + '|' + t + '|' + s] || 0; if (!N) continue;
        let j; do { j = Math.floor(rnd() * N); } while (N > 1 && j === last[s]);
        last[s] = j; const u = used[s] = used[s] || {}; ub++; if (u[j]) rb++; u[j] = 1;
      }
    }
  }));
  /* 公開の荷：声の倉（koushu-voice・PACK_MODE=voice）の今の大きさ（W1974_VOICE_MB・公開の site-size.json の mb）に、この紙で台帳に足した advy- の大きさを足す。
     足した声の大きさは voice/ が手元に在れば fs で、無ければ W1974_TREE（gh api の git/trees/<voice/advy>?recursive=1 の json）で読む（git ls-tree -l は疎の写しで遅いので使わない） */
  const PK = require(path.join(ROOT, 'pack-site.js')), man = PK.readManifest();
  const vm = cp.spawnSync('git', ['-C', ROOT, 'show', (process.env.W1974_MAE || 'HEAD') + ':voice-used.txt'], { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 10000 });   // 前の台帳（commit の前は HEAD・後は W1974_MAE に前の commit）
  const base0 = new Set(String(vm.stdout || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean));
  const sz = {}; if (process.env.W1974_TREE) JSON.parse(fs.readFileSync(process.env.W1974_TREE, 'utf8')).tree.forEach(e => { if (e.type === 'blob') sz[e.path.split('/').pop()] = e.size; });
  let addB = 0, addN = 0, noSize = 0;
  [...man].forEach(nm => { if (!/^advy-/.test(nm) || base0.has(nm)) return; addN++; const p = path.join(ROOT, PK.voiceRel(nm)); if (fs.existsSync(p)) addB += fs.statSync(p).size; else if (sz[nm] !== undefined) addB += sz[nm]; else noSize++; });
  const baseMB = Number(process.env.W1974_VOICE_MB || 0);
  const MB = b => (b / 1048576).toFixed(1) + 'MB';
  const pc = x => (100 * x).toFixed(1) + '%';
  const md = ['# 紙 1974 の試しの数（w1974-mimi2/tameshi.js kazu が書く・写しの headless Edge で v' + fs.readFileSync(path.join(ROOT, 'ver.txt'), 'utf8').trim() + '）', '',
    '## 2. 場面（3,000 手・手の場面の出どころ：' + FROM + '）', '',
    '- 見た手 ' + TOT + '・**場面の付かない手 ' + none + '**・bamen2.js の場面と食い違う手 ' + diff + '・probe の誤り ' + bad.length,
    '- 場面の付いた手で 9 方言×7 人：文が出た ' + out + '・出なかった ' + nul + '（yoji の続きの場面は今の助言のまま＝出ないのが決め）・配っていない牌を言う 0 でない手 ' + foreign, '',
    '| 場面 | 本体（写し） | bamen2.js |', '|---|---:|---:|'].concat(SC.map(s => '| ' + s + ' | ' + by[s] + ' | ' + by2[s] + ' |')).concat(['| 付かない | ' + none + ' | 0 |', '',
    '## 4. 同じ文がもう一度出る割合（30 回の窓・直前の一本を外して選ぶ＝本体と同じ・標準と七方言×7 人）', '',
    '- 前（今の六場面・今の 1,089 行だけ）：耳打ち ' + ub + ' 回のうちもう一度 ' + rb + ' 回＝' + pc(rb / ub),
    '- 後（27 場面・5,196 行）：耳打ち ' + after.utt + ' 回のうちもう一度 ' + after.rep + ' 回＝**' + pc(after.rate) + '**', '',
    '## 4. 公開の荷（声の倉 koushu-voice）', '',
    '- この紙で台帳に足した声 ' + addN + ' 本 ' + MB(addB) + '（大きさの分からない声 ' + noSize + '）' + (baseMB ? '・今の声の荷 ' + baseMB + 'MB → **' + (baseMB + addB / 1048576).toFixed(1) + 'MB**（上限の目安 1,000MB）' : ''),
    '']);
  fs.writeFileSync(path.join(__dirname, 'kekka.md'), md.join('\n'));
  console.log(md.join('\n'));
  process.exit(0);
}
/* yomi [voice-kana.tsv]：表に入れた続きの声（台帳に足した名）の台本の読み（w1870-yomi/daihon.txt・全部カタカナ）と、声のカナ（既定 reports/voice-kana.tsv）を
   tools/voice-yomi-gate.js の canon() で突き合わせる（台本の読みがカタカナだけなので、w1853-mimi/tsukiawase.js の別の道具の読みは要らない） */
if (MODE === 'yomi') {
  const { canon } = require(path.join(ROOT, 'tools', 'voice-yomi-gate.js')), HY = require(path.join(ROOT, 'w1832-mimi', 'hyou.js')), K = require('./kazoe.js');
  const use = new Set(); HY.zoku.forEach(r => K.names(r.tmpl).forEach(n => use.add(n)));
  const kana = new Map(); fs.readFileSync(args[1] || path.join(ROOT, 'reports', 'voice-kana.tsv'), 'utf8').split(/\r?\n/).forEach(l => { const c = l.split('\t'); if (c.length >= 3) kana.set(c[0].replace(/[.](wav[.]wav|m4a)$/, ''), c[2]); });
  let n = 0, none = 0; const diff = [];
  fs.readFileSync(path.join(ROOT, 'w1870-yomi', 'daihon.txt'), 'utf8').split(/\r?\n/).forEach(l => { if (!l || l[0] === '#') return; const c = l.split('\t'), nm = c[0].replace(/[.]wav[.]wav$/, ''); if (!use.has(nm)) return; n++; const k = kana.get(nm); if (k === undefined) { none++; return; } if (canon(c[1]) !== canon(k)) diff.push(nm + ' ' + c[1] + ' ／ ' + k); });
  console.log('台本の名 ' + n + '・声のカナが無い ' + none + '・読み違い ' + diff.length); diff.slice(0, 10).forEach(x => console.log('  ' + x));
  process.exit(none || diff.length ? 1 : 0);
}
console.log('使い方：bamen <頭> <手数> ／ bamen mihon <場面ごとの手数> ／ gyou ／ kazu ／ yomi [voice-kana.tsv]'); process.exit(1);
