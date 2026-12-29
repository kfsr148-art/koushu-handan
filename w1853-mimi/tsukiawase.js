#!/usr/bin/env node
/* tsukiawase.js — 紙 1853：声の読み違いを拾う突き合わせ。
   声を作る道具が出したカナ（reports/voice-kana.tsv の三つ目の欄＝VOICEVOX のカナ）と、書いた者が付けた読み（声の台本の「名<TAB>読み」の読み。
   耳打ちなら voice-advice-mimi.js が tooru.tsv の kana の欄を本体と同じ切り方で割った物＝voice-plan/w1825-add.txt）を、名ごとに突き合わせる。
   ＊読みの字には漢字が混じるので、漢字は声の道具とは別の道具（SudachiPy・yomu.py）で読む。同じ道具（VOICEVOX）で作った読みどうしは比べない。
   ＊比べる形は tools/voice-yomi-gate.js の canon()（長音・促音・小さいかな・ヲ/オ・ヅ/ズ 等を寄せる）に揃える。助詞の は・へ・を は yomu.py が ワ・エ・オ にする。
   ＊違いは「分けの表」（--wake・既定 w1853-mimi/wake.tsv：名<TAB>分け<TAB>正しいカナ<TAB>訳）で分ける。
       分け＝読み違い（声のカナが正しい読みと違う・作り直す）／揺れ（別の道具の読みの方がずれている・声は正しい）。
       同じ名で同じ二つのカナ（台本側・声側）の時だけ分けを使う。声を作り直してカナが替われば、分けは当たらず「まだ分けていない」に戻る。
   使い方
     node w1853-mimi/tsukiawase.js [--daihon voice-plan/w1825-add.txt …] [--kana reports/voice-kana.tsv] [--sudachi <sudachipy の置き場>] [--out w1853-mimi/chigai.tsv] [--wake w1853-mimi/wake.tsv] [--names 名,名…]
       --sudachi が無ければ環境 W1853_SUDACHI、それも無ければ python の普通の置き場から読む。
     続きの九枚（w1840-mimi2/kaeri/）の声を作った後は、その声の台本（名<TAB>読み）を --daihon に渡し、雲が差し替えた reports/voice-kana.tsv と突き合わせる。
   出す物：本数・声のカナが無い名・違いの数（読み違い・揺れ・まだ分けていない）と、--out に違いの全部（名・字・台本の読み・別の道具の読み・声のカナ・違う所・分け）。
   終了：読み違いか、まだ分けていない違いか、声のカナが無い名が一つでもあれば 1。全部無ければ 0。 */
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.resolve(__dirname, '..');
const { canon } = require(path.join(ROOT, 'tools', 'voice-yomi-gate.js'));
const argv = process.argv.slice(2);
const many = n => { const o = []; for (let i = 0; i < argv.length; i++) if (argv[i] === n) o.push(argv[i + 1]); return o; };
const one = (n, d) => { const v = many(n); return v.length ? v[v.length - 1] : d; };
const DAIHON = many('--daihon').length ? many('--daihon') : ['voice-plan/w1825-add.txt'];
const KANA = one('--kana', 'reports/voice-kana.tsv');
const OUT = one('--out', 'w1853-mimi/chigai.tsv');
const WAKE = one('--wake', 'w1853-mimi/wake.tsv');
const SUDACHI = one('--sudachi', process.env.W1853_SUDACHI || '');
const ONLY = one('--names', '') ? new Set(one('--names', '').split(',')) : null;
const abs = p => path.isAbsolute(p) ? p : path.join(ROOT, p);
const stem = n => n.replace(/\.(wav\.wav|m4a)$/, '');

const daihon = new Map();   // 名 → 読み（台本）
DAIHON.forEach(f => fs.readFileSync(abs(f), 'utf8').split(/\r?\n/).forEach(l => { if (!l || l[0] === '#') return; const c = l.split('\t'); if (c.length < 2) return; const n = stem(c[0]); if (!ONLY || ONLY.has(n)) daihon.set(n, c[1]); }));
const kana = new Map();     // 名 → [渡した字, 声のカナ]
fs.readFileSync(abs(KANA), 'utf8').split(/\r?\n/).forEach(l => { if (!l || l[0] === '#') return; const c = l.split('\t'); const n = stem(c[0]); if (daihon.has(n)) kana.set(n, [c[1], c[2] || '']); });
const wake = new Map();
if (fs.existsSync(abs(WAKE))) fs.readFileSync(abs(WAKE), 'utf8').split(/\r?\n/).forEach(l => { if (!l || l[0] === '#' || /^名\t/.test(l)) return; const c = l.split('\t'); wake.set(c[0], { wake: c[1], dai: c[2], koe: c[3], seikai: c[4] || '', wake_why: c[5] || '' }); });

