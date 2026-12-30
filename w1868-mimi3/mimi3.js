#!/usr/bin/env node
/* mimi3.js — よく出る手の耳打ちを一人 10 通りに増やす支度の数え（紙 1868 の 1・2・3 の一覧・5）
   ＊本体（koushu-handan.html・parts/）・声・今の耳打ちの行・w1840-mimi2/ には触らない。書くのはこの置き場（w1868-mimi3/）だけ。
   ＊読む物：w1813-mimi/bamen-kazoe-part-*.json（紙 1813 が今の本体で 3,000 手を判定した記録）・w1825-mimi/tooru.tsv（今の耳打ち）・
            w1840-mimi2/kaeri/*.tsv（続きの返り）・w1840-mimi2/bamen2.json（写しが元と合うかの突き合わせ）・voice/（今の声の大きさ）。
   ＊場面の当て方・30 回の窓・同じ文がもう一度出る割合の数え方は w1840-mimi2/bamen2.js をそのまま写した（新しい判定は作らない）。
     写しが正しいかは、元の bamen2.json の 手数・本数・割合（前と案）と一つ残らず同じになるかで見る（合わなければ止まる）。
   使い方：node w1868-mimi3/mimi3.js           … kazu.md・kazu.json・kaki-kazu.tsv と kaki-kata.md の一覧の節を書く
           node w1868-mimi3/mimi3.js --check   … 書いた物と数え直しが合うか（書かない） */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = __dirname;
const D40 = path.join(ROOT, 'w1840-mimi2');
const CHECK = process.argv.includes('--check');
const K = require(path.join(D40, 'kata.js'));

/* ---- 手を読む（bamen2.js と同じ） ---- */
const D1813 = path.join(ROOT, 'w1813-mimi');
const all = [];
fs.readdirSync(D1813).filter(f => /^bamen-kazoe-part-\d+\.json$/.test(f)).sort()
  .forEach(f => JSON.parse(fs.readFileSync(path.join(D1813, f), 'utf8')).rows.forEach(r => all.push(r)));
all.sort((x, y) => x.n - y.n);
const seen = new Set();
const rows = all.filter(r => { if (seen.has(r.n)) return false; seen.add(r.n); return true; });
const TOT = rows.length;
const Z = { 1: 'E', 2: 'S', 3: 'W', 4: 'N', 5: 'P', 6: 'F', 7: 'C' };
function cnt(t) {
  const c = {}; let buf = [];
  for (const ch of t) {
    if (/[0-9]/.test(ch)) { buf.push(ch); continue; }
    buf.forEach(d => { const k = ch === 'z' ? Z[d] : ch + (d === '0' ? '5' : d); c[k] = (c[k] || 0) + 1; });
    buf = [];
  }
  return c;
}
function feat(r) {
  const c = cnt(r.tiles);
  const hk = Object.keys(c).filter(k => /^[ESWNPFC]$/.test(k));
  return { hk: hk.length, hP: hk.filter(k => c[k] >= 2).length, tm: Object.keys(c).filter(k => /^[mps][19]$/.test(k)).reduce((t, k) => t + c[k], 0), pr: Object.keys(c).filter(k => c[k] >= 2).length, sh: r.sh };
}
const NAMES = { ア: '風を先に切る', イ: '端を切る', ウ: '浮いた真ん中を切る', E1: '字牌を残す：字牌の対子を持つ', E2: '字牌を残す：字牌が一種だけ', E3: '字牌を残す：手が遠い', E4: '字牌を残す：対子が多い', E5: '字牌を残す：端が多い', E6: '字牌を残す：ばらばら三種以上', E7: '字牌を残す：ばらばら二種', オ: '真ん中を先に', カ: '手がとても良い', キ: '平和', ク: '悪い配牌', ケ: '役牌の対子', コ: '染め', サ: '七対子', シ: 'チャンタ', ス: '役なし', セ: '三元牌を切る', ソ: '対々', タ: 'タンヤオ', チ: '九種九牌', ツ: '国士', テ: '小三元', ト: '一向聴', ナ: 'そのほか' };
const SCK = Object.keys(NAMES);
const WS2 = { pinfu: 'キ', yakuhai1: 'ケ', yakuhai2: 'ケ', some: 'コ', chiitoi: 'サ', chanta: 'シ', nashi: 'ス', toitoi: 'ソ', tanyao: 'タ', shosangen: 'テ', ikk: 'ト' };
function subE(r) {
  const x = feat(r);
  if (x.hP >= 1) return 'E1'; if (x.hk === 1) return 'E2'; if (x.sh >= 5) return 'E3'; if (x.pr >= 2) return 'E4'; if (x.tm >= 4) return 'E5'; if (x.hk >= 3) return 'E6';
  return 'E7';
}
function scene(r) {
  if (r.sc === 'エ') return subE(r);
  if (r.sc !== 'none') return r.sc;
  if (r.why === '悪い配牌') return 'ク'; if (r.why === '九種九牌') return 'チ'; if (r.why === '国士の芽') return 'ツ'; if (r.why === '通常・三元牌を切る') return 'セ';
  const m = /^書いた文の場面:(.+)$/.exec(r.why || '');
  if (m && WS2[m[1]]) return WS2[m[1]];
  return 'ナ';
}
rows.forEach(r => { r.s2 = scene(r); });
const by = {}; SCK.forEach(k => { by[k] = 0; }); rows.forEach(r => { by[r.s2]++; });
const W = 30, NW = TOT - W + 1;
const win = {};
SCK.forEach(k => { const a = []; let c = 0; for (let i = 0; i < TOT; i++) { if (rows[i].s2 === k) c++; if (i >= W && rows[i - W].s2 === k) c--; if (i >= W - 1) a.push(c); } a.sort((x, y) => x - y); win[k] = { mean: a.reduce((t, v) => t + v, 0) / a.length, p95: a[Math.floor(0.95 * (a.length - 1))], max: a[a.length - 1] }; });
const NAN = {}; SCK.forEach(k => { NAN[k] = Math.max(2, win[k].p95); });

