#!/usr/bin/env node
/* yomi.js — 紙 1943：よく出る手の耳打ち（w1868-mimi3/kaeri/ の九枚）と幼児の続き（w1840-mimi2/kaeri/yoji.tsv）の声に渡す読みを、声を作る前に全部カタカナで決める。
   元は w1870-yomi/yomi.js の写し。替えた所：読む表（SRC）・置き場（w1943-yomi）・voice/ は git の木（sparse で手元に無い）から数える・
   紙 1870 の台本の名（w1870-yomi/daihon.txt＝声が在るか作る所）も「在る」に数えて使い回す・紙 1870 の決め（w1870-yomi/kime.tsv）も読む（この置き場の kime.tsv が先）・
   紙 1932・1939 で関門に外れた形を台本を作る時に避ける（下の kiken）・紙 1924・1939 の台本（voice-plan/w1924-*.txt・dial.txt）と名が重ならないかを見る。
   ---- 元（紙 1870）の説明 ----
   ＊切り方：本体の advWSegs（parts/koushu-handan/40-advice-text.js.part:2438）と同じ。tmpl を {cut}／{keep} の所で割り、字の片は advy-<advHash(片)>、
     句読点だけの片は声なし、牌は今の牌の声 advt-<符号>（作らない）。牌の無い行は tmpl 一つが一片。割るのは voice-advice-mimi.js の segs() をそのまま使う。
   ＊同じ字は一本にまとめる。voice/advy/<名>.m4a が在る名は使い回す（新しく作らない）。
   ＊読み：書いた者の kana の欄を同じ所で割った片を say()（voice-advice-persona.js）に通し、SudachiPy（kire.py・w1853-mimi/yomu.py と同じ辞書）で切る。
       かなの語は書いた者のかなをそのままカタカナに、漢字の残る語だけ別の道具の読みを使う。助詞の は・へ・を は ワ・エ・オ（声の道具はカタカナのハを「ハ」と鳴らす）。
       牌の後ろの片は頭に「これ」を付けて切り、その語を落とす（「［北］は…」の は を助詞と取らせるため）。句読点は 、。！？ だけ残し、ほかは落とす（…は 、）。
   ＊三つの読み：書いた者の読み（say() の字）・別の道具の読み（片の「字」を SudachiPy で読んだ物）・決めた読み。canon()（tools/voice-yomi-gate.js）で比べて違う片を chigai.tsv に。
     下請け二本が別々に選んだ物と、割れた所を意味から決めた物を kime.tsv（名<TAB>決めた読み<TAB>訳）に置くと、決めた読みはそれで上書きする。
   ＊紙 1853 の読み違い 111 本（w1853-mimi/wake.tsv の「読み違い」の訳「字→読み」）の語が出る片を全部拾い、決めた読みに直した読みが入っているかを見る（naoshi.tsv）。
   使い方
     node w1870-yomi/yomi.js --sudachi <置き場> [--dial std,osaka,…] [--write]   … 数を出す（--write で w1870-yomi/ に書く）
     node w1870-yomi/yomi.js --sudachi <置き場> --check                            … 書いた物が今の表と同じで、漢字 0・決まっていない違い 0・直しの抜け 0 なら終了 0
     幼児（紙 1856）を足す時は --dial に yoji を足して --write（台本は同じ形で名が増えるだけ）。 */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const M = require(path.join(ROOT, 'voice-advice-mimi.js'));
const P = require(path.join(ROOT, 'voice-advice-persona.js'));
const T0 = Date.now();
const { canon, judge, loadFixes } = require(path.join(ROOT, 'tools', 'voice-yomi-gate.js'));
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
/* 読む表：紙 1868 の返り九枚（m3）と紙 1840 の幼児の返り（m2）。行の印の頭に m3／m2 を付けて分ける */
const SRC = opt('--src', 'm3:w1868-mimi3/kaeri/std,m3:w1868-mimi3/kaeri/osaka,m3:w1868-mimi3/kaeri/kyoto,m3:w1868-mimi3/kaeri/hakata,m3:w1868-mimi3/kaeri/miyazaki,m3:w1868-mimi3/kaeri/aomori,m3:w1868-mimi3/kaeri/okinawa,m3:w1868-mimi3/kaeri/bushi,m3:w1868-mimi3/kaeri/yoji,m2:w1840-mimi2/kaeri/yoji').split(',').map(x => { const i = x.indexOf(':'); return { tag: x.slice(0, i), f: x.slice(i + 1) }; });
const DIALS = SRC.map(x => x.tag + ':' + path.basename(x.f));
const git = a => cp.execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const SUDACHI = opt('--sudachi', process.env.W1853_SUDACHI || '');
const OUTD = __dirname;
const KANJI = /[\u3400-\u9fff々〆ヶ]/;
const kata = s => s.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
const PART = { 'は': 'ワ', 'へ': 'エ', 'を': 'オ' };