/* 台本の読みを別の道具で読む（yomu.py） */
const names = [...daihon.keys()].sort();
const py = cp.spawnSync(process.env.W1853_PYTHON || 'python', ['-I', path.join(__dirname, 'yomu.py')].concat(SUDACHI ? [SUDACHI] : []), { input: names.map(n => n + '\t' + daihon.get(n).replace(/[\t\r\n]/g, ' ')).join('\n') + '\n', encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
if (py.status !== 0) { console.error('yomu.py が通らない：' + String(py.stderr).slice(0, 600)); process.exit(2); }
const yomi = new Map(); String(py.stdout).split(/\r?\n/).forEach(l => { if (!l) return; const c = l.split('\t'); yomi.set(c[0], [c[1], c[2]]); });

/* 違う所：前と後ろの同じ所を落とした真ん中（前後一字を付けて見せる） */
function span(a, b) {
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  const f = Math.max(0, i - 2);
  return a.slice(f, a.length - j + 2) + '→' + b.slice(f, b.length - j + 2);
}
const rows = [], miss = []; let same = 0;
const cnt = { 読み違い: 0, 揺れ: 0, まだ: 0 };
names.forEach(n => {
  const k = kana.get(n); if (!k) { miss.push(n); return; }
  const y = yomi.get(n); if (!y) { miss.push(n + '（読めない）'); return; }
  const cy = canon(y[0]), ck = canon(k[1]);
  if (cy === ck) { same++; return; }
  const w = wake.get(n), hit = w && w.dai === cy && w.koe === ck;
  /* 助詞の揺れ：違いが ハ⇔ワ・ヘ⇔エ の置き換えだけなら、分けの表を見ずに「揺れ」（voice-yomi-gate.js と同じ許し。別の道具が仮名書きの助詞を助詞と取れない所） */
  const joshi = !hit && cy.length === ck.length && [...cy].every((c, i) => c === ck[i] || ((c === 'ハ' || c === 'ワ') && (ck[i] === 'ハ' || ck[i] === 'ワ')) || ((c === 'ヘ' || c === 'エ') && (ck[i] === 'ヘ' || ck[i] === 'エ')));
  const kind = hit ? w.wake : (joshi ? '揺れ' : 'まだ');
  cnt[kind in cnt ? kind : 'まだ']++;
  rows.push([n, k[0], daihon.get(n), cy, ck, span(cy, ck), kind, hit ? w.seikai : '', hit ? w.wake_why : (joshi ? '助詞のハ/ワ・ヘ/エだけ（機械で分けた）' : ''), y[1]]);
});
fs.mkdirSync(path.dirname(abs(OUT)), { recursive: true });
fs.writeFileSync(abs(OUT), ['名\t字（声に渡した）\t台本の読み\t別の道具の読み（canon）\t声のカナ（canon）\t違う所（台本→声）\t分け\t正しいカナ\t訳\t別の道具の切れ'].concat(rows.map(r => r.join('\t'))).join('\n') + '\n');
console.log('台本 ' + daihon.size + ' 本・声のカナが無い ' + miss.length + ' 本・同じ ' + same + ' 本・違う ' + rows.length + ' 本（読み違い ' + cnt.読み違い + '・揺れ ' + cnt.揺れ + '・まだ分けていない ' + cnt.まだ + '）→ ' + OUT);
miss.slice(0, 10).forEach(n => console.log('  声のカナが無い：' + n));
rows.filter(r => r[6] !== '揺れ').forEach(r => console.log('  ' + r[6] + '　' + r[0] + '　' + r[1] + '　' + r[5]));
process.exit(cnt.読み違い || cnt.まだ || miss.length ? 1 : 0);