/* ---- 表を読む ---- */
const readT = f => { const L = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean); const H = L[0].split('\t'); return L.slice(1).map(l => { const c = l.split('\t'); const o = {}; H.forEach((h, i) => { o[h] = c[i]; }); return o; }); };
const tooru = readT(path.join(ROOT, 'w1825-mimi', 'tooru.tsv'));
const KD = path.join(D40, 'kaeri');
const kaeri = []; fs.readdirSync(KD).filter(f => /\.tsv$/.test(f)).sort().forEach(f => readT(path.join(KD, f)).forEach(r => kaeri.push(r)));
/* 本数は bamen2.js と同じ数え：替の行（替が 0 の組は固の行） */
const tally = xs => { const o = {}; xs.forEach(r => { const p = r.dial + '|' + r.persona; o[p] = o[p] || {}; const x = o[p][r.scene] = o[p][r.scene] || { kae: 0, ko: 0 }; if (r.kae === '替') x.kae++; else x.ko++; }); return o; };
const cur = tally(tooru), kae = tally(kaeri);
const PEOPLE = Object.keys(cur).sort();
const nOf = (o, p, s) => { const x = (o[p] || {})[s]; return !x ? 0 : (x.kae || x.ko); };
const curN = (p, s) => nOf(cur, p, s);
const OLD6 = { ア: 1, イ: 1, ウ: 1, オ: 1, カ: 1 };
const isE = s => /^E[1-7]$/.test(s);
/* 今の耳打ちの行のうちその場面に数える分（エの行は E7・bamen2.js の決め） */
const tooruN = (p, s) => (OLD6[s] ? curN(p, s) : s === 'E7' ? curN(p, 'エ') : 0);
const kaeriN = (p, s) => nOf(kae, p, s);
const nanN = (p, s) => (OLD6[s] ? Math.max(NAN[s], curN(p, s)) : s === 'E7' ? Math.max(NAN[s], curN(p, 'エ')) : NAN[s]);

/* ---- 1. 5% 以上の場面 ---- */
const GOAL = 10, LINE = 0.05;
const SEL0 = SCK.filter(k => by[k] / TOT >= LINE).sort((a, b) => by[b] - by[a]);

