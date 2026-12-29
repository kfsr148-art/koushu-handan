#!/usr/bin/env node
/* bamen-kazoe.js — 耳打ちの六場面（ア〜カ）の数え＋各場面の代表の手の今の助言の文（枠 1813 の段 2・段 4 の材料）
   ＊本体（koushu-handan.html）には触らない。tools/advice-sample.js と同じ形で、写しを一時の所に作り、
     本体の包みの内側（window.shuffleHand = shuffleHand; の後ろ）へ探索用の一片を差し込んで headless Edge／Chrome ＋ --dump-dom で駆動する。
     乱数の種の器は tools/advice-common.js の FIXED_JS をそのまま借りる（直さない）。
   ＊配牌の元：core-battle-log-10k.tsv（機械打ち 1万局×4席の実際の配牌とドラ表示牌）の頭から行順に。
   ＊判定は本体と同じ並び：analyze() → judgeDecide()（重みが既定なら revoteVerdict）→ 攻め／守り（90-misdiag-ledger-settings.js.part:1821-1837）。
   ＊場面の分け（優先順。上で当たれば下は見ない）：
       攻め … カ：doraValue >= 3（advBigLine が出る手・40-advice-text.js.part:2617 の big）
              国士の芽／役満の芽／書いた文の場面（advWScene が非 null：役牌・染め・役なし・七対子・対々・タンヤオ・チャンタ・一盃口・平和・一向聴・猫…）＝ none
              通常の手（advWScene が null）で切る牌が 東南西北＝ア／一・九の数牌＝イ／二〜八の数牌＝ウ／三元牌＝none（三元牌を切る）／切る牌なし＝none
       守り … 九種九牌＝none／悪い配牌（孤立の字牌・端 5枚以上かつ向聴3以上）＝none
              字牌を持つ（cutkeep の残す牌の先頭が字牌）＝エ／字牌が無く浮いた二〜八を切る＝オ／それ以外＝none
   使い方（一回の走りは 60 秒の枠に収まるよう、手を区切って回し、あとで束ねる）
     node w1813-mimi/bamen-kazoe.js count <頭の番号 0..> <手数>   … その区切りを数える → bamen-kazoe-part-<頭>.json
     node w1813-mimi/bamen-kazoe.js report                        … part を束ねて bamen-kazoe.md・bamen-kazoe-reps.json（代表の手）
     node w1813-mimi/bamen-kazoe.js text <場面 ア〜カ> [--seeds 5] [--tones a,b] … 代表の手の 7人格×9方言の文 → bamen-text-<場面>[-<tones>].json
     node w1813-mimi/bamen-kazoe.js genkou                        … bamen-text-* を束ねて genkou-bamen.json */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const OUTD = __dirname;
const common = require(path.join(ROOT, 'tools', 'advice-common.js'));
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args.splice(i, 2)[1]; return v; };
const SEEDS = Number(opt('--seeds', 5)) || 5;
const TONES_OPT = opt('--tones', '');
const MODE = args[0] || 'count';
const SRC = 'core-battle-log-10k.tsv';
const SCENE_ORDER = ['ア', 'イ', 'ウ', 'エ', 'オ', 'カ'];