/* 1 行を読む・片に割る */
function rowsOf(f) {
  const L = fs.readFileSync(path.join(ROOT, f + '.tsv'), 'utf8').split(/\r?\n/).filter(Boolean), h = L.shift().split('\t');
  return L.map(l => { const c = l.split('\t'), o = {}; h.forEach((k, i) => { o[k] = c[i]; }); return o; });
}
/* segs() で割れない行（字とかなで牌の前の空白・牌の後ろの数の書き方が違う）だけ：牌のかなが kana の中に一つだけ在れば、そこで割る */
const TK = { 'E': 'トン', 'S': 'ナン', 'W': 'シャー', 'N': 'ペー', 'P': 'ハク', 'F': 'ハツ', 'C': 'チュン' };
function segsLoose(r) {
  const nm = (r.text.match(/［([^］]*)］/) || [])[1]; if (!nm || !/^[東南西北白發中]$/.test(nm)) return null;
  const k = TK[{ '東': 'E', '南': 'S', '西': 'W', '北': 'N', '白': 'P', '發': 'F', '中': 'C' }[nm]];
  const i = r.kana.indexOf(k); if (i < 0 || r.kana.indexOf(k, i + 1) >= 0) return null;
  const parts = r.tmpl.split(/(\{(?:cut|keep)\})/).filter(Boolean); if (parts.length > 3) return null;
  const out = [], kk = [r.kana.slice(0, i), r.kana.slice(i + k.length)]; let half = 0;
  parts.forEach(p => { if (/^\{/.test(p)) { out.push({ t: nm, v: 'advt-x' }); half = 1; return; } out.push({ t: p, v: /[^\s、。！？「」『』（）…・ー,.!?]/.test(p) ? M.advDialVoice(p) : '', say: P.say(kk[half]), half: half ? 'ato' : 'mae' }); });
  return out;
}
const err = [], seg = new Map();   // 名 → { t, says: Map(say → [行]), half, dials:Set, rows:[] }
let nRows = 0, nPieces = 0, nTile = 0;
SRC.forEach(src => rowsOf(src.f).forEach(r => {
  nRows++;
  const id = src.tag + '-' + r.dial + '-' + r.scene + '-' + r.persona + '-' + r.no;
  let s;
  if (/［/.test(r.text)) { s = M.segs(r) || segsLoose(r); if (!s) { err.push(id + ' かなを牌の所で割れない'); return; } }
  else { s = [{ t: r.tmpl, v: /[^\s、。！？「」『』（）…・ー,.!?]/.test(r.tmpl) ? M.advDialVoice(r.tmpl) : '', say: P.say(r.kana), half: 'zen' }]; }
  if (s.map(x => x.t).join('') !== r.text.replace(/［([^］]*)］/, '$1')) { err.push(id + ' つなぎ直すと字に戻らない'); }
  s.forEach(x => {
    if (/^advt-/.test(x.v)) { nTile++; return; }
    if (!x.v) { return; }
    nPieces++;
    let e = seg.get(x.v);
    if (!e) { e = { t: x.t, says: new Map(), half: x.half, dials: new Set(), rows: [] }; seg.set(x.v, e); }
    if (e.t !== x.t) { err.push(x.v + ' 印がぶつかる'); }
    if (!e.says.has(x.say)) { e.says.set(x.say, []); }
    e.says.get(x.say).push(id); e.dials.add(r.dial); e.rows.push(id);
  });
}));
const names = [...seg.keys()].sort();
/* voice/ は sparse で手元に無いので、HEAD の木（git ls-tree）で名を、大きさは git cat-file --batch-check の控え（--sizes <ファイル>：「hash 大きさ」の行）で数える。
   ls-tree -l は 4 万本で 60 秒を越えるので、控えは一万本ずつ分けて作る：git ls-tree -r HEAD voice | awk '{print $3}' | git cat-file --batch-check='%(objectname) %(objectsize)' */
const SIZES = new Map(); if (opt('--sizes')) fs.readFileSync(opt('--sizes'), 'utf8').split(/\r?\n/).forEach(l => { const c = l.split(' '); if (c[1]) SIZES.set(c[0], Number(c[1])); });
const TREE = git(['ls-tree', '-r', 'HEAD', 'voice']).split('\n').filter(Boolean).map(l => { const t = l.indexOf('\t'), m = l.slice(0, t).trim().split(/\s+/); return { p: l.slice(t + 1), h: m[2], b: SIZES.get(m[2]) || 0 }; });
const noSize = TREE.filter(x => !SIZES.has(x.h)).length;
const advyFiles = new Map(); TREE.forEach(x => { const m = /^voice\/advy\/.*?([^/]+)\.m4a$/.exec(x.p); if (m) advyFiles.set(m[1], x.b); });
const daiNames = f => fs.readFileSync(path.join(ROOT, f), 'utf8').split(/\r?\n/).filter(l => l && l[0] !== '#').map(l => l.split('\t')[0].replace(/\.wav\.wav$/, ''));
const plan1870 = new Set(daiNames('w1870-yomi/daihon.txt'));   // 紙 1870 で決めた名（紙 1924・1939 で声を作った／作る所）
const have = n => advyFiles.has(n) || plan1870.has(n) || planNames.has(n);   // 紙 1924・1939 の台本（dial.txt 等）に在る名も二度入れない
const haveWhy = n => advyFiles.has(n) ? '声が在る' : (plan1870.has(n) ? '紙1870の名' : (planNames.has(n) ? '台本に在る' : ''));
/* 紙 1924・1939 の台本（voice-plan/ は sparse で無いので HEAD から読む） */
/* git は一回で（この作業場は git を起こすだけで約 2 秒かかる）：cat-file --batch で HEAD の物を幾つも読む */
const HEADF = (() => { const fl = ['voice-plan/w1924-1.txt', 'voice-plan/w1924-2.txt', 'voice-plan/w1924-3.txt', 'voice-plan/w1924-4.txt', 'voice-plan/dial.txt', 'voice-plan/w1825-add.json']; const buf = cp.execFileSync('git', ['cat-file', '--batch'], { cwd: ROOT, input: fl.map(f => 'HEAD:' + f).join('\n') + '\n', maxBuffer: 256 * 1024 * 1024 }); const o = {}; let p = 0; fl.forEach(f => { const nl = buf.indexOf(10, p), h = buf.slice(p, nl).toString().split(' '); if (h[1] === 'missing') { p = nl + 1; return; } const sz = Number(h[2]); o[f] = buf.slice(nl + 1, nl + 1 + sz).toString('utf8'); p = nl + 1 + sz + 1; }); return o; })();
const planNames = new Set(); ['voice-plan/w1924-1.txt', 'voice-plan/w1924-2.txt', 'voice-plan/w1924-3.txt', 'voice-plan/w1924-4.txt', 'voice-plan/dial.txt'].forEach(f => { try { HEADF[f].split(/\r?\n/).forEach(l => { if (l && l[0] !== '#') planNames.add(l.split('\t')[0].replace(/\.wav\.wav$/, '')); }); } catch (e) { err.push(f + ' が読めない'); } });

/* 2 別の道具で切る（書いた者の読みと字の両方） */
const pre = n => seg.get(n).half === 'ato' ? 'これ' : '';
const input = [];
/* 別の道具の読み（字）は、麻雀の言葉だけ先に読みに替えてから切る（七対子→ナナトイツ・平和→ヘイワ 等、辞書に無い言葉の外れで食い違いを埋めないため）。
   言葉と読みは tools/voice-yomi-gate.js の MJ（読みの関門の表）の頭の読み */
const MJ = (() => { const src = fs.readFileSync(path.join(ROOT, 'tools', 'voice-yomi-gate.js'), 'utf8'), m = /const MJ = (\{[\s\S]*?\n\});/.exec(src); return m ? Function('return ' + m[1])() : {}; })();
const MJK = Object.keys(MJ).sort((a, b) => b.length - a.length);
/* 読みが幾つも在る言葉（混一色＝ホンイツ／ホンイーソー 等）は、書いた者のかなに在る方を取る（どれも関門で通る読み） */
const mjRead = (s, au) => { let o = ''; const ca = canon(kata(au)); for (let i = 0; i < s.length;) { const k = MJK.find(w => s.startsWith(w, i)); if (k) { const alt = MJ[k].split('/'); o += alt.find(a => ca.includes(canon(a))) || alt[0]; i += k.length; } else { o += s[i]; i++; } } return o; };
names.forEach(n => { const e = seg.get(n); [...e.says.keys()].forEach((s, i) => input.push(n + '#a' + i + '\t' + pre(n) + s)); input.push(n + '#b\t' + pre(n) + mjRead(e.t, [...e.says.keys()][0])); });
console.error('kire の前 ' + ((Date.now() - T0) / 1000).toFixed(1) + ' 秒・' + input.length + ' 行');
/* 紙 1943：切れの控え（--kire-cache <ファイル>・リポジトリの外）。字が同じ行は控えから使い、無い行だけ kire.py に回す（--kire-max で一回の行数を区切る。前面の一手 30 秒のため）。
   残りがあれば「kire の残り N 行」と出して終了 3（もう一度回す） */
const KC = opt('--kire-cache'), kc = new Map();
if (KC && fs.existsSync(KC)) fs.readFileSync(KC, 'utf8').split(/\r?\n/).forEach(l => { const i = l.indexOf('\t'); if (i > 0) kc.set(l.slice(0, i), l.slice(i + 1)); });
const need = [...new Set(input.map(l => l.slice(l.indexOf('\t') + 1)).filter(x => !kc.has(x)))];
const KMAX = Number(opt('--kire-max', '0')) || need.length, todoK = need.slice(0, KMAX);
if (todoK.length) {
  const py = cp.spawnSync(process.env.W1853_PYTHON || 'python', ['-I', path.join(__dirname, 'kire.py')].concat(SUDACHI ? [SUDACHI] : []), { input: todoK.map((x, i) => i + '\t' + x).join('\n') + '\n', encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
  if (py.status !== 0) { console.error('kire.py が通らない：' + String(py.stderr).slice(0, 600)); process.exit(2); }
  const add = []; String(py.stdout).split(/\r?\n/).forEach(l => { if (!l) return; const i = l.indexOf('\t'), x = todoK[Number(l.slice(0, i))]; kc.set(x, l.slice(i + 1)); add.push(x + '\t' + l.slice(i + 1)); });
  if (KC) fs.appendFileSync(KC, add.join('\n') + '\n');
}
if (need.length > todoK.length) { console.log('kire の残り ' + (need.length - todoK.length) + ' 行（もう一度回す）'); process.exit(3); }
console.error('kire の後 ' + ((Date.now() - T0) / 1000).toFixed(1) + ' 秒');
const toks = new Map(); input.forEach(l => { const i = l.indexOf('\t'); toks.set(l.slice(0, i), JSON.parse(kc.get(l.slice(i + 1)))); });

/* 語の並び → カタカナの読み。kanaFirst：かなの語は字のままカタカナに（書いた者の読み）。漢字の語は別の道具の読み */
function yomiOf(tk, hasPre, force) {
  let t = tk.slice(); if (hasPre && t.length && t[0][0] === 'これ') { t = t.slice(1); }
  else if (hasPre && t.length && t[0][0].startsWith('これ')) { t = [[t[0][0].slice(2), kata(t[0][0].slice(2)), t[0][2], t[0][3]]].concat(t.slice(1)); }
  const out = [], kire = [], left = [], nk = [];
  /* 牌の後ろの片の頭の は・へ・を は助詞（［北］は…）。別の道具が「はさ」「はく」と後ろの語に付けて切った時も、頭の一字を助詞に切り出す */
  if (force && hasPre && t.length && PART[t[0][0].charAt(0)] && !(t[0][2] === '助詞' && PART[t[0][0]])) { const h = t[0][0]; t = [[h.charAt(0), PART[h.charAt(0)], '助詞', '係助詞']].concat(h.length > 1 ? [[h.slice(1), kata(h.slice(1)), 'かな', '']] : [], t.slice(1)); }
  t.forEach(([s, r, p0], ti) => {
    const q0 = t[ti - 1];
    /* 紙 1943 kiken：助詞の に の後ろの語が ツ で始まる所（紙 1932・1939 で「ニッ」と詰まった）は、間に 、 を置いて切れ目を声の道具に見せる（canon() は 、 を落とすので関門の比べは同じ） */
    if (q0 && q0[2] === '助詞' && q0[0] === 'に' && /^[つツ]/.test(s) && !(p0 === '補助記号' || p0 === '空白')) { out.push('、'); nk.push('ニ、ツ'); }
    if (p0 === '補助記号' || p0 === '空白') {
      if (/[ぁ-ゖァ-ヺー]/.test(s)) { out.push(kata(s)); kire.push(s + '/' + kata(s)); return; }   // 一字だけ切られた小さいかな・ー
      const q = s.replace(/[^、。！？…]/g, '').replace(/…+/g, '、'); out.push(q); kire.push(s + '/' + q); return;
    }
    let y;
    if (KANJI.test(s)) { y = r && !KANJI.test(r) ? r : ''; if (!y) { left.push(s); y = s; } }
    else if (p0 === '助詞' && PART[s]) { y = PART[s]; }
    else if (p0 === '助詞' && s.length > 1 && /[はへ]$/.test(s)) { y = kata(s.slice(0, -1)) + PART[s.slice(-1)]; }   // ては・では・には・とは・へは 等
    else if (s === 'へ') { y = 'エ'; nk.push('ヘ→エ'); }   // 紙 1943 kiken：一字だけの へ は別の道具が助詞と見なくても助詞（紙 1932 の「〜ヘニャ」）
    else if (p0 === 'かな' && /[ぁ-ゖ]/.test(s)) { y = kata(s); }
    else { y = kata(s); }
    out.push(y); kire.push(s + '/' + y);
  });
  return { y: out.join('').replace(/、+/g, '、').replace(/^、/, '').replace(/、([。！？])/g, '$1'), kire: kire.join('|'), left, nk };
}

/* 紙 1943 kiken：紙 1932・1939（と 00:11 の走りの yomi-gate.tsv）で関門に外れた形を、台本を作る時に避ける。
   替える物（canon() で前と後が同じ＝関門の比べは変わらない物だけ）：
     シー→シイ（ハズシー・オシシー・オトシー 等の シー が英字の C と読まれた）
     助詞の に＋ツ は yomiOf で ニ、ツ にした（ニツイタ・ニツカウ が「ニッ」）・一字の へ は エ（〜ヘニャ）
   替えずに印だけ付ける物（声の道具の辞書の切れ方は手元で試せないので、字を替えると別の読み違いを作るおそれがある）：kiken.tsv に並べ、声の後の突き合わせで先に見る
     小書き：前の二字・三字が紙 1932 で外れた語（ウニ・カニ・マヒ 等）と同じ所の ャュョ／ヘ：語の頭の ヘ が ノ・ワ・ガ・オ・ニ・、 の後ろ（ヘイ→エイ・ノヘジ→ノエジ）／
     ツ：ノツク・バツク・ラツク・テイシュツ／オトトシ（落とし の読み違い）／決め（kime.tsv）の読みに残る ニツ */
const SMALL_STEM = ['ウニ', 'カニ', 'ダニ', 'クニ', 'ヤニ', 'ワニ', 'タニ', 'マヒ', 'ウキ', 'ンキ', 'ヒキ', 'ビキ', 'タキ', 'イキ', 'ツキ', 'カギ', 'シギ', 'オビ', 'オチ', 'オシ', 'トチ', 'ッチ', 'ンシ', 'ッシ', 'ギヨ', 'キヨ', 'シユ', 'チヨ', 'リヨ'];
const hw = s => s.replace(/ハ/g, 'ワ').replace(/ヘ/g, 'エ');
function kiken(D, A0, kimeY) {
  const fix = [], flag = []; let y = D;
  if (/シー/.test(y)) { y = y.replace(/シー/g, 'シイ'); fix.push('シー→シイ'); }
  if (/ヘニャ/.test(y)) { y = y.replace(/ヘニャ/g, 'エニャ'); fix.push('ヘニャ→エニャ'); }   // 助詞の へ＋にゃ（別の道具が「へにゃ」を一語に切った・紙 1932 と同じ直し）
  if (!kimeY) A0.nk.forEach(x => fix.push(x));
  else {   // 決め（kime.tsv）の読みにも、書いた者の読みで ニ、ツ にした所と同じ前後が在れば同じに切る
    (A0.y.match(/[ァ-ヺー]{2}ニ、ツ[ァ-ヺー]/g) || []).forEach(m => { const b = m.replace('ニ、ツ', 'ニツ'); if (y.includes(b)) { y = y.split(b).join(m); fix.push('ニ、ツ'); } });
    if (/ニツ(?!イテ)/.test(y)) { y = y.replace(/ニツ(?!イテ)/g, 'ニ、ツ'); fix.push('ニ、ツ（決めの読み）'); }   // 紙 1943 の決めの読みに残った 12 片は、窓が見て全部 助詞の に＋ツ（ミタイニツイデ・タルニツケテ 等）
  }
  for (let i = 0; i < y.length; i++) if (/[ャュョ]/.test(y[i])) { const st = SMALL_STEM.find(w => y.slice(i - w.length, i) === w || (w.length === 2 && y.slice(i - 2, i) === w)); if (st) flag.push('小書きの前：' + y.slice(Math.max(0, i - 3), i + 2)); }
  (y.match(/(^|[ノワガオニ、])ヘ./g) || []).forEach(m => flag.push('ヘ：' + m));
  (y.match(/[ノバラ]ツク|テイシュツ/g) || []).forEach(m => flag.push('ツ：' + m));
  if (/オトトシ/.test(y)) flag.push('オトトシ');
  if (hw(canon(y)) !== hw(canon(D))) flag.push('替えで関門の比べが変わった');
  return { y, fix, flag };
}

/* 3 決め（kime.tsv）と紙 1853 の直し */
const kime = new Map(), KIME = path.join(OUTD, 'kime.tsv');
/* 紙 1870 の決めを先に読み、この置き場の決めで上書きする（名が同じ片だけに効く） */
[path.join(ROOT, 'w1870-yomi', 'kime.tsv'), KIME].filter(f => fs.existsSync(f)).forEach(F => fs.readFileSync(F, 'utf8').split(/\r?\n/).forEach(l => { if (!l || l[0] === '#' || /^名\t/.test(l)) return; const c = l.split('\t'); kime.set(c[0], { y: c[1], why: c[2] || '' }); }));
const fixes = [];   // [字, 読み, 元の名]
fs.readFileSync(path.join(ROOT, 'w1853-mimi', 'wake.tsv'), 'utf8').split(/\r?\n/).forEach(l => {
  const c = l.split('\t'); if (c[1] !== '読み違い') return;
  (c[5] || '').replace(/（.*$/, '').split(/[・、]/).forEach(p => { const m = /^(.+?)→(.+)$/.exec(p.trim()); if (m) fixes.push([m[1].trim(), m[2].trim(), c[0]]); });
});

const GFIX = loadFixes(path.join(ROOT, 'voice-yomi-fix.json'));
console.error('kire まで ' + ((Date.now() - T0) / 1000).toFixed(1) + ' 秒');
const res = [];
names.forEach(n => {
  const e = seg.get(n), says = [...e.says.keys()];
  const A = says.map((s, i) => yomiOf(toks.get(n + '#a' + i), !!pre(n), true));
  const B = yomiOf(toks.get(n + '#b'), !!pre(n));
  const k = kime.get(n);
  const D0 = k ? k.y : A[0].y;
  const kk = kiken(D0, A[0], !!k), D = kk.y;
  const ca = A.map(a => canon(a.y)), cb = canon(B.y), cd = canon(D);
  const why = [];
  if (says.length > 1 && new Set(ca).size > 1) why.push('同じ字に書いた者の読みが ' + says.length + ' つ');
  if (ca[0] !== cb) why.push('書いた者と別の道具が違う');
  if (k && cd !== ca[0]) why.push('決めで書いた者の読みを替えた');
  /* 紙 1943：決めた読みを元の字（漢字まじり）と読みの関門（judge）で比べる。紙 1932 の オトトシー のような、字と合わない読みを声の前に拾う */
  const jg = have(n) ? { ok: true } : judge(e.t, D, GFIX);   // 使い回す片は見ない（4.5ms／本）
  if (!jg.ok) why.push('元の字と関門で違う（' + jg.word + '＝' + jg.show + '）');
  res.push({ n, e, says, A, B, D, k, kk, jg, why, have: have(n), left: k ? [] : A[0].left, kanjiD: KANJI.test(D) });
});

/* 紙 1853 の直しの語が出る片 */
const nao = [];
/* 語として出る所だけ（前か後ろが漢字で熟語の中＝最後・食後・手放し・前後 等は数えない）。直した読みが入っていないのは、決め（kime.tsv）でその片を見て決めてあれば通す */
const alone = (t, ji) => { let i = -1; while ((i = t.indexOf(ji, i + 1)) >= 0) { const p = t[i - 1] || '', q = t[i + ji.length] || ''; if (!((KANJI.test(ji[0]) && KANJI.test(p)) || (KANJI.test(ji[ji.length - 1]) && KANJI.test(q)))) return true; } return false; };
fixes.forEach(([ji, yo, src]) => { const cy = hw(canon(kata(yo))); res.forEach(r => { if (alone(r.e.t, ji)) { const has = hw(canon(r.D)).includes(cy) || hw(r.D).includes(hw(kata(yo))); /* canon() は前の拍と同じ母音を落とす（ワアト→ワト）ので、そのままの形でも見る */ nao.push({ ji, yo, src, n: r.n, t: r.e.t, D: r.D, ok: has || !!r.k, why: has ? 'はい' : (r.k ? '決めで見た（' + r.k.why + '）' : 'いいえ') }); } }); });

/* 4 数と大きさ（紙 1943：食い違い・直しの抜け・危ない形は新しく作る片だけで見る。在る片は声が在るか紙 1870 で決めて作る所なので使い回す） */
const fresh = res.filter(r => !r.have);
const freshSet = new Set(fresh.map(r => r.n));
const ch = fresh.reduce((a, r) => a + r.e.t.length, 0);
const est = fresh.length * 5057 + 374 * ch;
/* 実の一本：今の耳打ちの声（voice-plan/w1825-add.json の名・短い片）の平均。advy 全部（方言の声の長い文も入る）の平均も並べる */
let advyN = 0, advyB = 0; Object.keys(JSON.parse(HEADF['voice-plan/w1825-add.json'])).forEach(n => { if (advyFiles.has(n)) { advyN++; advyB += advyFiles.get(n); } });
let allN = 0, allB = 0; advyFiles.forEach(b => { allN++; allB += b; });
const all = TREE.reduce((a, x) => a + x.b, 0);
const MB = b => (b / 1048576).toFixed(1);
const chigai = fresh.filter(r => r.why.length);
const undecided = chigai.filter(r => !r.k);
const kanjiLeft = fresh.filter(r => r.kanjiD);
const naoF = nao.filter(x => freshSet.has(x.n));
const naoBad = naoF.filter(x => !x.ok);
const dupPlan = fresh.filter(r => planNames.has(r.n));
const reuseHave = res.filter(r => advyFiles.has(r.n)).length, reuse1870 = res.filter(r => !advyFiles.has(r.n) && plan1870.has(r.n)).length, reusePlan = res.filter(r => !advyFiles.has(r.n) && !plan1870.has(r.n) && planNames.has(r.n));
const kkFix = fresh.filter(r => r.kk.fix.length), kkFlag = fresh.filter(r => r.kk.flag.length);
const cnt = (L, f) => { const m = new Map(); L.forEach(r => f(r).forEach(x => { const k = x.replace(/：.*$/, ''); m.set(k, (m.get(k) || 0) + 1); })); return [...m.entries()].map(([k, v]) => k + ' ' + v).join('・') || '無し'; };
const byDial = new Map(); fresh.forEach(r => [...r.e.dials].forEach(d => byDial.set(d, (byDial.get(d) || 0) + 1)));
const summary = [
  '読んだ表 ' + DIALS.join('・') + '／行 ' + nRows + '／片（字の片の延べ）' + nPieces + '・牌の片 ' + nTile,
  '声の名（同じ字を一本に）' + res.length + ' 本・使い回す ' + (res.length - fresh.length) + ' 本（voice/advy に在る ' + reuseHave + '・紙 1870 で決めた名 ' + reuse1870 + '・紙 1924・1939 の台本に在る名 ' + reusePlan.length + (reusePlan.length ? '＝' + reusePlan.map(r => r.n).join(',') : '') + '）・新しく作る ' + fresh.length + ' 本・' + ch + ' 字',
  '新しく作る本数の方言ごと（二つ以上で使う片は両方に数える）：' + [...byDial.entries()].map(([d, v]) => d + ' ' + v).join('・'),
  '見込み：式（一本 5,057＋374×字数）' + MB(est) + 'MB／今の耳打ちの声 ' + advyN + ' 本の実の平均 ' + (advyN ? (advyB / advyN / 1024).toFixed(1) : '?') + 'KB で ' + MB(advyN ? fresh.length * advyB / advyN : 0) + 'MB／advy 全部 ' + allN + ' 本の平均 ' + (allB / allN / 1024).toFixed(1) + 'KB で ' + MB(fresh.length * allB / allN) + 'MB',
  '今の voice/ の全部（HEAD の木）' + MB(all) + 'MB → 足すと ' + MB(all + est) + 'MB（式）・' + MB(all + (advyN ? fresh.length * advyB / advyN : 0)) + 'MB（耳打ちの実の平均）・' + MB(all + fresh.length * allB / allN) + 'MB（advy 全部の平均・多い方）／上限 1,024MB',
  '決めた読みに漢字が残る片 ' + kanjiLeft.length + '／三つの読みが食い違う片 ' + chigai.length + '（決めた ' + (chigai.length - undecided.length) + '・まだ ' + undecided.length + '）',
  '紙 1853 の直しの語 ' + new Set(fixes.map(f => f[0])).size + ' 語（' + fixes.length + ' 組）が出る新しい片 ' + naoF.length + '・直した読みでない ' + naoBad.length,
  '紙 1924・1939 の台本（voice-plan/w1924-1〜4.txt・dial.txt の ' + planNames.size + ' 名）と重なる新しい名 ' + dupPlan.length + '／台本の中で同じ名 ' + (fresh.length - freshSet.size),
  '危ない形を台本で替えた片 ' + kkFix.length + '（' + cnt(kkFix, r => r.kk.fix) + '）・印だけの片 ' + kkFlag.length + '（' + cnt(kkFlag, r => r.kk.flag) + '）',
  '割りの食い違い ' + err.length + '／大きさの控えに無い声 ' + noSize + ' 本'
];
summary.forEach(s => console.log(s)); err.slice(0, 20).forEach(e => console.log('  ' + e));
kanjiLeft.slice(0, 20).forEach(r => console.log('  漢字が残る：' + r.n + '　' + r.D));
naoBad.slice(0, 40).forEach(x => console.log('  直しの抜け：' + x.n + '　' + x.ji + '→' + x.yo + '　' + x.t + '　' + x.D));
dupPlan.slice(0, 20).forEach(r => console.log('  台本と重なる：' + r.n));

const files = {};
files['daihon.txt'] = '# 紙 1943：よく出る手の耳打ち（紙 1868 の九枚）と幼児の続き（紙 1840）の新しい声の台本。yomi.js --write が作る。手で書き換えない（直しは kime.tsv）。名.wav.wav<TAB>読み（全部カタカナ）\n' + fresh.map(r => r.n + '.wav.wav\t' + r.D).join('\n') + '\n';
files['kata.tsv'] = '名\t在る\t方言\t行の数\t字\t書いた者の読み\t別の道具の読み\t決めた読み\t別の道具の切れ\n' + res.map(r => [r.n, r.have ? '在る（' + haveWhy(r.n) + '）' : '新', [...r.e.dials].join(','), r.e.rows.length, r.e.t, r.says.join('／'), r.B.y, r.D, r.A[0].kire].join('\t')).join('\n') + '\n';
files['chigai.tsv'] = '名\t字\t書いた者の読み（say）\t書いた者の読み（カタカナ）\t別の道具の読み\t決めた読み\t食い違い\t訳\t使う行（頭の三つ）\n' + chigai.map(r => [r.n, r.e.t, r.says.join('／'), r.A.map(a => a.y).join('／'), r.B.y, r.D, r.why.join('・'), r.k ? r.k.why : 'まだ', r.e.rows.slice(0, 3).join(',')].join('\t')).join('\n') + '\n';
files['naoshi.tsv'] = '字\t直した読み\t紙 1853 の名\t続きの片の名\t片の字\t決めた読み\t入っているか\n' + naoF.map(x => [x.ji, x.yo, x.src, x.n, x.t, x.D, x.why].join('\t')).join('\n') + '\n';
files['kiken.tsv'] = '名\t字\t決めた読み（台本）\t替えた所\t印（声の後の突き合わせで先に見る）\n' + fresh.filter(r => r.kk.fix.length || r.kk.flag.length).map(r => [r.n, r.e.t, r.D, r.kk.fix.join('・'), r.kk.flag.join('・')].join('\t')).join('\n') + '\n';
files['kazu.md'] = '# 紙 1943 の数（yomi.js が書く）\n\n' + summary.map(s => '- ' + s).join('\n') + '\n';
if (argv.includes('--write')) { Object.keys(files).forEach(f => fs.writeFileSync(path.join(OUTD, f), files[f])); console.log('→ w1943-yomi/ ' + Object.keys(files).join('・')); }
if (argv.includes('--check')) {
  const same = Object.keys(files).filter(f => f !== 'kazu.md').every(f => fs.existsSync(path.join(OUTD, f)) && fs.readFileSync(path.join(OUTD, f), 'utf8') === files[f]);
  console.log(same ? '書いた物は今の表と同じ' : '書いた物が今の表と違う');
  process.exit(same && !err.length && !kanjiLeft.length && !undecided.length && !naoBad.length && !dupPlan.length ? 0 : 1);
}