/* ---- 30 回で同じ文がもう一度出る割合（bamen2.js と同じ乱数・同じ呼ぶ順で、元の数に合うかを先に見る） ---- */
let seed = 1840;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
function repeatRate(seqOf, nf, hide, TR) {
  let utt = 0, rep = 0;
  for (let t = 0; t < TR; t++) for (let w0 = 0; w0 < NW; w0++) {
    const used = {}, recent = {};
    for (let i = w0; i < w0 + W; i++) {
      const s = seqOf(i); if (!s) continue; const N = nf(s); if (!N) continue;
      const rc = recent[s] = recent[s] || [];
      const h = hide === 'all' ? N - 1 : Math.min(hide, N - 1);
      let j;
      if (h === 0) j = Math.floor(rnd() * N);
      else { const ban = rc.slice(-h); do { j = Math.floor(rnd() * N); } while (ban.indexOf(j) >= 0); }
      const u = used[s] = used[s] || {};
      utt++; if (u[j]) rep++; u[j] = 1;
      rc.push(j);
    }
  }
  return { utt: utt, rep: rep, rate: utt ? rep / utt : 0 };
}
const oldSeq = i => { const s = rows[i].s2; return OLD6[s] ? s : (isE(s) ? 'エ' : null); };
const newSeq = i => rows[i].s2;
const HIDES = [0, 1, 'all'];
const runAll = (seq, nf) => { const o = {}; HIDES.forEach(h => { let u = 0, r = 0; PEOPLE.forEach(p => { const x = repeatRate(seq, s => nf(p, s), h, 1); u += x.utt; r += x.rep; }); o[h] = { utt: u, rep: r, rate: r / u }; }); return o; };
const rr40before = runAll(oldSeq, curN);
const rr40after = runAll(newSeq, nanN);
const B2 = JSON.parse(fs.readFileSync(path.join(D40, 'bamen2.json'), 'utf8'));
const miss = [];
if (B2.total !== TOT) miss.push('手数');
SCK.forEach(k => { if (B2.by[k] !== by[k]) miss.push('by ' + k); if (B2.NAN[k] !== NAN[k]) miss.push('NAN ' + k); });
HIDES.forEach(h => { if (B2.rr.before[h].rep !== rr40before[h].rep || B2.rr.before[h].utt !== rr40before[h].utt) miss.push('前 控え' + h); if (B2.rr.after[h].rep !== rr40after[h].rep || B2.rr.after[h].utt !== rr40after[h].utt) miss.push('案 控え' + h); });
if (miss.length) { console.log('写しが bamen2.json と合わない：' + miss.join(' ')); process.exit(2); }

