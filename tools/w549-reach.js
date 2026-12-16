#!/usr/bin/env node
/* 枠 549・550（2026-12-08）：本体が「呼びうる」声の名を、advCompose を全部の組み合わせで実際に回して数え、直下に m4a が無い名を出す。
   tools/w507-enum.js の写しに、①人格を絞る ②標準（std）も数える（w507-enum.js は std の時 ADV_W477[''] を見て鍵が0個になり、何も数えていなかった）
   ③声の名ごとに「本命（name）か予備（fb）か」と、本命が無い時に予備があるか、を足した物。
   使い方（リポジトリ直下で）: node tools/w549-reach.js <方言|std> <人格,人格,…|all> <出し先.json> [--check] [--fresh]（--check：漏れか誤りがあれば終了コード1／--fresh：人格ごとの新しい回しも足す。check.yml の voice-reach は両方）
   ＊一つの方言・数人格で 1〜2分。全部は雲で回す（scratchpad/jobs/w549-reach-all.js）。
   ＊「漏れ」＝本命の名に m4a が無い物（予備があっても、方言の声の代わりに標準の声が鳴る＝漏れ）。予備だけ無い物は数えない。 */
'use strict';
const fs = require('fs');
const X = require('./w507-enumh.js');
const dArg = process.argv[2], dial = dArg === 'std' ? '' : dArg;
const tones = (!process.argv[3] || process.argv[3] === 'all') ? X.ADV_TONE_KEYS : process.argv[3].split(',');
const out = process.argv[4];
/* 枠 784：--par … 人格ごとに子の process で同時に回す（芯の数だけ）。数えは乱数と覚えまで全部回す形になり、回す順で結果が変わらないので、分けても一続きと同じ名になる。
   全部回す形は一つの方言で 9〜14分掛かり、雲の検査の段（15分）を越えたので、芯 4 つで割る。結果の形と --check の出し方は一続きと同じ。 */
