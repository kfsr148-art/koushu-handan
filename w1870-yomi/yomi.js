#!/usr/bin/env node
/* yomi.js — 紙 1870：耳打ちの続き（w1840-mimi2/kaeri/ の八枚）の声に渡す読みを、声を作る前に全部カタカナで決める。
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
const { canon } = require(path.join(ROOT, 'tools', 'voice-yomi-gate.js'));
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const DIALS = opt('--dial', 'std,osaka,kyoto,hakata,miyazaki,aomori,okinawa,bushi').split(',');
const SUDACHI = opt('--sudachi', process.env.W1853_SUDACHI || '');
const OUTD = __dirname;
const KANJI = /[\u3400-\u9fff々〆ヶ]/;
const kata = s => s.replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
const PART = { 'は': 'ワ', 'へ': 'エ', 'を': 'オ' };

/* 1 行を読む・片に割る */
function rowsOf(d) {
  const L = fs.readFileSync(path.join(ROOT, 'w1840-mimi2', 'kaeri', d + '.tsv'), 'utf8').split(/\r?\n/).filter(Boolean), h = L.shift().split('\t');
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
DIALS.forEach(d => rowsOf(d).forEach(r => {
  nRows++;
  const id = r.dial + '-' + r.scene + '-' + r.persona + '-' + r.no;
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
const advyFiles = new Map(); (function walk(d) { if (!fs.existsSync(d)) return; fs.readdirSync(d, { withFileTypes: true }).forEach(x => { const p = path.join(d, x.name); if (x.isDirectory()) walk(p); else if (/\.m4a$/.test(x.name)) advyFiles.set(x.name.replace(/\.m4a$/, ''), fs.statSync(p).size); }); })(path.join(ROOT, 'voice', 'advy'));
const have = n => advyFiles.has(n);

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
const py = cp.spawnSync(process.env.W1853_PYTHON || 'python', ['-I', path.join(__dirname, 'kire.py')].concat(SUDACHI ? [SUDACHI] : []), { input: input.join('\n') + '\n', encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
if (py.status !== 0) { console.error('kire.py が通らない：' + String(py.stderr).slice(0, 600)); process.exit(2); }
const toks = new Map(); String(py.stdout).split(/\r?\n/).forEach(l => { if (!l) return; const i = l.indexOf('\t'); toks.set(l.slice(0, i), JSON.parse(l.slice(i + 1))); });

/* 語の並び → カタカナの読み。kanaFirst：かなの語は字のままカタカナに（書いた者の読み）。漢字の語は別の道具の読み */
function yomiOf(tk, hasPre, force) {
  let t = tk.slice(); if (hasPre && t.length && t[0][0] === 'これ') { t = t.slice(1); }
  else if (hasPre && t.length && t[0][0].startsWith('これ')) { t = [[t[0][0].slice(2), kata(t[0][0].slice(2)), t[0][2], t[0][3]]].concat(t.slice(1)); }
  const out = [], kire = [], left = [];
  /* 牌の後ろの片の頭の は・へ・を は助詞（［北］は…）。別の道具が「はさ」「はく」と後ろの語に付けて切った時も、頭の一字を助詞に切り出す */
  if (force && hasPre && t.length && PART[t[0][0].charAt(0)] && !(t[0][2] === '助詞' && PART[t[0][0]])) { const h = t[0][0]; t = [[h.charAt(0), PART[h.charAt(0)], '助詞', '係助詞']].concat(h.length > 1 ? [[h.slice(1), kata(h.slice(1)), 'かな', '']] : [], t.slice(1)); }
  t.forEach(([s, r, p0]) => {
    if (p0 === '補助記号' || p0 === '空白') {
      if (/[ぁ-ゖァ-ヺー]/.test(s)) { out.push(kata(s)); kire.push(s + '/' + kata(s)); return; }   // 一字だけ切られた小さいかな・ー
      const q = s.replace(/[^、。！？…]/g, '').replace(/…+/g, '、'); out.push(q); kire.push(s + '/' + q); return;
    }
    let y;
    if (KANJI.test(s)) { y = r && !KANJI.test(r) ? r : ''; if (!y) { left.push(s); y = s; } }
    else if (p0 === '助詞' && PART[s]) { y = PART[s]; }
    else if (p0 === '助詞' && s.length > 1 && /[はへ]$/.test(s)) { y = kata(s.slice(0, -1)) + PART[s.slice(-1)]; }   // ては・では・には・とは・へは 等
    else if (p0 === 'かな' && /[ぁ-ゖ]/.test(s)) { y = kata(s); }
    else { y = kata(s); }
    out.push(y); kire.push(s + '/' + y);
  });
  return { y: out.join('').replace(/、+/g, '、').replace(/^、/, '').replace(/、([。！？])/g, '$1'), kire: kire.join('|'), left };
}

/* 3 決め（kime.tsv）と紙 1853 の直し */
const kime = new Map(), KIME = path.join(OUTD, 'kime.tsv');
if (fs.existsSync(KIME)) fs.readFileSync(KIME, 'utf8').split(/\r?\n/).forEach(l => { if (!l || l[0] === '#' || /^名\t/.test(l)) return; const c = l.split('\t'); kime.set(c[0], { y: c[1], why: c[2] || '' }); });
const fixes = [];   // [字, 読み, 元の名]
fs.readFileSync(path.join(ROOT, 'w1853-mimi', 'wake.tsv'), 'utf8').split(/\r?\n/).forEach(l => {
  const c = l.split('\t'); if (c[1] !== '読み違い') return;
  (c[5] || '').replace(/（.*$/, '').split(/[・、]/).forEach(p => { const m = /^(.+?)→(.+)$/.exec(p.trim()); if (m) fixes.push([m[1].trim(), m[2].trim(), c[0]]); });
});

const hw = s => s.replace(/ハ/g, 'ワ').replace(/ヘ/g, 'エ');
const res = [];
names.forEach(n => {
  const e = seg.get(n), says = [...e.says.keys()];
  const A = says.map((s, i) => yomiOf(toks.get(n + '#a' + i), !!pre(n), true));
  const B = yomiOf(toks.get(n + '#b'), !!pre(n));
  const k = kime.get(n);
  const D = k ? k.y : A[0].y;
  const ca = A.map(a => canon(a.y)), cb = canon(B.y), cd = canon(D);
  const why = [];
  if (says.length > 1 && new Set(ca).size > 1) why.push('同じ字に書いた者の読みが ' + says.length + ' つ');
  if (ca[0] !== cb) why.push('書いた者と別の道具が違う');
  if (k && cd !== ca[0]) why.push('決めで書いた者の読みを替えた');
  res.push({ n, e, says, A, B, D, k, why, have: have(n), left: k ? [] : A[0].left, kanjiD: KANJI.test(D) });
});

/* 紙 1853 の直しの語が出る片 */
const nao = [];
/* 語として出る所だけ（前か後ろが漢字で熟語の中＝最後・食後・手放し・前後 等は数えない）。直した読みが入っていないのは、決め（kime.tsv）でその片を見て決めてあれば通す */
const alone = (t, ji) => { let i = -1; while ((i = t.indexOf(ji, i + 1)) >= 0) { const p = t[i - 1] || '', q = t[i + ji.length] || ''; if (!((KANJI.test(ji[0]) && KANJI.test(p)) || (KANJI.test(ji[ji.length - 1]) && KANJI.test(q)))) return true; } return false; };
fixes.forEach(([ji, yo, src]) => { const cy = hw(canon(kata(yo))); res.forEach(r => { if (alone(r.e.t, ji)) { const has = hw(canon(r.D)).includes(cy) || hw(r.D).includes(hw(kata(yo))); /* canon() は前の拍と同じ母音を落とす（ワアト→ワト）ので、そのままの形でも見る */ nao.push({ ji, yo, src, n: r.n, t: r.e.t, D: r.D, ok: has || !!r.k, why: has ? 'はい' : (r.k ? '決めで見た（' + r.k.why + '）' : 'いいえ') }); } }); });

/* 4 数と大きさ */
const fresh = res.filter(r => !r.have);
const ch = fresh.reduce((a, r) => a + r.e.t.length, 0);
const est = fresh.length * 5057 + 374 * ch;
/* 実の一本：今の耳打ちの声（voice-plan/w1825-add.json の名・短い片）の平均。advy 全部（方言の声の長い文も入る）の平均も並べる */
let advyN = 0, advyB = 0; Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'voice-plan', 'w1825-add.json'), 'utf8'))).forEach(n => { if (advyFiles.has(n)) { advyN++; advyB += advyFiles.get(n); } });
let allN = 0, allB = 0; advyFiles.forEach(b => { allN++; allB += b; });
let all = 0; (function walk(d) { fs.readdirSync(d, { withFileTypes: true }).forEach(x => { const p = path.join(d, x.name); if (x.isDirectory()) walk(p); else all += fs.statSync(p).size; }); })(path.join(ROOT, 'voice'));
const MB = b => (b / 1048576).toFixed(1);
const chigai = res.filter(r => r.why.length);
const undecided = chigai.filter(r => !r.k);
const kanjiLeft = res.filter(r => r.kanjiD);
const naoBad = nao.filter(x => !x.ok);
const summary = [
  '方言 ' + DIALS.join('・') + '／行 ' + nRows + '／片（字の片の延べ）' + nPieces + '・牌の片 ' + nTile,
  '声の名（同じ字を一本に）' + res.length + ' 本・もう在る（voice/advy に在る）' + (res.length - fresh.length) + ' 本・新しく作る ' + fresh.length + ' 本・' + ch + ' 字',
  '見込み：式（一本 5,057＋374×字数）' + MB(est) + 'MB／今の耳打ちの声 ' + advyN + ' 本の実の平均 ' + (advyN ? (advyB / advyN / 1024).toFixed(1) : '?') + 'KB で ' + MB(advyN ? fresh.length * advyB / advyN : 0) + 'MB／advy 全部 ' + allN + ' 本の平均 ' + (allB / allN / 1024).toFixed(1) + 'KB で ' + MB(fresh.length * allB / allN) + 'MB',
  '今の voice/ の全部 ' + MB(all) + 'MB → 足すと ' + MB(all + est) + 'MB（式）・' + MB(all + (advyN ? fresh.length * advyB / advyN : 0)) + 'MB（耳打ちの実の平均）・' + MB(all + fresh.length * allB / allN) + 'MB（advy 全部の平均・多い方）／上限 1,024MB',
  '決めた読みに漢字が残る片 ' + kanjiLeft.length + '／三つの読みが食い違う片 ' + chigai.length + '（決めた ' + (chigai.length - undecided.length) + '・まだ ' + undecided.length + '）',
  '紙 1853 の直しの語 ' + new Set(fixes.map(f => f[0])).size + ' 語（' + fixes.length + ' 組）が出る片 ' + nao.length + '・直した読みでない ' + naoBad.length,
  '割りの食い違い ' + err.length
];
summary.forEach(s => console.log(s)); err.slice(0, 20).forEach(e => console.log('  ' + e));
kanjiLeft.slice(0, 20).forEach(r => console.log('  漢字が残る：' + r.n + '　' + r.D));
naoBad.slice(0, 40).forEach(x => console.log('  直しの抜け：' + x.n + '　' + x.ji + '→' + x.yo + '　' + x.t + '　' + x.D));

const files = {};
files['daihon.txt'] = '# 紙 1870：耳打ちの続き（' + DIALS.join('・') + '）の新しい声の台本。yomi.js --write が作る。手で書き換えない（直しは kime.tsv）。名.wav.wav<TAB>読み（全部カタカナ）\n' + fresh.map(r => r.n + '.wav.wav\t' + r.D).join('\n') + '\n';
files['kata.tsv'] = '名\t在る\t方言\t行の数\t字\t書いた者の読み\t別の道具の読み\t決めた読み\t別の道具の切れ\n' + res.map(r => [r.n, r.have ? '在る' : '新', [...r.e.dials].join(','), r.e.rows.length, r.e.t, r.says.join('／'), r.B.y, r.D, r.A[0].kire].join('\t')).join('\n') + '\n';
files['chigai.tsv'] = '名\t字\t書いた者の読み（say）\t書いた者の読み（カタカナ）\t別の道具の読み\t決めた読み\t食い違い\t訳\t使う行（頭の三つ）\n' + chigai.map(r => [r.n, r.e.t, r.says.join('／'), r.A.map(a => a.y).join('／'), r.B.y, r.D, r.why.join('・'), r.k ? r.k.why : 'まだ', r.e.rows.slice(0, 3).join(',')].join('\t')).join('\n') + '\n';
files['naoshi.tsv'] = '字\t直した読み\t紙 1853 の名\t続きの片の名\t片の字\t決めた読み\t入っているか\n' + nao.map(x => [x.ji, x.yo, x.src, x.n, x.t, x.D, x.why].join('\t')).join('\n') + '\n';
files['kazu.md'] = '# 紙 1870 の数（yomi.js が書く）\n\n' + summary.map(s => '- ' + s).join('\n') + '\n';
if (argv.includes('--write')) { Object.keys(files).forEach(f => fs.writeFileSync(path.join(OUTD, f), files[f])); console.log('→ w1870-yomi/ ' + Object.keys(files).join('・')); }
if (argv.includes('--check')) {
  const same = Object.keys(files).filter(f => f !== 'kazu.md').every(f => fs.existsSync(path.join(OUTD, f)) && fs.readFileSync(path.join(OUTD, f), 'utf8') === files[f]);
  console.log(same ? '書いた物は今の表と同じ' : '書いた物が今の表と違う');
  process.exit(same && !err.length && !kanjiLeft.length && !undecided.length && !naoBad.length ? 0 : 1);
}