/* ---- 2. 声の大きさ ---- */
const MB = b => b / 1048576;
function voiceNow() { let b = 0, n = 0; (function w(d) { fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) w(p); else { b += fs.statSync(p).size; n++; } }); })(path.join(ROOT, 'voice')); return { n: n, mb: MB(b) }; }
/* 今の耳打ちの声（紙 1825・1,752 本）の実の大きさ：一本あたりの実測 */
function w1825Size() {
  const vp = require(path.join(ROOT, 'tools', 'voice-path.js')).voicePath;
  const j = JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-plan', 'w1825-add.json'), 'utf8'));
  const ks = Array.isArray(j) ? j.map(x => x.name || x.file || x[0]) : Object.keys(j);
  let n = 0, b = 0; ks.forEach(k => { const nm = path.basename(String(k)).replace(/\.(wav\.wav|m4a)$/, '') + '.m4a'; const p = vp(nm); if (p && fs.existsSync(path.isAbsolute(p) ? p : path.join(ROOT, p))) { n++; b += fs.statSync(path.isAbsolute(p) ? p : path.join(ROOT, p)).size; } });
  return { all: ks.length, n: n, kb: n ? b / n / 1024 : 0 };
}
let segN = 0, segC = 0;
tooru.forEach(r => (r.tmpl || '').split(/\{(?:cut|keep)\}/).forEach(p => { if (/[^\s、。！？「」『』（）…・ー]/.test(p)) { segN++; segC += [...p].length; } }));
const segLen = segC / segN, perLineV = 1752 / 1089;
const oneKB = (5057 + 374 * segLen) / 1024;          // 式（w1813-mimi/koe-kazoe.md）
const now = voiceNow(), m25 = w1825Size();
const ZOKU = { lines: B2.newLines, voices: B2.newVoices, mb: B2.addMB };   // 続きの声（紙 1840 の 4,626 行）
const K606 = { n: 606, mbLo: 12.3, mbHi: 16.2 };                       // 声 606 本（koushu-state 枝 nidaime の kekka/w1137-8-koe-ji.md の 6）
const LIMIT = 1024, MARGIN = 20;
function plan(sel) {
  const kz = []; let kaku = 0, tasu = 0, noko = 0;
  PEOPLE.forEach(p => { const [d, t] = p.split('|'); sel.forEach(k => { const a = tooruN(p, k), b = kaeriN(p, k), ima = a + b, n40 = nanN(p, k); const x = { dial: d, persona: t, scene: k, tooru: a, kaeri: b, ima: ima, nan1840: n40, nokori1840: Math.max(0, n40 - ima), me: GOAL, kaku: Math.max(0, GOAL - ima), tasu: Math.max(0, GOAL - Math.max(ima, n40)) }; kz.push(x); kaku += x.kaku; tasu += x.tasu; noko += x.nokori1840; }); });
  const voices = Math.round(tasu * perLineV);
  const addMB = voices * oneKB / 1024, addMB25 = voices * m25.kb / 1024;
  const pack = now.mb + ZOKU.mb + K606.mbHi + addMB;
  return { sel: sel.slice(), kz: kz, kaku: kaku, tasu: tasu, noko: noko, voices: voices, addMB: addMB, addMB25: addMB25, pack: pack, packLo: now.mb + ZOKU.voices * m25.kb / 1024 + K606.mbLo + addMB25, left: LIMIT - pack };
}
let P = plan(SEL0); const dropped = [];
while (P.left < MARGIN && P.sel.length) { const k = P.sel.slice().sort((a, b) => by[a] - by[b])[0]; dropped.push({ k: k, left: P.left }); P = plan(P.sel.filter(x => x !== k)); }
const SEL = P.sel;
/* 21.2KB（紙 1840 が引いた「実測の一本」）で見た時：越えるなら外す順 */
const hi = kb => now.mb + (ZOKU.voices + K606.n + P.voices) * kb / 1024;
const hiOrder = []; { let sel = SEL.slice(); while (sel.length && now.mb + (ZOKU.voices + K606.n + plan(sel).voices) * 21.2 / 1024 > LIMIT - MARGIN) { const k = sel.slice().sort((a, b) => by[a] - by[b])[0]; sel = sel.filter(x => x !== k); hiOrder.push(k + '→' + (now.mb + (ZOKU.voices + K606.n + plan(sel).voices) * 21.2 / 1024).toFixed(0) + 'MB'); } }

/* ---- 5. 足す前と後の割合（控え 全部＝一巡するまで同じ文を出さない。控え 1・無しも並べる） ---- */
const inSel = {}; SEL.forEach(k => { inSel[k] = 1; });
const n10 = (p, s) => (inSel[s] ? Math.max(GOAL, nanN(p, s)) : nanN(p, s));
const rr10 = runAll(newSeq, n10);
const rrScene = {};
SEL.forEach(k => { const one = i => (rows[i].s2 === k ? k : null); rrScene[k] = { b1: repeatRate(one, () => NAN[k], 1, 1).rate, ball: repeatRate(one, () => NAN[k], 'all', 1).rate, a1: repeatRate(one, () => GOAL, 1, 1).rate, aall: repeatRate(one, () => GOAL, 'all', 1).rate }; });

/* ---- 3. 今使っている物の一覧（人ごと・場面ごと：出だし 6 字・たとえ・骨組み） ---- */
const head6 = t => [...String(t || '').replace(/\{(?:cut|keep)\}/g, '□').replace(/^[\s　]+/, '')].slice(0, 6).join('');
const hone = t => { const k = K.kata(t); return k.H.split(' ')[0] + '／' + k.P + '／' + k.E; };
const used = {};
tooru.concat(kaeri).forEach(r => { const s = r.scene === 'エ' ? 'E7' : r.scene; if (!inSel[s] || !r.tmpl) return; const key = r.dial + '|' + r.persona + '|' + s; (used[key] = used[key] || []).push({ h: head6(r.tmpl), t: K.tatoe(r.tmpl), k: hone(r.tmpl) }); });