if (process.argv.includes('--par') && tones.length > 1) {
  const cp = require('child_process'), os = require('os'), path = require('path'), t1 = Date.now();
  const N = Math.max(1, Math.min(tones.length, os.cpus().length)), q = tones.slice(), res = []; let live = 0, bad = 0;
  const fin = () => {
    const prim2 = new Map(); let runs2 = 0, dfs2 = 0, errs2 = bad, names2 = 0; const miss2 = [];
    res.forEach(j => { runs2 += j.runs; dfs2 += j.dfs || 0; errs2 += j.errs; j.miss.forEach(m => { if (!prim2.has(m.name)) { prim2.set(m.name, 1); miss2.push(m); } }); names2 += j.names; });
    fs.writeFileSync(out, JSON.stringify({ dial: dArg, tones, runs: runs2, errs: errs2, keys: 0, names: names2, missN: miss2.length, miss: miss2, par: N }));
    console.log(dArg, tones.join(','), 'runs', runs2, 'dfs', dfs2, 'errs', errs2, 'names(人格ごとの和)', names2, 'miss', miss2.length, 'par', N, 'sec', Math.round((Date.now() - t1) / 1000));
    if (process.argv.includes('--check')) { miss2.slice(0, 20).forEach(m => console.log('  漏れ ' + m.name + ' ' + m.text.slice(0, 40))); if (miss2.length || errs2) { console.log('FAIL 本体が呼びうるのに声の無い名 ' + miss2.length + '・誤り ' + errs2); process.exitCode = 1; } else { console.log('PASS 本体が呼びうる名は全部に声がある'); } }
  };
  const go = () => {
    if (!q.length) { if (!live) { fin(); } return; }
    const t = q.shift(), o = path.join(os.tmpdir(), 'w549-par-' + process.pid + '-' + t + '.json'); live++;
    cp.execFile(process.execPath, [__filename, dArg, t, o], { timeout: 1500 * 1000, maxBuffer: 1 << 24 }, (err) => {
      live--;
      try { if (err) { throw err; } const j = JSON.parse(fs.readFileSync(o, 'utf8')); j.dfs = 0; res.push(j); fs.unlinkSync(o); } catch (e) { bad++; console.log('子が落ちた：' + t + ' ' + String(e.message).slice(0, 100)); }
      go();
    });
  };
  for (let i = 0; i < N; i++) { go(); }
  return;
}
const tbl = X.ADV_W477[dial || 'std'] || {};
const KEYS = new Set(); for (const t in tbl) for (const k in tbl[t]) KEYS.add(k);
const OMOS = []; for (const k in X.ADV_OMO) for (const s in X.ADV_OMO[k]) OMOS.push(s);
const texts = {}; X.__g.__recDV = (n, t) => { if (!(n in texts)) texts[n] = t; };
const prim = new Map();   // 本命の名 → {fb, tone}
const VE = require('./voice-path.js').voiceExists;   // 枠 586：声は voice/… へ分けた（古い直下も見る）
const have = n => VE('.', n + '.m4a') || VE('.', n + '.wav.wav');   // 色の声（color-…）は .wav.wav で置いてある
let runs = 0, errs = 0, dfsRuns = 0; const t0 = Date.now();
const RND = Object.create(Math), DFS_MAX = 8; X.__g.Math = RND;   // 枠 784：本体の乱数は RND.random（下で選びの並びを返す物に替える）
for (const tone of tones) for (const tm of ['', 'dere', 'tsun']) for (let fl = 0; fl < 4; fl++) for (const at of [true, false]) {
  X.setTone(tone, dial, tm); X.setFlags(fl === 1, fl === 2, fl === 3); const m = tm === 'dere' ? 'd' : tm === 'tsun' ? 't' : 'n';
  const uniq = [...new Set(X.advHeadCands(at, tone, dial, m))];
  const keys = KEYS.size ? [...KEYS] : [null];
  for (const hd of uniq) for (const k of keys) for (const wv of [0, 1]) for (const ov of [0, 1]) for (const big of [false, true]) {
    if (ov && (wv || big)) continue;
    const lines = k ? [[{ ws: k, f: { n: 3, m: 2, turn: 6, yomi: '萬子（マンズ）', lab: '白', lab2: '中', cut: '東', keep: '南' } }]] : [];
    const ctx = { attack: at, vkey: tone, lines, scene: '', omo: ov ? OMOS.slice(0, 3) : null, wordc: [], big, w: !!k, wv: k ? { [k]: wv } : {}, olines: lines, headPick: { [dial + ':' + tone + ':' + m]: hd } };
    for (const pk of (m !== 'n' ? [0, 1, 2] : [null])) {   // 枠 549：終わりの一言（デレ・ツン）は乱数で三つから選ぶので、三つとも回す
      X.__g.__pick = pk;
      /* 枠 784（2026-12-16）：乱数の選びと、本体が覚えている直前の選びを、くじで当てずに全部回す。
         前は一つの場合を一度だけ回し、余談の並び（_advOmoMem）・言い換え（_advWMem）・言葉の選び（_advWordMem）の乱数と、直前の選びの覚え（回す順で変わる）に任せていた。
         そのため回すたびに拾う稀な名が変わり、雲の検査（同じこの台本）が集めた後の声に無い名を毎回別に見つけて落ち続けた（枠 773・784）。
         ＊回す前に覚えを空にする（直前の選びを除く決まりが効かない＝選べる物が一番多い形）。余談の回り（n を 4 で割った余り）は 0〜3 を全部。
         ＊本体の Math.random を、選びの並び（0〜4）を返す物に替え、呼ばれた回数だけ枝を分けて全部の並びを回す（どの長さの候補にも 5 つの値で全部の番が当たる）。 */
      for (const n0 of (ov ? [0, 1, 2, 3] : [0])) {
        const stack = [[]];
        while (stack.length) {
          const seq = stack.pop(), MS = X.mems(); let pos = 0;
          Object.keys(MS.last).forEach(q => { delete MS.last[q]; }); MS.omo.n = n0; MS.omo.last = {}; MS.word.recent = []; Object.keys(MS.w).forEach(q => { delete MS.w[q]; });
          RND.random = () => { const v = pos < seq.length ? (seq[pos] + 0.5) / 5 : 0.1; pos++; return v; };
          const c2 = Object.assign({}, ctx, { wv: k ? { [k]: wv } : {}, headPick: { [dial + ':' + tone + ':' + m]: hd } });
          try { const r = X.advCompose(c2, tone); r.audio.forEach(a => { if (a && a.name && !prim.has(a.name)) prim.set(a.name, { fb: a.fb || '', tone }); }); } catch (e) { errs++; }
          for (let i = seq.length; i < Math.min(pos, DFS_MAX); i++) { for (let b = 1; b < 5; b++) { stack.push(seq.concat(new Array(i - seq.length).fill(0), [b])); } }
          dfsRuns++;
        }
      }
    }
    runs++;
  }
}
/* 2026-12-08 枠 549：--fresh … 人格を一人ずつ新しい process で回した結果も足す（本体は直前の選びを覚えていて、回す順で出る形が変わる。
   全部を一続きで回した雲の検査で、人格ごとに回した数えに無い名が6本出た）。一続き ∪ 人格ごとの新しい回し、の和で数える。 */
if (process.argv.includes('--fresh') && tones.length > 1) {
  const cp = require('child_process'), os = require('os'), path = require('path');
  for (const t of tones) {
    const o = path.join(os.tmpdir(), 'w549-fresh-' + process.pid + '-' + t + '.json');
    cp.execFileSync(process.execPath, [__filename, dArg, t, o], { stdio: 'ignore', timeout: 600000 });
    const j = JSON.parse(fs.readFileSync(o, 'utf8')); errs += j.errs;
    j.miss.forEach(m => { if (!prim.has(m.name)) { prim.set(m.name, { fb: m.fb, tone: m.tone }); texts[m.name] = m.text; } });
    try { fs.unlinkSync(o); } catch (e) { }
  }
}
const miss = [];
for (const [n, v] of prim) if (!have(n)) miss.push({ name: n, fb: v.fb, fbHave: v.fb ? have(v.fb) : false, tone: v.tone, text: texts[n] || '' });
fs.writeFileSync(out, JSON.stringify({ dial: dArg, tones, runs, errs, keys: KEYS.size, names: prim.size, missN: miss.length, miss }));
console.log(dArg, tones.join(','), 'runs', runs, 'dfs', dfsRuns, 'errs', errs, 'names', prim.size, 'miss', miss.length, 'sec', Math.round((Date.now() - t0) / 1000));
if (process.argv.includes('--check')) { miss.slice(0, 20).forEach(m => console.log('  漏れ ' + m.name + ' ' + m.text.slice(0, 40))); if (miss.length || errs) { console.log('FAIL 本体が呼びうるのに声の無い名 ' + miss.length + '・誤り ' + errs); process.exit(1); } console.log('PASS 本体が呼びうる名−声のある名＝0'); }