/* ---- 配牌を読む ---- */
function readRows(from, count) {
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

/* ---- 写しの中の一片 ---- */
const PROBE_LIB = `
${common.FIXED_JS}
  var WIND = { E:1, S:1, W:1, N:1 }, DRAG = { P:1, F:1, C:1 };
  function khFresh(n){
    ['koushu_adv_last', 'koushu_adv_omo', 'koushu_adv_word', 'koushu_adv_wv'].forEach(function(k){ try { localStorage.removeItem(k); } catch(e){} });
    Object.keys(_advLastMem).forEach(function(k){ delete _advLastMem[k]; });
    _advOmoMem.n = n; _advOmoMem.last = {};
    _advWordMem.recent = [];
    Object.keys(_advWMem).forEach(function(k){ delete _advWMem[k]; });
  }
  function setHand(r){
    document.getElementById('qiText').value = r.tiles;
    rebuildHand();
    window.ssSetDoraIndicator(r.ind);
  }
  function judge(){   /* 90-misdiag-ledger-settings.js.part:1821-1837 と同じ並び */
    var a = analyze();
    var catN = hand.filter(function(t){ return t.suit === 'cat'; }).length;
    var eff = catN + countIsolatedRealTiles(hand.filter(function(t){ return t.suit !== 'cat'; }));
    var jd = (typeof judgeDecide === 'function') ? judgeDecide(a, eff, hand) : { mode: 'default', rv: revoteVerdict(a, eff) };
    var rv = jd.rv;
    if(rv && (jd.mode === 'solo' || jd.mode === 'cat')){ a.verdict = rv.to; a.judgeMode = jd.mode; a.judgeWho = jd.who || ''; }
    else if(rv){ a.revote = rv; a.verdict = rv.to; }
    return a;
  }
  function kind(code){ if(!code) return ''; if(WIND[code]) return 'wind'; if(DRAG[code]) return 'dragon'; var n = +code.charAt(1); return (n === 1 || n === 9) ? 'term' : 'mid'; }
  function lonely(code, codes){
    if(!code || !/^[mps]/.test(code)) return null;
    var n = +code.charAt(1), su = code.charAt(0), same = 0, near = false;
    codes.forEach(function(o){ if(o === code) same++; else if(o.charAt(0) === su && Math.abs(+o.charAt(1) - n) <= 2) near = true; });
    return same === 1 && !near;
  }
  function classify(a){
    var o = { v: a && a.verdict, sh: a && a.baseShanten, dv: a && a.doraValue, why: '', sc: 'none' };
    if(!a || a.tooMany){ o.why = '多牌・少牌'; return o; }
    var attack = a.verdict === 'attack';
    if(a.judgeMode === 'cat' || (a.judgeMode === 'solo' && !TONE_WORDS[a.judgeWho])){ o.why = '助言なし（猫・道具の審判）'; return o; }
    var sorted = watchSortHand(hand.slice());
    var F = advFacts(a, sorted);
    var codes = sorted.map(function(t){ return t.suit === 'honor' ? t.code : (t.suit === 'cat' ? 'cat' : t.suit.charAt(0) + t.num); });
    o.big = a.doraValue >= 3;
    if(attack){   /* 40-advice-text.js.part:2522-2536（advWLines の攻め） */
      var S = advWScene(a, sorted, F);
      o.ws = S ? S.s : '';
      var FB = flushBlocked(a, sorted), pc = pickCutTile(a, sorted);
      var cut = FB ? advFloatCut(a, sorted, pc) : pc;
      o.cut = (cut && cut.code) || ''; o.ck = kind(o.cut); o.lonely = lonely(o.cut, codes);
      if(o.big){ o.sc = 'カ'; o.why = '攻め・打点3以上'; return o; }
      if(a.kokushiSeen){ o.why = '国士の芽'; return o; }
      if(a.yakumanReach){ o.why = '役満の芽'; return o; }
      if(S){ o.why = '書いた文の場面:' + S.s; return o; }
      if(!o.cut){ o.why = '切る牌なし（猫牌など）'; return o; }
      if(o.ck === 'wind'){ o.sc = 'ア'; o.why = '通常・風を切る'; return o; }
      if(o.ck === 'term'){ o.sc = 'イ'; o.why = '通常・端を切る'; return o; }
      if(o.ck === 'mid'){ o.sc = 'ウ'; o.why = '通常・真ん中を切る'; return o; }
      o.why = '通常・三元牌を切る'; return o;
    }
    /* 40-advice-text.js.part:2537-2575（advWLines の守り） */
    var sh = a.baseShanten, iso = 0;
    Object.keys(F.cnt).forEach(function(k){
      if(F.cnt[k] !== 1) return;
      if(/^[ESWNPFC]$/.test(k)) iso++;
      else if(/^[mps]1$/.test(k) && !F.cnt[k.charAt(0) + '2'] && !F.cnt[k.charAt(0) + '3']) iso++;
      else if(/^[mps]9$/.test(k) && !F.cnt[k.charAt(0) + '8'] && !F.cnt[k.charAt(0) + '7']) iso++;
    });
    var warui = !a.kyushu && iso >= 5 && sh >= 3;
    var fl = advFloat(a, sorted);
    var honors = Object.keys(F.cnt).filter(function(k){ return /^[ESWNPFC]$/.test(k); });
    o.cut = fl || ''; o.ck = kind(o.cut); o.keepH = honors[0] || '';
    if(a.kyushu){ o.why = '九種九牌'; return o; }
    if(warui){ o.why = '悪い配牌'; return o; }
    if(honors.length){ o.sc = 'エ'; o.why = fl ? '守り・字牌を残す（真ん中も切る）' : '守り・字牌を残す（切る牌なし）'; return o; }
    if(fl){ o.sc = 'オ'; o.why = '守り・字牌なし・真ん中を切る'; return o; }
    o.why = '守り・字牌も浮いた真ん中も無い'; return o;
  }
`;
function wrap(body) {
  return `
/* ---- probe（写しの中だけ・本体の包みの内側） ---- */
window.addEventListener('load', function(){ setTimeout(function(){
  var res = { err: null };
  ${PROBE_LIB}
  try { ${body} } catch (e) { res.err = String(e && e.stack || e); }
  var d = document.createElement('div'); d.id = 'khbm';
  d.textContent = 'KHBM_BEGIN' + btoa(unescape(encodeURIComponent(JSON.stringify(res)))) + 'KHBM_END';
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
  if (html.indexOf(mark) < 0) { console.error('probe の差し込み先が無い'); process.exit(3); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'koushu-bamen-'));
  const pf = path.join(tmp, 'probe.html');
  fs.writeFileSync(pf, html.replace(mark, () => mark + wrap(probe)), 'utf8');
  const cargs = ['--headless=new', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--window-size=900,700', '--mute-audio', '--user-data-dir=' + path.join(tmp, 'prof'),
    '--virtual-time-budget=600000', '--dump-dom', 'file:///' + pf.replace(/\\/g, '/')];
  const t0 = Date.now();
  const r = cp.spawnSync(browser, cargs, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, timeout: 52000, killSignal: 'SIGKILL' });
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) { }
  const hit = /KHBM_BEGIN([A-Za-z0-9+/=]+)KHBM_END/.exec(String(r.stdout || ''));
  if (!hit) { console.error('結果を取り出せない（' + ((Date.now() - t0) / 1000).toFixed(0) + '秒）'); process.exit(3); }
  const res = JSON.parse(Buffer.from(hit[1], 'base64').toString('utf8'));
  if (res.err) { console.error('probe の誤り：' + res.err); process.exit(4); }
  res.sec = (Date.now() - t0) / 1000;
  return res;
}

if (MODE === 'count') {
  const from = Number(args[1]) || 0, count = Number(args[2]) || 300;
  const rows = readRows(from, count);
  const res = drive(`
    var ROWS = ${JSON.stringify(rows)}; res.rows = [];
    ROWS.forEach(function(r){
      setHand(r);
      var a = judge(), c = classify(a);
      c.n = r.n; c.tiles = r.tiles; c.ind = r.ind; c.tile = c.cut ? toneCodeName(c.cut) : ''; c.keep = c.keepH ? toneCodeName(c.keepH) : '';
      res.rows.push(c);
    });`);
  fs.writeFileSync(path.join(OUTD, 'bamen-kazoe-part-' + String(from).padStart(5, '0') + '.json'), JSON.stringify({ src: SRC, from: from, rows: res.rows }), 'utf8');
  const by = {}; res.rows.forEach(x => { by[x.sc] = (by[x.sc] || 0) + 1; });
  console.log('count ' + from + '+' + res.rows.length + ' ' + JSON.stringify(by) + ' ' + res.sec.toFixed(0) + '秒');
}

if (MODE === 'report') {
  const parts = fs.readdirSync(OUTD).filter(f => /^bamen-kazoe-part-\d+\.json$/.test(f)).sort();
  const all = []; parts.forEach(f => JSON.parse(fs.readFileSync(path.join(OUTD, f), 'utf8')).rows.forEach(x => all.push(x)));
  all.sort((x, y) => x.n - y.n);
  const seen = new Set(); const rowsU = all.filter(x => { if (seen.has(x.n)) return false; seen.add(x.n); return true; });
  const tot = rowsU.length, att = rowsU.filter(x => x.v === 'attack'), atk = att.length;
  const pc = n => (100 * n / tot).toFixed(1) + '%';
  const cnt = (xs, f) => { const o = {}; xs.forEach(x => { const k = f(x); o[k] = (o[k] || 0) + 1; }); return o; };
  const sortK = o => Object.keys(o).sort((x, y) => o[y] - o[x]);
  const by = cnt(rowsU, x => x.sc);
  const why = cnt(rowsU.filter(x => x.sc === 'none'), x => (x.v === 'attack' ? '攻め・' : '守り・') + x.why);
  const subE = cnt(rowsU.filter(x => x.sc === 'エ'), x => x.why);
  const big = att.filter(x => x.big).length, ikk = att.filter(x => x.sh >= 0 && x.sh <= 1).length, bigIkk = att.filter(x => x.big && x.sh >= 0 && x.sh <= 1).length;
  const kaWs = cnt(att.filter(x => x.big), x => x.ws || '通常（場面なし）');
  const kaCut = cnt(att.filter(x => x.big && !x.ws && !x.ws), x => x.ck || '切る牌なし');
  const lon = s => { const xs = rowsU.filter(x => x.sc === s); return xs.filter(x => x.lonely).length + '/' + xs.length; };
  const dvD = cnt(att, x => x.dv >= 3 ? '3以上' : String(x.dv));
  const md = [];
  md.push('# 耳打ちの六場面の数え（枠 1813 段 2）', '');
  md.push('- 元：`' + SRC + '`（機械打ち @kobalab/majiang-ai の一万局×4席・実際の配牌とその局のドラ表示牌）の頭から行順に **' + tot + '手**。攻め ' + atk + '手（' + pc(atk) + '）・守り ' + (tot - atk) + '手（' + pc(tot - atk) + '）。');
  md.push('- 判定：今の本体 `koushu-handan.html` を headless Edge で動かし analyze() → judgeDecide()（既定の重み＝revoteVerdict）。席・場風は渡さない（v1471 で席は判定から外れている）。');
  md.push('- 回し方：`node w1813-mimi/bamen-kazoe.js count <頭> <数>` を区切って回し（' + parts.length + '区切り）、`report` で束ねた。');
  md.push('- 優先順：攻め＝カ（doraValue>=3）→ 国士・役満・書いた文の場面（none）→ ア/イ/ウ（通常の道の切る牌の種類）。守り＝九種九牌・悪い配牌（none）→ エ（字牌を持つ）→ オ（字牌なし・浮いた二〜八）。', '');
  md.push('| 場面 | 手数 | 全体比 | 攻め／守りの中の比 |', '|---|---:|---:|---:|');
  [['ア', '攻め・風を先に切る'], ['イ', '攻め・端（一九）を切る'], ['ウ', '攻め・浮いた真ん中を切る'], ['エ', '守り・字牌を残す'], ['オ', '守り・真ん中を先に'], ['カ', '攻め・手がとても良い（doraValue>=3）']].forEach(p => {
    const n = by[p[0]] || 0, side = /^守/.test(p[1]) ? tot - atk : atk;
    md.push('| ' + p[0] + ' ' + p[1] + ' | ' + n + ' | ' + pc(n) + ' | ' + (100 * n / side).toFixed(1) + '% |');
  });
  const six = tot - (by.none || 0);
  md.push('| 六場面の計 | ' + six + ' | ' + pc(six) + ' | |');
  md.push('| **none（今の助言のまま）** | ' + (by.none || 0) + ' | ' + pc(by.none || 0) + ' | |', '');
  md.push('## none の内訳', '', '| 訳 | 手数 | 全体比 |', '|---|---:|---:|');
  sortK(why).forEach(k => md.push('| ' + k + ' | ' + why[k] + ' | ' + pc(why[k]) + ' |'));
  md.push('', '書いた文の場面＝`parts/koushu-handan/40-advice-text.js.part:2470` advWScene の返す名：pinfu＝平和／chanta＝チャンタ／ipeko＝一盃口／tanyao＝タンヤオ／yakuhai1・yakuhai2・shosangen＝役牌の対子／some＝染め／nashi＝役なし／chiitoi＝七対子／toitoi＝対々／ikk＝一向聴／neko＝猫牌4枚以上／tsuiso・chinroto・ryuiso など＝役満の形の数え。', '');
  md.push('## 重なり・控え', '');
  md.push('- エの内訳：' + sortK(subE).map(k => k + ' ' + subE[k]).join('／') + '。字牌を持つ守りの手は、今は cutkeep の一文「まず{cut}を捨てて、{keep}は残す」（40-advice-text.js.part:2560）で切る牌（浮いた二〜八）と残す字牌を一度に言う。エとオは今の文の上では同じ一文なので、字牌があればエを先に取った。');
  md.push('- 切る牌が本当に浮いている（一枚きり・同色±2に牌なし）：ウ ' + lon('ウ') + '／イ ' + lon('イ') + '（ア・カは字牌・場面による）。');
  md.push('- 攻めの doraValue の分布：' + sortK(dvD).map(k => k + '→' + dvD[k]).join('／') + '（doraValue＝ドラ（孤立1枚は0.5）＋赤＋三元牌の対子・60-core-analyze.js.part:429）。');
  md.push('- **カ（攻め・doraValue>=3）：' + big + '手＝全体の ' + pc(big) + '・攻めの ' + (100 * big / atk).toFixed(1) + '%**。攻めで向聴0〜1（一向聴の場面）：' + ikk + '手。両方：' + bigIkk + '手。');
  md.push('- カ＝doraValue>=3 は今の adviceFor の `big: (a.doraValue >= 3)`（40-advice-text.js.part:2617）と同じ線。大物手の一言 advBigLine（40-advice-text.js.part:1165）が既に頭に付く手と ' + big + '/' + big + ' で一致（定義が同じ）。');
  md.push('- カの手が今どの道に居るか（advWScene）：' + sortK(kaWs).map(k => k + ' ' + kaWs[k]).join('／'));
  md.push('- カのうち通常の道（場面なし）の切る牌の種類：' + sortK(kaCut).map(k => k + ' ' + kaCut[k]).join('／') + '（カを先に取らなければア〜ウに入っていた手）。', '');
  const reps = {};
  SCENE_ORDER.forEach(s => { const x = rowsU.find(y => y.sc === s && y.lonely !== false) || rowsU.find(y => y.sc === s); if (x) reps[s] = { n: x.n, tiles: x.tiles, ind: x.ind, cut: x.cut, tile: x.tile, keep: x.keep, side: x.v === 'attack' ? 'a' : 'd', sh: x.sh, dv: x.dv, ws: x.ws || '', why: x.why }; });
  md.push('## 代表の手（段 4・各場面で記録の行順に最初の手。切る牌が数牌なら本当に浮いている手を先に採る）', '', '| 場面 | 行 | 配牌 | ドラ表示牌 | 側 | 向聴 | 打点 | 切る牌 | 残す字牌 | 書いた文の場面 |', '|---|---:|---|---|---|---:|---:|---|---|---|');
  SCENE_ORDER.forEach(k => { const p = reps[k]; if (p) md.push('| ' + k + ' | ' + p.n + ' | ' + p.tiles + ' | ' + p.ind + ' | ' + p.side + ' | ' + p.sh + ' | ' + p.dv + ' | ' + p.tile + ' | ' + p.keep + ' | ' + p.ws + ' |'); });
  fs.writeFileSync(path.join(OUTD, 'bamen-kazoe.md'), md.join('\n') + '\n', 'utf8');
  fs.writeFileSync(path.join(OUTD, 'bamen-kazoe-reps.json'), JSON.stringify({ src: SRC, total: tot, reps: reps }, null, 1), 'utf8');
  console.log('report ' + tot + '手 ' + JSON.stringify(by));
}

if (MODE === 'text') {
  const sc = args[1];
  const R = JSON.parse(fs.readFileSync(path.join(OUTD, 'bamen-kazoe-reps.json'), 'utf8')).reps;
  const rp = R[sc]; if (!rp) { console.error('代表の手が無い場面：' + sc); process.exit(1); }
  const tones = TONES_OPT ? TONES_OPT.split(',') : null;
  const res = drive(`
    var rp = ${JSON.stringify(rp)}, SEEDS = ${SEEDS}, SC = ${JSON.stringify(sc)};
    var TONES = ${JSON.stringify(tones)} || ADV_TONE_KEYS;
    var dials = [''].concat(Object.keys(ADV_DIALECT));
    res.out = {}; res.variants = {}; res.check = {};
    TONES.forEach(function(tone){ dials.forEach(function(dial){
      var vs = [];
      for(var s = 0; s < SEEDS; s++){
        setHand(rp);
        khFresh(s + 1);
        currentTone = tone; currentDialect = dial;
        khSeed(500000 + s * 97 + rp.n);
        var a = judge();
        var r = null; try { r = adviceFor(a, hand, a.verdict === 'attack'); } catch(e){ r = null; }
        khUnseed();
        if(s === 0){ var c = classify(a); res.check[tone + '|' + (dial || 'std')] = c.sc; }
        vs.push(r ? String(r.text || '') : '');
      }
      var key = tone + '|' + (dial || 'std') + '|' + SC;
      var srt = vs.map(function(t, i){ return { t: t, i: i }; }).sort(function(x, y){ return x.t.length - y.t.length || x.i - y.i; });
      res.out[key] = srt[Math.floor((srt.length - 1) / 2)].t;
      res.variants[key] = vs.filter(function(t, i){ return vs.indexOf(t) === i; }).length;
    }); });`);
  const bad = Object.keys(res.check).filter(k => res.check[k] !== sc);
  if (bad.length) console.error('注意：場面が代表の手と食い違う組 ' + bad.join(' '));
  const suf = tones ? '-' + tones.join('_') : '';
  fs.writeFileSync(path.join(OUTD, 'bamen-text-' + sc + suf + '.json'), JSON.stringify({ scene: sc, rep: rp, seeds: SEEDS, out: res.out, variants: res.variants }), 'utf8');
  console.log('text ' + sc + suf + ' ' + Object.keys(res.out).length + '通り・種で変わる組 ' + Object.values(res.variants).filter(v => v > 1).length + ' ' + res.sec.toFixed(0) + '秒');
}

if (MODE === 'genkou') {
  const R = JSON.parse(fs.readFileSync(path.join(OUTD, 'bamen-kazoe-reps.json'), 'utf8'));
  const files = fs.readdirSync(OUTD).filter(f => /^bamen-text-.+\.json$/.test(f)).sort();
  const out = {}, variants = {}; let seeds = 0;
  files.forEach(f => { const o = JSON.parse(fs.readFileSync(path.join(OUTD, f), 'utf8')); seeds = o.seeds; Object.assign(out, o.out); Object.assign(variants, o.variants); });
  const scenes = {};
  SCENE_ORDER.forEach(k => { const p = R.reps[k]; if (p) scenes[k] = { hand: p.tiles, tile: p.tile, side: p.side, dora: p.ind, keep: p.keep || undefined, src: R.src + ' 行' + p.n, shanten: p.sh, doraValue: p.dv }; });
  const o2 = {}; Object.keys(out).sort().forEach(k => { o2[k] = out[k]; });
  const miss = []; ['butler', 'strategist', 'blunt', 'lady', 'french', 'ichihime', 'sensei'].forEach(t => ['std', 'osaka', 'kyoto', 'hakata', 'miyazaki', 'aomori', 'okinawa', 'bushi', 'yoji'].forEach(d => Object.keys(scenes).forEach(s => { if (o2[t + '|' + d + '|' + s] === undefined) miss.push(t + '|' + d + '|' + s); })));
  fs.writeFileSync(path.join(OUTD, 'genkou-bamen.json'), JSON.stringify({
    scenes: scenes, out: o2,
    note: 'out＝今の本体（koushu-handan.html）の adviceFor が代表の手に出す字（画面の scene-line の字・声と同じ並び）。鍵＝人格|方言（std＝標準）|場面。種を' + seeds + '通り替え（覚えは毎回初期化・語り口 normal）、長さの中央の文。variants＝種で出た異なる文の数。',
    variants: variants, missing: miss
  }, null, 1), 'utf8');
  console.log('genkou ' + Object.keys(o2).length + '通り・欠け ' + miss.length);
}