const res = { total: TOT, line: LINE, goal: GOAL, sel0: SEL0, sel: SEL, dropped: dropped, by: by, people: PEOPLE.length,
  kaku: P.kaku, tasu: P.tasu, nokori1840: P.noko, voices: P.voices, oneKB: oneKB, segLen: segLen, addMB: P.addMB, addMB25: P.addMB25,
  voiceNow: now, w1825: m25, zoku: ZOKU, k606: K606, pack: P.pack, packLo: P.packLo, left: P.left, hi212: hi(21.2), hiOrder: hiOrder,
  rrBefore: rr40after, rrAfter: rr10, rrScene: rrScene };
const r1 = x => Math.round(x * 10) / 10;
if (CHECK) {
  const old = JSON.parse(fs.readFileSync(path.join(OUT, 'kazu.json'), 'utf8'));
  const bad = ['total', 'kaku', 'tasu', 'nokori1840', 'voices'].filter(k => old[k] !== res[k]);
  if (old.sel.join() !== SEL.join()) bad.push('sel');
  HIDES.forEach(h => { if (old.rrBefore[h].rep !== rr40after[h].rep || old.rrAfter[h].rep !== rr10[h].rep) bad.push('rr ' + h); });
  if (r1(old.voiceNow.mb) !== r1(now.mb)) bad.push('今の声 ' + r1(old.voiceNow.mb) + '→' + r1(now.mb) + 'MB（声が増えた・減った）');
  console.log(bad.length ? '合わない：' + bad.join(' ') : 'ok 場面 ' + SEL.length + '・書く ' + P.kaku + ' 行');
  process.exit(bad.length ? 1 : 0);
}

/* ---- 書く ---- */
const f1 = x => (100 * x).toFixed(1) + '%';
const pc = k => (100 * by[k] / TOT).toFixed(1) + '%';
const sumBy = (key, k) => P.kz.filter(x => x.scene === k).reduce((t, x) => t + x[key], 0);
const md = [];
md.push('# よく出る手の耳打ちを一人 10 通りに増やす数え（紙 1868 の 1・2・5）', '');
md.push('- 数え直し：`node w1868-mimi3/mimi3.js`（確かめ `--check`）。場面の当て方・30 回の窓・割合の数え方は `w1840-mimi2/bamen2.js` の写しで、元の `bamen2.json` の手数・本数・割合（前と案の 6 つ）と一つ残らず同じになるのを見てから数えている（合わなければ止まる）。');
md.push('- 本体・声・今の耳打ちの行・`w1840-mimi2/` には触っていない。言葉もまだ書いていない（九つの方言は後の紙）。', '');
md.push('## 1. 選んだ場面（3,000 手の中で 5% 以上）と書く本数', '');
md.push('- 5% 以上の場面：' + SEL0.map(k => k + ' ' + pc(k)).join('・') + '（' + SEL0.length + ' 場面・紙の見込みの十一と同じ）。' + (dropped.length ? '大きさで外した場面：' + dropped.map(d => d.k).join('・') : '大きさで外した場面は無い（2 の余りが 20MB を切らない）。'));
md.push('- 一人の本数：この ' + SEL.length + ' 場面を 10 本に。ほかの場面は紙 1840 の本数のまま（増やさない）。');
md.push('- 「もう書いた本数」＝今の耳打ち（`w1825-mimi/tooru.tsv`・ア と、エ の行は E7 に数える＝紙 1840 の決め）＋続きの返り（`w1840-mimi2/kaeri/*.tsv`）。数え方は bamen2.js と同じ（替の行）。', '');
md.push('| 記号 | 場面 | 割合 | 紙 1840 の本数 | 今書いてある行（63 人の計） | 書く行（10 本に足りない分） | うち紙 1840 の書き残し | うちこの紙で足す分 |', '|---|---|---:|---:|---:|---:|---:|---:|');
SEL.forEach(k => md.push('| ' + k + ' | ' + NAMES[k] + ' | ' + pc(k) + ' | ' + NAN[k] + ' | ' + sumBy('ima', k) + ' | ' + sumBy('kaku', k) + ' | ' + sumBy('nokori1840', k) + ' | ' + sumBy('tasu', k) + ' |'));
md.push('| 計 | | | | ' + P.kz.reduce((t, x) => t + x.ima, 0) + ' | **' + P.kaku + '** | ' + P.noko + ' | **' + P.tasu + '** |', '');
const byDial = {}; P.kz.forEach(x => { byDial[x.dial] = (byDial[x.dial] || 0) + x.kaku; });
md.push('- 方言ごとの書く行：' + Object.keys(byDial).sort().map(d => d + ' ' + byDial[d]).join('／') + '。');
md.push('- 「紙 1840 の書き残し」は、紙 1840 の本数にまだ届いていない分（幼児の先生 sensei の返りがまだ無い分など）。10 本にする行にはこの分も入っているので、紙 1840 の続きとこの紙の書き手で二度書かない（`kaki-kazu.tsv` の `nokori1840` の欄）。');
md.push('- 人ごと・場面ごとの数：`w1868-mimi3/kaki-kazu.tsv`（欄 dial・persona・scene・tooru・kaeri・ima・nan1840・nokori1840・me・kaku・tasu）。', '');
md.push('## 2. 声の大きさ（公開の荷＝声の倉 koushu-voice の Pages・上限 1GB＝1,024MB）', '');
md.push('| 物 | 本数 | 大きさ | 元 |', '|---|---:|---:|---|');
md.push('| 今の声（`voice/` の下の全部・耳打ち 1,752 本を含む） | ' + now.n + ' | ' + now.mb.toFixed(1) + ' MB | 手元で数えた（' + new Date().toISOString().slice(0, 10) + '） |');
md.push('| 続きの声（紙 1840 の新しい行 ' + ZOKU.lines + '） | ' + ZOKU.voices + ' | ' + ZOKU.mb.toFixed(1) + ' MB | `w1840-mimi2/bamen2.json`（式） |');
md.push('| 声 606 本（方言の名の足し） | ' + K606.n + ' | ' + K606.mbHi + ' MB（多い方） | koushu-state 枝 nidaime の `kekka/w1137-8-koe-ji.md` の 6（20.8KB で 12.3MB・一字 579B で 16.2MB） |');
md.push('| この足し（この紙で足す ' + P.tasu + ' 行 × 1.61 本） | ' + P.voices + ' | ' + P.addMB.toFixed(1) + ' MB | 式：一本 5,057＋374×字数（片の平均 ' + segLen.toFixed(1) + ' 字＝' + oneKB.toFixed(1) + 'KB） |');
md.push('| **計** | | **' + P.pack.toFixed(1) + ' MB** | 余り **' + P.left.toFixed(1) + ' MB**（' + (P.left >= MARGIN ? '20MB を切らない・外す場面は無し' : '20MB を切る') + '） |', '');
md.push('- 二つ目の元：今の耳打ちの声 ' + m25.n + ' 本（`voice-plan/w1825-add.json` の名で `voice/` に在る物）の実の一本は ' + m25.kb.toFixed(1) + 'KB。これで続き・この足しを見ると計 ' + P.packLo.toFixed(1) + ' MB（606 本は 12.3MB）。式の方が大きく出るので、式の方で決めた。');
md.push('- ただし紙 1840 が引いた「実測の一本 21.2KB（12-29 枠1132）」を続き・606 本・この足しの全部に掛けると ' + hi(21.2).toFixed(0) + ' MB。' + (hiOrder.length ? 'その時は 5% に近い場面から外す：' + hiOrder.join('／') + '（それでも足りない分は紙 1840 の bamen2.md の 6 の順）。' : '20MB の余りの内。') + ' 耳打ちの声は短い片なので、実の一本は上の ' + m25.kb.toFixed(1) + 'KB に近いと見ている。声を作った後に `node w1868-mimi3/mimi3.js --check` が今の声の大きさの食い違いで止まるので、そこで数え直す。');
md.push('- 牌の声は今の advt- を使う（新しく作らない）。同じ字の片の使い回しは数に入れていない（多めの見込み）。', '');
md.push('## 5. 30 回続けて判定した時に同じ文がもう一度出る割合（63 人の平均・耳打ちの中で）', '');
md.push('- 数え方は bamen2.md の 3 と同じ（63 人 × ' + NW + ' 窓・決まった種の乱数）。「控え 全部」＝その場面で出した文を本数−1 本まで外す（一巡するまで同じ文を出さない）。前＝紙 1840 の案の本数（一人 87 本）。後＝この紙の ' + SEL.length + ' 場面を 10 本に（一人 ' + (SCK.reduce((t, k) => t + (inSel[k] ? GOAL : NAN[k]), 0)) + ' 本）。', '');
md.push('| | 控え無し | 控え 1（今の本体） | **控え 全部** |', '|---|---:|---:|---:|');
md.push('| 前（紙 1840 の案） | ' + f1(rr40after[0].rate) + ' | ' + f1(rr40after[1].rate) + ' | **' + f1(rr40after.all.rate) + '** |');
md.push('| 後（10 本に） | ' + f1(rr10[0].rate) + ' | ' + f1(rr10[1].rate) + ' | **' + f1(rr10.all.rate) + '** |', '');
md.push('- 前の「今の耳打ち（六場面）」は bamen2.md のとおり 控え 全部 ' + f1(rr40before.all.rate) + '（控え 1 ' + f1(rr40before[1].rate) + '）。', '');
md.push('### 場面ごと（その場面だけを見た時・同じ人が 30 回）', '');
md.push('| 記号 | 30 回での平均 | 95 番目 | 最多 | 前 控え 1 | 前 控え 全部 | 後 控え 1 | 後 控え 全部 |', '|---|---:|---:|---:|---:|---:|---:|---:|');
SEL.forEach(k => md.push('| ' + k + ' | ' + win[k].mean.toFixed(2) + ' | ' + win[k].p95 + ' | ' + win[k].max + ' | ' + f1(rrScene[k].b1) + ' | ' + f1(rrScene[k].ball) + ' | ' + f1(rrScene[k].a1) + ' | ' + f1(rrScene[k].aall) + ' |'));
md.push('', '- 控え 全部なら、30 回の中でその場面が 10 回を越えて出ない限り同じ文は戻らない。キ（平和）でも 30 回の最多は ' + win['キ'].max + ' 回。控えを変えるのは本体の一行（紙 1840 の kaki-kata.md の 7）で、組み込みの紙に回したまま。', '');
fs.writeFileSync(path.join(OUT, 'kazu.md'), md.join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(OUT, 'kazu.json'), JSON.stringify(res, null, 1) + '\n', 'utf8');
const KC = ['dial', 'persona', 'scene', 'tooru', 'kaeri', 'ima', 'nan1840', 'nokori1840', 'me', 'kaku', 'tasu'];
fs.writeFileSync(path.join(OUT, 'kaki-kazu.tsv'), [KC.join('\t')].concat(P.kz.map(x => KC.map(c => x[c]).join('\t'))).join('\n') + '\n', 'utf8');

/* kaki-kata.md の「今使っている物」の節だけを書き替える（印の間） */
const KK = path.join(OUT, 'kaki-kata.md');
if (fs.existsSync(KK)) {
  const A = '<!-- ichiran:start（mimi3.js が書く・手で直さない） -->', Bm = '<!-- ichiran:end -->';
  const src = fs.readFileSync(KK, 'utf8'); const i = src.indexOf(A), j = src.indexOf(Bm);
  if (i >= 0 && j > i) {
    const L = [A, ''];
    const dials = [...new Set(PEOPLE.map(p => p.split('|')[0]))];
    dials.forEach(d => {
      L.push('### ' + d, '');
      PEOPLE.filter(p => p.split('|')[0] === d).forEach(p => {
        const t = p.split('|')[1];
        L.push('#### ' + d + '・' + t, '', '| 場面 | 今 | 出だし 6 字 | たとえ | 骨組み（H／P／E） |', '|---|---:|---|---|---|');
        SEL.forEach(k => { const u = used[d + '|' + t + '|' + k] || []; L.push('| ' + k + ' | ' + u.length + ' | ' + (u.map(x => x.h).join('・') || '—') + ' | ' + (u.map(x => x.t).join('・') || '—') + ' | ' + (u.map(x => x.k).join('・') || '—') + ' |'); });
        L.push('');
      });
    });
    L.push(Bm);
    fs.writeFileSync(KK, src.slice(0, i) + L.join('\n') + src.slice(j + Bm.length), 'utf8');
  }
}
console.log('mimi3 場面 ' + SEL.length + '（' + SEL.join('') + '）書く ' + P.kaku + ' 行（足す ' + P.tasu + '・1840 残り ' + P.noko + '）声 ' + P.voices + ' 本 ' + P.addMB.toFixed(1) + 'MB 荷 ' + P.pack.toFixed(1) + 'MB 余り ' + P.left.toFixed(1) + 'MB 割合 前 ' + f1(rr40after.all.rate) + ' 後 ' + f1(rr10.all.rate));
